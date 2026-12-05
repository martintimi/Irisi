import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  buildRiderWhatsAppSlipUrl,
  DispatchJobStatus,
  DispatchRider,
  normalizePhoneDigits,
  riderMatchesRoute,
} from '@/lib/config/dispatchConfig';
import {
  fetchAllDispatchRiders,
  fetchLiveDispatchConfig,
  findDispatchRiderById,
} from '@/lib/config/dispatchConfigServer';
import {
  sendDispatchNotificationEmail,
  sendOrderDeliveredCustomerEmail,
} from '@/lib/services/emailService';
import { sendLuxuryEmail } from '@/lib/services/vendorNotificationService';
import { buildIrisiEmailShell, buildDetailPanel } from '@/lib/services/emailTheme';
import {
  sendBuyerOrderDeliveredSms,
  sendBuyerOrderDispatchedSms,
  sendTransactionalSms,
} from '@/lib/services/smsService';
import { getBaseUrl } from '@/lib/utils/url';

export const dynamic = 'force-dynamic';
export const maxDuration = 45;
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

function deriveZoneTier(originCity: string, originState: string, destCity: string, destState: string): string {
  const oC = (originCity || '').toLowerCase().trim();
  const dC = (destCity || '').toLowerCase().trim();
  const oS = (originState || '').toLowerCase().trim();
  const dS = (destState || '').toLowerCase().trim();

  if (oC && dC && (oC === dC || oC.includes(dC) || dC.includes(oC))) return 'Same-City';
  if (oS && dS && (oS === dS || oS.includes(dS) || dS.includes(oS))) return 'Within State';
  const sw = ['lagos', 'ogun', 'oyo', 'osun', 'ondo', 'ekiti'];
  if (sw.some((s) => oS.includes(s)) && sw.some((s) => dS.includes(s))) return 'Regional';
  return 'Interstate';
}

