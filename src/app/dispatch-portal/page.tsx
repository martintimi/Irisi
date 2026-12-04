'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Truck, MapPin, Phone, Navigation, CheckCircle2,
  Radio, Wallet, LogOut, RefreshCw, Camera, Send,
  MessageCircle, Bike, Car, ArrowRight, User, KeyRound,
  Play, X, Compass, Award, AlertCircle, Loader2, Sun, Moon,
  Sparkles, ShieldCheck
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { useStore } from '@/lib/store/useStore';
import BrandWordmark from '@/components/common/BrandWordmark';
import {
  DispatchJobStatus,
  PublicDispatchRider,
  normalizePhoneDigits,
} from '@/lib/config/dispatchConfig';
import { Tilt3DCard, KineticDispatchButton } from '@/components/dispatch/Tilt3DCard';

const Dispatch3DScene = dynamic(() => import('@/components/dispatch/Dispatch3DScene'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[250px] rounded-3xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex flex-col items-center justify-center gap-2">
      <Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" />
      <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-[var(--text-muted)]">
        Loading 3D View...
      </span>
    </div>
  ),
});

interface DispatchJobItem {
  jobId: string;
  orderId: string;
  orderNumber: string;
  vendorKey: string;
  vendorId: string;
  vendorName: string;
  vendorPhone: string;
  vendorLogo: string;
  pickupAddress: string;
  pickupCity: string;
  pickupState: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  dropoffAddress: string;
  dropoffCity: string;
  dropoffState: string;
  deliveryMethod: string;
  zoneTier: string;
  isInterstate: boolean;
  shippingFee: number;
  riderEarning: number;
  packageWeightKg: number;
  packageDimensions: string;
  itemCount: number;
  itemsPreview: Array<{ productName: string; size: string; quantity: number; imageUrl: string }>;
  trackingStage: number;
  packageStatus: string;
  dispatchStatus: DispatchJobStatus;
  assignedRiderId: string;
  assignedRiderName: string;
  assignedRiderPhone: string;
  waybillNumber: string;
  checkpointNote: string;
  preDispatchProofUrl: string;
  deliveryProofUrl: string;
  interstatePartner?: {
    partnerName: string;
    partnerPhone: string;
    parkOrCourier: string;
    waybillCode?: string;
    vehiclePlate?: string;
    handedOffAt?: string;
  } | null;
  createdAt: string;
  lastUpdated: string;
  deliveredAt?: string | null;
}

const RIDER_SESSION_KEY = 'irisi_dispatch_rider_session';

const DEMO_RIDER: PublicDispatchRider = {
  id: 'demo-rider-ijebu',
  fullName: 'Tunde Adeyemi',
  companyName: 'Ijebu Express Dispatch',
  phone: '08031234567',
  whatsapp: '08031234567',
  email: 'dispatch@irisimi.ng',
  vehicleType: 'motorbike',
  plateNumber: 'OGN-442-QD',
  baseCity: 'Ijebu-Ode',
  baseState: 'Ogun',
  coverageZones: ['Ijebu-Ode', 'Ogun', 'Lagos', 'Interstate'],
  handlesInterstate: true,
  bankName: 'GTBank',
  accountNumber: '0123456789',
  accountName: 'Tunde Adeyemi',
  status: 'active',
  isOnline: true,
  createdAt: new Date().toISOString(),
};

const INITIAL_DEMO_JOBS: DispatchJobItem[] = [
  {
    jobId: 'demo-ord-1::kemi-atelier',
    orderId: 'demo-ord-1',
    orderNumber: '#IR-8492',
    vendorKey: 'kemi-atelier',
    vendorId: 'kemi-atelier',
    vendorName: 'Maison Kemi Couture',
    vendorPhone: '+2348035550101',
    vendorLogo: '',
    pickupAddress: '14 Folagbade Street, Ijebu-Ode, Ogun State',
    pickupCity: 'Ijebu-Ode',
    pickupState: 'Ogun',
    customerName: 'Damilola Balogun',
    customerPhone: '+2348094440202',
    customerEmail: 'damilola@example.com',
    dropoffAddress: '22 GRA Quarter, Awujale Road, Ijebu-Ode, Ogun State',
    dropoffCity: 'Ijebu-Ode',
    dropoffState: 'Ogun',
    deliveryMethod: 'doorstep',
    zoneTier: 'Same-City',
    isInterstate: false,
    shippingFee: 1500,
    riderEarning: 1275,
    packageWeightKg: 1.2,
    packageDimensions: '34×26×8cm',
    itemCount: 2,
    itemsPreview: [
      { productName: 'Onyx Silk Senator Set', size: 'L', quantity: 1, imageUrl: '/images/no-product.svg' },
      { productName: 'Handcrafted Leather Palms', size: '44', quantity: 1, imageUrl: '/images/no-product.svg' },
    ],
    trackingStage: 3,
    packageStatus: 'dispatched',
    dispatchStatus: 'in_transit',
    assignedRiderId: 'demo-rider-ijebu',
    assignedRiderName: 'Tunde Adeyemi',
    assignedRiderPhone: '08031234567',
    waybillNumber: 'IR-DSP-849210',
    checkpointNote: 'Collected from Folagbade studio · Heading to GRA via Ibadan Road',
    preDispatchProofUrl: '',
    deliveryProofUrl: '',
    interstatePartner: null,
    createdAt: new Date(Date.now() - 45 * 60000).toISOString(),
    lastUpdated: new Date(Date.now() - 10 * 60000).toISOString(),
  },
  {
    jobId: 'demo-ord-2::velvet-house',
    orderId: 'demo-ord-2',
    orderNumber: '#IR-8504',
    vendorKey: 'velvet-house',
    vendorId: 'velvet-house',
    vendorName: 'Velvet Loom Studios',
    vendorPhone: '+2348027770303',
    vendorLogo: '',
    pickupAddress: '8 Ondo Road Plaza, Ijebu-Ode, Ogun State',
    pickupCity: 'Ijebu-Ode',
    pickupState: 'Ogun',
    customerName: 'Chidinma Okafor',
    customerPhone: '+2348189990404',
    customerEmail: 'chidinma@example.com',
    dropoffAddress: '19 Admiralty Way, Lekki Phase 1, Lagos State',
    dropoffCity: 'Lekki',
    dropoffState: 'Lagos',
    deliveryMethod: 'doorstep',
    zoneTier: 'Regional',
    isInterstate: true,
    shippingFee: 3500,
    riderEarning: 2975,
    packageWeightKg: 1.8,
    packageDimensions: '38×28×10cm',
    itemCount: 1,
    itemsPreview: [
      { productName: 'Champagne Satin Boubou Gown', size: 'M', quantity: 1, imageUrl: '/images/no-product.svg' },
    ],
    trackingStage: 2,
    packageStatus: 'packing',
    dispatchStatus: 'assigned',
    assignedRiderId: 'demo-rider-ijebu',
    assignedRiderName: 'Tunde Adeyemi',
    assignedRiderPhone: '08031234567',
    waybillNumber: '',
    checkpointNote: 'Ready for pickup at brand studio · Interstate Lagos partner eligible',
    preDispatchProofUrl: '',
    deliveryProofUrl: '',
    interstatePartner: null,
    createdAt: new Date(Date.now() - 20 * 60000).toISOString(),
    lastUpdated: new Date(Date.now() - 5 * 60000).toISOString(),
  },
];

