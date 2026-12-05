// Shared Flat Zone Delivery Pricing & Dispatch Rider Types for ÌRÍSÍ Logistics

export type RiderVehicleType = 'motorbike' | 'bicycle' | 'car' | 'van' | 'interstate_partner';

export type DispatchJobStatus =
  | 'unassigned'
  | 'assigned'
  | 'accepted'
  | 'picked_up'
  | 'in_transit'
  | 'delivered';

export interface DispatchZoneConfig {
  /** Use flat predictable platform zone rates at checkout so shoppers pay upfront immediately */
  usePlatformZoneRates: boolean;
  /** Same-city doorstep delivery fee (e.g. Ijebu-Ode -> Ijebu-Ode) */
  sameCityFee: number;
  /** Same-state doorstep delivery fee (e.g. Ijebu-Ode -> Abeokuta / Sagamu) */
  sameStateFee: number;
  /** Nearby regional doorstep fee (e.g. Ogun <-> Lagos / Ibadan / Southwest) */
  nearbyRegionFee: number;
  /** Nationwide interstate doorstep fee via partner courier network */
  interstateFee: number;
  /** Extra weight surcharge per kg above 2kg */
  extraKgFee: number;
  /** Percentage of delivery fee credited to the dispatch rider (0-100) */
  riderPayoutSharePercent: number;
  /** Automatically match & alert an active online rider when a new paid order arrives */
  autoAssignEnabled: boolean;
  /** Primary launch dispatch hub label */
  primaryHubCity: string;
  primaryHubState: string;
  updatedAt: string;
}

export const DEFAULT_DISPATCH_ZONE_CONFIG: DispatchZoneConfig = {
  usePlatformZoneRates: true,
  sameCityFee: 1500,
  sameStateFee: 2500,
  nearbyRegionFee: 3500,
  interstateFee: 5500,
  extraKgFee: 600,
  riderPayoutSharePercent: 85,
  autoAssignEnabled: true,
  primaryHubCity: 'Ijebu-Ode',
  primaryHubState: 'Ogun',
  updatedAt: new Date().toISOString(),
};

export interface DispatchRider {
  id: string;
  fullName: string;
  companyName?: string;
  phone: string;
  whatsapp?: string;
  email: string;
  accessCode: string;
  vehicleType: RiderVehicleType;
  plateNumber?: string;
  baseCity: string;
  baseState: string;
  coverageZones: string[];
  handlesInterstate: boolean;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  status: 'active' | 'paused';
  isOnline: boolean;
  lastLocation?: { lat: number; lng: number; updatedAt: string } | null;
  createdAt: string;
  updatedAt?: string;
}

export interface PublicDispatchRider extends Omit<DispatchRider, 'accessCode'> {
  accessCode?: string;
}

export function normalizeDispatchZoneConfig(
  raw?: Partial<DispatchZoneConfig> | null
): DispatchZoneConfig {
  const input = raw || {};
  const clamp = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  };

  return {
    usePlatformZoneRates:
      typeof input.usePlatformZoneRates === 'boolean'
        ? input.usePlatformZoneRates
        : DEFAULT_DISPATCH_ZONE_CONFIG.usePlatformZoneRates,
    sameCityFee: clamp(input.sameCityFee, DEFAULT_DISPATCH_ZONE_CONFIG.sameCityFee, 0, 100000),
    sameStateFee: clamp(input.sameStateFee, DEFAULT_DISPATCH_ZONE_CONFIG.sameStateFee, 0, 100000),
    nearbyRegionFee: clamp(input.nearbyRegionFee, DEFAULT_DISPATCH_ZONE_CONFIG.nearbyRegionFee, 0, 150000),
    interstateFee: clamp(input.interstateFee, DEFAULT_DISPATCH_ZONE_CONFIG.interstateFee, 0, 250000),
    extraKgFee: clamp(input.extraKgFee, DEFAULT_DISPATCH_ZONE_CONFIG.extraKgFee, 0, 25000),
    riderPayoutSharePercent: clamp(
      input.riderPayoutSharePercent,
      DEFAULT_DISPATCH_ZONE_CONFIG.riderPayoutSharePercent,
      10,
      100
    ),
    autoAssignEnabled:
      typeof input.autoAssignEnabled === 'boolean'
        ? input.autoAssignEnabled
        : DEFAULT_DISPATCH_ZONE_CONFIG.autoAssignEnabled,
    primaryHubCity: String(input.primaryHubCity || DEFAULT_DISPATCH_ZONE_CONFIG.primaryHubCity).trim(),
    primaryHubState: String(input.primaryHubState || DEFAULT_DISPATCH_ZONE_CONFIG.primaryHubState).trim(),
    updatedAt: input.updatedAt || new Date().toISOString(),
  };
}

export function generateRiderAccessCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function normalizePhoneDigits(phone?: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 11) return '234' + digits.slice(1);
  return digits;
}

export function buildRiderWhatsAppSlipUrl(params: {
  riderPhone: string;
  orderNumber: string;
  vendorName: string;
  pickupAddress: string;
  vendorPhone?: string;
  customerName: string;
  dropoffAddress: string;
  customerPhone?: string;
  deliveryFee: number;
  portalUrl?: string;
}): string {
  const phone = normalizePhoneDigits(params.riderPhone);
  const lines = [
    `*ÌRÍSÍ DISPATCH RUN — ${params.orderNumber}*`,
    ``,
    `*PICKUP (Brand):* ${params.vendorName}`,
    `Address: ${params.pickupAddress}`,
    ...(params.vendorPhone ? [`Brand Phone: ${params.vendorPhone}`] : []),
    ``,
    `*DROP-OFF (Shopper):* ${params.customerName}`,
    `Address: ${params.dropoffAddress}`,
    ...(params.customerPhone ? [`Buyer Phone: ${params.customerPhone}`] : []),
    ``,
    `*Delivery Fee:* NGN ${Math.round(params.deliveryFee || 0).toLocaleString()}`,
    `Update pickup & delivery status live here: ${params.portalUrl || 'https://irisimi.ng/dispatch-portal'}`,
  ];
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function riderMatchesRoute(
  rider: DispatchRider,
  originCity: string,
  originState: string,
  destCity: string,
  destState: string
): boolean {
  if (rider.status !== 'active') return false;
  const oCity = (originCity || '').toLowerCase();
  const oState = (originState || '').toLowerCase();
  const dCity = (destCity || '').toLowerCase();
  const dState = (destState || '').toLowerCase();

  const zones = (rider.coverageZones || []).map((z) => z.toLowerCase().trim()).filter(Boolean);
  const baseCity = (rider.baseCity || '').toLowerCase().trim();
  const baseState = (rider.baseState || '').toLowerCase().trim();

  const matchesOrigin =
    (baseCity && (oCity.includes(baseCity) || baseCity.includes(oCity))) ||
    (baseState && (oState.includes(baseState) || baseState.includes(oState))) ||
    zones.some((z) => oCity.includes(z) || oState.includes(z) || z === 'all' || z === 'nationwide');

  const isInterstate = Boolean(oState && dState && !oState.includes(dState) && !dState.includes(oState));
  if (isInterstate) {
    return Boolean(matchesOrigin && (rider.handlesInterstate || zones.includes('interstate') || zones.includes('nationwide')));
  }

  const matchesDest =
    (baseCity && (dCity.includes(baseCity) || baseCity.includes(dCity))) ||
    (baseState && (dState.includes(baseState) || baseState.includes(dState))) ||
    zones.some((z) => dCity.includes(z) || dState.includes(z) || z === 'all' || z === 'nationwide');

  return Boolean(matchesOrigin || matchesDest);
}
