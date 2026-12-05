// Real Nigerian geocoding + OSRM road-routing helper for ÌRÍSÍ Dispatch & Shopper Tracking

export interface GeoPoint {
  lat: number;
  lng: number;
  resolvedLabel?: string;
  precision: 'gps' | 'street' | 'city';
}

export interface RouteStep {
  instruction: string;
  roadName: string;
  distanceMeters: number;
  distanceText: string;
  maneuverType: string;
  modifier?: string;
}

export interface ComputedRoadRoute {
  coordinates: Array<[number, number]>; // [lat, lng] pairs for Leaflet Polyline
  distanceKm: number;
  durationMins: number;
  steps: RouteStep[];
  isFallbackLine: boolean;
}

export interface MapAreaLabel {
  name: string;
  lat: number;
  lng: number;
  kind: 'city' | 'area';
}

// Crisp Nigerian city & neighborhood labels rendered cleanly on the live map so riders always see local areas clearly
export const NIGERIA_MAP_LABELS: MapAreaLabel[] = [
  // Ijebu-Ode & Ogun Local Areas / Towns
  { name: 'Ijebu-Ode', lat: 6.8194, lng: 3.9173, kind: 'city' },
  { name: 'Ilese', lat: 6.7995, lng: 3.9495, kind: 'city' },
  { name: 'Ijebu-Imushin', lat: 6.7945, lng: 3.9875, kind: 'city' },
  { name: 'Ijebu-Ife', lat: 6.7745, lng: 4.0278, kind: 'city' },
  { name: 'Odogbolu', lat: 6.8358, lng: 3.7675, kind: 'city' },
  { name: 'Ikenne', lat: 6.8698, lng: 3.7152, kind: 'city' },
  { name: 'Ilishan-Remo', lat: 6.8935, lng: 3.7115, kind: 'city' },
  { name: 'Iperu', lat: 6.9102, lng: 3.6655, kind: 'city' },
  { name: 'Folagbade', lat: 6.8204, lng: 3.9168, kind: 'area' },
  { name: 'GRA / Awujale', lat: 6.8292, lng: 3.9295, kind: 'area' },
  { name: 'Ondo Road', lat: 6.8138, lng: 3.9315, kind: 'area' },
  { name: 'Igbeba', lat: 6.8355, lng: 3.9235, kind: 'area' },
  { name: 'Itantebo', lat: 6.8246, lng: 3.9082, kind: 'area' },
  { name: 'Oke-Owa', lat: 6.8095, lng: 3.9012, kind: 'area' },
  { name: 'New Market', lat: 6.8152, lng: 3.9195, kind: 'area' },
  { name: 'Ejinrin Rd', lat: 6.8112, lng: 3.9154, kind: 'area' },
  { name: 'Ijagun / TASUED', lat: 6.7875, lng: 3.9041, kind: 'area' },
  { name: 'Imodi / Imosan', lat: 6.8042, lng: 3.8785, kind: 'area' },
  { name: 'Sagamu', lat: 6.8485, lng: 3.6463, kind: 'city' },
  { name: 'Ijebu-Igbo', lat: 6.9722, lng: 3.9994, kind: 'city' },
  { name: 'Ago-Iwoye', lat: 6.9422, lng: 3.9228, kind: 'city' },
  { name: 'Abeokuta', lat: 7.1475, lng: 3.3619, kind: 'city' },
  { name: 'Oke-Ilewo', lat: 7.1394, lng: 3.3372, kind: 'area' },
  { name: 'Mowe / Ibafo', lat: 6.8094, lng: 3.4384, kind: 'area' },

  // Lagos Metro
  { name: 'Lagos', lat: 6.5244, lng: 3.3792, kind: 'city' },
  { name: 'Ikeja', lat: 6.6018, lng: 3.3515, kind: 'area' },
  { name: 'Lekki Phase 1', lat: 6.4474, lng: 3.4723, kind: 'area' },
  { name: 'Victoria Island', lat: 6.4281, lng: 3.4219, kind: 'area' },
  { name: 'Ikoyi', lat: 6.4549, lng: 3.4346, kind: 'area' },
  { name: 'Ajah', lat: 6.4698, lng: 3.5852, kind: 'area' },
  { name: 'Yaba', lat: 6.5095, lng: 3.3711, kind: 'area' },
  { name: 'Surulere', lat: 6.4972, lng: 3.3569, kind: 'area' },
  { name: 'Gbagada', lat: 6.5569, lng: 3.3869, kind: 'area' },
  { name: 'Ikorodu', lat: 6.6194, lng: 3.5105, kind: 'area' },
  { name: 'Epe', lat: 6.5841, lng: 3.9834, kind: 'city' },

  // Major Nigerian Cities
  { name: 'Ibadan', lat: 7.3775, lng: 3.947, kind: 'city' },
  { name: 'Bodija', lat: 7.4209, lng: 3.9082, kind: 'area' },
  { name: 'Abuja', lat: 9.0765, lng: 7.3986, kind: 'city' },
  { name: 'Wuse II', lat: 9.0778, lng: 7.4756, kind: 'area' },
  { name: 'Maitama', lat: 9.0882, lng: 7.4934, kind: 'area' },
  { name: 'Port Harcourt', lat: 4.8156, lng: 7.0498, kind: 'city' },
  { name: 'Benin City', lat: 6.335, lng: 5.6037, kind: 'city' },
  { name: 'Enugu', lat: 6.4584, lng: 7.5464, kind: 'city' },
  { name: 'Akure', lat: 7.2571, lng: 5.2058, kind: 'city' },
  { name: 'Osogbo', lat: 7.7827, lng: 4.5418, kind: 'city' },
  { name: 'Ilorin', lat: 8.4966, lng: 4.5421, kind: 'city' },
  { name: 'Kano', lat: 12.0022, lng: 8.592, kind: 'city' },
  { name: 'Kaduna', lat: 10.5105, lng: 7.4165, kind: 'city' },
];

