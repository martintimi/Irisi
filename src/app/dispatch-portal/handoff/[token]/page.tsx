'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import confetti from 'canvas-confetti';
import {
  MapPin,
  Phone,
  MessageCircle,
  Navigation,
  CheckCircle2,
  Truck,
  Camera,
  Loader2,
  AlertCircle,
  Sun,
  Moon,
  ShieldCheck,
  User,
} from 'lucide-react';
import BrandWordmark from '@/components/common/BrandWordmark';
import { useStore } from '@/lib/store/useStore';
import { normalizePhoneDigits } from '@/lib/config/dispatchConfig';
import { buildGoogleMapsDirectionsUrl } from '@/lib/utils/dispatchRouting';

const LiveDispatchMap = dynamic(() => import('@/components/dispatch/LiveDispatchMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[260px] rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center">
      <Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" />
    </div>
  ),
});

interface HandoffSlip {
  token: string;
  orderId: string;
  orderNumber: string;
  vendorName: string;
  pickupAddress: string;
  pickupCity: string;
  pickupState: string;
  customerName: string;
  customerPhone: string;
  dropoffAddress: string;
  dropoffCity: string;
  dropoffState: string;
  waybillNumber: string;
  dispatchStatus: 'unassigned' | 'assigned' | 'accepted' | 'picked_up' | 'in_transit' | 'delivered';
  trackingStage: number;
  checkpointNote: string;
  deliveryProofUrl: string;
  riderLocation: { lat: number; lng: number; updatedAt?: string } | null;
  deliveredAt: string | null;
  primaryRiderName: string;
  primaryRiderPhone: string;
  interstatePartner: {
    partnerName: string;
    partnerPhone: string;
    parkOrCourier: string;
    waybillCode: string;
    handedOffAt: string;
    partnerStatus: string;
  };
  itemCount: number;
  packageWeightKg: number;
}

