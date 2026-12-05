import { NextResponse } from 'next/server';
import {
  DispatchRider,
  generateRiderAccessCode,
  normalizePhoneDigits,
  RiderVehicleType,
} from '@/lib/config/dispatchConfig';
import {
  deleteDispatchRiderById,
  fetchAllDispatchRiders,
  findDispatchRiderById,
  upsertDispatchRider,
} from '@/lib/config/dispatchConfigServer';
import { sendLuxuryEmail } from '@/lib/services/vendorNotificationService';
import { buildIrisiEmailShell, buildDetailPanel } from '@/lib/services/emailTheme';
import { sendTransactionalSms } from '@/lib/services/smsService';
import { getBaseUrl } from '@/lib/utils/url';

export const dynamic = 'force-dynamic';
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeAccess = searchParams.get('admin') === '1';
    const entries = await fetchAllDispatchRiders();

    const riders = entries.map(({ rider }) => {
      if (includeAccess) return rider;
      const { accessCode: _hidden, ...safe } = rider;
      return safe;
    });

    return NextResponse.json({ success: true, riders }, { headers: NO_STORE_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, riders: [], error: err?.message || 'Could not load riders' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName = String(body?.fullName || '').trim();
    const phone = String(body?.phone || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();

    if (!fullName || !phone) {
      return NextResponse.json(
        { success: false, error: 'Rider full name and phone number are required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const baseCity = String(body?.baseCity || 'Ijebu-Ode').trim();
    const baseState = String(body?.baseState || 'Ogun').trim();
    const handlesInterstate = Boolean(body?.handlesInterstate);

    const rawZones = Array.isArray(body?.coverageZones)
      ? body.coverageZones
      : typeof body?.coverageZones === 'string'
      ? body.coverageZones.split(',')
      : [baseCity, baseState];
    const coverageZones = Array.from(
      new Set<string>(
        [
          ...rawZones.map((z: any) => String(z || '').trim()).filter(Boolean),
          baseCity,
          baseState,
          ...(handlesInterstate ? ['Interstate'] : []),
        ].filter(Boolean)
      )
    );

    const vehicleType: RiderVehicleType = ['motorbike', 'bicycle', 'car', 'van', 'interstate_partner'].includes(
      body?.vehicleType
    )
      ? body.vehicleType
      : 'motorbike';

    const accessCode = String(body?.accessCode || '').trim().toUpperCase() || generateRiderAccessCode();
    const slug = fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'rider';
    const id = `rider-${slug}-${Date.now().toString(36).slice(-4)}`;

    const newRider: DispatchRider = {
      id,
      fullName,
      companyName: String(body?.companyName || '').trim() || undefined,
      phone,
      whatsapp: String(body?.whatsapp || phone).trim(),
      email,
      accessCode,
      vehicleType,
      plateNumber: String(body?.plateNumber || '').trim() || undefined,
      baseCity,
      baseState,
      coverageZones,
      handlesInterstate,
      bankName: String(body?.bankName || '').trim() || undefined,
      accountNumber: String(body?.accountNumber || '').trim() || undefined,
      accountName: String(body?.accountName || '').trim() || undefined,
      status: 'active',
      isOnline: true,
      createdAt: new Date().toISOString(),
    };

    const saved = await upsertDispatchRider(newRider);
    const portalUrl = `${getBaseUrl()}/dispatch-portal`;

    // Send Welcome Credentials via Email & SMS (non-blocking fail-safe)
    const notifyTasks: Promise<any>[] = [];
    if (saved.email && saved.email.includes('@')) {
      const bodyHtml = `
        <p class="irisi-text" style="color:#3F3F46; font-size:14.5px; line-height:1.68; margin:0 0 18px;">
          Hello <strong>${saved.fullName}</strong>,<br><br>
          Welcome to the <strong>ÌRÍSÍ Dispatch Fleet</strong>! Your dedicated Dispatch Rider Portal is now live. Log in anytime to accept pickups, view brand &amp; shopper addresses, update delivery progress, and track your payouts.
        </p>
        ${buildDetailPanel([
          { label: 'Dispatch Portal', value: portalUrl },
          { label: 'Login Phone / Email', value: `${saved.phone}${saved.email ? ` or ${saved.email}` : ''}` },
          { label: 'Your Access PIN', value: saved.accessCode },
          { label: 'Coverage Hub', value: `${saved.baseCity}, ${saved.baseState}${saved.handlesInterstate ? ' + Interstate Network' : ''}` },
        ])}
      `;
      const html = buildIrisiEmailShell({
        title: 'Dispatch Portal Access',
        eyebrow: 'ÌRÍSÍ LOGISTICS FLEET',
        preheader: `Welcome to ÌRÍSÍ Dispatch — your Access PIN is ${saved.accessCode}.`,
        badge: 'Rider Account Activated',
        badgeTone: 'gold',
        headline: 'Your Dispatch Portal Is Ready',
        bodyHtml,
        ctaLabel: 'Open Dispatch Portal',
        ctaUrl: portalUrl,
        ctaStyle: 'obsidian',
      });
      notifyTasks.push(
        sendLuxuryEmail(saved.email, `ÌRÍSÍ Dispatch — Your Rider Portal Login (${saved.accessCode})`, html).catch(() => {})
      );
    }

    if (saved.phone) {
      notifyTasks.push(
        sendTransactionalSms({
          to: saved.phone,
          channel: 'dnd',
          message: `Welcome to IRISI Dispatch, ${saved.fullName}! Open ${portalUrl} and log in with phone ${saved.phone} & PIN: ${saved.accessCode}`,
        }).catch(() => {})
      );
    }

    if (notifyTasks.length > 0) {
      await Promise.allSettled(notifyTasks);
    }

    const waPhone = normalizePhoneDigits(saved.whatsapp || saved.phone);
    const whatsappWelcomeUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(
      `Welcome to ÌRÍSÍ Dispatch, ${saved.fullName}!\n\nYour Dispatch Rider Portal is live:\n${portalUrl}\n\nLogin with:\nPhone: ${saved.phone}\nAccess PIN: ${saved.accessCode}\n\nFlip yourself ONLINE inside the portal to receive instant pickup runs & earnings!`
    )}`;

    return NextResponse.json(
      {
        success: true,
        message: `${saved.fullName} onboarded to ÌRÍSÍ Dispatch! Access PIN: ${saved.accessCode}`,
        rider: saved,
        whatsappWelcomeUrl,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to onboard dispatch rider' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const riderId = String(body?.id || body?.riderId || '').trim();
    if (!riderId) {
      return NextResponse.json(
        { success: false, error: 'Missing rider id' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const found = await findDispatchRiderById(riderId);
    if (!found) {
      return NextResponse.json(
        { success: false, error: 'Dispatch rider not found' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const updated: DispatchRider = {
      ...found.rider,
      ...(body.fullName !== undefined ? { fullName: String(body.fullName).trim() } : {}),
      ...(body.companyName !== undefined ? { companyName: String(body.companyName).trim() || undefined } : {}),
      ...(body.phone !== undefined ? { phone: String(body.phone).trim() } : {}),
      ...(body.whatsapp !== undefined ? { whatsapp: String(body.whatsapp).trim() } : {}),
      ...(body.email !== undefined ? { email: String(body.email).trim().toLowerCase() } : {}),
      ...(body.vehicleType !== undefined ? { vehicleType: body.vehicleType } : {}),
      ...(body.plateNumber !== undefined ? { plateNumber: String(body.plateNumber).trim() || undefined } : {}),
      ...(body.baseCity !== undefined ? { baseCity: String(body.baseCity).trim() } : {}),
      ...(body.baseState !== undefined ? { baseState: String(body.baseState).trim() } : {}),
      ...(Array.isArray(body.coverageZones) ? { coverageZones: body.coverageZones } : {}),
      ...(typeof body.handlesInterstate === 'boolean' ? { handlesInterstate: body.handlesInterstate } : {}),
      ...(body.bankName !== undefined ? { bankName: String(body.bankName).trim() || undefined } : {}),
      ...(body.accountNumber !== undefined ? { accountNumber: String(body.accountNumber).trim() || undefined } : {}),
      ...(body.accountName !== undefined ? { accountName: String(body.accountName).trim() || undefined } : {}),
      ...(body.status === 'active' || body.status === 'paused' ? { status: body.status } : {}),
      ...(typeof body.isOnline === 'boolean' ? { isOnline: body.isOnline } : {}),
      ...(body.lastLocation &&
      Number.isFinite(Number(body.lastLocation.lat)) &&
      Number.isFinite(Number(body.lastLocation.lng))
        ? {
            lastLocation: {
              lat: Number(Number(body.lastLocation.lat).toFixed(6)),
              lng: Number(Number(body.lastLocation.lng).toFixed(6)),
              updatedAt: new Date().toISOString(),
            },
          }
        : {}),
      ...(body.regenerateCode ? { accessCode: generateRiderAccessCode() } : {}),
    };

    const saved = await upsertDispatchRider(updated);
    return NextResponse.json(
      { success: true, rider: saved, message: 'Dispatch rider updated.' },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update rider' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const riderId = String(searchParams.get('id') || '').trim();
    if (!riderId) {
      return NextResponse.json(
        { success: false, error: 'Missing rider id' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const removed = await deleteDispatchRiderById(riderId);
    if (!removed) {
      return NextResponse.json(
        { success: false, error: 'Rider not found' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: true, message: 'Dispatch rider removed.' },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete rider' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