// Accurate Nigerian city & neighborhood reference coordinates (instant fallback + zero blank maps)
const NIGERIA_PLACES: Array<{ keys: string[]; lat: number; lng: number; label: string }> = [
  // Ogun State & Ijebu Hub (High-resolution local areas!)
  { keys: ['folagbade'], lat: 6.8199, lng: 3.9182, label: 'Folagbade, Ijebu-Ode' },
  { keys: ['awujale', 'gra quarter', 'ijebu-ode gra', 'ijebu ode gra'], lat: 6.8278, lng: 3.9285, label: 'GRA / Awujale Rd, Ijebu-Ode' },
  { keys: ['ondo road', 'ondo-benin', 'ijebu-ode ondo'], lat: 6.8142, lng: 3.9301, label: 'Ondo Road, Ijebu-Ode' },
  { keys: ['tai solarin', 'tasued', 'ijagun'], lat: 6.7875, lng: 3.9041, label: 'Tai Solarin / Ijagun, Ijebu-Ode' },
  { keys: ['ilese', 'ilese-ijebu', 'ilese ijebu'], lat: 6.7995, lng: 3.9495, label: 'Ilese, Ogun' },
  { keys: ['ijebu-imushin', 'ijebu imushin', 'imushin'], lat: 6.7945, lng: 3.9875, label: 'Ijebu-Imushin, Ogun' },
  { keys: ['ijebu-ife', 'ijebu ife'], lat: 6.7745, lng: 4.0278, label: 'Ijebu-Ife, Ogun' },
  { keys: ['odogbolu'], lat: 6.8358, lng: 3.7675, label: 'Odogbolu, Ogun' },
  { keys: ['ijebu-ode', 'ijebu ode', 'ijebuode'], lat: 6.8194, lng: 3.9173, label: 'Ijebu-Ode, Ogun' },
  { keys: ['ijebu-igbo', 'ijebu igbo'], lat: 6.9722, lng: 3.9994, label: 'Ijebu-Igbo, Ogun' },
  { keys: ['ago-iwoye', 'ago iwoye', 'oou'], lat: 6.9422, lng: 3.9228, label: 'Ago-Iwoye, Ogun' },
  { keys: ['sagamu', 'shagamu'], lat: 6.8485, lng: 3.6463, label: 'Sagamu, Ogun' },
  { keys: ['oke-ilewo', 'oke ilewo'], lat: 7.1394, lng: 3.3372, label: 'Oke-Ilewo, Abeokuta' },
  { keys: ['abeokuta'], lat: 7.1475, lng: 3.3619, label: 'Abeokuta, Ogun' },
  { keys: ['sango ota', 'sango-ota', 'ota'], lat: 6.7077, lng: 3.2348, label: 'Ota, Ogun' },
  { keys: ['ifo'], lat: 6.8149, lng: 3.1952, label: 'Ifo, Ogun' },
  { keys: ['mowe', 'ibafo', 'redemption'], lat: 6.8094, lng: 3.4384, label: 'Mowe-Ibafo, Ogun' },

  // Lagos Metro (Neighborhood-level accuracy!)
  { keys: ['lekki phase 1', 'admiralty', 'lekki'], lat: 6.4474, lng: 3.4723, label: 'Lekki, Lagos' },
  { keys: ['victoria island', 'adeola odeku', 'akin adesola', 'vi, lagos'], lat: 6.4281, lng: 3.4219, label: 'Victoria Island, Lagos' },
  { keys: ['ikoyi', 'banana island', 'bourdillon'], lat: 6.4549, lng: 3.4346, label: 'Ikoyi, Lagos' },
  { keys: ['ajah', 'sangotedo', 'chevron'], lat: 6.4698, lng: 3.5852, label: 'Ajah, Lagos' },
  { keys: ['ikeja', 'allen avenue', 'opebi', 'alausa'], lat: 6.6018, lng: 3.3515, label: 'Ikeja, Lagos' },
  { keys: ['yaba', 'unilag', 'akoka', 'herbert macaulay'], lat: 6.5095, lng: 3.3711, label: 'Yaba, Lagos' },
  { keys: ['surulere', 'adeniran ogunsanya', 'bode thomas'], lat: 6.4972, lng: 3.3569, label: 'Surulere, Lagos' },
  { keys: ['gbagada', 'maryland', 'anthony'], lat: 6.5569, lng: 3.3869, label: 'Gbagada / Maryland, Lagos' },
  { keys: ['festac', 'amuwo', 'mile 2'], lat: 6.4664, lng: 3.2835, label: 'Festac, Lagos' },
  { keys: ['ikorodu'], lat: 6.6194, lng: 3.5105, label: 'Ikorodu, Lagos' },
  { keys: ['epe'], lat: 6.5841, lng: 3.9834, label: 'Epe, Lagos' },
  { keys: ['magodo', 'omole', 'berger'], lat: 6.6209, lng: 3.3761, label: 'Magodo / Berger, Lagos' },
  { keys: ['lagos'], lat: 6.5244, lng: 3.3792, label: 'Lagos' },

  // Southwest & Major Interstate Hubs
  { keys: ['bodija', 'ui, ibadan', 'agodi'], lat: 7.4209, lng: 3.9082, label: 'Bodija, Ibadan' },
  { keys: ['ring road, ibadan', 'oluyole', 'challenge, ibadan'], lat: 7.3621, lng: 3.8648, label: 'Ring Road, Ibadan' },
  { keys: ['ibadan', 'oyo'], lat: 7.3775, lng: 3.947, label: 'Ibadan, Oyo' },
  { keys: ['akure', 'ondo'], lat: 7.2571, lng: 5.2058, label: 'Akure, Ondo' },
  { keys: ['osogbo', 'oshogbo', 'ife', 'ile-ife', 'osun'], lat: 7.7827, lng: 4.5418, label: 'Osogbo, Osun' },
  { keys: ['ado-ekiti', 'ado ekiti', 'ekiti'], lat: 7.6211, lng: 5.2215, label: 'Ado-Ekiti, Ekiti' },
  { keys: ['ilorin', 'kwara'], lat: 8.4966, lng: 4.5421, label: 'Ilorin, Kwara' },

  // FCT & Major Nigerian Cities
  { keys: ['wuse', 'maitama', 'garki', 'gwarinpa', 'asokoro', 'abuja', 'fct'], lat: 9.0765, lng: 7.3986, label: 'Abuja, FCT' },
  { keys: ['port harcourt', 'phc', 'rivers'], lat: 4.8156, lng: 7.0498, label: 'Port Harcourt, Rivers' },
  { keys: ['benin', 'edo'], lat: 6.335, lng: 5.6037, label: 'Benin City, Edo' },
  { keys: ['enugu'], lat: 6.4584, lng: 7.5464, label: 'Enugu' },
  { keys: ['owerri', 'imo'], lat: 5.4836, lng: 7.0333, label: 'Owerri, Imo' },
  { keys: ['asaba', 'warri', 'delta'], lat: 6.2059, lng: 6.6959, label: 'Asaba / Delta' },
  { keys: ['awka', 'onitsha', 'anambra'], lat: 6.222, lng: 7.0821, label: 'Anambra' },
  { keys: ['calabar', 'cross river'], lat: 4.9757, lng: 8.3417, label: 'Calabar, Cross River' },
  { keys: ['uyo', 'akwa ibom'], lat: 5.0377, lng: 7.9128, label: 'Uyo, Akwa Ibom' },
  { keys: ['kano'], lat: 12.0022, lng: 8.592, label: 'Kano' },
  { keys: ['kaduna'], lat: 10.5105, lng: 7.4165, label: 'Kaduna' },
  { keys: ['jos', 'plateau'], lat: 9.8965, lng: 8.8583, label: 'Jos, Plateau' },
  { keys: ['ogun'], lat: 6.998, lng: 3.4737, label: 'Ogun State' },
];

