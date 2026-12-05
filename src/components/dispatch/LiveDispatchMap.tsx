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
  Plus,
  Minus,
  Layers,
} from 'lucide-react';
import {
  GeoPoint,
  ComputedRoadRoute,
  NIGERIA_MAP_LABELS,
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

type MapStyleMode = 'map' | 'satellite';

const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';

// Official keyless OpenStreetMap street tiles (clean white/gray — NO yellow beige tint!) + Esri Satellite Hybrid
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ESRI_IMAGERY =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_TRANSPORT_OVERLAY =
  'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}';
const ESRI_PLACES_OVERLAY =
  'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

let googleMapsScriptPromise: Promise<boolean> | null = null;
function loadGoogleMapsSdk(apiKey: string): Promise<boolean> {
  if (typeof window === 'undefined' || !apiKey) return Promise.resolve(false);
  if ((window as any).google?.maps) return Promise.resolve(true);
  if (googleMapsScriptPromise) return googleMapsScriptPromise;

  googleMapsScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-irisi-gmaps="1"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean((window as any).google?.maps)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.dataset.irisiGmaps = '1';
    script.onload = () => resolve(Boolean((window as any).google?.maps));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
  return googleMapsScriptPromise;
}

function shortPlaceText(address: string, fallbackCity?: string): string {
  const raw = String(address || '').trim();
  if (!raw) return fallbackCity || '';
  const parts = raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0].length > 22 ? `${parts[0].slice(0, 21)}…` : parts[0];
    return `${first}, ${parts[1]}`;
  }
  return raw.length > 26 ? `${raw.slice(0, 25)}…` : raw;
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createPinIcon(
  kind: 'pickup' | 'dropoff' | 'rider',
  isDark: boolean,
  opts?: { isActiveTarget?: boolean; riderTag?: string; subtitle?: string }
) {
  const sub = opts?.subtitle ? escapeHtml(opts.subtitle) : '';

  if (kind === 'pickup') {
    const active = opts?.isActiveTarget;
    const bg = active ? '#0284c7' : isDark ? '#fafafa' : '#09090b';
    const fg = active ? '#ffffff' : isDark ? '#09090b' : '#ffffff';
    return L.divIcon({
      className: 'irisi-map-pin',
      iconSize: [148, 46],
      iconAnchor: [74, 23],
      html: `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;">
        <div style="padding:3px 9px;border-radius:9999px;background:${bg};color:${fg};border:2px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.32);font-size:10px;font-weight:700;letter-spacing:0.03em;white-space:nowrap;font-family:ui-sans-serif,system-ui,sans-serif;">
          1. VENDOR
        </div>
        ${
          sub
            ? `<span style="padding:1px 6px;border-radius:6px;background:rgba(255,255,255,0.92);color:#18181b;font-size:9px;font-weight:600;white-space:nowrap;max-width:144px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 1px 4px rgba(0,0,0,0.22);font-family:ui-sans-serif,system-ui,sans-serif;">${sub}</span>`
            : ''
        }
      </div>`,
    });
  }

  if (kind === 'dropoff') {
    const active = opts?.isActiveTarget;
    return L.divIcon({
      className: 'irisi-map-pin',
      iconSize: [148, 46],
      iconAnchor: [74, 23],
      html: `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;">
        <div style="padding:3px 9px;border-radius:9999px;background:${active ? '#059669' : '#10b981'};color:#ffffff;border:2px solid #ffffff;box-shadow:0 4px 14px rgba(5,150,105,0.45);font-size:10px;font-weight:700;letter-spacing:0.03em;white-space:nowrap;font-family:ui-sans-serif,system-ui,sans-serif;">
          2. BUYER
        </div>
        ${
          sub
            ? `<span style="padding:1px 6px;border-radius:6px;background:rgba(255,255,255,0.92);color:#065f46;font-size:9px;font-weight:600;white-space:nowrap;max-width:144px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 1px 4px rgba(0,0,0,0.22);font-family:ui-sans-serif,system-ui,sans-serif;">${sub}</span>`
            : ''
        }
      </div>`,
    });
  }

  const label = escapeHtml(opts?.riderTag || 'RIDER');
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

function createAreaLabelIcon(name: string, kind: 'city' | 'area', isSatellite: boolean, isDark: boolean) {
  const safe = escapeHtml(name);
  const textColor = isSatellite || isDark ? '#f4f4f5' : '#27272a';
  const strokeShadow =
    isSatellite || isDark
      ? '0 1px 3px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,0.85)'
      : '0 0 4px rgba(255,255,255,0.95), 0 1px 2px rgba(255,255,255,0.95)';
  const fontSize = kind === 'city' ? '11.5px' : '9.5px';
  const weight = kind === 'city' ? '700' : '600';
  const tracking = kind === 'city' ? '0.06em' : '0.02em';
  const transform = kind === 'city' ? 'uppercase' : 'none';

  return L.divIcon({
    className: 'irisi-area-label',
    iconSize: [120, 18],
    iconAnchor: [60, 9],
    html: `<div style="pointer-events:none;text-align:center;color:${textColor};font-size:${fontSize};font-weight:${weight};letter-spacing:${tracking};text-transform:${transform};text-shadow:${strokeShadow};white-space:nowrap;font-family:ui-sans-serif,system-ui,sans-serif;opacity:0.9;">${safe}</div>`,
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
  pickupSubtitle: string;
  dropoffLabel: string;
  dropoffSubtitle: string;
  riderGps: { lat: number; lng: number; updatedAt?: string } | null;
  riderTag: string;
  activeRoute: ComputedRoadRoute | null;
  secondaryRoute: ComputedRoadRoute | null;
  isHeadingToPickup: boolean;
  hasLiveGps: boolean;
  status: string;
  isDark: boolean;
  mapStyle: MapStyleMode;
  recenterSignal: number;
  zoomSignal: { delta: number; seq: number };
}

function LeafletCanvas({
  pickupPt,
  dropoffPt,
  pickupLabel,
  pickupSubtitle,
  dropoffLabel,
  dropoffSubtitle,
  riderGps,
  riderTag,
  activeRoute,
  secondaryRoute,
  isHeadingToPickup,
  hasLiveGps,
  status,
  isDark,
  mapStyle,
  recenterSignal,
  zoomSignal,
}: LeafletCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const routeLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const labelsLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const renderAreaLabels = useCallback(() => {
    const map = mapRef.current;
    const labelsGroup = labelsLayerGroupRef.current;
    if (!map || !labelsGroup) return;

    labelsGroup.clearLayers();
    const zoom = map.getZoom();
    const bounds = map.getBounds().pad(0.15);
    const isSat = mapStyle === 'satellite';

    for (const item of NIGERIA_MAP_LABELS) {
      if (item.kind === 'area' && zoom < 12) continue;
      if (item.kind === 'city' && zoom < 7) continue;
      if (!bounds.contains([item.lat, item.lng])) continue;

      L.marker([item.lat, item.lng], {
        icon: createAreaLabelIcon(item.name, item.kind, isSat, isDark),
        interactive: false,
        keyboard: false,
        zIndexOffset: -50,
      }).addTo(labelsGroup);
    }
  }, [mapStyle, isDark]);

  const fitBoundsNow = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const pts: Array<[number, number]> = [];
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
      map.fitBounds(bounds, { padding: [52, 52], maxZoom: 16, animate: true });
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

    const baseGroup = L.layerGroup().addTo(map);
    const labelsGroup = L.layerGroup().addTo(map);
    const routeGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    baseLayerGroupRef.current = baseGroup;
    labelsLayerGroupRef.current = labelsGroup;
    routeLayerGroupRef.current = routeGroup;

    const onViewportChange = () => renderAreaLabels();
    map.on('zoomend moveend', onViewportChange);

    const t1 = setTimeout(() => {
      try {
        map.invalidateSize();
        renderAreaLabels();
      } catch {}
    }, 180);
    const t2 = setTimeout(() => {
      try {
        map.invalidateSize();
        renderAreaLabels();
      } catch {}
    }, 520);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      map.off('zoomend moveend', onViewportChange);
      map.remove();
      mapRef.current = null;
      baseLayerGroupRef.current = null;
      labelsLayerGroupRef.current = null;
      routeLayerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap base tile layers cleanly when user switches Streets / Satellite / OSM
  useEffect(() => {
    const baseGroup = baseLayerGroupRef.current;
    if (!baseGroup) return;

    baseGroup.clearLayers();

    if (mapStyle === 'satellite') {
      L.tileLayer(ESRI_IMAGERY, { maxZoom: 19 }).addTo(baseGroup);
      L.tileLayer(ESRI_TRANSPORT_OVERLAY, { maxZoom: 19, opacity: 0.9 }).addTo(baseGroup);
      L.tileLayer(ESRI_PLACES_OVERLAY, { maxZoom: 19 }).addTo(baseGroup);
    } else {
      // Crisp clean OpenStreetMap street tiles (clean white/cool-gray editorial tone — no yellow tint!)
      L.tileLayer(OSM_TILES, { maxZoom: 19 }).addTo(baseGroup);
    }

    renderAreaLabels();
  }, [mapStyle, renderAreaLabels]);

  // Draw route polylines & rich named pins whenever route / GPS changes
  useEffect(() => {
    const map = mapRef.current;
    const group = routeLayerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Secondary leg (dashed preview of upcoming Vendor -> Buyer leg OR completed trail)
    if (secondaryRoute && secondaryRoute.coordinates.length > 1) {
      L.polyline(secondaryRoute.coordinates, {
        color: mapStyle === 'satellite' ? '#e4e4e7' : isDark ? '#a1a1aa' : '#71717a',
        weight: 3.5,
        opacity: 0.72,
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
          : mapStyle === 'satellite' || isDark
          ? '#f59e0b'
          : '#09090b';

      L.polyline(activeRoute.coordinates, {
        color: mapStyle === 'satellite' ? '#09090b' : isDark ? '#09090b' : '#ffffff',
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

    // Pin 1: Vendor Pickup (with street/area subtitle!)
    L.marker([pickupPt.lat, pickupPt.lng], {
      icon: createPinIcon('pickup', isDark, {
        isActiveTarget: isHeadingToPickup,
        subtitle: pickupSubtitle,
      }),
      zIndexOffset: isHeadingToPickup ? 350 : 100,
    })
      .bindTooltip(`<strong>1. Vendor Pickup:</strong> ${pickupLabel}`, {
        direction: 'top',
        offset: [0, -22],
      })
      .addTo(group);

    // Pin 2: Shopper Drop-Off (with street/area subtitle!)
    L.marker([dropoffPt.lat, dropoffPt.lng], {
      icon: createPinIcon('dropoff', isDark, {
        isActiveTarget: !isHeadingToPickup && status !== 'delivered',
        subtitle: dropoffSubtitle,
      }),
      zIndexOffset: !isHeadingToPickup ? 350 : 100,
    })
      .bindTooltip(`<strong>2. Buyer Drop-Off:</strong> ${dropoffLabel}`, {
        direction: 'top',
        offset: [0, -22],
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
    renderAreaLabels();
  }, [
    activeRoute,
    secondaryRoute,
    pickupPt,
    dropoffPt,
    riderGps,
    riderTag,
    isDark,
    mapStyle,
    status,
    pickupLabel,
    pickupSubtitle,
    dropoffLabel,
    dropoffSubtitle,
    isHeadingToPickup,
    hasLiveGps,
    fitBoundsNow,
    renderAreaLabels,
  ]);

  useEffect(() => {
    if (recenterSignal > 0) fitBoundsNow();
  }, [recenterSignal, fitBoundsNow]);

  useEffect(() => {
    if (zoomSignal.seq > 0 && mapRef.current) {
      const m = mapRef.current;
      m.setZoom(m.getZoom() + zoomSignal.delta, { animate: true });
    }
  }, [zoomSignal]);

  return <div ref={containerRef} className="w-full h-full z-0" />;
}

// Native Google Maps Canvas — automatically used whenever NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is configured!
function GoogleMapsCanvas({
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
  mapStyle,
  recenterSignal,
  zoomSignal,
}: LeafletCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gmapRef = useRef<any>(null);
  const overlaysRef = useRef<any[]>([]);

  const fitBoundsNow = useCallback(() => {
    const map = gmapRef.current;
    const gm = (window as any).google?.maps;
    if (!map || !gm) return;

    const bounds = new gm.LatLngBounds();
    let count = 0;
    if (activeRoute?.coordinates?.length) {
      activeRoute.coordinates.forEach(([lat, lng]) => {
        bounds.extend({ lat, lng });
        count++;
      });
    }
    if (hasLiveGps && riderGps) {
      bounds.extend({ lat: riderGps.lat, lng: riderGps.lng });
      count++;
    }
    bounds.extend({ lat: pickupPt.lat, lng: pickupPt.lng });
    count++;
    if (!isHeadingToPickup || !hasLiveGps) {
      bounds.extend({ lat: dropoffPt.lat, lng: dropoffPt.lng });
      count++;
    }
    if (count >= 2) {
      map.fitBounds(bounds, { top: 56, right: 56, bottom: 56, left: 56 });
    } else {
      map.setCenter({ lat: pickupPt.lat, lng: pickupPt.lng });
      map.setZoom(15);
    }
  }, [activeRoute, hasLiveGps, riderGps, pickupPt, dropoffPt, isHeadingToPickup]);

  useEffect(() => {
    const el = containerRef.current;
    const gm = (window as any).google?.maps;
    if (!el || !gm || gmapRef.current) return;

    gmapRef.current = new gm.Map(el, {
      center: { lat: pickupPt.lat, lng: pickupPt.lng },
      zoom: 14,
      disableDefaultUI: true,
      gestureHandling: 'greedy',
      mapTypeId: mapStyle === 'satellite' ? 'hybrid' : 'roadmap',
    });

    return () => {
      overlaysRef.current.forEach((o) => {
        try {
          o.setMap(null);
        } catch {}
      });
      overlaysRef.current = [];
      gmapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (gmapRef.current) {
      gmapRef.current.setMapTypeId(mapStyle === 'satellite' ? 'hybrid' : 'roadmap');
    }
  }, [mapStyle]);

  useEffect(() => {
    const map = gmapRef.current;
    const gm = (window as any).google?.maps;
    if (!map || !gm) return;

    overlaysRef.current.forEach((o) => {
      try {
        o.setMap(null);
      } catch {}
    });
    overlaysRef.current = [];

    if (secondaryRoute && secondaryRoute.coordinates.length > 1) {
      const dashed = new gm.Polyline({
        path: secondaryRoute.coordinates.map(([lat, lng]) => ({ lat, lng })),
        strokeOpacity: 0,
        icons: [
          {
            icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.75, scale: 3, strokeColor: '#71717a' },
            offset: '0',
            repeat: '14px',
          },
        ],
        map,
      });
      overlaysRef.current.push(dashed);
    }

    if (activeRoute && activeRoute.coordinates.length > 1) {
      const mainColor =
        status === 'delivered' ? '#059669' : isHeadingToPickup && hasLiveGps ? '#0284c7' : '#09090b';
      const line = new gm.Polyline({
        path: activeRoute.coordinates.map(([lat, lng]) => ({ lat, lng })),
        strokeColor: mainColor,
        strokeOpacity: 0.96,
        strokeWeight: 5,
        map,
      });
      overlaysRef.current.push(line);
    }

    const vendorMarker = new gm.Marker({
      position: { lat: pickupPt.lat, lng: pickupPt.lng },
      map,
      title: `1. Vendor Pickup: ${pickupLabel}`,
      label: { text: '1. VENDOR', color: '#ffffff', fontWeight: '700', fontSize: '10px' },
      icon: {
        path: gm.SymbolPath.CIRCLE,
        scale: 13,
        fillColor: isHeadingToPickup ? '#0284c7' : '#09090b',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 2.5,
      },
    });
    overlaysRef.current.push(vendorMarker);

    const buyerMarker = new gm.Marker({
      position: { lat: dropoffPt.lat, lng: dropoffPt.lng },
      map,
      title: `2. Buyer Drop-Off: ${dropoffLabel}`,
      label: { text: '2. BUYER', color: '#ffffff', fontWeight: '700', fontSize: '10px' },
      icon: {
        path: gm.SymbolPath.CIRCLE,
        scale: 13,
        fillColor: '#059669',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 2.5,
      },
    });
    overlaysRef.current.push(buyerMarker);

    if (hasLiveGps && riderGps) {
      const riderMarker = new gm.Marker({
        position: { lat: riderGps.lat, lng: riderGps.lng },
        map,
        zIndex: 999,
        title: riderTag === 'YOU' ? 'Your Live Location' : `${riderTag} (Live GPS)`,
        label: { text: riderTag, color: '#ffffff', fontWeight: '700', fontSize: '9px' },
        icon: {
          path: gm.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: '#c4972e',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 3,
        },
      });
      overlaysRef.current.push(riderMarker);
    }

    fitBoundsNow();
  }, [activeRoute, secondaryRoute, pickupPt, dropoffPt, riderGps, riderTag, status, pickupLabel, dropoffLabel, isHeadingToPickup, hasLiveGps, fitBoundsNow]);

  useEffect(() => {
    if (recenterSignal > 0) fitBoundsNow();
  }, [recenterSignal, fitBoundsNow]);

  useEffect(() => {
    if (zoomSignal.seq > 0 && gmapRef.current) {
      gmapRef.current.setZoom((gmapRef.current.getZoom() || 14) + zoomSignal.delta);
    }
  }, [zoomSignal]);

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
  heightClassName = 'h-[260px] sm:h-[310px]',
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
  const [mapStyle, setMapStyle] = useState<MapStyleMode>('map');
  const [useGoogleMaps, setUseGoogleMaps] = useState(false);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [zoomSignal, setZoomSignal] = useState({ delta: 0, seq: 0 });

  useEffect(() => {
    if (!GOOGLE_MAPS_API_KEY) return;
    let active = true;
    loadGoogleMapsSdk(GOOGLE_MAPS_API_KEY).then((ok) => {
      if (active && ok) setUseGoogleMaps(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const isHeadingToPickup =
    viewer !== 'partner' && (status === 'unassigned' || status === 'assigned' || status === 'accepted');
  const hasLiveGps = Boolean(riderGps && Number.isFinite(riderGps.lat) && Number.isFinite(riderGps.lng));
  const riderTag = viewer === 'rider' ? 'YOU' : riderName ? riderName.split(' ')[0].toUpperCase().slice(0, 8) : 'RIDER';

  const pickupSubtitle = useMemo(() => shortPlaceText(pickupAddress, pickupCity), [pickupAddress, pickupCity]);
  const dropoffSubtitle = useMemo(() => shortPlaceText(dropoffAddress, dropoffCity), [dropoffAddress, dropoffCity]);

  const nextStreetBanner = useMemo(() => {
    if (!activeRoute?.steps?.length) return null;
    const namedStep =
      activeRoute.steps.find((s) => s.roadName && s.maneuverType !== 'arrive') || activeRoute.steps[0];
    if (!namedStep) return null;
    return `${namedStep.instruction}${namedStep.distanceMeters > 0 ? ` · ${namedStep.distanceText}` : ''}`;
  }, [activeRoute]);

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

  // Geocode pickup & dropoff addresses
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

  // Compute real OSRM driving route for the active stage
  useEffect(() => {
    let cancelled = false;
    setIsCalculating(true);

    (async () => {
      const gpsPoint: GeoPoint | null =
        hasLiveGps && riderGps
          ? { lat: riderGps.lat, lng: riderGps.lng, resolvedLabel: 'Rider Live Location', precision: 'gps' }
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

  const cycleMapStyle = () => {
    setMapStyle((prev) => (prev === 'map' ? 'satellite' : 'map'));
  };

  const mapStyleLabel = mapStyle === 'satellite' ? 'Satellite' : useGoogleMaps ? 'Google' : 'Map';

  // Never invert real satellite imagery or native Google Maps!
  const tileFilterClass =
    useGoogleMaps || mapStyle === 'satellite'
      ? 'irisi-map-satellite'
      : isDark
      ? 'irisi-map-dark'
      : 'irisi-map-light';

  const MapCanvasComponent = useGoogleMaps ? GoogleMapsCanvas : LeafletCanvas;

  const renderMapViewport = (fullMode: boolean) => (
    <div
      className={`relative isolate z-0 w-full ${fullMode ? 'flex-1 min-h-0' : heightClassName} ${tileFilterClass}`}
    >
      <MapCanvasComponent
        pickupPt={pickupPt}
        dropoffPt={dropoffPt}
        pickupLabel={pickupLabel}
        pickupSubtitle={pickupSubtitle}
        dropoffLabel={dropoffLabel}
        dropoffSubtitle={dropoffSubtitle}
        riderGps={riderGps}
        riderTag={riderTag}
        activeRoute={activeRoute}
        secondaryRoute={secondaryRoute}
        isHeadingToPickup={isHeadingToPickup}
        hasLiveGps={hasLiveGps}
        status={status}
        isDark={isDark}
        mapStyle={mapStyle}
        recenterSignal={recenterSignal}
        zoomSignal={zoomSignal}
      />

      {/* Top-Left Real Distance + Active Stage Pill */}
      <div className="absolute top-3 left-3 z-[450] flex items-center gap-1.5 flex-wrap max-w-[calc(100%-130px)] pointer-events-none">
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

      {/* Top-Right Controls: Layer Switcher (Map / Satellite / OSM), Full Screen, Recenter & Zoom */}
      <div className="absolute top-3 right-3 z-[450] flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={cycleMapStyle}
            title="Switch Map / Satellite / OSM view"
            className="h-9 px-2.5 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm text-[var(--text-primary)] flex items-center justify-center gap-1 hover:scale-105 transition-transform cursor-pointer text-[11px] font-medium"
          >
            <Layers className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
            <span>{mapStyleLabel}</span>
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

        {/* Zoom + / - and Recenter vertical stack */}
        <div className="flex flex-col rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setZoomSignal((z) => ({ delta: 1, seq: z.seq + 1 }))}
            title="Zoom in"
            className="h-8 w-8 text-[var(--text-primary)] flex items-center justify-center hover:bg-[var(--bg-secondary)] cursor-pointer border-b border-[var(--border-subtle)]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomSignal((z) => ({ delta: -1, seq: z.seq + 1 }))}
            title="Zoom out"
            className="h-8 w-8 text-[var(--text-primary)] flex items-center justify-center hover:bg-[var(--bg-secondary)] cursor-pointer border-b border-[var(--border-subtle)]"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setRecenterSignal((n) => n + 1)}
            title="Recenter route"
            className="h-8 w-8 text-[var(--text-primary)] flex items-center justify-center hover:bg-[var(--bg-secondary)] cursor-pointer"
          >
            <LocateFixed className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom-Left Live Road Street Guidance Pill */}
      <div className="absolute bottom-2.5 left-3 z-[450] pointer-events-none flex flex-col items-start gap-1 max-w-[calc(100%-56px)]">
        {nextStreetBanner && status !== 'delivered' && (
          <div className="px-2.5 py-1 rounded-xl bg-[var(--text-primary)]/90 text-[var(--bg-primary)] backdrop-blur-md shadow-sm text-[10.5px] font-medium flex items-center gap-1.5 max-w-full">
            <CornerUpRight className="h-3 w-3 shrink-0 text-[var(--gold-accent)]" />
            <span className="truncate">{nextStreetBanner}</span>
          </div>
        )}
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
        {showControls && renderControlsBar(false)}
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
