'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Truck, MapPin, Phone, Navigation, CheckCircle2, Package,
  Clock, ShieldCheck, Sparkles, Radio, Wallet, LogOut,
  RefreshCw, Camera, Send, ExternalLink, MessageCircle,
  Bike, Car, ArrowRight, Layers, User, KeyRound, Play, X,
  Compass, Award, ChevronRight, AlertCircle, Loader2
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import {
  DispatchJobStatus,
  PublicDispatchRider,
  normalizePhoneDigits,
} from '@/lib/config/dispatchConfig';
import { Tilt3DCard, KineticDispatchButton } from '@/components/dispatch/Tilt3DCard';

// Load Three.js 3D Canvas strictly client-side for zero SSR hydration overhead
const Dispatch3DScene = dynamic(() => import('@/components/dispatch/Dispatch3DScene'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[250px] rounded-[28px] bg-[#07070b] border border-white/10 flex flex-col items-center justify-center gap-2">
      <div className="h-10 w-10 rounded-full border-2 border-[var(--gold-accent)]/30 border-t-[var(--gold-accent)] animate-spin" />
      <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-zinc-400">
        Initializing 3D Spatial Radar...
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
  fullName: 'Tunde Adeyemi (Demo Fleet)',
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
  const [toast, setToast] = useState<{ text: string; tone: 'gold' | 'emerald' | 'rose' } | null>(null);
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

  const showToast = useCallback((text: string, tone: 'gold' | 'emerald' | 'rose' = 'gold') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 4200);
  }, []);

  // Hydrate saved rider session
  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(RIDER_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.id) {
          setRider(parsed);
        }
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

  // Load jobs when authenticated + subscribe to live Supabase Realtime order updates!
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

  // Enter Interactive 3D Demo Mode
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
    showToast('Interactive 3D Demo Fleet active — drag the 3D route & test all rider controls!', 'gold');
  };

  // Real Rider Login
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
        showToast(data.message || `Welcome back, ${data.rider.fullName}!`, 'emerald');
      } else {
        setLoginError(data.error || 'Invalid login details.');
      }
    } catch {
      setLoginError('Network error signing into Dispatch Portal.');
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
      showToast(nextOnline ? 'You are ONLINE — Radar scanning for pickups!' : 'You are OFFLINE — New pool alerts paused.', nextOnline ? 'emerald' : 'gold');
      return;
    }
    try {
      const res = await fetch('/api/dispatch/riders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rider.id, isOnline: nextOnline }),
      });
      if (res.ok) {
        showToast(nextOnline ? 'ONLINE — Ready for instant dispatch pings!' : 'OFFLINE — Paused new runs.', nextOnline ? 'emerald' : 'gold');
      }
    } catch {}
  };

  // Determine the featured job rendered inside the Live 3D WebGL Route Stage
  const featuredJob: DispatchJobItem | null = useMemo(() => {
    const allVisible = [...activeJobs, ...poolJobs, ...completedJobs];
    if (selectedJobId) {
      const found = allVisible.find((j) => j.jobId === selectedJobId);
      if (found) return found;
    }
    return activeJobs[0] || poolJobs[0] || completedJobs[0] || null;
  }, [activeJobs, poolJobs, completedJobs, selectedJobId]);

  // Proof of delivery photo upload
  const handlePodUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isDemoMode) {
      setPendingPodUrl(URL.createObjectURL(file));
      showToast('Proof of Delivery photo attached (Demo). Tap Mark Delivered!', 'emerald');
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
        showToast('Delivery proof photo uploaded!', 'emerald');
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

  // Advance job status (Accept / Picked Up / In Transit / Delivered / Interstate Partner)
  const executeJobAction = async (
    job: DispatchJobItem,
    action: 'accept' | 'picked_up' | 'in_transit' | 'delivered' | 'add_interstate_partner',
    extra?: Record<string, any>
  ) => {
    if (!rider) return;
    setBusyActionId(`${job.jobId}:${action}`);

    // Demo Mode live local state simulation (so 3D animation & confetti work immediately!)
    if (isDemoMode) {
      await new Promise((r) => setTimeout(r, 450));
      const nowIso = new Date().toISOString();
      if (action === 'accept') {
        const claimed: DispatchJobItem = {
          ...job,
          assignedRiderId: rider.id,
          assignedRiderName: rider.fullName,
          dispatchStatus: 'accepted',
          checkpointNote: `${rider.fullName} accepted run — heading to ${job.vendorName}`,
          lastUpdated: nowIso,
        };
        setPoolJobs((prev) => prev.filter((p) => p.jobId !== job.jobId));
        setActiveJobs((prev) => [claimed, ...prev.filter((p) => p.jobId !== job.jobId)]);
        setSelectedJobId(claimed.jobId);
        setActiveTab('active');
        showToast(`Run ${job.orderNumber} accepted! Head to ${job.vendorName}.`, 'emerald');
      } else if (action === 'picked_up') {
        setActiveJobs((prev) =>
          prev.map((j) =>
            j.jobId === job.jobId
              ? {
                  ...j,
                  dispatchStatus: 'picked_up',
                  trackingStage: 3,
                  waybillNumber: j.waybillNumber || `IR-DSP-${Math.floor(100000 + Math.random() * 900000)}`,
                  checkpointNote: extra?.checkpointNote || `Collected from ${j.vendorName} — on the way!`,
                  lastUpdated: nowIso,
                }
              : j
          )
        );
        showToast('Pickup confirmed! 3D parcel is now gliding live along the route!', 'gold');
      } else if (action === 'in_transit') {
        setActiveJobs((prev) =>
          prev.map((j) =>
            j.jobId === job.jobId
              ? {
                  ...j,
                  dispatchStatus: 'in_transit',
                  trackingStage: 3,
                  checkpointNote: extra?.checkpointNote || 'En route to drop-off destination',
                  lastUpdated: nowIso,
                }
              : j
          )
        );
        setCheckpointInput('');
        showToast('Live transit checkpoint synced to shopper tracking!', 'gold');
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
                  checkpointNote: `Handed off to interstate partner ${ip?.partnerName} (${ip?.parkOrCourier})`,
                  lastUpdated: nowIso,
                }
              : j
          )
        );
        setHandoffJob(null);
        showToast(`Interstate partner ${ip?.partnerName} attached & synced to buyer!`, 'emerald');
      } else if (action === 'delivered') {
        const doneJob: DispatchJobItem = {
          ...job,
          dispatchStatus: 'delivered',
          trackingStage: 4,
          deliveredAt: nowIso,
          deliveryProofUrl: extra?.deliveryProofUrl || pendingPodUrl || '',
          checkpointNote: 'Delivered · Buyer 48h inspection window active',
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
          particleCount: 95,
          spread: 75,
          origin: { y: 0.55 },
          colors: ['#e6c367', '#10b981', '#ffffff'],
        });
        showToast(`₦${job.riderEarning.toLocaleString()} credited! Delivery verified & shopper notified.`, 'emerald');
      }
      setBusyActionId(null);
      return;
    }

    // Live Production API Execution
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
        showToast(data.message || 'Status updated live!', action === 'delivered' || action === 'accept' ? 'emerald' : 'gold');
        if (action === 'delivered') {
          setPendingPodUrl('');
          confetti({
            particleCount: 95,
            spread: 75,
            origin: { y: 0.55 },
            colors: ['#e6c367', '#10b981', '#ffffff'],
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
      <div className="min-h-screen bg-[#050508] flex items-center justify-center">
        <div className="h-10 w-10 rounded-full border-2 border-[#e6c367]/30 border-t-[#e6c367] animate-spin" />
      </div>
    );
  }

  // =========================================================================
  // 1. 3D LUXURY RIDER LOGIN GATE (DESKTOP SPLIT + MOBILE NATIVE)
  // =========================================================================
  if (!rider) {
    return (
      <div className="min-h-screen bg-[#050508] text-white relative overflow-hidden">
        {/* Background Atmospheric Gradients */}
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            background:
              'radial-gradient(circle at 18% 20%, rgba(230,195,103,0.14), transparent 46%), radial-gradient(circle at 82% 80%, rgba(16,185,129,0.11), transparent 46%)',
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 min-h-screen flex flex-col justify-between gap-6">
          {/* Top Brand Strip */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#e6c367] to-[#9e7724] text-black flex items-center justify-center font-editorial text-xl shadow-lg shadow-[#e6c367]/20">
                Ì
              </div>
              <div>
                <span className="font-editorial text-xl tracking-[0.16em] text-white block leading-none">
                  ÌRÍSÍ DISPATCH
                </span>
                <span className="text-[10px] font-mono-luxury uppercase tracking-[0.22em] text-[#e6c367]">
                  Spatial Logistics Fleet
                </span>
              </div>
            </div>

            <Link
              href="/"
              className="px-4 py-2 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-mono-luxury uppercase tracking-wider text-zinc-300 hover:text-white hover:border-[#e6c367]/40 transition-all"
            >
              Marketplace →
            </Link>
          </div>

          {/* Center 3D Globe + Login Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center my-auto">
            {/* Interactive 3D Geodesic Dispatch Globe */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="lg:col-span-7 space-y-4"
            >
              <div className="h-[270px] sm:h-[380px] lg:h-[460px] w-full">
                <Dispatch3DScene mode="globe" className="h-full w-full" />
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                {[
                  { label: 'Instant Alerts', value: 'SMS + Email' },
                  { label: 'Live Tracking', value: '3D Route Sync' },
                  { label: 'Interstate', value: 'Partner Handoff' },
                ].map((pill) => (
                  <div
                    key={pill.label}
                    className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 backdrop-blur-md text-center"
                  >
                    <span className="text-[9px] font-mono-luxury uppercase tracking-widest text-zinc-400 block">
                      {pill.label}
                    </span>
                    <span className="text-xs font-mono-luxury text-[#e6c367] mt-0.5 block">
                      {pill.value}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right: Tactile 3D Glass Login Form */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <Tilt3DCard
                intensity={5}
                className="p-6 sm:p-8 rounded-[30px] bg-white/[0.045] border border-white/15 backdrop-blur-2xl shadow-2xl space-y-6"
              >
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e6c367]/15 border border-[#e6c367]/35 text-[10px] font-mono-luxury uppercase tracking-widest text-[#e6c367]">
                    <Radio className="h-3 w-3 animate-pulse" />
                    <span>Verified Rider Access</span>
                  </span>
                  <h1 className="font-editorial text-3xl sm:text-4xl font-normal text-white leading-tight pt-1">
                    Rider Command Portal
                  </h1>
                  <p className="text-xs text-zinc-400 font-light leading-relaxed">
                    Accept verified pickups, broadcast live progress to shoppers, hand off interstate parcels, and track every naira earned.
                  </p>
                </div>

                {loginError && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs font-mono-luxury flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono-luxury uppercase tracking-widest text-zinc-400 block">
                      Phone Number or Email
                    </label>
                    <div className="relative">
                      <Phone className="h-4 w-4 text-[#e6c367] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={loginId}
                        onChange={(e) => setLoginId(e.target.value)}
                        placeholder="e.g. 08031234567 or rider@gmail.com"
                        className="w-full h-12 pl-10 pr-4 rounded-2xl bg-black/50 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:border-[#e6c367] focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono-luxury uppercase tracking-widest text-zinc-400 block">
                      6-Character Access PIN
                    </label>
                    <div className="relative">
                      <KeyRound className="h-4 w-4 text-[#e6c367] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={loginPin}
                        onChange={(e) => setLoginPin(e.target.value.toUpperCase())}
                        placeholder="e.g. X7K9M2"
                        maxLength={12}
                        className="w-full h-12 pl-10 pr-4 rounded-2xl bg-black/50 border border-white/15 text-sm font-mono-luxury tracking-[0.25em] uppercase text-white placeholder:text-zinc-500 placeholder:tracking-normal focus:border-[#e6c367] focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <motion.button
                    type="submit"
                    disabled={isLoggingIn}
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#d4af37] via-[#f1d88a] to-[#c99b2e] text-black font-mono-luxury uppercase tracking-wider text-xs font-bold shadow-lg shadow-[#d4af37]/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isLoggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : <Compass className="h-4 w-4" />}
                    <span>{isLoggingIn ? 'Authenticating...' : 'Enter Rider Cockpit'}</span>
                  </motion.button>
                </form>

                <div className="pt-3 border-t border-white/10 space-y-3">
                  <button
                    type="button"
                    onClick={handleEnterDemo}
                    className="w-full py-3 px-4 rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-mono-luxury uppercase tracking-wider text-[#e6c367] flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Preview Interactive 3D Demo Fleet</span>
                  </button>
                  <p className="text-[11px] text-center text-zinc-500 font-light">
                    New dispatch partner? Ask ÌRÍSÍ Admin to onboard your phone &amp; issue your instant Access PIN.
                  </p>
                </div>
              </Tilt3DCard>
            </motion.div>
          </div>

          <div className="text-center text-[10px] font-mono-luxury uppercase tracking-[0.2em] text-zinc-600">
            ÌRÍSÍ Spatial Logistics · Built for City Riders &amp; Interstate Networks
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. AUTHENTICATED 3D SPATIAL DISPATCH COMMAND COCKPIT (DESKTOP & MOBILE)
  // =========================================================================
  const getNextActionMeta = (job: DispatchJobItem) => {
    if (job.dispatchStatus === 'unassigned' || job.dispatchStatus === 'assigned') {
      return {
        action: 'accept' as const,
        label: job.dispatchStatus === 'unassigned' ? 'Claim & Accept Run' : 'Accept Dispatch Run',
        sublabel: `Earn ₦${job.riderEarning.toLocaleString()} · Head to ${job.vendorName}`,
        tone: 'gold' as const,
      };
    }
    if (job.dispatchStatus === 'accepted') {
      return {
        action: 'picked_up' as const,
        label: 'Confirm Parcel Picked Up',
        sublabel: 'Alerts shopper & activates live transit tracking',
        tone: 'gold' as const,
      };
    }
    return {
      action: 'delivered' as const,
      label: 'Mark Delivered & Complete Run',
      sublabel: `Starts buyer 48h check & credits ₦${job.riderEarning.toLocaleString()}`,
      tone: 'emerald' as const,
    };
  };

  const renderJobCard = (job: DispatchJobItem, isPool = false) => {
    const isSelected = featuredJob?.jobId === job.jobId;
    const nextMeta = getNextActionMeta(job);
    const isBusy = busyActionId?.startsWith(job.jobId);

    return (
      <Tilt3DCard
        key={job.jobId}
        intensity={4}
        glowColor={job.dispatchStatus === 'delivered' ? 'emerald' : 'gold'}
        onClick={() => setSelectedJobId(job.jobId)}
        className={`p-4 sm:p-5 rounded-[26px] border backdrop-blur-xl transition-all cursor-pointer ${
          isSelected
            ? 'bg-white/[0.075] border-[#e6c367]/55 shadow-xl shadow-[#e6c367]/10'
            : 'bg-white/[0.035] border-white/10 hover:border-white/25'
        }`}
      >
        {/* Top Row: Order #, Zone Badge & Rider Payout */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono-luxury text-sm font-bold text-white">
                {job.orderNumber}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#e6c367]/15 border border-[#e6c367]/35 text-[10px] font-mono-luxury uppercase text-[#e6c367]">
                {job.zoneTier}
              </span>
              {job.isInterstate && (
                <span className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/35 text-[10px] font-mono-luxury uppercase text-sky-300">
                  Interstate
                </span>
              )}
            </div>
            <span className="text-[11px] font-mono-luxury text-zinc-400 block">
              {job.itemCount} {job.itemCount === 1 ? 'piece' : 'pieces'} · {job.packageWeightKg}kg
              {job.waybillNumber ? ` · #${job.waybillNumber}` : ''}
            </span>
          </div>

          <div className="text-right shrink-0">
            <span className="text-[9px] font-mono-luxury uppercase tracking-widest text-zinc-400 block">
              Your Payout
            </span>
            <span className="font-editorial text-xl sm:text-2xl text-emerald-400 leading-none">
              ₦{job.riderEarning.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Route Vertical Connector: Pickup (Brand) -> Drop-Off (Shopper) */}
        <div className="py-3.5 space-y-3 relative">
          <div className="absolute left-[11px] top-7 bottom-7 w-[1.5px] bg-gradient-to-b from-[#e6c367] via-white/25 to-emerald-400" />

          {/* Pickup Node */}
          <div className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-[#e6c367]/20 border border-[#e6c367] flex items-center justify-center shrink-0 mt-0.5">
              <span className="h-2 w-2 rounded-full bg-[#e6c367]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] font-mono-luxury uppercase tracking-widest text-[#e6c367]">
                  Pickup · {job.vendorName}
                </span>
                <div className="flex items-center gap-1.5">
                  {job.vendorPhone && (
                    <a
                      href={`tel:${job.vendorPhone}`}
                      onClick={(e) => e.stopPropagation()}
                      className="h-7 w-7 rounded-full bg-white/[0.08] hover:bg-[#e6c367] hover:text-black text-white flex items-center justify-center transition-colors"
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
                    className="h-7 w-7 rounded-full bg-white/[0.08] hover:bg-white hover:text-black text-zinc-300 flex items-center justify-center transition-colors"
                    title="Open Pickup in Maps"
                  >
                    <Navigation className="h-3 w-3" />
                  </a>
                </div>
              </div>
              <p className="text-xs text-zinc-200 leading-snug mt-0.5">{job.pickupAddress}</p>
            </div>
          </div>

          {/* Drop-off Node */}
          <div className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-emerald-500/20 border border-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <MapPin className="h-3 w-3 text-emerald-400" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] font-mono-luxury uppercase tracking-widest text-emerald-400">
                  Drop-Off · {job.customerName}
                </span>
                <div className="flex items-center gap-1.5">
                  {job.customerPhone && (
                    <>
                      <a
                        href={`tel:${job.customerPhone}`}
                        onClick={(e) => e.stopPropagation()}
                        className="h-7 w-7 rounded-full bg-emerald-500/20 hover:bg-emerald-400 hover:text-black text-emerald-300 flex items-center justify-center transition-colors"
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
                        className="h-7 w-7 rounded-full bg-white/[0.08] hover:bg-emerald-500 hover:text-black text-emerald-400 flex items-center justify-center transition-colors"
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
                    className="h-7 w-7 rounded-full bg-white/[0.08] hover:bg-white hover:text-black text-zinc-300 flex items-center justify-center transition-colors"
                    title="Open Drop-off in Maps"
                  >
                    <Navigation className="h-3 w-3" />
                  </a>
                </div>
              </div>
              <p className="text-xs text-zinc-200 leading-snug mt-0.5">{job.dropoffAddress}</p>
            </div>
          </div>
        </div>

        {/* Live Checkpoint or Interstate Partner Strip */}
        {job.interstatePartner && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-400/30 text-[11px] font-mono-luxury text-sky-300 flex items-center justify-between gap-2">
            <span className="truncate">
              Interstate Partner: <strong>{job.interstatePartner.partnerName}</strong> ({job.interstatePartner.parkOrCourier})
            </span>
            <a
              href={`tel:${job.interstatePartner.partnerPhone}`}
              onClick={(e) => e.stopPropagation()}
              className="underline shrink-0"
            >
              Call
            </a>
          </div>
        )}

        {job.checkpointNote && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-[11px] text-zinc-300 flex items-center gap-2">
            <Radio className="h-3.5 w-3.5 text-[#e6c367] shrink-0" />
            <span className="truncate">{job.checkpointNote}</span>
          </div>
        )}

        {/* Action Row */}
        {job.dispatchStatus !== 'delivered' && (
          <div className="pt-2 space-y-2" onClick={(e) => e.stopPropagation()}>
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
                  className="py-2 px-3 rounded-xl bg-white/[0.05] hover:bg-sky-500/15 border border-white/10 hover:border-sky-400/40 text-[10.5px] font-mono-luxury uppercase text-sky-300 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Truck className="h-3.5 w-3.5" />
                  <span>Interstate Handoff</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedJobId(job.jobId);
                    podInputRef.current?.click();
                  }}
                  className="py-2 px-3 rounded-xl bg-white/[0.05] hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-400/40 text-[10.5px] font-mono-luxury uppercase text-emerald-300 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>{pendingPodUrl && isSelected ? 'Proof Ready ✓' : 'Delivery Photo'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </Tilt3DCard>
    );
  };

  return (
    <div className="min-h-screen bg-[#050508] text-white pb-24 md:pb-12 relative overflow-x-hidden">
      {/* Hidden Proof-of-Delivery File Input */}
      <input
        ref={podInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePodUpload}
        className="hidden"
      />

      {/* Ambient Atmospheric Mesh */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 12% 14%, rgba(230,195,103,0.12), transparent 44%), radial-gradient(circle at 88% 82%, rgba(16,185,129,0.10), transparent 45%)',
        }}
      />

      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.96 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md"
          >
            <div
              className={`px-4 py-3 rounded-2xl border backdrop-blur-2xl shadow-2xl text-xs font-mono-luxury flex items-center gap-2.5 ${
                toast.tone === 'emerald'
                  ? 'bg-emerald-950/90 border-emerald-400/40 text-emerald-200'
                  : toast.tone === 'rose'
                  ? 'bg-rose-950/90 border-rose-400/40 text-rose-200'
                  : 'bg-zinc-900/95 border-[#e6c367]/45 text-[#f3dfb0]'
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{toast.text}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky Glass Command Top Bar */}
      <header className="sticky top-0 z-40 bg-[#050508]/80 backdrop-blur-2xl border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#e6c367] to-[#9e7724] text-black flex items-center justify-center font-editorial text-lg shrink-0">
              Ì
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-editorial text-lg text-white truncate leading-none">
                  {rider.fullName}
                </span>
                {isDemoMode && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[9px] font-mono-luxury uppercase text-amber-300 shrink-0">
                    3D Demo
                  </span>
                )}
              </div>
              <span className="text-[10px] font-mono-luxury text-zinc-400 flex items-center gap-1.5 mt-0.5 truncate">
                {getVehicleIcon(rider.vehicleType)}
                <span>
                  {rider.baseCity}, {rider.baseState}
                  {rider.handlesInterstate ? ' · Interstate Ready' : ''}
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Tactile Online / Offline Switch */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={handleToggleOnline}
              className={`px-3.5 py-1.5 rounded-full border text-[10.5px] font-mono-luxury uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                rider.isOnline
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                  : 'bg-white/[0.05] border-white/15 text-zinc-400'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  rider.isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'
                }`}
              />
              <span>{rider.isOnline ? 'Online' : 'Offline'}</span>
            </motion.button>

            {!isDemoMode && (
              <button
                type="button"
                onClick={() => fetchLiveJobs(rider.id)}
                className="h-9 w-9 rounded-full bg-white/[0.06] border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
                title="Refresh Dispatch Runs"
              >
                <RefreshCw className={`h-4 w-4 ${isLoadingJobs ? 'animate-spin text-[#e6c367]' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="h-9 w-9 rounded-full bg-white/[0.06] border border-white/10 text-zinc-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* 4 Tactile 3D Spatial KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Tilt3DCard
            intensity={6}
            glowColor="gold"
            onClick={() => setActiveTab('active')}
            className="p-4 rounded-3xl bg-white/[0.04] border border-white/10 backdrop-blur-xl cursor-pointer"
          >
            <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-zinc-400">
              Active Runs
            </span>
            <div className="flex items-end justify-between mt-1.5">
              <span className="font-editorial text-3xl text-white leading-none">
                {activeJobs.length}
              </span>
              <span className="text-[10px] font-mono-luxury text-[#e6c367]">
                +₦{activeJobs.reduce((s, j) => s + j.riderEarning, 0).toLocaleString()}
              </span>
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            intensity={6}
            glowColor="sky"
            onClick={() => setActiveTab('pool')}
            className="p-4 rounded-3xl bg-white/[0.04] border border-white/10 backdrop-blur-xl cursor-pointer"
          >
            <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-zinc-400">
              Open Pool
            </span>
            <div className="flex items-end justify-between mt-1.5">
              <span className="font-editorial text-3xl text-sky-300 leading-none">
                {poolJobs.length}
              </span>
              <span className="text-[10px] font-mono-luxury text-sky-300/80">
                1-Tap Claim
              </span>
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            intensity={6}
            glowColor="emerald"
            onClick={() => setActiveTab('wallet')}
            className="p-4 rounded-3xl bg-white/[0.04] border border-white/10 backdrop-blur-xl cursor-pointer"
          >
            <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-zinc-400">
              Delivered
            </span>
            <div className="flex items-end justify-between mt-1.5">
              <span className="font-editorial text-3xl text-emerald-400 leading-none">
                {stats.completedCount || completedJobs.length}
              </span>
              <span className="text-[10px] font-mono-luxury text-emerald-400/80">
                Verified
              </span>
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            intensity={6}
            glowColor="emerald"
            onClick={() => setActiveTab('wallet')}
            className="p-4 rounded-3xl bg-gradient-to-br from-[#e6c367]/15 via-white/[0.04] to-emerald-500/10 border border-[#e6c367]/35 backdrop-blur-xl cursor-pointer"
          >
            <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-[#e6c367]">
              Total Earned
            </span>
            <div className="flex items-end justify-between mt-1.5">
              <span className="font-editorial text-2xl sm:text-3xl text-white leading-none">
                ₦{stats.totalEarnings.toLocaleString()}
              </span>
              <Wallet className="h-4 w-4 text-[#e6c367]" />
            </div>
          </Tilt3DCard>
        </div>

        {/* Main 2-Column Spatial Grid (Left: Sticky 3D WebGL Mission Stage · Right: Interactive Queue) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 5 COLS: LIVE 3D ROUTE RADAR + LIVE CHECKPOINT BROADCASTER */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
            <div className="h-[260px] sm:h-[320px] lg:h-[360px] w-full">
              <Dispatch3DScene
                mode="route"
                status={featuredJob?.dispatchStatus || 'unassigned'}
                originLabel={
                  featuredJob
                    ? `${featuredJob.vendorName} (${featuredJob.pickupCity})`
                    : `${rider.baseCity} Hub`
                }
                destinationLabel={
                  featuredJob
                    ? `${featuredJob.dropoffCity}, ${featuredJob.dropoffState}`
                    : 'Awaiting Next Drop'
                }
                zoneTier={featuredJob?.zoneTier || 'Fleet Radar'}
                riderOnline={rider.isOnline}
                className="h-full w-full"
              />
            </div>

            {/* Active Mission Telemetry HUD (below 3D Canvas) */}
            {featuredJob && (
              <div className="p-4 sm:p-5 rounded-[26px] bg-white/[0.04] border border-white/10 backdrop-blur-xl space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[9.5px] font-mono-luxury uppercase tracking-widest text-[#e6c367] block">
                      Selected 3D Mission Telemetry
                    </span>
                    <h2 className="font-editorial text-xl font-normal text-white">
                      {featuredJob.orderNumber} · {featuredJob.vendorName}
                    </h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/[0.07] border border-white/10 text-[10px] font-mono-luxury uppercase text-zinc-200">
                    {featuredJob.dispatchStatus.replace('_', ' ')}
                  </span>
                </div>

                {/* 4-Step Animated Mission Bar */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { key: 'accepted', label: 'Accepted', step: 1 },
                    { key: 'picked_up', label: 'Picked Up', step: 2 },
                    { key: 'in_transit', label: 'In Transit', step: 3 },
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
                          className={`h-1.5 rounded-full transition-all duration-500 ${
                            done
                              ? currentStep === 4
                                ? 'bg-emerald-400'
                                : 'bg-gradient-to-r from-[#d4af37] to-[#f1d88a]'
                              : 'bg-white/10'
                          }`}
                        />
                        <span
                          className={`text-[9px] font-mono-luxury uppercase ${
                            done ? 'text-white' : 'text-zinc-500'
                          }`}
                        >
                          {s.label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Live Shopper Checkpoint Broadcaster */}
                {featuredJob.dispatchStatus !== 'delivered' && featuredJob.assignedRiderId === rider.id && (
                  <div className="space-y-2.5 pt-2 border-t border-white/10">
                    <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-zinc-400 block">
                      Broadcast Live Checkpoint to Shopper
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_CHECKPOINTS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => executeJobAction(featuredJob, 'in_transit', { checkpointNote: preset })}
                          className="px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-[#e6c367]/20 border border-white/10 hover:border-[#e6c367]/40 text-[10px] text-zinc-300 hover:text-[#e6c367] transition-all cursor-pointer"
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
                        placeholder="Custom update (e.g. Passing Sagamu Interchange)..."
                        className="flex-1 h-10 px-3.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white placeholder:text-zinc-500 focus:border-[#e6c367] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!checkpointInput.trim() || Boolean(busyActionId)}
                        onClick={() =>
                          executeJobAction(featuredJob, 'in_transit', {
                            checkpointNote: checkpointInput.trim(),
                          })
                        }
                        className="h-10 px-3.5 rounded-xl bg-[#e6c367] text-black text-xs font-mono-luxury uppercase font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Ping</span>
                      </button>
                    </div>
                  </div>
                )}

                {pendingPodUrl && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/35 flex items-center justify-between gap-2 text-xs text-emerald-300">
                    <span className="flex items-center gap-2 truncate">
                      <Camera className="h-4 w-4 shrink-0" />
                      <span>Proof of delivery photo attached</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingPodUrl('')}
                      className="text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT 7 COLS: DESKTOP TABS + MISSION LISTS / WALLET / PROFILE */}
          <div className="lg:col-span-7 space-y-4">
            {/* Desktop Segmented Tab Switcher */}
            <div className="hidden md:grid grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-white/[0.04] border border-white/10">
              {[
                { id: 'active' as const, label: `My Runs (${activeJobs.length})` },
                { id: 'pool' as const, label: `Open Pool (${poolJobs.length})` },
                { id: 'wallet' as const, label: 'Earnings & Done' },
                { id: 'profile' as const, label: 'Fleet Profile' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`py-2.5 px-3 rounded-xl text-[11px] font-mono-luxury uppercase tracking-wider transition-all cursor-pointer ${
                    activeTab === t.id
                      ? 'bg-[#e6c367] text-black font-bold shadow-md'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab Views */}
            <AnimatePresence mode="wait">
              {activeTab === 'active' && (
                <motion.div
                  key="tab-active"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="space-y-4"
                >
                  {activeJobs.length === 0 ? (
                    <div className="p-10 rounded-[28px] bg-white/[0.035] border border-white/10 text-center space-y-3">
                      <Compass className="h-9 w-9 mx-auto text-[#e6c367] opacity-80" />
                      <h3 className="font-editorial text-2xl font-normal text-white">
                        No Active Runs Right Now
                      </h3>
                      <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                        Check the Open Pool tab to claim nearby pickups, or keep your status ONLINE to receive instant SMS &amp; Email dispatch alerts.
                      </p>
                      {poolJobs.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('pool')}
                          className="px-5 py-2.5 rounded-full bg-[#e6c367] text-black text-xs font-mono-luxury uppercase font-bold cursor-pointer"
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
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="space-y-4"
                >
                  {poolJobs.length === 0 ? (
                    <div className="p-10 rounded-[28px] bg-white/[0.035] border border-white/10 text-center space-y-3">
                      <Radio className="h-9 w-9 mx-auto text-sky-400 animate-pulse" />
                      <h3 className="font-editorial text-2xl font-normal text-white">
                        Radar Scanning {rider.baseCity} &amp; {rider.baseState}
                      </h3>
                      <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                        New paid orders in your coverage zone will appear here live for instant 1-tap claiming.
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
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="space-y-4"
                >
                  <Tilt3DCard
                    intensity={5}
                    glowColor="emerald"
                    className="p-6 rounded-[28px] bg-gradient-to-br from-[#e6c367]/15 via-white/[0.04] to-emerald-500/15 border border-[#e6c367]/35 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-[#e6c367]">
                        Rider Settlement Wallet
                      </span>
                      <Award className="h-5 w-5 text-emerald-400" />
                    </div>
                    <div className="font-editorial text-4xl text-white">
                      ₦{stats.totalEarnings.toLocaleString()}
                    </div>
                    <p className="text-xs text-zinc-300 font-light">
                      Settled to:{' '}
                      <strong className="text-white">
                        {rider.bankName || 'Bank Account on File'} {rider.accountNumber ? `· ${rider.accountNumber}` : ''}
                      </strong>
                    </p>
                  </Tilt3DCard>

                  {completedJobs.length === 0 ? (
                    <div className="p-8 rounded-[26px] bg-white/[0.035] border border-white/10 text-center text-xs text-zinc-400">
                      Completed deliveries &amp; payout receipts will appear here as soon as you finish your first run.
                    </div>
                  ) : (
                    completedJobs.map((job) => renderJobCard(job, false))
                  )}
                </motion.div>
              )}

              {activeTab === 'profile' && (
                <motion.div
                  key="tab-profile"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="p-6 rounded-[28px] bg-white/[0.04] border border-white/10 space-y-5"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="h-14 w-14 rounded-2xl bg-[#e6c367]/15 border border-[#e6c367]/40 text-[#e6c367] flex items-center justify-center font-editorial text-2xl">
                      {rider.fullName.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-editorial text-2xl font-normal text-white">
                        {rider.fullName}
                      </h3>
                      <span className="text-xs font-mono-luxury text-zinc-400">
                        {rider.companyName || 'ÌRÍSÍ Verified Fleet Partner'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono-luxury">
                    <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                      <span className="text-[10px] uppercase text-zinc-500 block">Primary Hub</span>
                      <span className="text-white mt-0.5 block">
                        {rider.baseCity}, {rider.baseState}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                      <span className="text-[10px] uppercase text-zinc-500 block">Vehicle / Plate</span>
                      <span className="text-white uppercase mt-0.5 block">
                        {rider.vehicleType.replace('_', ' ')} {rider.plateNumber ? `· ${rider.plateNumber}` : ''}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                      <span className="text-[10px] uppercase text-zinc-500 block">Phone &amp; Alerts</span>
                      <span className="text-white mt-0.5 block">{rider.phone}</span>
                      {rider.email && <span className="text-zinc-400 text-[11px] block">{rider.email}</span>}
                    </div>
                    <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                      <span className="text-[10px] uppercase text-zinc-500 block">Coverage Zones</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {(rider.coverageZones || []).map((z) => (
                          <span
                            key={z}
                            className="px-2 py-0.5 rounded-full bg-[#e6c367]/15 text-[#e6c367] text-[10px]"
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

      {/* Dedicated Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#08080d]/95 backdrop-blur-2xl border-t border-white/10 px-3 py-2">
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
                  active ? 'text-[#e6c367] bg-[#e6c367]/10' : 'text-zinc-500'
                }`}
              >
                <div className="relative">
                  <Icon className="h-4 w-4" />
                  {item.count > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 px-1.5 py-0.5 rounded-full bg-[#e6c367] text-black text-[9px] font-bold leading-none">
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

      {/* Interstate Partner Handoff Modal */}
      <AnimatePresence>
        {handoffJob && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setHandoffJob(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#0d0d14] border border-white/15 p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-sky-400">
                    Interstate Partner Network
                  </span>
                  <h3 className="font-editorial text-2xl font-normal text-white">
                    Hand Off {handoffJob.orderNumber}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setHandoffJob(null)}
                  className="h-9 w-9 rounded-full bg-white/10 text-zinc-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs text-zinc-400 font-light">
                Attach your trusted interstate rider, bus driver, or partner courier so the shopper can track and call them directly on ÌRÍSÍ.
              </p>

              <div className="space-y-3">
                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="Interstate Partner / Driver Name *"
                  className="w-full h-11 px-3.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:border-[#e6c367] focus:outline-none"
                />
                <input
                  type="tel"
                  value={partnerPhone}
                  onChange={(e) => setPartnerPhone(e.target.value)}
                  placeholder="Partner Phone Number *"
                  className="w-full h-11 px-3.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:border-[#e6c367] focus:outline-none"
                />
                <input
                  type="text"
                  value={parkOrCourier}
                  onChange={(e) => setParkOrCourier(e.target.value)}
                  placeholder="Park / Linehaul / Courier Name (e.g. Lagos Express)"
                  className="w-full h-11 px-3.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:border-[#e6c367] focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={partnerWaybill}
                    onChange={(e) => setPartnerWaybill(e.target.value)}
                    placeholder="Waybill Code (Optional)"
                    className="w-full h-11 px-3.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:border-[#e6c367] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    placeholder="Bus/Bike Plate (Optional)"
                    className="w-full h-11 px-3.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:border-[#e6c367] focus:outline-none"
                  />
                </div>
              </div>

              <KineticDispatchButton
                label="Sync Interstate Partner to Shopper"
                tone="gold"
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