const geocodeCache = new Map<string, GeoPoint>();
const routeCache = new Map<string, ComputedRoadRoute>();

function deterministicMicroOffset(seed: string, scale = 0.008): { dLat: number; dLng: number } {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const n1 = ((hash & 0xff) / 255 - 0.5) * 2;
  const n2 = (((hash >> 8) & 0xff) / 255 - 0.5) * 2;
  return { dLat: n1 * scale, dLng: n2 * scale };
}

export function resolveFallbackCoordinates(address: string, city?: string, state?: string): GeoPoint {
  const haystack = `${address || ''} ${city || ''} ${state || ''}`.toLowerCase();
  for (const place of NIGERIA_PLACES) {
    if (place.keys.some((k) => haystack.includes(k))) {
      // Tiny deterministic street spread so two addresses in the same city remain distinct on the map
      const micro = address ? deterministicMicroOffset(address, 0.0045) : { dLat: 0, dLng: 0 };
      return {
        lat: Number((place.lat + micro.dLat).toFixed(5)),
        lng: Number((place.lng + micro.dLng).toFixed(5)),
        resolvedLabel: place.label,
        precision: 'city',
      };
    }
  }
  // Default hub: Ijebu-Ode, Ogun State
  const micro = address ? deterministicMicroOffset(address, 0.005) : { dLat: 0, dLng: 0 };
  return {
    lat: Number((6.8194 + micro.dLat).toFixed(5)),
    lng: Number((3.9173 + micro.dLng).toFixed(5)),
    resolvedLabel: 'Ijebu-Ode, Ogun',
    precision: 'city',
  };
}

