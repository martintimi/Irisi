'use client';

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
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
  Maximize2,
  Minimize2,
  X,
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
  riderName?: string;
  isDark?: boolean;
  heightClassName?: string;
  className?: string;
  showControls?: boolean;
  showDirectionsToggle?: boolean;
  isSharingGps?: boolean;
  onToggleGps?: () => void;
  viewer?: 'rider' | 'shopper' | 'partner' | 'vendor' | 'admin';
}

// 100% free, keyless OpenStreetMap street tiles (detailed Nigerian streets & landmarks, zero API key ever required)
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ESRI_FALLBACK_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

function createPinIcon(
  kind: 'pickup' | 'dropoff' | 'rider',
  isDark: boolean,
  opts?: { isActiveTarget?: boolean; riderTag?: string }
) {
  if (kind === 'pickup') {
    const active = opts?.isActiveTarget;
    const bg = active ? '#0284c7' : isDark ? '#fafafa' : '#09090b';
    const fg = active ? '#ffffff' : isDark ? '#09090b' : '#ffffff';
    return L.divIcon({
      className: 'irisi-map-pin',
      iconSize: [86, 30],
      iconAnchor: [43, 15],
      html: `<div style="display:flex;align-items:center;justify-content:center;">
        <div style="padding:3px 9px;border-radius:9999px;background:${bg};color:${fg};border:2.5px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.3);font-size:10px;font-weight:700;letter-spacing:0.03em;white-space:nowrap;font-family:ui-sans-serif,system-ui,sans-serif;">
          1. VENDOR
        </div>
      </div>`,
    });
  }

  if (kind === 'dropoff') {
    const active = opts?.isActiveTarget;
    return L.divIcon({
      className: 'irisi-map-pin',
      iconSize: [84, 30],
      iconAnchor: [42, 15],
      html: `<div style="display:flex;align-items:center;justify-content:center;">
        <div style="padding:3px 9px;border-radius:9999px;background:${active ? '#059669' : '#10b981'};color:#ffffff;border:2.5px solid #ffffff;box-shadow:0 4px 14px rgba(5,150,105,0.45);font-size:10px;font-weight:700;letter-spacing:0.03em;white-space:nowrap;font-family:ui-sans-serif,system-ui,sans-serif;">
          2. BUYER
        </div>
      </div>`,
    });
  }

  const label = opts?.riderTag || 'RIDER';
  return L.divIcon({
    className: 'irisi-map-pin',
    iconSize: [68, 44],
    iconAnchor: [34, 22],
    html: `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;">
      <div style="position:relative;width:24px;height:24px;display:flex;align-items:center;justify-content:center;">
        <span style="position:absolute;inset:-4px;border-radius:9999px;background:rgba(196,151,46,0.38);animation:ping 1.6s cubic-bezier(0,0,0.2,1) infinite;"></span>
        <span style="position:relative;width:16px;height:16px;border-radius:9999px;background:#c4972e;border:3px solid #ffffff;box-shadow:0 2px 10px rgba(0,0,0,0.4);"></span>
      </div>
      <span style="padding:1px 6px;border-radius:9999px;background:#09090b;color:#ffffff;border:1.5px solid #ffffff;font-size:9px;font-weight:700;letter-spacing:0.05em;white-space:nowrap;font-family:ui-sans-serif,system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${label}</span>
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

interface LeafletCanvasProps {
  pickupPt: GeoPoint;
  dropoffPt: GeoPoint;
  pickupLabel: string;
  dropoffLabel: string;
  riderGps: { lat: number; lng: number; updatedAt?: string } | null;
  riderTag: string;
  activeRoute: ComputedRoadRoute | null;
  secondaryRoute: ComputedRoadRoute | null;
  isHeadingToPickup: boolean;
  hasLiveGps: boolean;
  status: string;
  isDark: boolean;
  recenterSignal: number;
}

function LeafletCanvas({
  pickupPt,
  dropoffPt,
  pickupLabel,
  dropoffLabel,
  riderGps,
  riderTag,
  activeRoute,
  secondaryRoute,
  isHeadingToPickup,
  hasLiveGps,
  status,
  isDark,
  recenterSignal,
}: LeafletCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routeLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const fitBoundsNow = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const pts: Array<[number, number]> = [];

    // Focus tightly on the active leg when rider GPS is active, while keeping all route context visible
    if (activeRoute?.coordinates?.length) {
      activeRoute.coordinates.forEach((c) => pts.push(c));
    }
    if (hasLiveGps && riderGps) {
      pts.push([riderGps.lat, riderGps.lng]);
    }
    pts.push([pickupPt.lat, pickupPt.lng]);
    if (!isHeadingToPickup || !hasLiveGps) {
      pts.push([dropoffPt.lat, dropoffPt.lng]);
    }

    if (pts.length >= 2) {
      const bounds = L.latLngBounds(pts);
      map.fitBounds(bounds, { padding: [46, 46], maxZoom: 16, animate: true });
    } else if (pts.length === 1) {
      map.setView(pts[0], 14, { animate: true });
    }
  }, [activeRoute, hasLiveGps, riderGps, pickupPt, dropoffPt, isHeadingToPickup]);

  // Init Leaflet map once per mounted canvas
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [pickupPt.lat, pickupPt.lng],
      zoom: 13,
      zoomControl: false,
      attributionControl: false,
    });

    let switchedToFallback = false;
    const tiles = L.tileLayer(OSM_TILES, { maxZoom: 19 });
    tiles.on('tileerror', () => {
      if (switchedToFallback || !mapRef.current) return;
      switchedToFallback = true;
      try {
        mapRef.current.removeLayer(tiles);
        L.tileLayer(ESRI_FALLBACK_TILES, { maxZoom: 18 }).addTo(mapRef.current);
      } catch {}
    });
    tiles.addTo(map);

    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    routeLayerGroupRef.current = group;

    const t1 = setTimeout(() => {
      try {
        map.invalidateSize();
      } catch {}
    }, 180);
    const t2 = setTimeout(() => {
      try {
        map.invalidateSize();
      } catch {}
    }, 520);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      map.remove();
      mapRef.current = null;
      routeLayerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Draw markers and polylines whenever route / GPS changes
  useEffect(() => {
    const map = mapRef.current;
    const group = routeLayerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Secondary leg (dashed preview of upcoming Vendor -> Buyer leg OR completed Pickup -> Rider leg)
    if (secondaryRoute && secondaryRoute.coordinates.length > 1) {
      L.polyline(secondaryRoute.coordinates, {
        color: isDark ? '#a1a1aa' : '#71717a',
        weight: 3.5,
        opacity: 0.65,
        dashArray: '6 9',
        lineCap: 'round',
      }).addTo(group);
    }

    // Active driving road line (bold & crystal clear!)
    if (activeRoute && activeRoute.coordinates.length > 1) {
      const mainColor =
        status === 'delivered'
          ? '#059669'
          : isHeadingToPickup && hasLiveGps
          ? '#0284c7'
          : isDark
          ? '#e6c367'
          : '#09090b';

      // Crisp halo behind the route line
      L.polyline(activeRoute.coordinates, {
        color: isDark ? '#09090b' : '#ffffff',
        weight: 9,
        opacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);

      L.polyline(activeRoute.coordinates, {
        color: mainColor,
        weight: 5,
        opacity: 0.98,
        lineCap: 'round',
        lineJoin: 'round',
        dashArray: activeRoute.isFallbackLine ? '8 8' : undefined,
      }).addTo(group);
    }

    // Pin 1: Vendor Pickup
    L.marker([pickupPt.lat, pickupPt.lng], {
      icon: createPinIcon('pickup', isDark, { isActiveTarget: isHeadingToPickup }),
      zIndexOffset: isHeadingToPickup ? 350 : 100,
    })
      .bindTooltip(`<strong>1. Pickup (Vendor):</strong> ${pickupLabel}`, {
        direction: 'top',
        offset: [0, -14],
      })
      .addTo(group);

    // Pin 2: Shopper Drop-Off
    L.marker([dropoffPt.lat, dropoffPt.lng], {
      icon: createPinIcon('dropoff', isDark, { isActiveTarget: !isHeadingToPickup && status !== 'delivered' }),
      zIndexOffset: !isHeadingToPickup ? 350 : 100,
    })
      .bindTooltip(`<strong>2. Drop-Off (Buyer):</strong> ${dropoffLabel}`, {
        direction: 'top',
        offset: [0, -14],
      })
      .addTo(group);

    // Live Rider GPS Beacon
    if (hasLiveGps && riderGps) {
      L.marker([riderGps.lat, riderGps.lng], {
        icon: createPinIcon('rider', isDark, { riderTag }),
        zIndexOffset: 600,
      })
        .bindTooltip(`<strong>${riderTag === 'YOU' ? 'Your Live Location' : `${riderTag} (Live GPS)`}</strong>`, {
          direction: 'top',
          offset: [0, -20],
        })
        .addTo(group);
    }

    fitBoundsNow();
  }, [
    activeRoute,
    secondaryRoute,
    pickupPt,
    dropoffPt,
    riderGps,
    riderTag,
    isDark,
    status,
    pickupLabel,
    dropoffLabel,
    isHeadingToPickup,
    hasLiveGps,
    fitBoundsNow,
  ]);

  useEffect(() => {
    if (recenterSignal > 0) {
      fitBoundsNow();
    }
  }, [recenterSignal, fitBoundsNow]);

  return <div ref={containerRef} className="w-full h-full z-0" />;
}

export default function LiveDispatchMap({
  pickupAddress,
  pickupCity = '',
  pickupState = '',
  pickupLabel = 'Vendor Pickup',
  dropoffAddress,
  dropoffCity = '',
  dropoffState = '',
  dropoffLabel = 'Buyer Drop-Off',
  status = 'in_transit',
  riderGps = null,
  riderName = '',
  isDark = false,
  heightClassName = 'h-[250px] sm:h-[300px]',
  className = '',
  showControls = true,
  showDirectionsToggle = true,
  isSharingGps = false,
  onToggleGps,
  viewer = 'rider',
}: LiveDispatchMapProps) {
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [recenterSignal, setRecenterSignal] = useState(0);

  // Before pickup (unassigned / assigned / accepted), Step 1 is ALWAYS Rider -> Vendor Pickup!
  // After pickup (picked_up / in_transit), Step 2 is Rider -> Shopper Drop-Off!
  const isHeadingToPickup =
    viewer !== 'partner' && (status === 'unassigned' || status === 'assigned' || status === 'accepted');
  const hasLiveGps = Boolean(riderGps && Number.isFinite(riderGps.lat) && Number.isFinite(riderGps.lng));
  const riderTag = viewer === 'rider' ? 'YOU' : riderName ? riderName.split(' ')[0].toUpperCase().slice(0, 8) : 'RIDER';

  // Close fullscreen on Escape key & lock body scroll while fullscreen map is open
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isFullscreen]);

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

  // 2. Compute real OSRM driving route for the active stage!
  useEffect(() => {
    let cancelled = false;
    setIsCalculating(true);

    (async () => {
      const gpsPoint: GeoPoint | null =
        hasLiveGps && riderGps
          ? { lat: riderGps.lat, lng: riderGps.lng, resolvedLabel: 'Rider Live Location', precision: 'gps' }
          : null;

      if (gpsPoint && isHeadingToPickup) {
        // STEP 1: Bold route from Rider Live GPS -> Vendor Pickup! Dashed preview from Vendor -> Buyer.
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
        // STEP 2: Bold route from Rider Live GPS -> Shopper Drop-Off! Dashed trail from Vendor -> Rider.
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
        // Fallback preview when rider GPS hasn't synced yet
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

  const googleMapsNavUrl = useMemo(() => {
    const navigateToPickup = (viewer === 'rider' || viewer === 'admin') && isHeadingToPickup;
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
      ? {
          text: hasLiveGps ? 'Step 1 · Heading to Vendor' : 'Step 1 · Vendor Pickup',
          dot: 'bg-sky-500',
        }
      : {
          text: hasLiveGps ? 'Step 2 · Live to Buyer' : 'Step 2 · Route to Buyer',
          dot: 'bg-[var(--gold-accent)]',
        };

  const activeTargetLabel = isHeadingToPickup ? pickupLabel : dropoffLabel;
  const activeTargetAddress = isHeadingToPickup ? pickupAddress : dropoffAddress;

  const renderMapViewport = (fullMode: boolean) => (
    <div
      className={`relative isolate z-0 w-full ${
        fullMode ? 'flex-1 min-h-0' : heightClassName
      } ${isDark ? 'irisi-map-dark' : 'irisi-map-light'}`}
    >
      <LeafletCanvas
        pickupPt={pickupPt}
        dropoffPt={dropoffPt}
        pickupLabel={pickupLabel}
        dropoffLabel={dropoffLabel}
        riderGps={riderGps}
        riderTag={riderTag}
        activeRoute={activeRoute}
        secondaryRoute={secondaryRoute}
        isHeadingToPickup={isHeadingToPickup}
        hasLiveGps={hasLiveGps}
        status={status}
        isDark={isDark}
        recenterSignal={recenterSignal}
      />

      {/* Top-Left Real Distance + Active Stage Pill */}
      <div className="absolute top-3 left-3 z-[450] flex items-center gap-2 flex-wrap max-w-[calc(100%-104px)] pointer-events-none">
        <div className="px-3 py-1.5 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm flex items-center gap-2 text-[11px]">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${phaseBadge.dot} ${
              status !== 'delivered' ? 'animate-pulse' : ''
            }`}
          />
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

      {/* Top-Right Controls: Recenter + Full Screen Expand / Exit */}
      <div className="absolute top-3 right-3 z-[450] flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setRecenterSignal((n) => n + 1)}
          title="Recenter map"
          className="h-9 w-9 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm text-[var(--text-primary)] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
        >
          <LocateFixed className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setIsFullscreen((f) => !f)}
          title={fullMode ? 'Exit Full Screen' : 'View Full Screen Map'}
          className="h-9 px-2.5 sm:px-3 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm text-[var(--text-primary)] flex items-center justify-center gap-1.5 hover:scale-105 transition-transform cursor-pointer text-[11px] font-medium"
        >
          {fullMode ? (
            <>
              <Minimize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Close</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Full Screen</span>
            </>
          )}
        </button>
      </div>

      {/* Bottom-Left Crystal-Clear Stage Legend */}
      <div className="absolute bottom-2.5 left-3 z-[450] pointer-events-none flex items-center gap-1.5 flex-wrap max-w-[calc(100%-24px)] text-[10px] px-2.5 py-1 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-secondary)] shadow-sm">
        {hasLiveGps && isHeadingToPickup && (
          <>
            <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
              <span className="h-2 w-2 rounded-full bg-[#c4972e]" />
              <span>{viewer === 'rider' ? 'You' : 'Rider'}</span>
            </span>
            <span className="text-sky-600 font-bold">→</span>
          </>
        )}
        <span className="inline-flex items-center gap-1">
          <span className={`h-2 w-2 rounded-full ${isHeadingToPickup ? 'bg-sky-600' : 'bg-[var(--text-primary)]'}`} />
          <span className="truncate max-w-[95px]">1. {pickupCity || 'Vendor'}</span>
        </span>
        {hasLiveGps && !isHeadingToPickup && status !== 'delivered' ? (
          <>
            <span className="text-[var(--text-muted)]">→</span>
            <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
              <span className="h-2 w-2 rounded-full bg-[#c4972e]" />
              <span>{viewer === 'rider' ? 'You' : 'Rider'}</span>
            </span>
            <span className="text-[var(--text-primary)] font-bold">→</span>
          </>
        ) : (
          <span className="text-[var(--text-muted)]">→</span>
        )}
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-emerald-600" />
          <span className="truncate max-w-[95px]">2. {dropoffCity || 'Buyer'}</span>
        </span>
      </div>
    </div>
  );

  const renderControlsBar = (fullMode: boolean) => (
    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {fullMode && (
        <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 bg-[var(--bg-primary)]/60">
          <div className="min-w-0">
            <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)] block">
              {isHeadingToPickup ? 'Step 1 · Drive to Vendor for Pickup' : 'Step 2 · Deliver to Shopper'}
            </span>
            <p className="text-xs font-medium text-[var(--text-primary)] truncate">
              {activeTargetLabel} — {activeTargetAddress}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsFullscreen(false)}
            className="h-8 w-8 rounded-full bg-[var(--bg-secondary)] text-[var(--text-primary)] flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Close full screen map"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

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
                  : 'bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-400'
              }`}
            >
              <Radio className={`h-3.5 w-3.5 ${isSharingGps ? 'animate-pulse text-emerald-500' : ''}`} />
              <span>{isSharingGps ? 'Live GPS On' : 'Enable Live GPS'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!fullMode && (
            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              className="h-8 px-3 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Maximize2 className="h-3 w-3" />
              <span>Full Map</span>
            </button>
          )}

          {viewer !== 'shopper' && viewer !== 'vendor' && (
            <a
              href={googleMapsNavUrl}
              target="_blank"
              rel="noreferrer"
              className="h-8 px-3.5 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-[11px] font-medium inline-flex items-center gap-1.5 hover:opacity-90 shrink-0"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>{isHeadingToPickup ? 'Drive to Vendor' : 'Drive to Buyer'}</span>
            </a>
          )}
        </div>
      </div>

      {/* Expandable Turn-by-Turn Directions Panel */}
      {showSteps && activeRoute && activeRoute.steps.length > 0 && (
        <div
          className={`px-3 pb-3 pt-1 border-t border-[var(--border-subtle)] overflow-y-auto divide-y divide-[var(--border-subtle)] ${
            fullMode ? 'max-h-[34vh]' : 'max-h-[210px]'
          }`}
        >
          <div className="py-1.5 text-[10.5px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)]">
            {isHeadingToPickup
              ? `Route to 1. Vendor Pickup (${pickupLabel})`
              : `Route to 2. Buyer Drop-Off (${dropoffLabel})`}
          </div>
          {activeRoute.steps.map((step, idx) => (
            <div key={idx} className="py-2 flex items-start justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="mt-0.5 h-5 w-5 rounded-full bg-[var(--bg-secondary)] flex items-center justify-center shrink-0">
                  <StepIcon type={step.maneuverType} modifier={step.modifier} />
                </span>
                <span className="text-[var(--text-primary)] font-light leading-snug">{step.instruction}</span>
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
            <span className="truncate">{activeTargetAddress}</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div
        className={`rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${className}`}
      >
        {!isFullscreen ? (
          renderMapViewport(false)
        ) : (
          <div
            className={`w-full ${heightClassName} bg-[var(--bg-secondary)] flex flex-col items-center justify-center gap-2 text-xs text-[var(--text-muted)]`}
          >
            <Maximize2 className="h-5 w-5" />
            <span>Map is open in Full Screen</span>
          </div>
        )}
        {(showControls || !isFullscreen) && showControls && renderControlsBar(false)}
      </div>

      {/* True In-App Full-Screen Map Overlay via Portal (Works on iOS Safari, Android & Desktop!) */}
      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col h-[100dvh] w-screen">
            {renderMapViewport(true)}
            {renderControlsBar(true)}
          </div>,
          document.body
        )}
    </>
  );
}