export default function InterstateHandoffSlipPage() {
  const params = useParams();
  const token = String(params?.token || '');
  const { theme, toggleTheme } = useStore();
  const isDark = theme === 'dark';

  const [slip, setSlip] = useState<HandoffSlip | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'emerald' | 'rose' | 'neutral' } | null>(null);

  const [podPhotoUrl, setPodPhotoUrl] = useState('');
  const [isUploadingPod, setIsUploadingPod] = useState(false);
  const podFileRef = useRef<HTMLInputElement | null>(null);

  // Live GPS sharing for Interstate Partner
  const [isSharingGps, setIsSharingGps] = useState(false);
  const [liveGps, setLiveGps] = useState<{ lat: number; lng: number; updatedAt?: string } | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastSyncRef = useRef<number>(0);

  const notify = useCallback((text: string, tone: 'emerald' | 'rose' | 'neutral' = 'neutral') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 4200);
  }, []);

  const loadSlip = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`/api/dispatch/handoff/${encodeURIComponent(token)}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success && data.slip) {
        setSlip(data.slip);
        if (data.slip.riderLocation) setLiveGps(data.slip.riderLocation);
        if (data.slip.deliveryProofUrl) setPodPhotoUrl(data.slip.deliveryProofUrl);
        setError('');
      } else {
        setError(data.error || 'This delivery handoff link is invalid or expired.');
      }
    } catch {
      setError('Could not load delivery slip. Please check your connection.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadSlip();
  }, [loadSlip]);

  // Clean up GPS watch on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const handleToggleGps = () => {
    if (isSharingGps) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setIsSharingGps(false);
      notify('Live GPS paused.', 'neutral');
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      notify('GPS is not supported on this browser.', 'rose');
      return;
    }

    setIsSharingGps(true);
    notify('Sharing live GPS to buyer tracking map...', 'emerald');

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          updatedAt: new Date().toISOString(),
        };
        setLiveGps(coords);
        const now = Date.now();
        if (now - lastSyncRef.current > 15000) {
          lastSyncRef.current = now;
          fetch(`/api/dispatch/handoff/${encodeURIComponent(token)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'update_gps', lat: coords.lat, lng: coords.lng }),
          }).catch(() => {});
        }
      },
      () => {
        setIsSharingGps(false);
        notify('Location permission denied. Allow GPS access in your browser settings.', 'rose');
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
  };

  const handlePodUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingPod(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setPodPhotoUrl(data.url);
        notify('Delivery photo attached.', 'emerald');
      } else {
        notify(data.error || 'Could not upload photo.', 'rose');
      }
    } catch {
      notify('Network error uploading photo.', 'rose');
    } finally {
      setIsUploadingPod(false);
      if (e.target) e.target.value = '';
    }
  };

  const runPartnerAction = async (action: 'out_for_delivery' | 'delivered') => {
    setBusyAction(action);
    try {
      const res = await fetch(`/api/dispatch/handoff/${encodeURIComponent(token)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          ...(podPhotoUrl ? { deliveryProofUrl: podPhotoUrl } : {}),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify(data.message || 'Updated!', 'emerald');
        if (action === 'delivered') {
          confetti({ particleCount: 80, spread: 68, origin: { y: 0.6 }, colors: ['#c4972e', '#10b981', '#18181b'] });
          if (watchIdRef.current !== null && navigator.geolocation) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
          }
          setIsSharingGps(false);
        }
        await loadSlip();
      } else {
        notify(data.error || 'Could not update delivery.', 'rose');
      }
    } catch {
      notify('Network error updating delivery.', 'rose');
    } finally {
      setBusyAction(null);
    }
  };

  const isDelivered = slip?.dispatchStatus === 'delivered' || Number(slip?.trackingStage || 0) >= 4;
  const isOutForDelivery = slip?.interstatePartner?.partnerStatus === 'out_for_delivery';

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] pb-16">
      <input
        ref={podFileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePodUpload}
        className="hidden"
      />

      {/* Minimal Header */}
      <header className="sticky top-0 z-30 h-14 px-4 bg-[var(--bg-surface)]/95 backdrop-blur-xl border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandWordmark size="sm" withSubtitle={false} />
          <span className="h-4 w-[1px] bg-[var(--border-subtle)]" />
          <span className="text-[10.5px] font-mono-luxury uppercase tracking-widest text-[var(--text-muted)]">
            Interstate Slip
          </span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="h-8 w-8 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
        >
          {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>
      </header>

      <main className="max-w-lg mx-auto px-4 py-5 space-y-5">
        {toast && (
          <div
            className={`px-4 py-3 rounded-2xl text-xs font-medium shadow-md ${
              toast.tone === 'emerald'
                ? 'bg-emerald-600 text-white'
                : toast.tone === 'rose'
                ? 'bg-rose-600 text-white'
                : 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
            }`}
          >
            {toast.text}
          </div>
        )}

        {isLoading ? (
          <div className="py-20 flex flex-col items-center gap-3 text-[var(--text-muted)] text-xs">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Loading interstate delivery slip...</span>
          </div>
        ) : error || !slip ? (
          <div className="p-6 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-3">
            <AlertCircle className="h-8 w-8 mx-auto text-rose-500" />
            <h1 className="font-editorial text-2xl font-normal">Delivery Slip Not Found</h1>
            <p className="text-xs text-[var(--text-secondary)]">{error || 'Invalid handoff link.'}</p>
          </div>
        ) : (
          <>
            {/* Top Order Banner */}
            <div className="p-5 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-[var(--text-muted)] block">
                    Zero-Login Partner Slip · No Account Needed
                  </span>
                  <h1 className="font-editorial text-2xl sm:text-3xl font-normal text-[var(--text-primary)] mt-0.5">
                    Order {slip.orderNumber}
                  </h1>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Assigned to <strong className="text-[var(--text-primary)]">{slip.interstatePartner.partnerName}</strong>
                    {slip.interstatePartner.parkOrCourier ? ` · ${slip.interstatePartner.parkOrCourier}` : ''}
                  </p>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-medium shrink-0 ${
                    isDelivered
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                      : isOutForDelivery
                      ? 'bg-[var(--gold-subtle)] text-[var(--gold-accent)]'
                      : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                  }`}
                >
                  {isDelivered ? 'Delivered ✓' : isOutForDelivery ? 'Out for Delivery' : 'In Transit'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
                {slip.waybillNumber && (
                  <span className="px-2.5 py-1 rounded-full bg-[var(--bg-secondary)] text-[var(--text-primary)] font-mono-luxury">
                    Waybill: {slip.waybillNumber}
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-full bg-[var(--bg-secondary)]">
                  {slip.itemCount} item{slip.itemCount === 1 ? '' : 's'} · {slip.packageWeightKg}kg
                </span>
              </div>
            </div>

            {/* REAL LIVE ROAD MAP WITH TURN-BY-TURN DIRECTIONS */}
            <LiveDispatchMap
              pickupAddress={slip.pickupAddress}
              pickupCity={slip.pickupCity}
              pickupState={slip.pickupState}
              pickupLabel={`${slip.vendorName} (${slip.pickupCity})`}
              dropoffAddress={slip.dropoffAddress}
              dropoffCity={slip.dropoffCity}
              dropoffState={slip.dropoffState}
              dropoffLabel={`${slip.customerName} (${slip.dropoffCity})`}
              status={isDelivered ? 'delivered' : 'in_transit'}
              riderGps={liveGps}
              isDark={isDark}
              heightClassName="h-[260px]"
              showControls
              showDirectionsToggle
              isSharingGps={isSharingGps}
              onToggleGps={!isDelivered ? handleToggleGps : undefined}
              viewer="partner"
            />

            {/* Buyer Drop-Off Card */}
            <div className="p-5 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
              <div className="flex items-start gap-3">
                <span className="h-9 w-9 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <MapPin className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                    Deliver To Shopper
                  </span>
                  <p className="text-sm font-medium text-[var(--text-primary)] mt-0.5">{slip.customerName}</p>
                  <p className="text-xs text-[var(--text-secondary)] font-light mt-0.5">{slip.dropoffAddress}</p>
                  {slip.customerPhone && (
                    <p className="text-xs font-mono-luxury text-[var(--text-primary)] mt-1">{slip.customerPhone}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {slip.customerPhone && (
                  <a
                    href={`tel:${slip.customerPhone}`}
                    className="h-10 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call</span>
                  </a>
                )}
                {slip.customerPhone && (
                  <a
                    href={`https://wa.me/${normalizePhoneDigits(slip.customerPhone)}?text=${encodeURIComponent(
                      `Hi ${slip.customerName}, I have your ÌRÍSÍ order ${slip.orderNumber} (${slip.waybillNumber}) for delivery.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="h-10 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                )}
                <a
                  href={buildGoogleMapsDirectionsUrl({
                    originCoords: liveGps ? { lat: liveGps.lat, lng: liveGps.lng } : null,
                    destinationAddress: slip.dropoffAddress,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="h-10 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>Maps</span>
                </a>
              </div>

              {/* Handed Over By Strip */}
              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <User className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  <span className="text-[var(--text-secondary)] truncate">
                    From: <strong className="text-[var(--text-primary)]">{slip.primaryRiderName}</strong> ({slip.pickupCity})
                  </span>
                </div>
                {slip.primaryRiderPhone && (
                  <a
                    href={`tel:${slip.primaryRiderPhone}`}
                    className="text-[11px] font-medium text-[var(--gold-accent)] underline shrink-0"
                  >
                    Call Rider
                  </a>
                )}
              </div>
            </div>

            {/* 2 Clear Completion Actions */}
            {isDelivered ? (
              <div className="p-5 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2">
                <CheckCircle2 className="h-8 w-8 mx-auto text-emerald-600 dark:text-emerald-400" />
                <h2 className="font-editorial text-2xl font-normal text-emerald-700 dark:text-emerald-400">
                  Delivery Completed
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Thank you, {slip.interstatePartner.partnerName}! The shopper, brand, and {slip.primaryRiderName} have all been notified.
                </p>
                {slip.deliveryProofUrl && (
                  <a
                    href={slip.deliveryProofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-xs underline text-emerald-700 dark:text-emerald-400 pt-1"
                  >
                    View Attached Delivery Photo
                  </a>
                )}
              </div>
            ) : (
              <div className="p-5 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
                <span className="text-xs font-medium text-[var(--text-primary)] block">
                  Update Delivery Progress
                </span>

                {!isOutForDelivery && (
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => runPartnerAction('out_for_delivery')}
                    className="w-full h-12 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-xs font-medium flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer disabled:opacity-50"
                  >
                    {busyAction === 'out_for_delivery' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Truck className="h-4 w-4" />
                    )}
                    <span>Arrived in {slip.dropoffCity || 'City'} · Out for Delivery</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => podFileRef.current?.click()}
                  className="w-full h-11 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isUploadingPod ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                  <span>{podPhotoUrl ? 'Delivery Photo Attached ✓ (Retake)' : 'Take Delivery Photo (Optional)'}</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => runPartnerAction('delivered')}
                  className="w-full h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-mono-luxury uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {busyAction === 'delivered' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span>Mark Package as Delivered</span>
                </button>

                <p className="text-[11px] text-[var(--text-muted)] text-center flex items-center justify-center gap-1 pt-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Instant SMS &amp; live map update to buyer and {slip.primaryRiderName}</span>
                </p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