const INITIAL_DEMO_POOL: DispatchJobItem[] = [
  {
    jobId: 'demo-ord-3::noir-footwear',
    orderId: 'demo-ord-3',
    orderNumber: '#IR-8519',
    vendorKey: 'noir-footwear',
    vendorId: 'noir-footwear',
    vendorName: 'Noir Craft Footwear',
    vendorPhone: '+2348051110505',
    vendorLogo: '',
    pickupAddress: '31 Tai Solarin Way, Ijebu-Ode, Ogun State',
    pickupCity: 'Ijebu-Ode',
    pickupState: 'Ogun',
    customerName: 'Seyi Ogunleye',
    customerPhone: '+2348062220606',
    customerEmail: 'seyi@example.com',
    dropoffAddress: '45 Oke-Ilewo Avenue, Abeokuta, Ogun State',
    dropoffCity: 'Abeokuta',
    dropoffState: 'Ogun',
    deliveryMethod: 'doorstep',
    zoneTier: 'Within State',
    isInterstate: false,
    shippingFee: 2500,
    riderEarning: 2125,
    packageWeightKg: 1.4,
    packageDimensions: '34×22×12cm',
    itemCount: 1,
    itemsPreview: [
      { productName: 'Hand-Stitched Suede Loafers', size: '43', quantity: 1, imageUrl: '/images/no-product.svg' },
    ],
    trackingStage: 2,
    packageStatus: 'packing',
    dispatchStatus: 'unassigned',
    assignedRiderId: '',
    assignedRiderName: '',
    assignedRiderPhone: '',
    waybillNumber: '',
    checkpointNote: '',
    preDispatchProofUrl: '',
    deliveryProofUrl: '',
    interstatePartner: null,
    createdAt: new Date(Date.now() - 8 * 60000).toISOString(),
    lastUpdated: new Date(Date.now() - 8 * 60000).toISOString(),
  },
];

const QUICK_CHECKPOINTS = [
  'Heading to brand studio for pickup',
  'Parcel collected · On the road now',
  '15 mins away from shopper drop-off',
  'Handed to regional linehaul driver',
];

function getMapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

