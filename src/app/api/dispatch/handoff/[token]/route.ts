import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendOrderDeliveredCustomerEmail } from '@/lib/services/emailService';
import {
  sendBuyerOrderDeliveredSms,
  sendBuyerOrderDispatchedSms,
  sendTransactionalSms,
} from '@/lib/services/smsService';

export const dynamic = 'force-dynamic';
export const maxDuration = 45;
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

async function resolveHandoffRecord(token: string) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken || cleanToken.length < 8) return null;

  const adminClient = createAdminClient();
  const { data: rows } = await adminClient
    .from('notifications')
    .select('id, title, message, created_at')
    .eq('type', 'dispatch_handoff_link')
    .eq('title', `HANDOFF:${cleanToken}`)
    .order('created_at', { ascending: false })
    .limit(1);

  const row = rows?.[0];
  if (!row?.message) return null;

  let meta: any = null;
  try {
    meta = JSON.parse(row.message);
  } catch {
    return null;
  }

  if (!meta?.orderId) return null;

  const { data: order } = await adminClient
    .from('orders')
    .select('*, order_items(*)')
    .eq('id', meta.orderId)
    .maybeSingle();

  if (!order) return null;

  const measurements = order.customer_measurements || {};
  const vendorPackages: Record<string, any> = { ...(measurements.vendorPackages || {}) };
  const vKey =
    (meta.vendorKey && vendorPackages[meta.vendorKey] ? meta.vendorKey : null) ||
    Object.keys(vendorPackages).find((k) => vendorPackages[k]?.interstatePartner?.handoffToken === cleanToken) ||
    Object.keys(vendorPackages)[0] ||
    'primary';

  const pkg = vendorPackages[vKey];
  if (!pkg || pkg.interstatePartner?.handoffToken !== cleanToken) {
    return null;
  }

  return { adminClient, meta, order, measurements, vendorPackages, vKey, pkg };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const found = await resolveHandoffRecord(token);

    if (!found) {
      return NextResponse.json(
        { success: false, error: 'This handoff link is invalid or has expired.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const { meta, order, measurements, pkg } = found;
    const sourceItems =
      order.order_items && order.order_items.length > 0
        ? order.order_items
        : Array.isArray(measurements.items)
        ? measurements.items
        : [];

    const cleanVId = String(pkg.vendorId || meta.vendorId || meta.vendorKey || '').toLowerCase();
    const matchingItems = sourceItems.filter((it: any) => {
      const itVId = String(it.vendor_id || it.vendorId || '').toLowerCase();
      return !itVId || itVId === cleanVId || itVId.includes(cleanVId) || cleanVId.includes(itVId);
    });

    return NextResponse.json(
      {
        success: true,
        slip: {
          token,
          orderId: order.id,
          orderNumber: order.order_number || order.id,
          vendorName: meta.vendorName || pkg.vendorName || 'Verified Brand',
          pickupAddress: meta.pickupAddress || `${meta.pickupCity || 'Ijebu-Ode'}, ${meta.pickupState || 'Ogun'}`,
          pickupCity: meta.pickupCity || pkg.vendorCity || 'Ijebu-Ode',
          pickupState: meta.pickupState || pkg.vendorState || 'Ogun',
          customerName: order.customer_name || 'Shopper',
          customerPhone: order.customer_phone || '',
          dropoffAddress: order.delivery_address || order.delivery_city || '',
          dropoffCity: order.delivery_city || '',
          dropoffState: measurements.deliveryState || measurements.state || order.delivery_city || '',
          waybillNumber: pkg.waybillNumber || pkg.interstatePartner?.waybillCode || '',
          dispatchStatus: pkg.dispatchStatus || (Number(pkg.trackingStage || 1) >= 4 ? 'delivered' : 'in_transit'),
          trackingStage: Number(pkg.trackingStage || 3),
          checkpointNote: pkg.checkpointNote || '',
          deliveryProofUrl: pkg.deliveryProofUrl || '',
          riderLocation: pkg.riderLocation || null,
          deliveredAt: pkg.deliveredAt || null,
          primaryRiderName: pkg.primaryRiderName || meta.primaryRiderName || 'ÌRÍSÍ Dispatch Rider',
          primaryRiderPhone: pkg.primaryRiderPhone || meta.primaryRiderPhone || '',
          interstatePartner: {
            partnerName: pkg.interstatePartner?.partnerName || meta.partnerName || 'Interstate Partner',
            partnerPhone: pkg.interstatePartner?.partnerPhone || meta.partnerPhone || '',
            parkOrCourier: pkg.interstatePartner?.parkOrCourier || 'Interstate Partner',
            waybillCode: pkg.interstatePartner?.waybillCode || pkg.waybillNumber || '',
            handedOffAt: pkg.interstatePartner?.handedOffAt || meta.createdAt || '',
            partnerStatus: pkg.interstatePartner?.partnerStatus || 'handed_off',
          },
          itemCount: matchingItems.reduce((sum: number, it: any) => sum + Number(it.quantity || 1), 0) || 1,
          packageWeightKg: Number(pkg.packageWeightKg || 1.0),
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    console.error('[Dispatch Handoff GET] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load handoff slip' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await request.json().catch(() => ({}));
    const { action, checkpointNote, deliveryProofUrl, lat, lng } = body || {};

    if (!action) {
      return NextResponse.json(
        { success: false, error: 'Missing action.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const found = await resolveHandoffRecord(token);
    if (!found) {
      return NextResponse.json(
        { success: false, error: 'This handoff link is invalid or has expired.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const { adminClient, meta, order, measurements, vendorPackages, vKey, pkg } = found;
    const nowIso = new Date().toISOString();
    const nextPkg = { ...pkg, lastUpdated: nowIso };
    let nextMasterStatus = order.status;
    let message = 'Updated successfully.';
    const notifyTasks: Promise<any>[] = [];

    const partnerName = pkg.interstatePartner?.partnerName || meta.partnerName || 'Interstate Partner';
    const partnerPhone = pkg.interstatePartner?.partnerPhone || meta.partnerPhone || '';
    const vendorName = meta.vendorName || pkg.vendorName || 'Verified Brand';

    if (action === 'update_gps') {
      const numLat = Number(lat);
      const numLng = Number(lng);
      if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) {
        return NextResponse.json(
          { success: false, error: 'Invalid GPS coordinates.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      nextPkg.riderLocation = {
        lat: Number(numLat.toFixed(6)),
        lng: Number(numLng.toFixed(6)),
        updatedAt: nowIso,
      };
      message = 'Live GPS updated.';
    } else if (action === 'out_for_delivery') {
      if (Number(pkg.trackingStage || 1) >= 4 || pkg.dispatchStatus === 'delivered') {
        return NextResponse.json(
          { success: false, error: 'This package has already been delivered.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      nextPkg.dispatchStatus = 'in_transit';
      nextPkg.trackingStage = 3;
      nextPkg.status = 'dispatched';
      nextPkg.interstatePartner = {
        ...(pkg.interstatePartner || {}),
        partnerStatus: 'out_for_delivery',
        outForDeliveryAt: nowIso,
      };
      nextPkg.checkpointNote =
        checkpointNote?.trim() ||
        `Arrived in ${order.delivery_city || 'destination city'} — ${partnerName} is out for delivery to buyer.`;
      message = 'Buyer notified that you have arrived and are out for delivery!';

      if (order.customer_phone) {
        notifyTasks.push(
          sendBuyerOrderDispatchedSms({
            phone: order.customer_phone,
            customerName: order.customer_name || 'Shopper',
            orderNumber: order.order_number,
            waybillInfo: `Out for delivery in ${order.delivery_city || 'your city'} with ${partnerName} (${partnerPhone})`,
          }).catch(() => {})
        );
      }
    } else if (action === 'delivered') {
      nextPkg.dispatchStatus = 'delivered';
      nextPkg.trackingStage = 4;
      nextPkg.status = 'delivered';
      nextPkg.pickupStatus = 'delivered';
      nextPkg.deliveredAt = pkg.deliveredAt || nowIso;
      nextPkg.escrowStatus = pkg.escrowStatus === 'released' ? 'released' : 'inspection_48h';
      nextPkg.interstatePartner = {
        ...(pkg.interstatePartner || {}),
        partnerStatus: 'delivered',
        deliveredAt: nowIso,
      };
      if (deliveryProofUrl && typeof deliveryProofUrl === 'string' && deliveryProofUrl.startsWith('http')) {
        nextPkg.deliveryProofUrl = deliveryProofUrl;
      }
      nextPkg.checkpointNote =
        checkpointNote?.trim() ||
        `Delivered by interstate partner ${partnerName}. Buyer 48h escrow inspection window started.`;
      message = 'Delivery confirmed! Buyer, brand, and the original rider have all been notified.';

      await adminClient
        .from('order_items')
        .update({ status: 'delivered' })
        .eq('order_id', order.id)
        .ilike('vendor_id', `%${pkg.vendorId || vKey}%`);

      // 1. Notify Shopper (SMS + Email + In-App)
      if (order.customer_phone) {
        notifyTasks.push(
          sendBuyerOrderDeliveredSms({
            phone: order.customer_phone,
            customerName: order.customer_name || 'Shopper',
            orderNumber: order.order_number,
          }).catch(() => {})
        );
      }

      if (order.customer_email && order.customer_email.includes('@')) {
        notifyTasks.push(
          sendOrderDeliveredCustomerEmail({
            orderNumber: order.order_number,
            customerName: order.customer_name,
            customerEmail: order.customer_email,
            deliveryAddress: order.delivery_address,
            items: order.order_items || measurements.items || [],
            totalAmount: Number(order.total_amount || 0),
            shippingFee: Number(order.shipping_fee || 0),
            vendorName,
          }).catch(() => {})
        );

        notifyTasks.push(
          Promise.resolve(
            adminClient.from('notifications').insert({
              title: `ORDER_ALERT:${order.customer_email.toLowerCase().trim()}`,
              message: JSON.stringify({
                kind: 'order_delivered',
                customerEmail: order.customer_email.toLowerCase().trim(),
                orderNumber: order.order_number,
                vendorName,
                title: `Order ${order.order_number} Delivered`,
                message: `Interstate partner ${partnerName} delivered your package from ${vendorName}. Inspect within 48h & approve escrow release.`,
                createdAt: nowIso,
              }),
              type: 'shopper_order_alert',
              read: false,
              action_url: `/track-order?orderNumber=${encodeURIComponent(order.order_number)}`,
            })
          ).catch(() => {})
        );
      }

      // 2. Notify Brand in-app
      if (pkg.vendorId) {
        notifyTasks.push(
          Promise.resolve(
            adminClient.from('notifications').insert({
              vendor_id: pkg.vendorId,
              title: `Delivered: Order ${order.order_number}`,
              message: `Interstate partner ${partnerName} delivered order ${order.order_number}. Buyer 48-hour inspection window has started.`,
              type: 'order_update',
              read: false,
              action_url: '/vendor-portal/orders',
            })
          ).catch(() => {})
        );
      }

      // 3. Notify original Ijebu-Ode primary rider via SMS so the loop closes cleanly!
      const primaryPhone = pkg.primaryRiderPhone || meta.primaryRiderPhone || '';
      if (primaryPhone) {
        notifyTasks.push(
          sendTransactionalSms({
            to: primaryPhone,
            channel: 'dnd',
            message: `IRISI DISPATCH: Your interstate handoff for Order ${order.order_number} has been marked DELIVERED by ${partnerName}! Earnings credited to your wallet.`,
          }).catch(() => {})
        );
      }
    } else {
      return NextResponse.json(
        { success: false, error: `Unknown action: ${action}` },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    vendorPackages[vKey] = nextPkg;

    const activePkgs = Object.values(vendorPackages).filter(
      (p: any) => p && !p.slaCancelled && p.status !== 'cancelled_sla'
    );
    if (activePkgs.length > 0) {
      if (activePkgs.every((p: any) => Number(p.trackingStage || 1) >= 4)) {
        nextMasterStatus = 'delivered';
      } else if (activePkgs.some((p: any) => Number(p.trackingStage || 1) >= 3)) {
        nextMasterStatus = 'dispatched';
      }
    }

    const { error: updateErr } = await adminClient
      .from('orders')
      .update({
        status: nextMasterStatus,
        customer_measurements: {
          ...measurements,
          vendorPackages,
          trackingDetails: {
            ...(measurements.trackingDetails || {}),
            status: nextMasterStatus,
            trackingStage: nextPkg.trackingStage || measurements.trackingDetails?.trackingStage || 3,
            waybillNumber: nextPkg.waybillNumber || measurements.trackingDetails?.waybillNumber || '',
            driverPhone: nextPkg.driverPhone || measurements.trackingDetails?.driverPhone || '',
            driverName: nextPkg.driverName || measurements.trackingDetails?.driverName || '',
            lastUpdated: nowIso,
          },
        },
      })
      .eq('id', order.id);

    if (updateErr) {
      return NextResponse.json(
        { success: false, error: updateErr.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    if (notifyTasks.length > 0) {
      await Promise.allSettled(notifyTasks);
    }

    return NextResponse.json(
      {
        success: true,
        message,
        package: nextPkg,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    console.error('[Dispatch Handoff PATCH] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update handoff status' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