function normalizeDispatchStatus(pkg: any): DispatchJobStatus {
  const raw = String(pkg?.dispatchStatus || '').toLowerCase();
  if (['unassigned', 'assigned', 'accepted', 'picked_up', 'in_transit', 'delivered'].includes(raw)) {
    return raw as DispatchJobStatus;
  }
  const stage = Number(pkg?.trackingStage || 1);
  if (stage >= 4 || pkg?.status === 'delivered') return 'delivered';
  if (stage === 3 || pkg?.status === 'dispatched') return pkg?.assignedRiderId ? 'in_transit' : 'picked_up';
  if (pkg?.assignedRiderId) return 'assigned';
  return 'unassigned';
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const riderId = String(searchParams.get('riderId') || '').trim();
    const mode = String(searchParams.get('mode') || '').trim().toLowerCase();

    const adminClient = createAdminClient();
    const [config, riderEntries, ordersRes, vendorsRes] = await Promise.all([
      fetchLiveDispatchConfig(),
      fetchAllDispatchRiders(),
      adminClient
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false })
        .limit(120),
      adminClient
        .from('vendors')
        .select('id, brand_name, phone, email, location, bio')
        .limit(300),
    ]);

    const riders = riderEntries.map((e) => e.rider);
    const currentRider = riderId ? riders.find((r) => r.id === riderId) || null : null;

    // Build vendor metadata map for accurate pickup addresses & phones
    const vendorMap = new Map<string, { brandName: string; phone: string; pickupAddress: string; city: string; state: string; logoUrl: string }>();
    for (const v of vendorsRes.data || []) {
      let bioObj: any = {};
      if (v.bio && String(v.bio).trim().startsWith('{')) {
        try {
          bioObj = JSON.parse(v.bio);
        } catch {}
      }
      const city = String(bioObj.city || '').trim();
      const state = String(bioObj.state || '').trim();
      const street = String(bioObj.pickupAddress || bioObj.address || v.location || '').trim();
      const pickupAddress = [street, city, state].filter(Boolean).join(', ') || v.location || 'Vendor Store Location';

      vendorMap.set(String(v.id).toLowerCase().trim(), {
        brandName: v.brand_name || v.id,
        phone: v.phone || bioObj.whatsapp || '',
        pickupAddress,
        city: city || 'Lagos',
        state: state || 'Lagos',
        logoUrl: bioObj.logoUrl || bioObj.logo || '',
      });
    }

    const allJobs: any[] = [];

    for (const ord of ordersRes.data || []) {
      const ordStatus = String(ord.status || '').toLowerCase();
      if (ordStatus === 'cancelled') continue;

      const measurements = ord.customer_measurements || {};
      const vendorPackages: Record<string, any> = measurements.vendorPackages || {};
      const sourceItems =
        ord.order_items && ord.order_items.length > 0
          ? ord.order_items
          : Array.isArray(measurements.items)
          ? measurements.items
          : [];

      // If no vendorPackages map exists on an old order, synthesize one entry from items
      const pkgEntries: Array<[string, any]> =
        Object.keys(vendorPackages).length > 0
          ? Object.entries(vendorPackages)
          : [['primary', { vendorId: sourceItems[0]?.vendor_id || sourceItems[0]?.vendorId || 'vendor', status: ord.status }]];

      for (const [vKey, pkg] of pkgEntries) {
        if (!pkg || typeof pkg !== 'object') continue;
        if (pkg.slaCancelled || pkg.status === 'cancelled_sla') continue;

        const cleanVId = String(pkg.vendorId || vKey).toLowerCase().trim();
        const vMeta = vendorMap.get(cleanVId);
        const matchingItems = sourceItems.filter((it: any) => {
          const itVId = String(it.vendor_id || it.vendorId || '').toLowerCase().trim();
          return !itVId || itVId === cleanVId || itVId.includes(cleanVId) || cleanVId.includes(itVId);
        });

        const pickupCity = pkg.vendorCity || vMeta?.city || config.primaryHubCity;
        const pickupState = pkg.vendorState || vMeta?.state || config.primaryHubState;
        const dropoffCity = ord.delivery_city || 'Lagos';
        const dropoffState = measurements.deliveryState || measurements.state || ord.delivery_city || 'Lagos';
        const zoneTier = deriveZoneTier(pickupCity, pickupState, dropoffCity, dropoffState);

        const rawFee = Number(pkg.shippingFee ?? ord.shipping_fee ?? 0);
        const estimatedFee =
          rawFee > 0
            ? rawFee
            : zoneTier === 'Same-City'
            ? config.sameCityFee
            : zoneTier === 'Within State'
            ? config.sameStateFee
            : zoneTier === 'Regional'
            ? config.nearbyRegionFee
            : config.interstateFee;

        const riderEarning = Math.round((estimatedFee * config.riderPayoutSharePercent) / 100);
        const dispatchStatus = normalizeDispatchStatus(pkg);
        const assignedRider = pkg.assignedRiderId
          ? riders.find((r) => r.id === pkg.assignedRiderId) || null
          : null;

        const vendorName = pkg.vendorName || vMeta?.brandName || cleanVId.replace(/-/g, ' ');
        const pickupAddress = vMeta?.pickupAddress || `${pickupCity}, ${pickupState}`;
        const dropoffAddress = ord.delivery_address || `${dropoffCity}, ${dropoffState}`;

        allJobs.push({
          jobId: `${ord.id}::${vKey}`,
          orderId: ord.id,
          orderNumber: ord.order_number || ord.id,
          vendorKey: vKey,
          vendorId: pkg.vendorId || vKey,
          vendorName,
          vendorPhone: vMeta?.phone || '',
          vendorLogo: vMeta?.logoUrl || '',
          pickupAddress,
          pickupCity,
          pickupState,
          customerName: ord.customer_name || 'Shopper',
          customerPhone: ord.customer_phone || '',
          customerEmail: ord.customer_email || '',
          dropoffAddress,
          dropoffCity,
          dropoffState,
          deliveryMethod: pkg.deliveryMethod || 'doorstep',
          zoneTier,
          isInterstate: zoneTier === 'Interstate' || zoneTier === 'Regional',
          shippingFee: estimatedFee,
          riderEarning,
          packageWeightKg: Number(pkg.packageWeightKg || 1.0),
          packageDimensions: pkg.packageDimensions || '32×24×6cm',
          itemCount: matchingItems.reduce((sum: number, it: any) => sum + Number(it.quantity || 1), 0) || 1,
          itemsPreview: matchingItems.slice(0, 4).map((it: any) => ({
            productName: it.product_name || it.productName || 'Fashion Piece',
            size: it.size || 'M',
            quantity: Number(it.quantity || 1),
            imageUrl: it.imageUrl || it.image_url || '/images/no-product.svg',
          })),
          trackingStage: Number(pkg.trackingStage || 1),
          packageStatus: pkg.status || ord.status || 'escrow_secured',
          dispatchStatus,
          assignedRiderId: pkg.assignedRiderId || '',
          assignedRiderName: pkg.driverName || assignedRider?.fullName || '',
          assignedRiderPhone: pkg.driverPhone || assignedRider?.phone || '',
          assignedRiderVehicle: pkg.riderVehicle || assignedRider?.vehicleType || '',
          waybillNumber: pkg.waybillNumber || pkg.trackingNumber || '',
          checkpointNote: pkg.checkpointNote || '',
          preDispatchProofUrl: pkg.preDispatchProofUrl || '',
          deliveryProofUrl: pkg.deliveryProofUrl || '',
          riderLocation: pkg.riderLocation || assignedRider?.lastLocation || null,
          interstatePartner: pkg.interstatePartner || null,
          whatsappSlipUrl: assignedRider
            ? buildRiderWhatsAppSlipUrl({
                riderPhone: assignedRider.whatsapp || assignedRider.phone,
                orderNumber: ord.order_number || ord.id,
                vendorName,
                pickupAddress,
                vendorPhone: vMeta?.phone,
                customerName: ord.customer_name || 'Shopper',
                dropoffAddress,
                customerPhone: ord.customer_phone,
                deliveryFee: estimatedFee,
                portalUrl: `${getBaseUrl()}/dispatch-portal`,
              })
            : '',
          createdAt: ord.created_at,
          lastUpdated: pkg.lastUpdated || ord.created_at,
          deliveredAt: pkg.deliveredAt || null,
        });
      }
    }

    if (mode === 'admin') {
      const unassignedCount = allJobs.filter((j) => !j.assignedRiderId && j.dispatchStatus !== 'delivered').length;
      const inTransitCount = allJobs.filter((j) => ['accepted', 'picked_up', 'in_transit'].includes(j.dispatchStatus)).length;
      const deliveredCount = allJobs.filter((j) => j.dispatchStatus === 'delivered').length;
      const totalRiderPayouts = allJobs
        .filter((j) => j.dispatchStatus === 'delivered' && j.assignedRiderId)
        .reduce((sum, j) => sum + Number(j.riderEarning || 0), 0);

      return NextResponse.json(
        {
          success: true,
          jobs: allJobs,
          riders,
          config,
          summary: {
            totalJobs: allJobs.length,
            unassignedCount,
            inTransitCount,
            deliveredCount,
            totalRiderPayouts,
          },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Rider-scoped portal feed
    const myActiveJobs = allJobs.filter(
      (j) => j.assignedRiderId === riderId && j.dispatchStatus !== 'delivered'
    );
    const completedJobs = allJobs.filter(
      (j) => j.assignedRiderId === riderId && j.dispatchStatus === 'delivered'
    );
    const poolJobs = allJobs.filter((j) => {
      if (j.assignedRiderId || j.dispatchStatus === 'delivered') return false;
      if (!currentRider) return true;
      return riderMatchesRoute(currentRider, j.pickupCity, j.pickupState, j.dropoffCity, j.dropoffState);
    });

    const totalEarnings = completedJobs.reduce((sum, j) => sum + Number(j.riderEarning || 0), 0);
    const activePotentialEarnings = myActiveJobs.reduce((sum, j) => sum + Number(j.riderEarning || 0), 0);

    return NextResponse.json(
      {
        success: true,
        rider: currentRider ? { ...currentRider, accessCode: undefined } : null,
        config,
        myActiveJobs,
        poolJobs,
        completedJobs,
        stats: {
          activeCount: myActiveJobs.length,
          poolCount: poolJobs.length,
          completedCount: completedJobs.length,
          totalEarnings,
          activePotentialEarnings,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    console.error('[Dispatch Jobs GET] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load dispatch jobs' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const {
      orderId,
      orderNumber,
      vendorKey,
      riderId,
      action,
      checkpointNote,
      deliveryProofUrl,
      waybillNumber,
      interstatePartner,
      lat,
      lng,
    } = body || {};

    if (!action || (!orderId && !orderNumber)) {
      return NextResponse.json(
        { success: false, error: 'Missing orderId/orderNumber or dispatch action.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const adminClient = createAdminClient();
    let orderRes = orderId
      ? await adminClient.from('orders').select('*, order_items(*)').eq('id', orderId).maybeSingle()
      : await adminClient.from('orders').select('*, order_items(*)').eq('order_number', orderNumber).maybeSingle();

    if (!orderRes.data && orderNumber) {
      orderRes = await adminClient.from('orders').select('*, order_items(*)').eq('order_number', orderNumber).maybeSingle();
    }

    const existingOrder = orderRes.data;
    if (!existingOrder) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404, headers: NO_STORE_HEADERS });
    }

    const measurements = existingOrder.customer_measurements || {};
    const vendorPackages: Record<string, any> = { ...(measurements.vendorPackages || {}) };
    const matchedKey =
      (vendorKey && vendorPackages[vendorKey] ? vendorKey : null) ||
      Object.keys(vendorPackages).find((k) => k.toLowerCase() === String(vendorKey || '').toLowerCase()) ||
      Object.keys(vendorPackages)[0] ||
      'primary';

    const prevPkg = vendorPackages[matchedKey] || { vendorId: matchedKey, trackingStage: 1, status: 'escrow_secured' };
    const nowIso = new Date().toISOString();

    let riderRecord: DispatchRider | null = null;
    const effectiveRiderId = riderId || prevPkg.assignedRiderId || '';
    if (effectiveRiderId) {
      const found = await findDispatchRiderById(effectiveRiderId);
      riderRecord = found?.rider || null;
    }

    // Lookup vendor pickup metadata for notifications
    const { data: vRow } = await adminClient
      .from('vendors')
      .select('id, brand_name, phone, location, bio')
      .eq('id', prevPkg.vendorId || matchedKey)
      .maybeSingle();

    let vBio: any = {};
    if (vRow?.bio && String(vRow.bio).trim().startsWith('{')) {
      try { vBio = JSON.parse(vRow.bio); } catch {}
    }
    const vendorName = prevPkg.vendorName || vRow?.brand_name || matchedKey;
    const pickupAddress = [vBio.pickupAddress || vBio.address || vRow?.location, vBio.city || prevPkg.vendorCity, vBio.state || prevPkg.vendorState]
      .filter(Boolean)
      .join(', ') || 'Vendor Studio';
    const vendorPhone = vRow?.phone || vBio.whatsapp || '';
    const portalUrl = `${getBaseUrl()}/dispatch-portal`;

    const nextPkg = { ...prevPkg, lastUpdated: nowIso };
    let nextMasterStatus = existingOrder.status;
    let responseMsg = 'Dispatch job updated.';
    let whatsappSlipUrl = '';
    let partnerWhatsappUrl = '';
    let handoffUrl = '';
    const notifyTasks: Promise<any>[] = [];

    if (action === 'assign_rider') {
      if (!riderRecord) {
        return NextResponse.json({ success: false, error: 'Selected dispatch rider not found.' }, { status: 404, headers: NO_STORE_HEADERS });
      }
      nextPkg.assignedRiderId = riderRecord.id;
      nextPkg.driverName = riderRecord.fullName;
      nextPkg.driverPhone = riderRecord.phone;
      nextPkg.riderVehicle = riderRecord.vehicleType;
      nextPkg.courierName = riderRecord.companyName || `ÌRÍSÍ Dispatch · ${riderRecord.fullName}`;
      nextPkg.dispatchStatus = 'assigned';
      nextPkg.dispatchAssignedAt = nowIso;
      responseMsg = `Assigned to ${riderRecord.fullName}. Email & SMS dispatch alerts sent!`;

      const feeNgn = Number(prevPkg.shippingFee || existingOrder.shipping_fee || 1500);
      whatsappSlipUrl = buildRiderWhatsAppSlipUrl({
        riderPhone: riderRecord.whatsapp || riderRecord.phone,
        orderNumber: existingOrder.order_number,
        vendorName,
        pickupAddress,
        vendorPhone,
        customerName: existingOrder.customer_name || 'Shopper',
        dropoffAddress: existingOrder.delivery_address || existingOrder.delivery_city || '',
        customerPhone: existingOrder.customer_phone,
        deliveryFee: feeNgn,
        portalUrl,
      });

      // Notify Rider via Email + SMS
      if (riderRecord.email && riderRecord.email.includes('@')) {
        const html = buildIrisiEmailShell({
          title: 'New Dispatch Run Assigned',
          eyebrow: 'NEW DISPATCH ASSIGNMENT',
          preheader: `New pickup from ${vendorName} -> ${existingOrder.delivery_city || 'Drop-off'}`,
          badge: 'Action Needed · Accept Run',
          badgeTone: 'gold',
          headline: `New Dispatch Run · ${existingOrder.order_number}`,
          bodyHtml: `
            <p class="irisi-text" style="color:#3F3F46; font-size:14px; line-height:1.68; margin:0 0 16px;">
              Hi <strong>${riderRecord.fullName}</strong>, a new verified pickup has been assigned to you on <strong>ÌRÍSÍ Dispatch</strong>. Open your portal to accept and update live progress.
            </p>
            ${buildDetailPanel([
              { label: 'Order Reference', value: existingOrder.order_number },
              { label: 'Pickup Brand', value: `${vendorName} (${vendorPhone || 'See portal'})` },
              { label: 'Pickup Address', value: pickupAddress },
              { label: 'Shopper Drop-Off', value: `${existingOrder.customer_name} · ${existingOrder.delivery_address || existingOrder.delivery_city}` },
              { label: 'Buyer Phone', value: existingOrder.customer_phone || 'See portal' },
              { label: 'Delivery Fee', value: `₦${feeNgn.toLocaleString()}` },
            ])}
          `,
          ctaLabel: 'Open Dispatch Portal',
          ctaUrl: portalUrl,
          ctaStyle: 'obsidian',
        });
        notifyTasks.push(
          sendLuxuryEmail(
            riderRecord.email,
            `ÌRÍSÍ Dispatch — New Pickup Assigned (${existingOrder.order_number})`,
            html
          ).catch(() => {})
        );
      }

      if (riderRecord.phone) {
        notifyTasks.push(
          sendTransactionalSms({
            to: riderRecord.phone,
            channel: 'dnd',
            message: `IRISI DISPATCH: New pickup #${existingOrder.order_number} from ${vendorName} (${prevPkg.vendorCity || 'Hub'}) -> ${existingOrder.delivery_city || 'Dropoff'}. Accept now: ${portalUrl}`,
          }).catch(() => {})
        );
      }
    } else if (action === 'accept') {
      if (!riderRecord) {
        return NextResponse.json({ success: false, error: 'Rider session required to accept job.' }, { status: 400, headers: NO_STORE_HEADERS });
      }
      nextPkg.assignedRiderId = riderRecord.id;
      nextPkg.driverName = riderRecord.fullName;
      nextPkg.driverPhone = riderRecord.phone;
      nextPkg.riderVehicle = riderRecord.vehicleType;
      nextPkg.courierName = riderRecord.companyName || `ÌRÍSÍ Dispatch · ${riderRecord.fullName}`;
      nextPkg.dispatchStatus = 'accepted';
      nextPkg.dispatchAcceptedAt = nowIso;
      if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
        nextPkg.riderLocation = {
          lat: Number(Number(lat).toFixed(6)),
          lng: Number(Number(lng).toFixed(6)),
          updatedAt: nowIso,
        };
      } else if (riderRecord.lastLocation) {
        nextPkg.riderLocation = riderRecord.lastLocation;
      }
      nextPkg.checkpointNote = checkpointNote || `${riderRecord.fullName} accepted dispatch and is heading to ${vendorName} for pickup.`;
      responseMsg = `Run accepted! Head to ${vendorName} for pickup.`;

      // Notify vendor in-app so they can watch the rider coming for pickup on their live map
      if (prevPkg.vendorId) {
        notifyTasks.push(
          Promise.resolve(
            adminClient.from('notifications').insert({
              vendor_id: prevPkg.vendorId,
              title: `Rider Heading to Your Store · ${existingOrder.order_number}`,
              message: `${riderRecord.fullName} (${riderRecord.phone}) accepted order ${existingOrder.order_number} and is on the way to your location for pickup. Track them live in Store Orders.`,
              type: 'order_update',
              read: false,
              action_url: '/vendor-portal/orders',
            })
          ).catch(() => {})
        );
      }
    } else if (action === 'picked_up') {
      const autoWaybill = waybillNumber || prevPkg.waybillNumber || `IR-DSP-${Math.floor(100000 + Math.random() * 900000)}`;
      nextPkg.dispatchStatus = 'picked_up';
      nextPkg.trackingStage = 3;
      nextPkg.status = 'dispatched';
      nextPkg.pickupStatus = 'in_transit';
      nextPkg.pickedUpAt = nowIso;
      nextPkg.waybillNumber = autoWaybill;
      nextPkg.trackingNumber = autoWaybill;
      if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
        nextPkg.riderLocation = {
          lat: Number(Number(lat).toFixed(6)),
          lng: Number(Number(lng).toFixed(6)),
          updatedAt: nowIso,
        };
      } else if (riderRecord?.lastLocation) {
        nextPkg.riderLocation = riderRecord.lastLocation;
      }
      if (riderRecord) {
        nextPkg.assignedRiderId = riderRecord.id;
        nextPkg.driverName = riderRecord.fullName;
        nextPkg.driverPhone = riderRecord.phone;
        nextPkg.primaryRiderName = riderRecord.fullName;
        nextPkg.primaryRiderPhone = riderRecord.phone;
        nextPkg.riderVehicle = riderRecord.vehicleType;
        nextPkg.courierName = riderRecord.companyName || `ÌRÍSÍ Dispatch · ${riderRecord.fullName}`;
      }
      nextPkg.checkpointNote = checkpointNote || `Parcel collected from ${vendorName} — rider en route to delivery destination.`;
      responseMsg = `Pickup confirmed! Buyer has been notified that their order is on the way.`;

      await adminClient
        .from('order_items')
        .update({ status: 'dispatched' })
        .eq('order_id', existingOrder.id)
        .ilike('vendor_id', `%${prevPkg.vendorId || matchedKey}%`);

      if (existingOrder.customer_phone) {
        notifyTasks.push(
          sendBuyerOrderDispatchedSms({
            phone: existingOrder.customer_phone,
            customerName: existingOrder.customer_name || 'Shopper',
            orderNumber: existingOrder.order_number,
            waybillInfo: `Rider ${nextPkg.driverName || 'Dispatch'} · ${autoWaybill}`,
          }).catch(() => {})
        );
      }

      if (existingOrder.customer_email && existingOrder.customer_email.includes('@')) {
        notifyTasks.push(
          sendDispatchNotificationEmail({
            orderNumber: existingOrder.order_number,
            customerName: existingOrder.customer_name,
            customerEmail: existingOrder.customer_email,
            deliveryAddress: existingOrder.delivery_address,
            items: existingOrder.order_items || measurements.items || [],
            totalAmount: Number(existingOrder.total_amount || 0),
            shippingFee: Number(existingOrder.shipping_fee || 0),
            driverPhone: nextPkg.driverPhone || '',
            waybillNumber: autoWaybill,
            vendorName,
          }).catch(() => {})
        );
      }

      // Notify vendor in-app
      if (prevPkg.vendorId) {
        notifyTasks.push(
          Promise.resolve(
            adminClient.from('notifications').insert({
              vendor_id: prevPkg.vendorId,
              title: `Rider Picked Up Order ${existingOrder.order_number}`,
              message: `${nextPkg.driverName || 'Dispatch rider'} collected order ${existingOrder.order_number} (Waybill: ${autoWaybill}) and is now en route to the buyer.`,
              type: 'order_update',
              read: false,
              action_url: '/vendor-portal/orders',
            })
          ).catch(() => {})
        );
      }
    } else if (action === 'in_transit') {
      nextPkg.dispatchStatus = 'in_transit';
      nextPkg.trackingStage = Math.max(3, Number(prevPkg.trackingStage || 3));
      nextPkg.status = 'dispatched';
      if (checkpointNote) {
        nextPkg.checkpointNote = String(checkpointNote).trim();
      }
      responseMsg = 'Live transit checkpoint updated for shopper tracking.';
    } else if (action === 'update_gps') {
      const numLat = Number(lat);
      const numLng = Number(lng);
      if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) {
        return NextResponse.json(
          { success: false, error: 'Valid GPS coordinates (lat, lng) are required.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      nextPkg.riderLocation = {
        lat: Number(numLat.toFixed(6)),
        lng: Number(numLng.toFixed(6)),
        updatedAt: nowIso,
      };
      responseMsg = 'Live GPS location synced.';
    } else if (action === 'add_interstate_partner') {
      const currentDispatchStatus = normalizeDispatchStatus(prevPkg);
      if (currentDispatchStatus !== 'picked_up' && currentDispatchStatus !== 'in_transit') {
        return NextResponse.json(
          {
            success: false,
            error:
              'You must accept this delivery and pick up the package from the brand first before handing it off to an interstate partner.',
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      if (prevPkg.assignedRiderId && riderId && prevPkg.assignedRiderId !== riderId) {
        return NextResponse.json(
          {
            success: false,
            error: 'Only the assigned dispatch rider holding this package can hand it off to an interstate partner.',
          },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      const partnerName = String(interstatePartner?.partnerName || '').trim();
      const partnerPhone = String(interstatePartner?.partnerPhone || '').trim();
      const parkOrCourier = String(interstatePartner?.parkOrCourier || '').trim();
      const partnerWaybill = String(interstatePartner?.waybillCode || waybillNumber || prevPkg.waybillNumber || '').trim();
      const vehiclePlate = String(interstatePartner?.vehiclePlate || '').trim();

      if (!partnerName || !partnerPhone) {
        return NextResponse.json(
          { success: false, error: 'Enter the interstate partner name and phone number.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const handoffToken = prevPkg.interstatePartner?.handoffToken || crypto.randomBytes(12).toString('hex');
      const finalWaybill = partnerWaybill || prevPkg.waybillNumber || `IR-INT-${Math.floor(10000 + Math.random() * 90000)}`;
      const baseUrl = getBaseUrl();
      handoffUrl = `${baseUrl}/dispatch-portal/handoff/${handoffToken}`;

      const primaryRiderName = riderRecord?.fullName || prevPkg.primaryRiderName || prevPkg.driverName || 'ÌRÍSÍ Dispatch Rider';
      const primaryRiderPhone = riderRecord?.phone || prevPkg.primaryRiderPhone || prevPkg.driverPhone || '';

      const partnerWaText = [
        `ÌRÍSÍ INTERSTATE HANDOFF · ${existingOrder.order_number}`,
        `Handed over by: ${primaryRiderName}${primaryRiderPhone ? ` (${primaryRiderPhone})` : ''}`,
        `Waybill: ${finalWaybill}${parkOrCourier ? ` · ${parkOrCourier}` : ''}`,
        ``,
        `DELIVER TO:`,
        `${existingOrder.customer_name || 'Shopper'} (${existingOrder.customer_phone || 'See link'})`,
        `${existingOrder.delivery_address || existingOrder.delivery_city || ''}`,
        ``,
        `Open live map, directions & mark delivered (no login needed):`,
        handoffUrl,
      ].join('\n');

      partnerWhatsappUrl = `https://wa.me/${normalizePhoneDigits(partnerPhone)}?text=${encodeURIComponent(partnerWaText)}`;

      nextPkg.primaryRiderName = primaryRiderName;
      nextPkg.primaryRiderPhone = primaryRiderPhone;
      nextPkg.interstatePartner = {
        partnerName,
        partnerPhone,
        parkOrCourier: parkOrCourier || 'Interstate Partner Linehaul',
        waybillCode: finalWaybill,
        vehiclePlate,
        handedOffAt: nowIso,
        handoffToken,
        handoffUrl,
        partnerWhatsappUrl,
        partnerStatus: 'handed_off',
      };
      nextPkg.dispatchStatus = 'in_transit';
      nextPkg.trackingStage = 3;
      nextPkg.status = 'dispatched';
      nextPkg.waybillNumber = finalWaybill;
      nextPkg.driverName = `${partnerName} (Interstate Partner)`;
      nextPkg.driverPhone = partnerPhone;
      nextPkg.checkpointNote = `Handed off by ${primaryRiderName} to interstate partner ${partnerName}${parkOrCourier ? ` (${parkOrCourier})` : ''}.`;
      responseMsg = `Handoff confirmed! SMS sent to ${partnerName} with their zero-login delivery link, and shopper tracking updated.`;

      // Persist fast token lookup record in notifications table (zero SQL migration needed)
      notifyTasks.push(
        Promise.resolve(
          adminClient.from('notifications').insert({
            title: `HANDOFF:${handoffToken}`,
            message: JSON.stringify({
              token: handoffToken,
              orderId: existingOrder.id,
              orderNumber: existingOrder.order_number,
              vendorKey: matchedKey,
              vendorId: prevPkg.vendorId || matchedKey,
              vendorName,
              pickupAddress,
              pickupCity: prevPkg.vendorCity || vBio.city || 'Ijebu-Ode',
              pickupState: prevPkg.vendorState || vBio.state || 'Ogun',
              partnerName,
              partnerPhone,
              primaryRiderName,
              primaryRiderPhone,
              createdAt: nowIso,
            }),
            type: 'dispatch_handoff_link',
            read: false,
            action_url: `/dispatch-portal/handoff/${handoffToken}`,
          })
        ).catch(() => {})
      );

      // 1. Immediately SMS the Interstate Partner with buyer summary + magic zero-login link!
      notifyTasks.push(
        sendTransactionalSms({
          to: partnerPhone,
          channel: 'dnd',
          message: `IRISI HANDOFF: ${primaryRiderName} handed you order ${existingOrder.order_number} for ${existingOrder.customer_name || 'Shopper'} (${existingOrder.delivery_city || 'Dropoff'}). Open map, buyer phone & mark delivered (no login): ${handoffUrl}`,
        }).catch(() => {})
      );

      // 2. Also SMS the Shopper so they know who currently holds their parcel
      if (existingOrder.customer_phone) {
        notifyTasks.push(
          sendBuyerOrderDispatchedSms({
            phone: existingOrder.customer_phone,
            customerName: existingOrder.customer_name || 'Shopper',
            orderNumber: existingOrder.order_number,
            waybillInfo: `Interstate Partner: ${partnerName} (${partnerPhone}) · ${finalWaybill}`,
          }).catch(() => {})
        );
      }
    } else if (action === 'delivered') {
      nextPkg.dispatchStatus = 'delivered';
      nextPkg.trackingStage = 4;
      nextPkg.status = 'delivered';
      nextPkg.pickupStatus = 'delivered';
      nextPkg.deliveredAt = prevPkg.deliveredAt || nowIso;
      // Start the 48-hour buyer inspection window (auto-release engine picks up after 48h!)
      nextPkg.escrowStatus = prevPkg.escrowStatus === 'released' ? 'released' : 'inspection_48h';
      if (deliveryProofUrl && typeof deliveryProofUrl === 'string' && deliveryProofUrl.startsWith('http')) {
        nextPkg.deliveryProofUrl = deliveryProofUrl;
      }
      nextPkg.checkpointNote = checkpointNote || `Delivered by ${nextPkg.driverName || 'ÌRÍSÍ Dispatch'}. Buyer 48h inspection window started.`;
      responseMsg = 'Delivery completed! Buyer notified & 48h escrow inspection clock started.';

      await adminClient
        .from('order_items')
        .update({ status: 'delivered' })
        .eq('order_id', existingOrder.id)
        .ilike('vendor_id', `%${prevPkg.vendorId || matchedKey}%`);

      if (existingOrder.customer_phone) {
        notifyTasks.push(
          sendBuyerOrderDeliveredSms({
            phone: existingOrder.customer_phone,
            customerName: existingOrder.customer_name || 'Shopper',
            orderNumber: existingOrder.order_number,
          }).catch(() => {})
        );
      }

      if (existingOrder.customer_email && existingOrder.customer_email.includes('@')) {
        notifyTasks.push(
          sendOrderDeliveredCustomerEmail({
            orderNumber: existingOrder.order_number,
            customerName: existingOrder.customer_name,
            customerEmail: existingOrder.customer_email,
            deliveryAddress: existingOrder.delivery_address,
            items: existingOrder.order_items || measurements.items || [],
            totalAmount: Number(existingOrder.total_amount || 0),
            shippingFee: Number(existingOrder.shipping_fee || 0),
            vendorName,
          }).catch(() => {})
        );

        notifyTasks.push(
          Promise.resolve(
            adminClient.from('notifications').insert({
              title: `ORDER_ALERT:${existingOrder.customer_email.toLowerCase().trim()}`,
              message: JSON.stringify({
                kind: 'order_delivered',
                customerEmail: existingOrder.customer_email.toLowerCase().trim(),
                orderNumber: existingOrder.order_number,
                vendorName,
                title: `Order ${existingOrder.order_number} Delivered`,
                message: `${nextPkg.driverName || 'Your rider'} delivered your package from ${vendorName}. Inspect within 48h & approve escrow release.`,
                createdAt: nowIso,
              }),
              type: 'shopper_order_alert',
              read: false,
              action_url: `/track-order?orderNumber=${encodeURIComponent(existingOrder.order_number)}`,
            })
          ).catch(() => {})
        );
      }

      if (prevPkg.vendorId) {
        notifyTasks.push(
          Promise.resolve(
            adminClient.from('notifications').insert({
              vendor_id: prevPkg.vendorId,
              title: `Delivered by Rider: Order ${existingOrder.order_number}`,
              message: `${nextPkg.driverName || 'Dispatch rider'} delivered order ${existingOrder.order_number}. The buyer's 48-hour inspection window is now active.`,
              type: 'order_update',
              read: false,
              action_url: '/vendor-portal/orders',
            })
          ).catch(() => {})
        );
      }
    } else {
      return NextResponse.json({ success: false, error: `Unknown dispatch action: ${action}` }, { status: 400, headers: NO_STORE_HEADERS });
    }

    vendorPackages[matchedKey] = nextPkg;

    // Recompute master order status cleanly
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
            trackingStage: nextPkg.trackingStage || measurements.trackingDetails?.trackingStage || 1,
            waybillNumber: nextPkg.waybillNumber || measurements.trackingDetails?.waybillNumber || '',
            driverPhone: nextPkg.driverPhone || measurements.trackingDetails?.driverPhone || '',
            driverName: nextPkg.driverName || measurements.trackingDetails?.driverName || '',
            lastUpdated: nowIso,
          },
        },
      })
      .eq('id', existingOrder.id);

    if (updateErr) {
      return NextResponse.json({ success: false, error: updateErr.message }, { status: 500, headers: NO_STORE_HEADERS });
    }

    if (notifyTasks.length > 0) {
      await Promise.allSettled(notifyTasks);
    }

    return NextResponse.json(
      {
        success: true,
        message: responseMsg,
        whatsappSlipUrl,
        partnerWhatsappUrl,
        handoffUrl,
        package: nextPkg,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    console.error('[Dispatch Jobs PATCH] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Dispatch update failed' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
