'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Navigation,
  LocateFixed,
  ChevronDown,
  ChevronUp,
  Radio,
  CornerUpRight,
  CornerUpLeft,
  ArrowUp,
  Flag,
  MapPin,
  Clock,
  Route,
  Loader2,
} from 'lucide-react';
import {
  GeoPoint,
  ComputedRoadRoute,
  resolveFallbackCoordinates,
  geocodeAddress,
  fetchRoadRoute,
  formatDurationShort,
  buildGoogleMapsDirectionsUrl,
} from '@/lib/utils/dispatchRouting';

export interface LiveDispatchMapProps {
  pickupAddress: string;
  pickupCity?: string;
  pickupState?: string;
  pickupLabel?: string;
  dropoffAddress: string;
  dropoffCity?: string;
  dropoffState?: string;
  dropoffLabel?: string;
  status?: 'unassigned' | 'assigned' | 'accepted' | 'picked_up' | 'in_transit' | 'delivered';
  riderGps?: { lat: number; lng: number; updatedAt?: string } | null;
  isDark?: boolean;
  heightClassName?: string;
  className?: string;
  showControls?: boolean;
  showDirectionsToggle?: boolean;
  isSharingGps?: boolean;
  onToggleGps?: () => void;
  viewer?: 'rider' | 'shopper' | 'partner';
}

// 100% free, keyless OpenStreetMap street tiles (detailed Nigerian streets & landmarks, zero API key ever required)
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ESRI_FALLBACK_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

