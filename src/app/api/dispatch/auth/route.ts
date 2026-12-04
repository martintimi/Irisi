import { NextResponse } from 'next/server';
import { normalizePhoneDigits } from '@/lib/config/dispatchConfig';
import { fetchAllDispatchRiders } from '@/lib/config/dispatchConfigServer';

export const dynamic = 'force-dynamic';
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const identifier = String(body?.identifier || '').trim();
    const accessCode = String(body?.accessCode || '').trim().toUpperCase();

    if (!identifier || !accessCode) {
      return NextResponse.json(
        { success: false, error: 'Enter your phone number (or email) and 6-character Access PIN.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const idLower = identifier.toLowerCase();
    const idDigits = normalizePhoneDigits(identifier);
    const allRiders = await fetchAllDispatchRiders();

    const matched = allRiders.find(({ rider }) => {
      const rEmail = (rider.email || '').toLowerCase().trim();
      const rPhoneDigits = normalizePhoneDigits(rider.phone);
      const rWaDigits = normalizePhoneDigits(rider.whatsapp);
      const idMatches =
        (rEmail && rEmail === idLower) ||
        (idDigits.length >= 7 && (rPhoneDigits.endsWith(idDigits.slice(-9)) || rWaDigits.endsWith(idDigits.slice(-9))));
      return idMatches && (rider.accessCode || '').toUpperCase().trim() === accessCode;
    });

    if (!matched) {
      return NextResponse.json(
        { success: false, error: 'Invalid phone/email or Access PIN. Contact ÌRÍSÍ Dispatch HQ if you need a reset.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    if (matched.rider.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'Your dispatch rider account is currently paused. Please contact ÌRÍSÍ Admin.' },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const { accessCode: _omit, ...safeRider } = matched.rider;
    return NextResponse.json(
      {
        success: true,
        rider: safeRider,
        message: `Welcome back, ${safeRider.fullName}!`,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Login failed' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
