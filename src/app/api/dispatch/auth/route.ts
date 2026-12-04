import { NextResponse } from 'next/server';
import {
  DispatchRider,
  generateRiderAccessCode,
  normalizePhoneDigits,
  RiderVehicleType,
} from '@/lib/config/dispatchConfig';
import {
  fetchAllDispatchRiders,
  upsertDispatchRider,
} from '@/lib/config/dispatchConfigServer';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mode = body?.mode === 'register' ? 'register' : 'login';
    const allRiders = await fetchAllDispatchRiders();

    // =========================================================================
    // MODE 1: RIDER SELF-REGISTRATION (Create Rider Account right on /dispatch-portal)
    // =========================================================================
    if (mode === 'register') {
      const fullName = String(body?.fullName || '').trim();
      const phone = String(body?.phone || '').trim();
      const email = String(body?.email || '').trim().toLowerCase();
      const password = String(body?.password || '').trim();
      const baseCity = String(body?.baseCity || 'Ijebu-Ode').trim();
      const baseState = String(body?.baseState || 'Ogun').trim();
      const companyName = String(body?.companyName || '').trim();
      const plateNumber = String(body?.plateNumber || '').trim();
      const handlesInterstate = Boolean(body?.handlesInterstate);
      const vehicleType: RiderVehicleType = ['motorbike', 'bicycle', 'car', 'van', 'interstate_partner'].includes(
        body?.vehicleType
      )
        ? body.vehicleType
        : 'motorbike';

      if (!fullName || !phone || password.length < 4) {
        return NextResponse.json(
          { success: false, error: 'Enter your full name, phone number, and a password (at least 4 characters).' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const phoneDigits = normalizePhoneDigits(phone);
      const duplicate = allRiders.find(({ rider }) => {
        const rPhone = normalizePhoneDigits(rider.phone);
        const rEmail = (rider.email || '').toLowerCase().trim();
        return (
          (phoneDigits.length >= 7 && rPhone.endsWith(phoneDigits.slice(-9))) ||
          (email && rEmail && rEmail === email)
        );
      });

      if (duplicate) {
        return NextResponse.json(
          { success: false, error: 'A rider account with this phone or email already exists. Switch to Sign In.' },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      }

      const slug = fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'rider';
      const id = `rider-${slug}-${Date.now().toString(36).slice(-4)}`;
      const coverageZones = Array.from(
        new Set<string>([baseCity, baseState, ...(handlesInterstate ? ['Interstate'] : [])].filter(Boolean))
      );

      const newRider: DispatchRider = {
        id,
        fullName,
        companyName: companyName || undefined,
        phone,
        whatsapp: phone,
        email,
        accessCode: password || generateRiderAccessCode(),
        vehicleType,
        plateNumber: plateNumber || undefined,
        baseCity,
        baseState,
        coverageZones,
        handlesInterstate,
        status: 'active',
        isOnline: true,
        createdAt: new Date().toISOString(),
      };

      const saved = await upsertDispatchRider(newRider);

      // Alert Admin in-app so founder sees new rider registrations immediately
      try {
        const adminClient = createAdminClient();
        await adminClient.from('notifications').insert({
          title: `NEW_DISPATCH_RIDER:${saved.fullName}`,
          message: `${saved.fullName} (${saved.phone}) registered as a Dispatch Rider covering ${saved.baseCity}, ${saved.baseState}${saved.handlesInterstate ? ' + Interstate' : ''}.`,
          type: 'admin_alert',
          read: false,
          action_url: '/admin',
        });
      } catch {}

      const { accessCode: _omit, ...safeRider } = saved;
      return NextResponse.json(
        {
          success: true,
          rider: safeRider,
          message: `Account created! Welcome to ÌRÍSÍ Dispatch, ${safeRider.fullName}.`,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // =========================================================================
    // MODE 2: RIDER SIGN IN (Works with BOTH Rider Password & Admin-issued PIN)
    // =========================================================================
    const identifier = String(body?.identifier || '').trim();
    const secret = String(body?.password || body?.accessCode || '').trim();

    if (!identifier || !secret) {
      return NextResponse.json(
        { success: false, error: 'Enter your phone number (or email) and password / PIN.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const idLower = identifier.toLowerCase();
    const idDigits = normalizePhoneDigits(identifier);

    const matched = allRiders.find(({ rider }) => {
      const rEmail = (rider.email || '').toLowerCase().trim();
      const rPhoneDigits = normalizePhoneDigits(rider.phone);
      const rWaDigits = normalizePhoneDigits(rider.whatsapp);
      const idMatches =
        (rEmail && rEmail === idLower) ||
        (idDigits.length >= 7 && (rPhoneDigits.endsWith(idDigits.slice(-9)) || rWaDigits.endsWith(idDigits.slice(-9))));
      const savedSecret = String(rider.accessCode || '').trim();
      const secretMatches =
        savedSecret === secret || savedSecret.toUpperCase() === secret.toUpperCase();
      return idMatches && secretMatches;
    });

    if (!matched) {
      return NextResponse.json(
        { success: false, error: 'Incorrect phone/email or password. Need an account? Tap Create Rider Account.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    if (matched.rider.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'Your dispatch account is currently paused. Contact ÌRÍSÍ Admin.' },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const { accessCode: _omit, ...safeRider } = matched.rider;
    return NextResponse.json(
      {
        success: true,
        rider: safeRider,
        message: `Welcome back, ${safeRider.fullName}.`,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Authentication failed' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