export async function geocodeAddress(address: string, city?: string, state?: string): Promise<GeoPoint> {
  const cleanQuery = [address, city, state]
    .map((s) => String(s || '').trim())
    .filter(Boolean)
    .join(', ');

  const cacheKey = cleanQuery.toLowerCase();
  if (cacheKey && geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey)!;
  }

  const fallback = resolveFallbackCoordinates(address, city, state);
  if (!cleanQuery || typeof window === 'undefined') {
    return fallback;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ng&q=${encodeURIComponent(
      cleanQuery
    )}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0 && data[0].lat && data[0].lon) {
        const pt: GeoPoint = {
          lat: Number(data[0].lat),
          lng: Number(data[0].lon),
          resolvedLabel: String(data[0].display_name || cleanQuery).split(',').slice(0, 2).join(', '),
          precision: 'street',
        };
        geocodeCache.set(cacheKey, pt);
        return pt;
      }
    }
  } catch {
    // Silent fallback to accurate city coordinates
  }

  geocodeCache.set(cacheKey, fallback);
  return fallback;
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistanceShort(meters: number): string {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDurationShort(minutes: number): string {
  const mins = Math.max(1, Math.round(minutes));
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'}`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

function buildHumanInstruction(step: any): string {
  const type = String(step?.maneuver?.type || '').toLowerCase();
  const modifier = String(step?.maneuver?.modifier || '').toLowerCase();
  const road = String(step?.name || '').trim();
  const roadSuffix = road ? ` onto ${road}` : '';

  if (type === 'depart') {
    const dir = modifier ? ` ${modifier}` : '';
    return road ? `Head${dir} on ${road}` : `Start moving${dir}`;
  }
  if (type === 'arrive') {
    return road ? `Arrive at destination on ${road}` : 'Arrive at destination';
  }
  if (type === 'roundabout' || type === 'rotary') {
    const exit = step?.maneuver?.exit ? `take exit ${step.maneuver.exit}` : 'continue through roundabout';
    return `At roundabout, ${exit}${roadSuffix}`;
  }
  if (type === 'turn' || type === 'end of road' || type === 'fork' || type === 'on ramp' || type === 'off ramp') {
    if (modifier.includes('uturn')) return `Make a U-turn${roadSuffix}`;
    if (modifier.includes('slight left')) return `Keep slight left${roadSuffix}`;
    if (modifier.includes('slight right')) return `Keep slight right${roadSuffix}`;
    if (modifier.includes('sharp left')) return `Take sharp left${roadSuffix}`;
    if (modifier.includes('sharp right')) return `Take sharp right${roadSuffix}`;
    if (modifier.includes('left')) return `Turn left${roadSuffix}`;
    if (modifier.includes('right')) return `Turn right${roadSuffix}`;
    return `Continue straight${roadSuffix}`;
  }
  if (type === 'merge') {
    return `Merge${modifier ? ` ${modifier}` : ''}${roadSuffix}`;
  }
  if (type === 'new name' || type === 'continue') {
    return road ? `Continue onto ${road}` : 'Continue straight';
  }
  return road ? `Follow ${road}` : 'Continue along road';
}

export async function fetchRoadRoute(from: GeoPoint, to: GeoPoint): Promise<ComputedRoadRoute> {
  const cacheKey = `${from.lat.toFixed(4)},${from.lng.toFixed(4)}->${to.lat.toFixed(4)},${to.lng.toFixed(4)}`;
  if (routeCache.has(cacheKey)) {
    return routeCache.get(cacheKey)!;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const route = data?.routes?.[0];
      if (route?.geometry?.coordinates?.length > 1) {
        const coordinates: Array<[number, number]> = route.geometry.coordinates.map(
          ([lng, lat]: [number, number]) => [lat, lng]
        );
        const rawSteps: any[] = route.legs?.[0]?.steps || [];
        const steps: RouteStep[] = rawSteps
          .filter((s) => s?.maneuver)
          .map((s) => ({
            instruction: buildHumanInstruction(s),
            roadName: String(s.name || ''),
            distanceMeters: Number(s.distance || 0),
            distanceText: formatDistanceShort(Number(s.distance || 0)),
            maneuverType: String(s.maneuver?.type || 'continue'),
            modifier: s.maneuver?.modifier ? String(s.maneuver.modifier) : undefined,
          }));

        const result: ComputedRoadRoute = {
          coordinates,
          distanceKm: Number((Number(route.distance || 0) / 1000).toFixed(1)),
          durationMins: Math.max(2, Math.round(Number(route.duration || 0) / 60)),
          steps,
          isFallbackLine: false,
        };
        routeCache.set(cacheKey, result);
        return result;
      }
    }
  } catch {
    // Graceful geodesic fallback below
  }

  const straightKm = Math.max(0.4, haversineKm(from, to));
  const roadEstimateKm = Number((straightKm * 1.28).toFixed(1));
  const estMins = Math.max(4, Math.round((roadEstimateKm / 38) * 60));

  const fallbackRoute: ComputedRoadRoute = {
    coordinates: [
      [from.lat, from.lng],
      [to.lat, to.lng],
    ],
    distanceKm: roadEstimateKm,
    durationMins: estMins,
    steps: [
      {
        instruction: `Head toward ${to.resolvedLabel || 'destination'}`,
        roadName: '',
        distanceMeters: Math.round(roadEstimateKm * 1000),
        distanceText: `${roadEstimateKm} km`,
        maneuverType: 'depart',
      },
      {
        instruction: 'Open Google Maps for voice turn-by-turn street navigation',
        roadName: '',
        distanceMeters: 0,
        distanceText: 'Arrive',
        maneuverType: 'arrive',
      },
    ],
    isFallbackLine: true,
  };
  routeCache.set(cacheKey, fallbackRoute);
  return fallbackRoute;
}

export function buildGoogleMapsDirectionsUrl(params: {
  originAddress?: string;
  originCoords?: { lat: number; lng: number } | null;
  destinationAddress: string;
  destinationCoords?: { lat: number; lng: number } | null;
}): string {
  const dest = params.destinationAddress?.trim()
    ? params.destinationAddress.trim()
    : params.destinationCoords
    ? `${params.destinationCoords.lat},${params.destinationCoords.lng}`
    : '';
  const orig = params.originCoords
    ? `${params.originCoords.lat},${params.originCoords.lng}`
    : params.originAddress?.trim() || '';

  const qs = new URLSearchParams({
    api: '1',
    destination: dest,
    travelmode: 'driving',
  });
  if (orig) qs.set('origin', orig);
  return `https://www.google.com/maps/dir/?${qs.toString()}`;
}
