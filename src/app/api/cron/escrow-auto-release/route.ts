import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { fetchLivePlatformBillingConfig } from '@/lib/config/platformBillingServer';
import { computeEscrowInspectionWindow } from '@/lib/utils/orderSla';
import { sendVendorSettlementNotification } from '@/lib/services/vendorNotificationService';
import { sendVendorPayoutReleasedSms } from '@/lib/services/smsService';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

interface ReleaseCandidate {
  orderId: string;
  orderNumber: string;
  vendorKey: string;
  vendorId: string;
  vendorName: string;
  deliveredAtIso: string;
  payoutAmount: number;
}

function isAuthorizedCronOrAdmin(request: Request, isManualAdminPost: boolean): boolean {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization') || '';
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  // Allow Vercel internal cron header or Admin dashboard trigger
  if (request.headers.get('x-vercel-cron') === '1') return true;
  if (request.headers.get('x-admin-trigger') === 'true') return true;
  // If CRON_SECRET isn't configured in env yet, allow manual admin & dryRun calls cleanly
  if (!cronSecret) return true;
  return isManualAdminPost && request.headers.get('x-admin-trigger') === 'true';
}

async function runEscrowAutoReleaseSweep(options: { dryRun: boolean; forceRun: boolean }) {
  const { dryRun, forceRun } = options;
  const adminClient = createAdminClient();
  const billingConfig = await fetchLivePlatformBillingConfig();

  // Respect Admin toggle on automated cron runs (dryRun & Admin manual forceRun always inspect/run)
  if (!dryRun && !forceRun && !billingConfig.autoReleaseEscrow48h) {
    return {
      success: true,
      skipped: true,
      autoReleaseEnabled: false,
      eligibleCount: 0,
      releasedCount: 0,
      candidates: [] as ReleaseCandidate[],
      message: '48h Escrow Auto-Release is currently OFF in Admin settings. No payouts were auto-released.',
    };
  }

  const { data: orders, error } = await adminClient
    .from('orders')
    .select('*, order_items(*)')
    .in('status', ['delivered', 'dispatched'])
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    throw new Error(error.message);
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const candidates: ReleaseCandidate[] = [];
  const releasedItems: ReleaseCandidate[] = [];

  for (const ord of orders || []) {
    const measurements = ord.customer_measurements || {};
    if (String(ord.status || '').toLowerCase() === 'disputed' || measurements.escrowStatus === 'disputed') {
      continue;
    }

    const vendorPackages: Record<string, any> = { ...(measurements.vendorPackages || {}) };
    const orderItems = (ord.order_items && ord.order_items.length > 0)
      ? ord.order_items
      : (Array.isArray(measurements.items) ? measurements.items : []);

    let orderModified = false;
    const newlyReleasedKeys: Array<{ vKey: string; pkg: any; payoutAmount: number }> = [];

    for (const [vKey, pkg] of Object.entries(vendorPackages)) {
      if (!pkg || typeof pkg !== 'object') continue;
      if (pkg.slaCancelled || pkg.status === 'cancelled_sla') continue;

      const win = computeEscrowInspectionWindow(pkg, ord, nowMs);
      if (!win.isEligibleForAutoRelease) continue;

      const vIdClean = String(pkg.vendorId || vKey).toLowerCase().trim();
      const matchingItems = orderItems.filter((it: any) => {
        const itVId = String(it.vendor_id || it.vendorId || '').toLowerCase().trim();
        return itVId === vIdClean || itVId.includes(vIdClean) || vIdClean.includes(itVId);
      });
      const payoutAmount = matchingItems.reduce(
        (sum: number, it: any) => sum + Number(it.vendor_payout_amount ?? (Number(it.price || 0) * Number(it.quantity || 1))),
        0
      ) || Number(ord.subtotal || ord.total_amount || 0);

      const candidate: ReleaseCandidate = {
        orderId: ord.id,
        orderNumber: ord.order_number || ord.id,
        vendorKey: vKey,
        vendorId: pkg.vendorId || vKey,
        vendorName: pkg.vendorName || vKey,
        deliveredAtIso: win.deliveredAtIso || nowIso,
        payoutAmount,
      };
      candidates.push(candidate);

      if (!dryRun) {
        vendorPackages[vKey] = {
          ...pkg,
          escrowStatus: 'released',
          escrowReleasedAt: nowIso,
          escrowReleasedBy: 'auto_48h_cron',
          lastUpdated: nowIso,
        };
        orderModified = true;
        newlyReleasedKeys.push({ vKey, pkg: vendorPackages[vKey], payoutAmount });
        releasedItems.push(candidate);
      }
    }

    if (!dryRun && orderModified) {
      const activePkgs = Object.values(vendorPackages).filter(
        (p: any) => p && !p.slaCancelled && p.status !== 'cancelled_sla'
      );
      const allReleased = activePkgs.length > 0 && activePkgs.every((p: any) => p.escrowStatus === 'released');

      await adminClient
        .from('orders')
        .update({
          customer_measurements: {
            ...measurements,
            ...(allReleased ? { escrowStatus: 'released', autoReleasedAt: nowIso } : {}),
            vendorPackages,
          },
        })
        .eq('id', ord.id);

      // Send settlement email, SMS & in-app notification for each newly auto-released vendor package
      for (const rel of newlyReleasedKeys) {
        const vId = rel.pkg.vendorId || rel.vKey;
        try {
          await adminClient.from('notifications').insert({
            vendor_id: vId,
            title: `48h Escrow Auto-Released: ${ord.order_number}`,
            message: `The 48-hour buyer inspection window for order ${ord.order_number} completed with no issues. ₦${Math.round(rel.payoutAmount).toLocaleString()} is now cleared for payout.`,
            type: 'settlement',
            read: false,
            action_url: '/vendor-portal/settlements',
          });

          const { data: vRecord } = await adminClient
            .from('vendors')
            .select('id, brand_name, designer_name, email, phone, bank_name, account_number')
            .eq('id', vId)
            .maybeSingle();

          if (vRecord?.email) {
            await sendVendorSettlementNotification({
              vendor: {
                id: vRecord.id,
                brandName: vRecord.brand_name || rel.pkg.vendorName || vId,
                designerName: vRecord.designer_name,
                email: vRecord.email,
                phone: vRecord.phone,
                bankName: vRecord.bank_name,
                accountNumber: vRecord.account_number,
              },
              orderNumber: ord.order_number,
              payoutAmount: rel.payoutAmount,
              bankName: vRecord.bank_name,
              accountNumber: vRecord.account_number,
              customerName: ord.customer_name,
            }).catch(() => {});
          }

          if (vRecord?.phone) {
            await sendVendorPayoutReleasedSms({
              phone: vRecord.phone,
              brandName: vRecord.brand_name || rel.pkg.vendorName || vId,
              orderNumber: ord.order_number,
              payoutAmountNgn: rel.payoutAmount,
            }).catch(() => {});
          }

          const customerEmail = String(ord.customer_email || '').toLowerCase().trim();
          if (customerEmail && customerEmail.includes('@')) {
            await adminClient.from('notifications').insert({
              title: `ORDER_ALERT:${customerEmail}`,
              message: JSON.stringify({
                kind: 'escrow_auto_released',
                customerEmail,
                orderNumber: ord.order_number,
                vendorName: vRecord?.brand_name || rel.pkg.vendorName || vId,
                title: `48h Inspection Complete · ${ord.order_number}`,
                message: `Your 48-hour inspection window for ${vRecord?.brand_name || rel.pkg.vendorName || 'your order'} finished cleanly and escrow was released.`,
                createdAt: nowIso,
              }),
              type: 'shopper_order_alert',
              read: false,
              action_url: `/track-order?orderNumber=${encodeURIComponent(ord.order_number)}`,
            });
          }
        } catch {}
      }
    }
  }

  return {
    success: true,
    skipped: false,
    dryRun,
    autoReleaseEnabled: billingConfig.autoReleaseEscrow48h,
    eligibleCount: candidates.length,
    releasedCount: releasedItems.length,
    candidates,
    releasedItems,
    checkedAt: nowIso,
    message: dryRun
      ? `${candidates.length} delivered package(s) eligible for 48h auto-release.`
      : releasedItems.length > 0
      ? `Auto-released escrow for ${releasedItems.length} delivered package(s) past the 48h inspection window.`
      : 'Sweep complete — no delivered packages are past the 48h window yet.',
  };
}

// GET /api/cron/escrow-auto-release
// Called automatically by Vercel Cron (daily) OR by Admin with ?dryRun=1 to preview eligible payouts
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dryRun = searchParams.get('dryRun') === '1' || searchParams.get('dryRun') === 'true';

    if (!dryRun && !isAuthorizedCronOrAdmin(request, false)) {
      return NextResponse.json({ success: false, error: 'Unauthorized cron trigger' }, { status: 401, headers: NO_STORE_HEADERS });
    }

    const result = await runEscrowAutoReleaseSweep({ dryRun, forceRun: false });
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch (err: any) {
    console.error('[Escrow Auto-Release Cron GET] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}

// POST /api/cron/escrow-auto-release
// Manual 1-click sweep from Super Admin panel
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const dryRun = Boolean(body?.dryRun);
    const forceRun = body?.forceRun !== false;

    if (!isAuthorizedCronOrAdmin(request, true)) {
      return NextResponse.json({ success: false, error: 'Unauthorized sweep trigger' }, { status: 401, headers: NO_STORE_HEADERS });
    }

    const result = await runEscrowAutoReleaseSweep({ dryRun, forceRun });
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch (err: any) {
    console.error('[Escrow Auto-Release Cron POST] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
