import { NextResponse } from 'next/server';
import {
  fetchLiveDispatchConfig,
  saveLiveDispatchConfig,
} from '@/lib/config/dispatchConfigServer';

export const dynamic = 'force-dynamic';
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

export async function GET() {
  try {
    const config = await fetchLiveDispatchConfig();
    return NextResponse.json({ success: true, config }, { headers: NO_STORE_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Could not load dispatch zone rates' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const config = await saveLiveDispatchConfig({
      usePlatformZoneRates:
        typeof body?.usePlatformZoneRates === 'boolean' ? body.usePlatformZoneRates : undefined,
      sameCityFee: body?.sameCityFee !== undefined ? Number(body.sameCityFee) : undefined,
      sameStateFee: body?.sameStateFee !== undefined ? Number(body.sameStateFee) : undefined,
      nearbyRegionFee: body?.nearbyRegionFee !== undefined ? Number(body.nearbyRegionFee) : undefined,
      interstateFee: body?.interstateFee !== undefined ? Number(body.interstateFee) : undefined,
      extraKgFee: body?.extraKgFee !== undefined ? Number(body.extraKgFee) : undefined,
      riderPayoutSharePercent:
        body?.riderPayoutSharePercent !== undefined ? Number(body.riderPayoutSharePercent) : undefined,
      autoAssignEnabled:
        typeof body?.autoAssignEnabled === 'boolean' ? body.autoAssignEnabled : undefined,
      primaryHubCity: body?.primaryHubCity !== undefined ? String(body.primaryHubCity) : undefined,
      primaryHubState: body?.primaryHubState !== undefined ? String(body.primaryHubState) : undefined,
    });

    return NextResponse.json(
      {
        success: true,
        message: `Dispatch zone rates saved! Same-City ₦${config.sameCityFee.toLocaleString()} · State ₦${config.sameStateFee.toLocaleString()} · Regional ₦${config.nearbyRegionFee.toLocaleString()} · Interstate ₦${config.interstateFee.toLocaleString()}`,
        config,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save dispatch zone rates' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