function getWhatsAppUrl(phone: string, text: string): string {
  const digits = normalizePhoneDigits(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function getVehicleIcon(type?: string) {
  if (type === 'car' || type === 'van') return <Car className="h-3.5 w-3.5" />;
  if (type === 'interstate_partner') return <Truck className="h-3.5 w-3.5" />;
  return <Bike className="h-3.5 w-3.5" />;
}

export default function DispatchRiderPortalPage() {
  const { theme, toggleTheme } = useStore();
  const isDark = theme === 'dark';

  // Auth & Session State
  const [rider, setRider] = useState<PublicDispatchRider | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Login Form
  const [loginId, setLoginId] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Live Missions State
  const [activeJobs, setActiveJobs] = useState<DispatchJobItem[]>([]);
  const [poolJobs, setPoolJobs] = useState<DispatchJobItem[]>([]);
  const [completedJobs, setCompletedJobs] = useState<DispatchJobItem[]>([]);
  const [stats, setStats] = useState({
    activeCount: 0,
    poolCount: 0,
    completedCount: 0,
    totalEarnings: 0,
    activePotentialEarnings: 0,
  });
  const [isLoadingJobs, setIsLoadingJobs] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  // Tabs (Desktop & Mobile)
  const [activeTab, setActiveTab] = useState<'active' | 'pool' | 'wallet' | 'profile'>('active');

  // Action & Modals State
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'neutral' | 'emerald' | 'rose' } | null>(null);
  const [checkpointInput, setCheckpointInput] = useState('');
  const [isUploadingPod, setIsUploadingPod] = useState(false);
  const [pendingPodUrl, setPendingPodUrl] = useState('');
  const podInputRef = useRef<HTMLInputElement | null>(null);

  // Interstate Partner Handoff Modal
  const [handoffJob, setHandoffJob] = useState<DispatchJobItem | null>(null);
  const [partnerName, setPartnerName] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [parkOrCourier, setParkOrCourier] = useState('');
  const [partnerWaybill, setPartnerWaybill] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');

  const showToast = useCallback((text: string, tone: 'neutral' | 'emerald' | 'rose' = 'neutral') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(RIDER_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.id) setRider(parsed);
      }
    } catch {}
  }, []);

  const fetchLiveJobs = useCallback(
    async (targetRiderId: string, silent = false) => {
      if (!targetRiderId || isDemoMode) return;
      if (!silent) setIsLoadingJobs(true);
      try {
        const res = await fetch(`/api/dispatch/jobs?riderId=${encodeURIComponent(targetRiderId)}`, {
          cache: 'no-store',
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setActiveJobs(data.myActiveJobs || []);
          setPoolJobs(data.poolJobs || []);
          setCompletedJobs(data.completedJobs || []);
          if (data.stats) setStats(data.stats);
          if (data.rider) {
            setRider(data.rider);
            try {
              localStorage.setItem(RIDER_SESSION_KEY, JSON.stringify(data.rider));
            } catch {}
          }
        }
      } catch (err) {
        console.error('Error loading dispatch jobs:', err);
      } finally {
        if (!silent) setIsLoadingJobs(false);
      }
    },
    [isDemoMode]
  );

  useEffect(() => {
    if (!rider || isDemoMode) return;
    fetchLiveJobs(rider.id);

    const channel = supabase
      .channel(`dispatch-rider-live-${rider.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        fetchLiveJobs(rider.id, true);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [rider?.id, isDemoMode, fetchLiveJobs]);

  const handleEnterDemo = () => {
    setIsDemoMode(true);
    setRider(DEMO_RIDER);
    setActiveJobs(INITIAL_DEMO_JOBS);
    setPoolJobs(INITIAL_DEMO_POOL);
    setCompletedJobs([]);
    setStats({
      activeCount: INITIAL_DEMO_JOBS.length,
      poolCount: INITIAL_DEMO_POOL.length,
      completedCount: 14,
      totalEarnings: 31850,
      activePotentialEarnings: INITIAL_DEMO_JOBS.reduce((s, j) => s + j.riderEarning, 0),
    });
    setSelectedJobId(INITIAL_DEMO_JOBS[0].jobId);
    showToast('Demo Preview active — spin the 3D city model & test every delivery step.', 'neutral');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);
    try {
      const res = await fetch('/api/dispatch/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: loginId.trim(),
          accessCode: loginPin.trim().toUpperCase(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.rider) {
        setIsDemoMode(false);
        setRider(data.rider);
        try {
          localStorage.setItem(RIDER_SESSION_KEY, JSON.stringify(data.rider));
        } catch {}
        showToast(data.message || `Welcome back, ${data.rider.fullName}.`, 'emerald');
      } else {
        setLoginError(data.error || 'Invalid login details.');
      }
    } catch {
      setLoginError('Network error signing in. Please try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setRider(null);
    setIsDemoMode(false);
    setActiveJobs([]);
    setPoolJobs([]);
    setCompletedJobs([]);
    setSelectedJobId(null);
    try {
      localStorage.removeItem(RIDER_SESSION_KEY);
    } catch {}
  };

  const handleToggleOnline = async () => {
    if (!rider) return;
    const nextOnline = !rider.isOnline;
    setRider({ ...rider, isOnline: nextOnline });
    if (isDemoMode) {
      showToast(nextOnline ? 'Status set to Online — receiving dispatch runs.' : 'Status set to Offline.', nextOnline ? 'emerald' : 'neutral');
      return;
    }
    try {
      const res = await fetch('/api/dispatch/riders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rider.id, isOnline: nextOnline }),
      });
      if (res.ok) {
        showToast(nextOnline ? 'Online — ready for dispatch pings.' : 'Offline — new run alerts paused.', nextOnline ? 'emerald' : 'neutral');
      }
    } catch {}
  };

  const featuredJob: DispatchJobItem | null = useMemo(() => {
    const allVisible = [...activeJobs, ...poolJobs, ...completedJobs];
    if (selectedJobId) {
      const found = allVisible.find((j) => j.jobId === selectedJobId);
      if (found) return found;
    }
    return activeJobs[0] || poolJobs[0] || completedJobs[0] || null;
  }, [activeJobs, poolJobs, completedJobs, selectedJobId]);

  const handlePodUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isDemoMode) {
      setPendingPodUrl(URL.createObjectURL(file));
      showToast('Proof of delivery photo attached (Demo).', 'emerald');
      return;
    }
    setIsUploadingPod(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setPendingPodUrl(data.url);
        showToast('Delivery proof photo uploaded.', 'emerald');
      } else {
        showToast(data.error || 'Could not upload delivery proof.', 'rose');
      }
    } catch {
      showToast('Network error uploading photo.', 'rose');
    } finally {
      setIsUploadingPod(false);
      if (e.target) e.target.value = '';
    }
  };

  const executeJobAction = async (
    job: DispatchJobItem,
    action: 'accept' | 'picked_up' | 'in_transit' | 'delivered' | 'add_interstate_partner',
    extra?: Record<string, any>
  ) => {
    if (!rider) return;
    setBusyActionId(`${job.jobId}:${action}`);

    if (isDemoMode) {
      await new Promise((r) => setTimeout(r, 400));
      const nowIso = new Date().toISOString();
      if (action === 'accept') {
        const claimed: DispatchJobItem = {
          ...job,
          assignedRiderId: rider.id,
          assignedRiderName: rider.fullName,
          dispatchStatus: 'accepted',
          checkpointNote: `${rider.fullName} accepted run · heading to ${job.vendorName}`,
          lastUpdated: nowIso,
        };
        setPoolJobs((prev) => prev.filter((p) => p.jobId !== job.jobId));
        setActiveJobs((prev) => [claimed, ...prev.filter((p) => p.jobId !== job.jobId)]);
        setSelectedJobId(claimed.jobId);
        setActiveTab('active');
        showToast(`Run ${job.orderNumber} accepted — head to ${job.vendorName}.`, 'emerald');
      } else if (action === 'picked_up') {
        setActiveJobs((prev) =>
          prev.map((j) =>
            j.jobId === job.jobId
              ? {
                  ...j,
                  dispatchStatus: 'picked_up',
                  trackingStage: 3,
                  waybillNumber: j.waybillNumber || `IR-DSP-${Math.floor(100000 + Math.random() * 900000)}`,
                  checkpointNote: extra?.checkpointNote || `Collected from ${j.vendorName} · on the way`,
                  lastUpdated: nowIso,
                }
              : j
          )
        );
        showToast('Pickup confirmed — live scooter tracking is now active.', 'neutral');
      } else if (action === 'in_transit') {
        setActiveJobs((prev) =>
          prev.map((j) =>
            j.jobId === job.jobId
              ? {
                  ...j,
                  dispatchStatus: 'in_transit',
                  trackingStage: 3,
                  checkpointNote: extra?.checkpointNote || 'En route to drop-off',
                  lastUpdated: nowIso,
                }
              : j
          )
        );
        setCheckpointInput('');
        showToast('Live checkpoint shared with shopper.', 'neutral');
      } else if (action === 'add_interstate_partner') {
        const ip = extra?.interstatePartner;
        setActiveJobs((prev) =>
          prev.map((j) =>
            j.jobId === job.jobId
              ? {
                  ...j,
                  dispatchStatus: 'in_transit',
                  trackingStage: 3,
                  interstatePartner: ip,
                  waybillNumber: ip?.waybillCode || j.waybillNumber || 'IR-INT-44021',
                  checkpointNote: `Handed off to ${ip?.partnerName} (${ip?.parkOrCourier})`,
                  lastUpdated: nowIso,
                }
              : j
          )
        );
        setHandoffJob(null);
        showToast(`Interstate partner ${ip?.partnerName} synced to shopper tracking.`, 'emerald');
      } else if (action === 'delivered') {
        const doneJob: DispatchJobItem = {
          ...job,
          dispatchStatus: 'delivered',
          trackingStage: 4,
          deliveredAt: nowIso,
          deliveryProofUrl: extra?.deliveryProofUrl || pendingPodUrl || '',
          checkpointNote: 'Delivered · Buyer 48h inspection window started',
        };
        setActiveJobs((prev) => prev.filter((j) => j.jobId !== job.jobId));
        setCompletedJobs((prev) => [doneJob, ...prev]);
        setStats((prev) => ({
          ...prev,
          activeCount: Math.max(0, prev.activeCount - 1),
          completedCount: prev.completedCount + 1,
          totalEarnings: prev.totalEarnings + job.riderEarning,
        }));
        setSelectedJobId(doneJob.jobId);
        setPendingPodUrl('');
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.55 },
          colors: ['#c4972e', '#10b981', '#18181b'],
        });
        showToast(`Delivered! ₦${job.riderEarning.toLocaleString()} added to your payout balance.`, 'emerald');
      }
      setBusyActionId(null);
      return;
    }

    try {
      const res = await fetch('/api/dispatch/jobs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: job.orderId,
          orderNumber: job.orderNumber,
          vendorKey: job.vendorKey,
          riderId: rider.id,
          action,
          ...(extra || {}),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || 'Status updated live.', action === 'delivered' || action === 'accept' ? 'emerald' : 'neutral');
        if (action === 'delivered') {
          setPendingPodUrl('');
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.55 },
            colors: ['#c4972e', '#10b981', '#18181b'],
          });
        }
        if (action === 'in_transit') setCheckpointInput('');
        if (action === 'add_interstate_partner') setHandoffJob(null);
        if (action === 'accept') {
          setActiveTab('active');
          setSelectedJobId(job.jobId);
        }
        await fetchLiveJobs(rider.id, true);
      } else {
        showToast(data.error || 'Could not update dispatch run.', 'rose');
      }
    } catch {
      showToast('Network error updating dispatch run.', 'rose');
    } finally {
      setBusyActionId(null);
    }
  };

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  // =========================================================================
  // 1. QUIET-LUXURY ÌRÍSÍ DISPATCH LOGIN (CLEAN GALLERY LIGHT + 3D STUDIO GLOBE)
  // =========================================================================
  if (!rider) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col justify-between transition-colors">
        {/* Clean Editorial Top Bar */}
        <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 backdrop-blur-xl sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BrandWordmark size="sm" withSubtitle={false} />
              <span className="h-4 w-[1px] bg-[var(--border-subtle)]" />
              <span className="text-[11px] font-mono-luxury uppercase tracking-[0.18em] text-[var(--text-muted)]">
                Dispatch Partner
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="h-9 w-9 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <Link
                href="/"
                className="px-4 py-2 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[11px] font-mono-luxury uppercase tracking-wider text-[var(--text-primary)] hover:border-[var(--border-hover)]"
              >
                Marketplace
              </Link>
            </div>
          </div>
        </header>

        {/* Main Split Editorial Layout */}
        <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 my-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left: Clean Porcelain 3D Architectural Globe & Floating ÌRÍSÍ Box */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-7 space-y-4"
            >
              <div className="h-[260px] sm:h-[360px] lg:h-[440px] w-full shadow-sm rounded-3xl">
                <Dispatch3DScene mode="globe" isDark={isDark} className="h-full w-full" />
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                {[
                  { label: 'Instant Alerts', value: 'SMS & Email' },
                  { label: 'Live Sync', value: 'Shopper Tracking' },
                  { label: 'Interstate', value: 'Partner Handoff' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center shadow-xs"
                  >
                    <span className="text-[9.5px] font-mono-luxury uppercase tracking-widest text-[var(--text-muted)] block">
                      {item.label}
                    </span>
                    <span className="text-xs font-medium text-[var(--text-primary)] mt-0.5 block">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right: Crisp White ÌRÍSÍ Sign-In Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="lg:col-span-5"
            >
              <Tilt3DCard
                intensity={3}
                className="p-6 sm:p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm space-y-6"
              >
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono-luxury uppercase tracking-[0.2em] text-[var(--gold-accent)]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Verified Logistics Partner</span>
                  </span>
                  <h1 className="font-editorial text-3xl sm:text-4xl font-normal text-[var(--text-primary)] leading-tight">
                    Dispatch Rider Portal
                  </h1>
                  <p className="text-xs text-[var(--text-secondary)] font-light leading-relaxed">
                    Sign in with your phone number and 6-character Access PIN to accept pickups, update deliveries live, and track your payouts.
                  </p>
                </div>

                {loginError && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)] block">
                      Phone Number or Email
                    </label>
                    <div className="relative">
                      <Phone className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={loginId}
                        onChange={(e) => setLoginId(e.target.value)}
                        placeholder="e.g. 08031234567"
                        className="w-full h-11 pl-10 pr-4 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-primary)] focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)] block">
                      6-Character Access PIN
                    </label>
                    <div className="relative">
                      <KeyRound className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={loginPin}
                        onChange={(e) => setLoginPin(e.target.value.toUpperCase())}
                        placeholder="e.g. X7K9M2"
                        maxLength={12}
                        className="w-full h-11 pl-10 pr-4 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs font-mono-luxury tracking-[0.22em] uppercase text-[var(--text-primary)] placeholder:text-[var(--text-muted)] placeholder:tracking-normal focus:border-[var(--text-primary)] focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoggingIn}
                    className="w-full h-12 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] font-mono-luxury uppercase tracking-[0.14em] text-[11px] hover:opacity-90 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isLoggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                    <span>{isLoggingIn ? 'Signing In...' : 'Sign In to Portal'}</span>
                  </button>
                </form>

                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
                  <button
                    type="button"
                    onClick={handleEnterDemo}
                    className="w-full h-11 px-4 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-mono-luxury uppercase tracking-wider text-[var(--text-primary)] flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 text-[var(--gold-accent)] fill-current" />
                    <span>Preview 3D Dispatch Demo</span>
                  </button>
                  <p className="text-[11px] text-center text-[var(--text-muted)] font-light">
                    New dispatch rider? Your Access PIN is issued from ÌRÍSÍ Admin.
                  </p>
                </div>
              </Tilt3DCard>
            </motion.div>
          </div>
        </main>

        <footer className="py-4 text-center text-[10px] font-mono-luxury uppercase tracking-[0.18em] text-[var(--text-muted)] border-t border-[var(--border-subtle)]">
          ÌRÍSÍ Logistics · Same-City &amp; Interstate Partner Dispatch
        </footer>
      </div>
    );
  }

  // =========================================================================
  // 2. AUTHENTICATED ÌRÍSÍ DISPATCH PORTAL (PURE GALLERY LIGHT / DARK ADAPTIVE)
  // =========================================================================
  const getNextActionMeta = (job: DispatchJobItem) => {
    if (job.dispatchStatus === 'unassigned' || job.dispatchStatus === 'assigned') {
      return {
        action: 'accept' as const,
        label: job.dispatchStatus === 'unassigned' ? 'Claim & Accept Run' : 'Accept Dispatch Run',
        sublabel: `Earn ₦${job.riderEarning.toLocaleString()} · Pickup at ${job.vendorName}`,
        tone: 'primary' as const,
      };
    }
    if (job.dispatchStatus === 'accepted') {
      return {
        action: 'picked_up' as const,
        label: 'Confirm Parcel Picked Up',
        sublabel: 'Starts live tracking & notifies the shopper',
        tone: 'primary' as const,
      };
    }
    return {
      action: 'delivered' as const,
      label: 'Mark Delivered',
      sublabel: `Starts 48h buyer check & credits ₦${job.riderEarning.toLocaleString()}`,
      tone: 'emerald' as const,
    };
  };

  const renderJobCard = (job: DispatchJobItem, isPool = false) => {
    const isSelected = featuredJob?.jobId === job.jobId;
    const nextMeta = getNextActionMeta(job);
    const isBusy = busyActionId?.startsWith(job.jobId);

    const statusDot =
      job.dispatchStatus === 'delivered'
        ? 'bg-emerald-500'
        : job.dispatchStatus === 'in_transit' || job.dispatchStatus === 'picked_up'
        ? 'bg-[var(--gold-accent)]'
        : job.dispatchStatus === 'accepted'
        ? 'bg-sky-500'
        : 'bg-zinc-400';

    return (
      <Tilt3DCard
        key={job.jobId}
        intensity={2.8}
        onClick={() => setSelectedJobId(job.jobId)}
        className={`rounded-2xl bg-[var(--bg-surface)] border transition-all cursor-pointer shadow-xs ${
          isSelected
            ? 'border-[var(--text-primary)] ring-1 ring-[var(--text-primary)]/10'
            : 'border-[var(--border-subtle)] hover:border-[var(--border-hover)]'
        }`}
      >
        {/* Card Header Strip */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-editorial text-lg text-[var(--text-primary)] leading-none">
                {job.orderNumber}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[10px] font-mono-luxury text-[var(--text-secondary)]">
                <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
                <span className="capitalize">{job.dispatchStatus.replace('_', ' ')}</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[10px] font-mono-luxury text-[var(--text-muted)]">
                {job.zoneTier}
              </span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-light block mt-0.5">
              {job.itemCount} {job.itemCount === 1 ? 'piece' : 'pieces'} · {job.packageWeightKg}kg
              {job.waybillNumber ? ` · #${job.waybillNumber}` : ''}
            </span>
          </div>

          <div className="text-right shrink-0">
            <span className="text-[9.5px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)] block">
              Payout
            </span>
            <span className="font-editorial text-xl text-emerald-600 dark:text-emerald-400 leading-none">
              ₦{job.riderEarning.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Route Details: Pickup (Brand) -> Drop-Off (Shopper) */}
        <div className="px-4 sm:px-5 py-4 space-y-3.5 relative">
          <div className="absolute left-[27px] sm:left-[31px] top-8 bottom-8 w-[1px] bg-[var(--border-subtle)]" />

          {/* Pickup */}
          <div className="flex items-start gap-3">
            <div className="h-5 w-5 rounded-full bg-[var(--bg-secondary)] border border-[var(--text-primary)] flex items-center justify-center shrink-0 mt-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-primary)]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)]">
                  Pickup · <strong className="text-[var(--text-primary)] font-medium">{job.vendorName}</strong>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {job.vendorPhone && (
                    <a
                      href={`tel:${job.vendorPhone}`}
                      onClick={(e) => e.stopPropagation()}
                      className="h-7 w-7 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--text-primary)] flex items-center justify-center"
                      title="Call Brand"
                    >
                      <Phone className="h-3 w-3" />
                    </a>
                  )}
                  <a
                    href={getMapsUrl(job.pickupAddress)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="h-7 w-7 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center"
                    title="Open Pickup in Maps"
                  >
                    <Navigation className="h-3 w-3" />
                  </a>
                </div>
              </div>
              <p className="text-xs text-[var(--text-secondary)] font-light mt-0.5 leading-snug">
                {job.pickupAddress}
              </p>
            </div>
          </div>

          {/* Drop-Off */}
          <div className="flex items-start gap-3">
            <div className="h-5 w-5 rounded-full bg-emerald-500/10 border border-emerald-600/50 flex items-center justify-center shrink-0 mt-0.5">
              <MapPin className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Drop-Off · <strong className="text-[var(--text-primary)] font-medium">{job.customerName}</strong>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {job.customerPhone && (
                    <>
                      <a
                        href={`tel:${job.customerPhone}`}
                        onClick={(e) => e.stopPropagation()}
                        className="h-7 w-7 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--text-primary)] flex items-center justify-center"
                        title="Call Shopper"
                      >
                        <Phone className="h-3 w-3" />
                      </a>
                      <a
                        href={getWhatsAppUrl(
                          job.customerPhone,
                          `Hi ${job.customerName}, I'm ${rider.fullName} from ÌRÍSÍ Dispatch delivering your order ${job.orderNumber}.`
                        )}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="h-7 w-7 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center"
                        title="WhatsApp Shopper"
                      >
                        <MessageCircle className="h-3 w-3" />
                      </a>
                    </>
                  )}
                  <a
                    href={getMapsUrl(job.dropoffAddress)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="h-7 w-7 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center"
                    title="Open Drop-off in Maps"
                  >
                    <Navigation className="h-3 w-3" />
                  </a>
                </div>
              </div>
              <p className="text-xs text-[var(--text-secondary)] font-light mt-0.5 leading-snug">
                {job.dropoffAddress}
              </p>
            </div>
          </div>
        </div>

        {/* Live Checkpoint or Interstate Partner Strip */}
        {(job.interstatePartner || job.checkpointNote) && (
          <div className="px-4 sm:px-5 pb-3 space-y-2">
            {job.interstatePartner && (
              <div className="px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-primary)] flex items-center justify-between gap-2">
                <span className="truncate">
                  Interstate Partner: <strong>{job.interstatePartner.partnerName}</strong> ({job.interstatePartner.parkOrCourier})
                </span>
                <a
                  href={`tel:${job.interstatePartner.partnerPhone}`}
                  onClick={(e) => e.stopPropagation()}
                  className="text-[var(--gold-accent)] font-mono-luxury text-[10.5px] shrink-0 underline"
                >
                  Call
                </a>
              </div>
            )}

            {job.checkpointNote && (
              <div className="px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] flex items-center gap-2">
                <Radio className="h-3 w-3 text-[var(--gold-accent)] shrink-0" />
                <span className="truncate">{job.checkpointNote}</span>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        {job.dispatchStatus !== 'delivered' && (
          <div
            className="px-4 sm:px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <KineticDispatchButton
              label={nextMeta.label}
              sublabel={nextMeta.sublabel}
              tone={nextMeta.tone}
              loading={Boolean(isBusy)}
              onClick={() =>
                executeJobAction(
                  job,
                  nextMeta.action,
                  nextMeta.action === 'delivered' && pendingPodUrl
                    ? { deliveryProofUrl: pendingPodUrl }
                    : undefined
                )
              }
              icon={
                nextMeta.action === 'delivered' ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )
              }
            />

            {!isPool && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setHandoffJob(job);
                    setPartnerName(job.interstatePartner?.partnerName || '');
                    setPartnerPhone(job.interstatePartner?.partnerPhone || '');
                    setParkOrCourier(job.interstatePartner?.parkOrCourier || '');
                    setPartnerWaybill(job.interstatePartner?.waybillCode || job.waybillNumber || '');
                    setVehiclePlate(job.interstatePartner?.vehiclePlate || '');
                  }}
                  className="h-9 px-3 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-hover)] text-[10.5px] font-mono-luxury uppercase text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Truck className="h-3.5 w-3.5" />
                  <span>Interstate Partner</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedJobId(job.jobId);
                    podInputRef.current?.click();
                  }}
                  className="h-9 px-3 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-hover)] text-[10.5px] font-mono-luxury uppercase text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>{pendingPodUrl && isSelected ? 'Proof Added ✓' : 'Delivery Photo'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </Tilt3DCard>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] pb-24 md:pb-12 transition-colors">
      <input
        ref={podInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePodUpload}
        className="hidden"
      />

      {/* Toast Banner */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md"
          >
            <div
              className={`px-4 py-3 rounded-2xl border shadow-lg backdrop-blur-xl text-xs flex items-center gap-2.5 ${
                toast.tone === 'emerald'
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : toast.tone === 'rose'
                  ? 'bg-rose-600 text-white border-rose-500'
                  : 'bg-[var(--text-primary)] text-[var(--bg-primary)] border-[var(--border-subtle)]'
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{toast.text}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clean Sticky ÌRÍSÍ Top Bar (Matches Vendor Portal & Shopper Header) */}
      <header className="sticky top-0 z-40 bg-[var(--bg-surface)]/90 backdrop-blur-xl border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="hidden sm:block shrink-0">
              <BrandWordmark size="sm" withSubtitle={false} />
            </div>
            <span className="hidden sm:block h-5 w-[1px] bg-[var(--border-subtle)]" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-editorial text-xl text-[var(--text-primary)] truncate leading-none">
                  {rider.fullName}
                </span>
                {isDemoMode && (
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[9.5px] font-mono-luxury uppercase text-[var(--gold-accent)] shrink-0">
                    Demo
                  </span>
                )}
              </div>
              <span className="text-[11px] text-[var(--text-muted)] font-light flex items-center gap-1.5 mt-0.5 truncate">
                {getVehicleIcon(rider.vehicleType)}
                <span>
                  {rider.baseCity}, {rider.baseState}
                  {rider.handlesInterstate ? ' · Interstate Ready' : ''}
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Online / Offline Status Pill */}
            <button
              type="button"
              onClick={handleToggleOnline}
              className={`px-3.5 py-1.5 rounded-full border text-[10.5px] font-mono-luxury uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                rider.isOnline
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                  : 'bg-[var(--bg-secondary)] border-[var(--border-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  rider.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'
                }`}
              />
              <span>{rider.isOnline ? 'Online' : 'Offline'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {!isDemoMode && (
              <button
                type="button"
                onClick={() => fetchLiveJobs(rider.id)}
                className="h-9 w-9 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                title="Refresh Runs"
              >
                <RefreshCw className={`h-4 w-4 ${isLoadingJobs ? 'animate-spin text-[var(--gold-accent)]' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="h-9 w-9 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-rose-500 flex items-center justify-center cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Clean 4-Card KPI Strip (Exact ÌRÍSÍ Quiet-Luxury Card Rhythm) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Tilt3DCard
            intensity={3}
            onClick={() => setActiveTab('active')}
            className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs cursor-pointer"
          >
            <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)]">
              Active Runs
            </span>
            <div className="flex items-end justify-between mt-1.5">
              <span className="font-editorial text-3xl text-[var(--text-primary)] leading-none">
                {activeJobs.length}
              </span>
              <span className="text-[10.5px] font-mono-luxury text-[var(--gold-accent)]">
                +₦{activeJobs.reduce((s, j) => s + j.riderEarning, 0).toLocaleString()}
              </span>
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            intensity={3}
            onClick={() => setActiveTab('pool')}
            className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs cursor-pointer"
          >
            <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)]">
              Open Pool
            </span>
            <div className="flex items-end justify-between mt-1.5">
              <span className="font-editorial text-3xl text-[var(--text-primary)] leading-none">
                {poolJobs.length}
              </span>
              <span className="text-[10.5px] font-mono-luxury text-[var(--text-muted)]">
                1-Tap Claim
              </span>
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            intensity={3}
            onClick={() => setActiveTab('wallet')}
            className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs cursor-pointer"
          >
            <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)]">
              Delivered
            </span>
            <div className="flex items-end justify-between mt-1.5">
              <span className="font-editorial text-3xl text-[var(--text-primary)] leading-none">
                {stats.completedCount || completedJobs.length}
              </span>
              <span className="text-[10.5px] font-mono-luxury text-emerald-600 dark:text-emerald-400">
                Verified
              </span>
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            intensity={3}
            onClick={() => setActiveTab('wallet')}
            className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs cursor-pointer"
          >
            <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)]">
              Total Earned
            </span>
            <div className="flex items-end justify-between mt-1.5">
              <span className="font-editorial text-2xl sm:text-3xl text-emerald-600 dark:text-emerald-400 leading-none">
                ₦{stats.totalEarnings.toLocaleString()}
              </span>
              <Wallet className="h-4 w-4 text-[var(--text-muted)]" />
            </div>
          </Tilt3DCard>
        </div>

        {/* 2-Column Responsive Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 5 COLS: INTERACTIVE 3D STUDIO ROUTE MAP + TELEMETRY */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
            <div className="h-[260px] sm:h-[310px] lg:h-[350px] w-full shadow-xs rounded-3xl">
              <Dispatch3DScene
                mode="route"
                isDark={isDark}
                status={featuredJob?.dispatchStatus || 'unassigned'}
                originLabel={
                  featuredJob
                    ? `${featuredJob.vendorName} (${featuredJob.pickupCity})`
                    : `${rider.baseCity} Hub`
                }
                destinationLabel={
                  featuredJob
                    ? `${featuredJob.dropoffCity}, ${featuredJob.dropoffState}`
                    : 'Ready for Dispatch'
                }
                zoneTier={featuredJob?.zoneTier || 'Live Route'}
                className="h-full w-full"
              />
            </div>

            {featuredJob && (
              <div className="p-4 sm:p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[9.5px] font-mono-luxury uppercase tracking-widest text-[var(--text-muted)] block">
                      Active Route Focus
                    </span>
                    <h2 className="font-editorial text-xl font-normal text-[var(--text-primary)] truncate">
                      {featuredJob.orderNumber} · {featuredJob.vendorName}
                    </h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[10px] font-mono-luxury uppercase text-[var(--text-secondary)] shrink-0">
                    {featuredJob.dispatchStatus.replace('_', ' ')}
                  </span>
                </div>

                {/* 4-Step Progress Bar */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { key: 'accepted', label: 'Accepted', step: 1 },
                    { key: 'picked_up', label: 'Picked Up', step: 2 },
                    { key: 'in_transit', label: 'Transit', step: 3 },
                    { key: 'delivered', label: 'Delivered', step: 4 },
                  ].map((s) => {
                    const currentStep =
                      featuredJob.dispatchStatus === 'delivered'
                        ? 4
                        : featuredJob.dispatchStatus === 'in_transit'
                        ? 3
                        : featuredJob.dispatchStatus === 'picked_up'
                        ? 2
                        : featuredJob.dispatchStatus === 'accepted'
                        ? 1
                        : 0;
                    const done = currentStep >= s.step;
                    return (
                      <div key={s.key} className="space-y-1 text-center">
                        <div
                          className={`h-1 rounded-full transition-all duration-500 ${
                            done
                              ? currentStep === 4
                                ? 'bg-emerald-500'
                                : 'bg-[var(--text-primary)]'
                              : 'bg-[var(--bg-secondary)]'
                          }`}
                        />
                        <span
                          className={`text-[9.5px] font-mono-luxury ${
                            done ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {s.label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Live Checkpoint Broadcaster */}
                {featuredJob.dispatchStatus !== 'delivered' && featuredJob.assignedRiderId === rider.id && (
                  <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
                    <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)] block">
                      Send Live Update to Shopper
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_CHECKPOINTS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => executeJobAction(featuredJob, 'in_transit', { checkpointNote: preset })}
                          className="px-2.5 py-1 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] border border-[var(--border-subtle)] text-[10.5px] text-[var(--text-secondary)] transition-colors cursor-pointer"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={checkpointInput}
                        onChange={(e) => setCheckpointInput(e.target.value)}
                        placeholder="Type custom transit note..."
                        className="flex-1 h-10 px-3.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-primary)] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!checkpointInput.trim() || Boolean(busyActionId)}
                        onClick={() =>
                          executeJobAction(featuredJob, 'in_transit', {
                            checkpointNote: checkpointInput.trim(),
                          })
                        }
                        className="h-10 px-4 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-[10.5px] font-mono-luxury uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <Send className="h-3 w-3" />
                        <span>Send</span>
                      </button>
                    </div>
                  </div>
                )}

                {pendingPodUrl && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                    <span className="flex items-center gap-2 truncate">
                      <Camera className="h-3.5 w-3.5 shrink-0" />
                      <span>Proof of delivery photo ready</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingPodUrl('')}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT 7 COLS: SEGMENTED CONTROLS + JOB CARDS */}
          <div className="lg:col-span-7 space-y-4">
            {/* Native iOS-Style Segmented Tabs (Exact Match to MobileVendorOrders) */}
            <div className="hidden md:grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              {[
                { id: 'active' as const, label: `My Runs (${activeJobs.length})` },
                { id: 'pool' as const, label: `Open Pool (${poolJobs.length})` },
                { id: 'wallet' as const, label: 'Earnings & Done' },
                { id: 'profile' as const, label: 'Profile' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`py-2 px-2 rounded-xl text-[11px] font-mono-luxury transition-all cursor-pointer ${
                    activeTab === t.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-subtle)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait">
              {activeTab === 'active' && (
                <motion.div
                  key="tab-active"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="space-y-3.5"
                >
                  {activeJobs.length === 0 ? (
                    <div className="p-10 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-3">
                      <Compass className="h-8 w-8 mx-auto text-[var(--text-muted)]" strokeWidth={1.5} />
                      <h3 className="font-editorial text-2xl font-normal text-[var(--text-primary)]">
                        No Active Runs Yet
                      </h3>
                      <p className="text-xs text-[var(--text-muted)] font-light max-w-sm mx-auto leading-relaxed">
                        Check the Open Pool tab to claim pickups in {rider.baseCity} &amp; {rider.baseState}, or keep your status Online for automatic SMS &amp; Email dispatch alerts.
                      </p>
                      {poolJobs.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('pool')}
                          className="px-5 py-2.5 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-[11px] font-mono-luxury uppercase tracking-wider cursor-pointer"
                        >
                          View {poolJobs.length} Open Pool Run{poolJobs.length > 1 ? 's' : ''}
                        </button>
                      )}
                    </div>
                  ) : (
                    activeJobs.map((job) => renderJobCard(job, false))
                  )}
                </motion.div>
              )}

              {activeTab === 'pool' && (
                <motion.div
                  key="tab-pool"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="space-y-3.5"
                >
                  {poolJobs.length === 0 ? (
                    <div className="p-10 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-3">
                      <Radio className="h-8 w-8 mx-auto text-[var(--gold-accent)] animate-pulse" strokeWidth={1.5} />
                      <h3 className="font-editorial text-2xl font-normal text-[var(--text-primary)]">
                        Scanning {rider.baseCity} &amp; {rider.baseState}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)] font-light max-w-sm mx-auto">
                        New paid orders in your coverage zone appear here automatically for 1-tap claiming.
                      </p>
                    </div>
                  ) : (
                    poolJobs.map((job) => renderJobCard(job, true))
                  )}
                </motion.div>
              )}

              {activeTab === 'wallet' && (
                <motion.div
                  key="tab-wallet"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="space-y-3.5"
                >
                  <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-[var(--text-muted)]">
                        Settlement Earnings
                      </span>
                      <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="font-editorial text-4xl text-[var(--text-primary)]">
                      ₦{stats.totalEarnings.toLocaleString()}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] font-light">
                      Payout Account:{' '}
                      <strong className="text-[var(--text-primary)] font-medium">
                        {rider.bankName || 'On File'} {rider.accountNumber ? `· ${rider.accountNumber}` : ''}
                      </strong>
                    </p>
                  </div>

                  {completedJobs.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)] font-light">
                      Completed runs &amp; payout records will appear here.
                    </div>
                  ) : (
                    completedJobs.map((job) => renderJobCard(job, false))
                  )}
                </motion.div>
              )}

              {activeTab === 'profile' && (
                <motion.div
                  key="tab-profile"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs space-y-5"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="h-12 w-12 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] flex items-center justify-center font-editorial text-2xl">
                      {rider.fullName.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-editorial text-2xl font-normal text-[var(--text-primary)]">
                        {rider.fullName}
                      </h3>
                      <span className="text-xs text-[var(--text-muted)] font-light">
                        {rider.companyName || 'ÌRÍSÍ Verified Dispatch Partner'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)] block">Primary Hub</span>
                      <span className="text-[var(--text-primary)] font-medium mt-0.5 block">
                        {rider.baseCity}, {rider.baseState}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)] block">Vehicle / Plate</span>
                      <span className="text-[var(--text-primary)] font-medium capitalize mt-0.5 block">
                        {rider.vehicleType.replace('_', ' ')} {rider.plateNumber ? `· ${rider.plateNumber}` : ''}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)] block">Contact &amp; Alerts</span>
                      <span className="text-[var(--text-primary)] font-medium mt-0.5 block">{rider.phone}</span>
                      {rider.email && <span className="text-[var(--text-muted)] text-[11px] block">{rider.email}</span>}
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)] block">Coverage Zones</span>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {(rider.coverageZones || []).map((z) => (
                          <span
                            key={z}
                            className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-[10px] font-mono-luxury"
                          >
                            {z}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Clean Native Mobile Bottom Navigation (Matches Vendor Portal & Shopper App) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-xl border-t border-[var(--border-subtle)] px-3 py-2">
        <div className="grid grid-cols-4 gap-1">
          {[
            { id: 'active' as const, label: 'Runs', icon: Navigation, count: activeJobs.length },
            { id: 'pool' as const, label: 'Pool', icon: Radio, count: poolJobs.length },
            { id: 'wallet' as const, label: 'Wallet', icon: Wallet, count: 0 },
            { id: 'profile' as const, label: 'Profile', icon: User, count: 0 },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-2 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  active
                    ? 'text-[var(--text-primary)] bg-[var(--bg-secondary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <div className="relative">
                  <Icon className="h-4 w-4" strokeWidth={active ? 2.2 : 1.7} />
                  {item.count > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 px-1.5 py-0.5 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-[9px] font-mono-luxury leading-none">
                      {item.count}
                    </span>
                  )}
                </div>
                <span className="text-[9.5px] font-mono-luxury uppercase tracking-wider">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Interstate Partner Handoff Bottom Sheet / Modal */}
      <AnimatePresence>
        {handoffJob && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setHandoffJob(null)}
          >
            <motion.div
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 32, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-[var(--gold-accent)]">
                    Interstate Partner Handoff
                  </span>
                  <h3 className="font-editorial text-2xl font-normal text-[var(--text-primary)]">
                    Attach Partner · {handoffJob.orderNumber}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setHandoffJob(null)}
                  className="h-9 w-9 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs text-[var(--text-secondary)] font-light leading-relaxed">
                Enter your interstate driver or logistics contact so the shopper can track and call them live on ÌRÍSÍ.
              </p>

              <div className="space-y-3">
                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="Interstate Partner / Driver Name *"
                  className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                />
                <input
                  type="tel"
                  value={partnerPhone}
                  onChange={(e) => setPartnerPhone(e.target.value)}
                  placeholder="Partner Phone Number *"
                  className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                />
                <input
                  type="text"
                  value={parkOrCourier}
                  onChange={(e) => setParkOrCourier(e.target.value)}
                  placeholder="Park / Linehaul / Courier (e.g. Lagos Express)"
                  className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={partnerWaybill}
                    onChange={(e) => setPartnerWaybill(e.target.value)}
                    placeholder="Waybill Code (Optional)"
                    className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    placeholder="Vehicle Plate (Optional)"
                    className="w-full h-11 px-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <KineticDispatchButton
                label="Sync Interstate Partner to Shopper"
                tone="primary"
                loading={Boolean(busyActionId)}
                disabled={!partnerName.trim() || !partnerPhone.trim()}
                onClick={() =>
                  executeJobAction(handoffJob, 'add_interstate_partner', {
                    interstatePartner: {
                      partnerName: partnerName.trim(),
                      partnerPhone: partnerPhone.trim(),
                      parkOrCourier: parkOrCourier.trim() || 'Interstate Partner Express',
                      waybillCode: partnerWaybill.trim(),
                      vehiclePlate: vehiclePlate.trim(),
                    },
                  })
                }
                icon={<Truck className="h-4 w-4" />}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