function createPinIcon(kind: 'pickup' | 'dropoff' | 'rider', isDark: boolean) {
  if (kind === 'pickup') {
    const bg = isDark ? '#fafafa' : '#09090b';
    const fg = isDark ? '#09090b' : '#ffffff';
    return L.divIcon({
      className: 'irisi-map-pin',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};color:${fg};border:3px solid ${
        isDark ? '#18181b' : '#ffffff'
      };box-shadow:0 4px 12px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;font-family:ui-sans-serif,system-ui,sans-serif;">A</div>`,
    });
  }

  if (kind === 'dropoff') {
    return L.divIcon({
      className: 'irisi-map-pin',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      html: `<div style="width:30px;height:30px;border-radius:9999px;background:#059669;color:#ffffff;border:3px solid #ffffff;box-shadow:0 4px 14px rgba(5,150,105,0.45);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;font-family:ui-sans-serif,system-ui,sans-serif;">B</div>`,
    });
  }

  // Live Rider GPS beacon
  return L.divIcon({
    className: 'irisi-map-pin',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(196,151,46,0.32);animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
      <span style="position:relative;width:16px;height:16px;border-radius:9999px;background:#c4972e;border:3px solid #ffffff;box-shadow:0 2px 10px rgba(0,0,0,0.35);"></span>
    </div>`,
  });
}

function StepIcon({ type, modifier }: { type: string; modifier?: string }) {
  const mod = (modifier || '').toLowerCase();
  if (type === 'arrive') return <Flag className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />;
  if (mod.includes('left')) return <CornerUpLeft className="h-3.5 w-3.5 text-[var(--text-primary)] shrink-0" />;
  if (mod.includes('right')) return <CornerUpRight className="h-3.5 w-3.5 text-[var(--text-primary)] shrink-0" />;
  return <ArrowUp className="h-3.5 w-3.5 text-[var(--text-secondary)] shrink-0" />;
}

export default function LiveDispatchMap({
  pickupAddress,
  pickupCity = '',
  pickupState = '',
  pickupLabel = 'Pickup (Brand)',
  dropoffAddress,
  dropoffCity = '',
  dropoffState = '',
  dropoffLabel = 'Drop-Off (Shopper)',
  status = 'in_transit',
  riderGps = null,
  isDark = false,
  heightClassName = 'h-[250px] sm:h-[300px]',
  className = '',
  showControls = true,
  showDirectionsToggle = true,
  isSharingGps = false,
  onToggleGps,
  viewer = 'rider',
}: LiveDispatchMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const routeLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const [pickupPt, setPickupPt] = useState<GeoPoint>(() =>
    resolveFallbackCoordinates(pickupAddress, pickupCity, pickupState)
  );
  const [dropoffPt, setDropoffPt] = useState<GeoPoint>(() =>
    resolveFallbackCoordinates(dropoffAddress, dropoffCity, dropoffState)
  );
  const [activeRoute, setActiveRoute] = useState<ComputedRoadRoute | null>(null);
  const [secondaryRoute, setSecondaryRoute] = useState<ComputedRoadRoute | null>(null);
  const [isCalculating, setIsCalculating] = useState(true);
  const [showSteps, setShowSteps] = useState(false);

  const isHeadingToPickup =
    viewer !== 'partner' && (status === 'unassigned' || status === 'assigned' || status === 'accepted');
  const hasLiveGps = Boolean(riderGps && Number.isFinite(riderGps.lat) && Number.isFinite(riderGps.lng));

  // 1. Geocode pickup & dropoff addresses (instant city fallback -> async street refinement)
  useEffect(() => {
    let cancelled = false;
    setPickupPt(resolveFallbackCoordinates(pickupAddress, pickupCity, pickupState));
    setDropoffPt(resolveFallbackCoordinates(dropoffAddress, dropoffCity, dropoffState));

    (async () => {
      const [p, d] = await Promise.all([
        geocodeAddress(pickupAddress, pickupCity, pickupState),
        geocodeAddress(dropoffAddress, dropoffCity, dropoffState),
      ]);
      if (!cancelled) {
        setPickupPt(p);
        setDropoffPt(d);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pickupAddress, pickupCity, pickupState, dropoffAddress, dropoffCity, dropoffState]);

  // 2. Fetch real OSRM driving route polyline + turn-by-turn steps
  useEffect(() => {
    let cancelled = false;
    setIsCalculating(true);

    (async () => {
      const gpsPoint: GeoPoint | null =
        hasLiveGps && riderGps
          ? { lat: riderGps.lat, lng: riderGps.lng, resolvedLabel: 'Live Rider Location', precision: 'gps' }
          : null;

      if (gpsPoint && isHeadingToPickup) {
        const [toPickup, fullLeg] = await Promise.all([
          fetchRoadRoute(gpsPoint, pickupPt),
          fetchRoadRoute(pickupPt, dropoffPt),
        ]);
        if (!cancelled) {
          setActiveRoute(toPickup);
          setSecondaryRoute(fullLeg);
          setIsCalculating(false);
        }
      } else if (gpsPoint && (status === 'picked_up' || status === 'in_transit')) {
        const [toDropoff, doneLeg] = await Promise.all([
          fetchRoadRoute(gpsPoint, dropoffPt),
          fetchRoadRoute(pickupPt, gpsPoint),
        ]);
        if (!cancelled) {
          setActiveRoute(toDropoff);
          setSecondaryRoute(doneLeg);
          setIsCalculating(false);
        }
      } else {
        const fullLeg = await fetchRoadRoute(pickupPt, dropoffPt);
        if (!cancelled) {
          setActiveRoute(fullLeg);
          setSecondaryRoute(null);
          setIsCalculating(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    pickupPt.lat,
    pickupPt.lng,
    dropoffPt.lat,
    dropoffPt.lng,
    riderGps?.lat,
    riderGps?.lng,
    hasLiveGps,
    isHeadingToPickup,
    status,
  ]);

  // 3. Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [pickupPt.lat, pickupPt.lng],
      zoom: 12,
      zoomControl: false,
      attributionControl: false,
    });

    let switchedToFallback = false;
    const tiles = L.tileLayer(OSM_TILES, {
      maxZoom: 19,
    });
    tiles.on('tileerror', () => {
      if (switchedToFallback || !mapRef.current) return;
      switchedToFallback = true;
      try {
        mapRef.current.removeLayer(tiles);
        tileLayerRef.current = L.tileLayer(ESRI_FALLBACK_TILES, {
          maxZoom: 18,
        }).addTo(mapRef.current);
      } catch {}
    });
    tiles.addTo(map);

    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tiles;
    routeLayerGroupRef.current = group;

    // Ensure proper size calculation when opened inside animated drawers/sheets
    const resizeTimer = setTimeout(() => {
      try {
        map.invalidateSize();
      } catch {}
    }, 260);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      routeLayerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 4. Keep map tiles loaded & let CSS classes handle instant Light / Dark theme switching with zero network reload!

  // 5. Draw real road polylines & markers whenever route or GPS updates
  const fitMapBounds = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts: Array<[number, number]> = [
      [pickupPt.lat, pickupPt.lng],
      [dropoffPt.lat, dropoffPt.lng],
    ];
    if (hasLiveGps && riderGps) {
      pts.push([riderGps.lat, riderGps.lng]);
    }
    if (activeRoute?.coordinates?.length) {
      activeRoute.coordinates.forEach((c) => pts.push(c));
    }
    const bounds = L.latLngBounds(pts);
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15, animate: true });
  };

  useEffect(() => {
    const map = mapRef.current;
    const group = routeLayerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Optional secondary leg (completed trail or upcoming dropoff preview)
    if (secondaryRoute && secondaryRoute.coordinates.length > 1) {
      L.polyline(secondaryRoute.coordinates, {
        color: isDark ? '#71717a' : '#a1a1aa',
        weight: 3.5,
        opacity: 0.7,
        dashArray: '6 8',
        lineCap: 'round',
      }).addTo(group);
    }

    // Active driving road line
    if (activeRoute && activeRoute.coordinates.length > 1) {
      const mainColor =
        status === 'delivered'
          ? '#059669'
          : isHeadingToPickup && hasLiveGps
          ? '#0284c7'
          : isDark
          ? '#e6c367'
          : '#09090b';

      // Soft halo underneath road line for crystal readability on busy streets
      L.polyline(activeRoute.coordinates, {
        color: isDark ? '#09090b' : '#ffffff',
        weight: 8,
        opacity: 0.8,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);

      L.polyline(activeRoute.coordinates, {
        color: mainColor,
        weight: 4.5,
        opacity: 0.96,
        lineCap: 'round',
        lineJoin: 'round',
        dashArray: activeRoute.isFallbackLine ? '8 8' : undefined,
      }).addTo(group);
    }

    // Marker A: Pickup (Brand)
    L.marker([pickupPt.lat, pickupPt.lng], { icon: createPinIcon('pickup', isDark) })
      .bindTooltip(`<strong>Pickup:</strong> ${pickupLabel}`, {
        direction: 'top',
        offset: [0, -14],
      })
      .addTo(group);

    // Marker B: Drop-Off (Shopper)
    L.marker([dropoffPt.lat, dropoffPt.lng], { icon: createPinIcon('dropoff', isDark) })
      .bindTooltip(`<strong>Drop-Off:</strong> ${dropoffLabel}`, {
        direction: 'top',
        offset: [0, -15],
      })
      .addTo(group);

    // Live Rider GPS Beacon
    if (hasLiveGps && riderGps) {
      L.marker([riderGps.lat, riderGps.lng], { icon: createPinIcon('rider', isDark), zIndexOffset: 500 })
        .bindTooltip('<strong>Live Rider GPS</strong>', {
          direction: 'top',
          offset: [0, -16],
        })
        .addTo(group);
    }

    fitMapBounds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoute, secondaryRoute, pickupPt, dropoffPt, riderGps?.lat, riderGps?.lng, isDark, status, pickupLabel, dropoffLabel]);

  const googleMapsNavUrl = useMemo(() => {
    const navigateToPickup = viewer === 'rider' && isHeadingToPickup;
    return buildGoogleMapsDirectionsUrl({
      originCoords: hasLiveGps && riderGps ? { lat: riderGps.lat, lng: riderGps.lng } : null,
      originAddress: !hasLiveGps && !navigateToPickup ? pickupAddress : undefined,
      destinationAddress: navigateToPickup ? pickupAddress : dropoffAddress,
      destinationCoords: navigateToPickup ? pickupPt : dropoffPt,
    });
  }, [viewer, isHeadingToPickup, hasLiveGps, riderGps, pickupAddress, dropoffAddress, pickupPt, dropoffPt]);

  const phaseBadge =
    status === 'delivered'
      ? { text: 'Delivered', dot: 'bg-emerald-500' }
      : isHeadingToPickup
      ? { text: hasLiveGps ? 'To Pickup' : 'Pickup → Drop-Off', dot: 'bg-sky-500' }
      : { text: hasLiveGps ? 'Live to Buyer' : 'Route to Buyer', dot: 'bg-[var(--gold-accent)]' };

  return (
    <div
      className={`rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${className}`}
    >
      {/* Interactive Leaflet Map Surface (strictly isolated z-0 so modals stay on top) */}
      <div
        className={`relative isolate z-0 w-full ${heightClassName} ${
          isDark ? 'irisi-map-dark' : 'irisi-map-light'
        }`}
      >
        <div ref={containerRef} className="w-full h-full z-0" />

        {/* Top-Left Real Distance + ETA Pill */}
        <div className="absolute top-3 left-3 z-[450] flex items-center gap-2 flex-wrap max-w-[calc(100%-64px)] pointer-events-none">
          <div className="px-3 py-1.5 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm flex items-center gap-2 text-[11px]">
            <span className={`h-2 w-2 rounded-full ${phaseBadge.dot} ${status !== 'delivered' ? 'animate-pulse' : ''}`} />
            <span className="font-medium text-[var(--text-primary)]">{phaseBadge.text}</span>
            {isCalculating ? (
              <Loader2 className="h-3 w-3 animate-spin text-[var(--text-muted)]" />
            ) : activeRoute ? (
              <>
                <span className="text-[var(--border-subtle)]">·</span>
                <span className="font-mono-luxury text-[var(--text-primary)] font-medium">
                  {activeRoute.distanceKm} km
                </span>
                <span className="text-[var(--text-muted)] flex items-center gap-0.5">
                  <Clock className="h-3 w-3" />
                  <span>{formatDurationShort(activeRoute.durationMins)}</span>
                </span>
              </>
            ) : null}
          </div>

          {hasLiveGps && (
            <div className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-mono-luxury uppercase tracking-wider shadow-sm flex items-center gap-1">
              <Radio className="h-3 w-3 animate-pulse" />
              <span>Live GPS</span>
            </div>
          )}
        </div>

        {/* Top-Right Recenter Button */}
        <button
          type="button"
          onClick={fitMapBounds}
          title="Recenter route"
          className="absolute top-3 right-3 z-[450] h-9 w-9 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm text-[var(--text-primary)] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
        >
          <LocateFixed className="h-4 w-4" />
        </button>

        {/* Bottom-Left Compact Legend */}
        <div className="absolute bottom-2.5 left-3 z-[450] pointer-events-none flex items-center gap-2 text-[10px] px-2.5 py-1 rounded-full bg-[var(--bg-surface)]/90 backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-secondary)] shadow-sm">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[var(--text-primary)]" />
            <span className="truncate max-w-[90px]">{pickupCity || 'Pickup'}</span>
          </span>
          <span className="text-[var(--text-muted)]">→</span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <span className="truncate max-w-[90px]">{dropoffCity || 'Drop-Off'}</span>
          </span>
        </div>
      </div>

      {/* Action Strip & Collapsible Turn-by-Turn Street Guide */}
      {showControls && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="px-3 py-2.5 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {showDirectionsToggle && activeRoute && activeRoute.steps.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSteps((s) => !s)}
                  className="h-8 px-3 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Route className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
                  <span>Directions ({activeRoute.steps.length})</span>
                  {showSteps ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              )}

              {onToggleGps && status !== 'delivered' && (
                <button
                  type="button"
                  onClick={onToggleGps}
                  className={`h-8 px-3 rounded-full border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isSharingGps
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-400'
                      : 'bg-[var(--bg-secondary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Radio className={`h-3.5 w-3.5 ${isSharingGps ? 'animate-pulse text-emerald-500' : ''}`} />
                  <span>{isSharingGps ? 'Live GPS Active' : 'Share Live GPS'}</span>
                </button>
              )}
            </div>

            {viewer !== 'shopper' && (
              <a
                href={googleMapsNavUrl}
                target="_blank"
                rel="noreferrer"
                className="h-8 px-3.5 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-[11px] font-medium inline-flex items-center gap-1.5 hover:opacity-90 shrink-0"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>{viewer === 'rider' && isHeadingToPickup ? 'Drive to Pickup' : 'Start Google Maps'}</span>
              </a>
            )}
          </div>

          {/* Expandable Turn-by-Turn Directions Panel */}
          {showSteps && activeRoute && activeRoute.steps.length > 0 && (
            <div className="px-3 pb-3 pt-1 border-t border-[var(--border-subtle)] max-h-[210px] overflow-y-auto divide-y divide-[var(--border-subtle)]">
              {activeRoute.steps.map((step, idx) => (
                <div key={idx} className="py-2 flex items-start justify-between gap-3 text-xs">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="mt-0.5 h-5 w-5 rounded-full bg-[var(--bg-secondary)] flex items-center justify-center shrink-0">
                      <StepIcon type={step.maneuverType} modifier={step.modifier} />
                    </span>
                    <span className="text-[var(--text-primary)] font-light leading-snug">
                      {step.instruction}
                    </span>
                  </div>
                  {step.distanceMeters > 0 && (
                    <span className="text-[10.5px] font-mono-luxury text-[var(--text-muted)] shrink-0">
                      {step.distanceText}
                    </span>
                  )}
                </div>
              ))}
              <div className="pt-2 flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)]">
                <MapPin className="h-3 w-3 text-emerald-600 shrink-0" />
                <span className="truncate">
                  {viewer === 'rider' && isHeadingToPickup ? pickupAddress : dropoffAddress}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
