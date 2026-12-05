'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Home, Package, Wallet, User, Truck, MapPin, Phone, Navigation,
  CheckCircle2, Radio, LogOut, RefreshCw, Camera, Send, MessageCircle,
  ArrowRight, Play, X, AlertCircle, Loader2, Sun, Moon,
  ChevronRight, Eye, EyeOff, Check, Sparkles, Building2, Lock, Copy, ExternalLink
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { useStore } from '@/lib/store/useStore';
import BrandWordmark from '@/components/common/BrandWordmark';
import {
  DispatchJobStatus,
  PublicDispatchRider,
  RiderVehicleType,
  normalizePhoneDigits,
} from '@/lib/config/dispatchConfig';

const LiveDispatchMap = dynamic(() => import('@/components/dispatch/LiveDispatchMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[250px] rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center">
      <Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" />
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
  riderLocation?: { lat: number; lng: number; updatedAt?: string } | null;
  interstatePartner?: {
    partnerName: string;
    partnerPhone: string;
    parkOrCourier: string;
    waybillCode?: string;
    vehiclePlate?: string;
    handedOffAt?: string;
    handoffToken?: string;
    handoffUrl?: string;
    partnerWhatsappUrl?: string;
    partnerStatus?: string;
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

const INITIAL_DEMO_ACTIVE: DispatchJobItem[] = [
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
    ],
    trackingStage: 3,
    packageStatus: 'dispatched',
    dispatchStatus: 'in_transit',
    assignedRiderId: 'demo-rider-ijebu',
    assignedRiderName: 'Tunde Adeyemi',
    assignedRiderPhone: '08031234567',
    waybillNumber: 'IR-DSP-849210',
    checkpointNote: 'Collected from studio · heading to GRA',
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
    dispatchStatus: 'accepted',
    assignedRiderId: 'demo-rider-ijebu',
    assignedRiderName: 'Tunde Adeyemi',
    assignedRiderPhone: '08031234567',
    waybillNumber: '',
    checkpointNote: '',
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

const QUICK_UPDATES = [
  'On my way to pick up',
  'Picked up · heading to buyer',
  '10–15 mins away',
  'Handed to interstate driver',
];

function getMapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

function getWhatsAppUrl(phone: string, text: string): string {
  return `https://wa.me/${normalizePhoneDigits(phone)}?text=${encodeURIComponent(text)}`;
}

function getFriendlyStatus(status: DispatchJobStatus): { label: string; dot: string } {
  if (status === 'delivered') return { label: 'Delivered', dot: 'bg-emerald-500' };
  if (status === 'in_transit' || status === 'picked_up') return { label: 'On the Way', dot: 'bg-[var(--gold-accent)]' };
  if (status === 'accepted') return { label: 'Going to Pickup', dot: 'bg-sky-500' };
  if (status === 'assigned') return { label: 'New Assigned', dot: 'bg-amber-500' };
  return { label: 'Available', dot: 'bg-zinc-400' };
}

export default function DispatchRiderPortalPage() {
  const { theme, toggleTheme } = useStore();
  const isDark = theme === 'dark';

  const [mounted, setMounted] = useState(false);
  const [rider, setRider] = useState<PublicDispatchRider | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Auth Screen State (Crystal-Clear Sign In vs Sign Up tabs)
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isAuthBusy, setIsAuthBusy] = useState(false);

  // Sign In fields
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');

  // Sign Up fields
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regCity, setRegCity] = useState('Ijebu-Ode');
  const [regState, setRegState] = useState('Ogun');
  const [regVehicle, setRegVehicle] = useState<RiderVehicleType>('motorbike');
  const [regInterstate, setRegInterstate] = useState(true);

  // Navigation State (4 simple top-level sections — exact same mental model as Vendor Portal!)
  const [navSection, setNavSection] = useState<'home' | 'deliveries' | 'earnings' | 'account'>('home');
  const [deliveryFilter, setDeliveryFilter] = useState<'active' | 'available' | 'done'>('active');

  // Data State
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

  // Focused Delivery Detail Sheet (keeps list super clean & shows interactive 3D route on tap!)
  const [detailJobId, setDetailJobId] = useState<string | null>(null);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'neutral' | 'emerald' | 'rose' } | null>(null);

  // Delivery Detail Extras
  const [noteInput, setNoteInput] = useState('');
  const [podPhotoUrl, setPodPhotoUrl] = useState('');
  const [isUploadingPod, setIsUploadingPod] = useState(false);
  const podFileRef = useRef<HTMLInputElement | null>(null);

  // Interstate Partner Form (inside detail sheet)
  const [showInterstateForm, setShowInterstateForm] = useState(false);
  const [partnerName, setPartnerName] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [partnerLine, setPartnerLine] = useState('');
  const [partnerWaybill, setPartnerWaybill] = useState('');
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  // Real Browser Live GPS State (ALWAYS ON when rider is logged in / online so Admin, Brand & Shopper can live-track!)
  const [isSharingGps, setIsSharingGps] = useState(false);
  const [gpsPermissionBlocked, setGpsPermissionBlocked] = useState(false);
  const [liveRiderGps, setLiveRiderGps] = useState<{ lat: number; lng: number; updatedAt?: string } | null>(null);
  const gpsWatchRef = useRef<number | null>(null);
  const lastGpsSyncRef = useRef<number>(0);
  const activeJobsRef = useRef<DispatchJobItem[]>([]);

  // Editable Bank & Profile State (inside Earnings & Account tabs)
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editState, setEditState] = useState('');
  const [editPlate, setEditPlate] = useState('');
  const [editInterstate, setEditInterstate] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const notify = useCallback((text: string, tone: 'neutral' | 'emerald' | 'rose' = 'neutral') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const syncEditableFields = useCallback((r: PublicDispatchRider) => {
    setBankName(r.bankName || '');
    setAccountNumber(r.accountNumber || '');
    setAccountName(r.accountName || r.fullName || '');
    setEditCity(r.baseCity || '');
    setEditState(r.baseState || '');
    setEditPlate(r.plateNumber || '');
    setEditInterstate(Boolean(r.handlesInterstate));
  }, []);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(RIDER_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.id) {
          setRider(parsed);
          syncEditableFields(parsed);
        }
      }
    } catch {}
  }, [syncEditableFields]);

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
            syncEditableFields(data.rider);
            try {
              localStorage.setItem(RIDER_SESSION_KEY, JSON.stringify(data.rider));
            } catch {}
          }
        }
      } catch (err) {
        console.error('Dispatch load error:', err);
      } finally {
        if (!silent) setIsLoadingJobs(false);
      }
    },
    [isDemoMode, syncEditableFields]
  );

  useEffect(() => {
    if (!rider || isDemoMode) return;
    fetchLiveJobs(rider.id);

    const channel = supabase
      .channel(`dispatch-live-${rider.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        fetchLiveJobs(rider.id, true);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [rider?.id, isDemoMode, fetchLiveJobs]);

  const allJobsMap = useMemo(() => {
    const map = new Map<string, DispatchJobItem>();
    [...activeJobs, ...poolJobs, ...completedJobs].forEach((j) => map.set(j.jobId, j));
    return map;
  }, [activeJobs, poolJobs, completedJobs]);

  const detailJob = detailJobId ? allJobsMap.get(detailJobId) || null : null;
  const heroJob = activeJobs[0] || poolJobs[0] || completedJobs[0] || null;

  // Keep latest active jobs available for background always-on live GPS pings
  useEffect(() => {
    activeJobsRef.current = activeJobs;
  }, [activeJobs]);

  const syncGpsToBackend = useCallback(
    (coords: { lat: number; lng: number }, force = false) => {
      if (isDemoMode || !rider) return;
      const now = Date.now();
      if (!force && now - lastGpsSyncRef.current < 12000) return;
      lastGpsSyncRef.current = now;

      // 1. Update rider's own live GPS so Admin always sees where every online rider is
      fetch('/api/dispatch/riders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: rider.id,
          lastLocation: { lat: coords.lat, lng: coords.lng },
        }),
      }).catch(() => {});

      // 2. Sync live GPS onto EVERY active non-delivered order so Shoppers, Vendors & Admin track live!
      const openJobs = activeJobsRef.current.filter((j) => j.dispatchStatus !== 'delivered');
      openJobs.forEach((j) => {
        fetch('/api/dispatch/jobs', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: j.orderId,
            orderNumber: j.orderNumber,
            vendorKey: j.vendorKey,
            riderId: rider.id,
            action: 'update_gps',
            lat: coords.lat,
            lng: coords.lng,
          }),
        }).catch(() => {});
      });
    },
    [isDemoMode, rider]
  );

  const startLiveGpsWatch = useCallback(
    (silent = true) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        if (isDemoMode) {
          setGpsPermissionBlocked(false);
          setIsSharingGps(true);
          setLiveRiderGps((prev) => prev || { lat: 6.8245, lng: 3.9088, updatedAt: new Date().toISOString() });
        } else {
          setGpsPermissionBlocked(true);
          if (!silent) notify('Location / GPS is not supported by this browser.', 'rose');
        }
        return;
      }

      if (gpsWatchRef.current !== null) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
        gpsWatchRef.current = null;
      }

      setGpsPermissionBlocked(false);
      setIsSharingGps(true);

      // ALWAYS read the user's REAL device GPS first (even in Demo Mode!) so their real town (e.g. Ilese) shows accurately!
      gpsWatchRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const coords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            updatedAt: new Date().toISOString(),
          };
          setGpsPermissionBlocked(false);
          setIsSharingGps(true);
          setLiveRiderGps(coords);
          if (!isDemoMode) {
            syncGpsToBackend(coords, false);
          }
        },
        () => {
          if (isDemoMode) {
            // Only use simulated coordinates in Demo Mode if browser GPS permission is denied
            setLiveRiderGps((prev) => prev || { lat: 6.8245, lng: 3.9088, updatedAt: new Date().toISOString() });
            setIsSharingGps(true);
            setGpsPermissionBlocked(true);
            if (!silent) {
              notify('Allow browser Location permission to see your exact live GPS spot on the map.', 'neutral');
            }
          } else {
            setIsSharingGps(false);
            setGpsPermissionBlocked(true);
            if (!silent) {
              notify('Location permission is blocked. Allow GPS in your browser settings for live tracking.', 'rose');
            }
          }
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );
    },
    [isDemoMode, notify, syncGpsToBackend]
  );

  // ALWAYS-ON LIVE GPS: automatically start tracking as soon as rider is logged in & online (or has active deliveries)
  useEffect(() => {
    if (!rider) {
      if (gpsWatchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
        gpsWatchRef.current = null;
      }
      setIsSharingGps(false);
      return;
    }

    if (isDemoMode || rider.isOnline || activeJobs.length > 0) {
      startLiveGpsWatch(true);
    }

    return () => {
      if (gpsWatchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
        gpsWatchRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rider?.id, rider?.isOnline, isDemoMode]);

  const handleToggleLiveGps = useCallback(() => {
    if (isSharingGps) {
      if (activeJobsRef.current.length > 0 || rider?.isOnline) {
        notify('Live GPS stays ON automatically while you are Online or handling a delivery.', 'neutral');
        return;
      }
      if (gpsWatchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
        gpsWatchRef.current = null;
      }
      setIsSharingGps(false);
      return;
    }
    startLiveGpsWatch(false);
  }, [isSharingGps, rider?.isOnline, notify, startLiveGpsWatch]);

  const handleCopyPartnerLink = async (jobId: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLinkId(jobId);
      notify('Interstate partner link copied!', 'emerald');
      setTimeout(() => setCopiedLinkId(null), 2200);
    } catch {}
  };

  // Auth Handlers
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsAuthBusy(true);
    try {
      const res = await fetch('/api/dispatch/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'login', identifier: loginId.trim(), password: loginPass.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.rider) {
        setIsDemoMode(false);
        setRider(data.rider);
        syncEditableFields(data.rider);
        try {
          localStorage.setItem(RIDER_SESSION_KEY, JSON.stringify(data.rider));
        } catch {}
        notify(`Welcome back, ${data.rider.fullName}.`, 'emerald');
      } else {
        setAuthError(data.error || 'Could not sign in.');
      }
    } catch {
      setAuthError('Network error. Please try again.');
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsAuthBusy(true);
    try {
      const res = await fetch('/api/dispatch/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'register',
          fullName: regName.trim(),
          phone: regPhone.trim(),
          email: regEmail.trim(),
          password: regPass.trim(),
          baseCity: regCity.trim() || 'Ijebu-Ode',
          baseState: regState.trim() || 'Ogun',
          vehicleType: regVehicle,
          handlesInterstate: regInterstate,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.rider) {
        setIsDemoMode(false);
        setRider(data.rider);
        syncEditableFields(data.rider);
        try {
          localStorage.setItem(RIDER_SESSION_KEY, JSON.stringify(data.rider));
        } catch {}
        confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 }, colors: ['#c4972e', '#10b981', '#18181b'] });
        notify(data.message || 'Rider account created!', 'emerald');
      } else {
        setAuthError(data.error || 'Could not create account.');
      }
    } catch {
      setAuthError('Network error creating account.');
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleOpenDemo = () => {
    setIsDemoMode(true);
    setRider(DEMO_RIDER);
    syncEditableFields(DEMO_RIDER);
    setActiveJobs(INITIAL_DEMO_ACTIVE);
    setPoolJobs(INITIAL_DEMO_POOL);
    setCompletedJobs([]);
    setStats({
      activeCount: INITIAL_DEMO_ACTIVE.length,
      poolCount: INITIAL_DEMO_POOL.length,
      completedCount: 14,
      totalEarnings: 31850,
      activePotentialEarnings: INITIAL_DEMO_ACTIVE.reduce((s, j) => s + j.riderEarning, 0),
    });
    setNavSection('home');
    notify('Sample Demo loaded — explore the live road map, directions & interstate handoff.', 'neutral');
  };

  const handleLogout = () => {
    setRider(null);
    setIsDemoMode(false);
    setDetailJobId(null);
    setActiveJobs([]);
    setPoolJobs([]);
    setCompletedJobs([]);
    try {
      localStorage.removeItem(RIDER_SESSION_KEY);
    } catch {}
  };

  const handleToggleOnline = async () => {
    if (!rider) return;
    const next = !rider.isOnline;
    setRider({ ...rider, isOnline: next });
    if (isDemoMode) {
      notify(next ? 'You are now Online.' : 'You are now Offline.', next ? 'emerald' : 'neutral');
      return;
    }
    try {
      await fetch('/api/dispatch/riders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rider.id, isOnline: next }),
      });
      notify(next ? 'Online — ready for deliveries.' : 'Offline — new order pings paused.', next ? 'emerald' : 'neutral');
    } catch {}
  };

  const handleSaveProfileOrBank = async (e: React.FormEvent, label: string) => {
    e.preventDefault();
    if (!rider) return;
    setIsSavingProfile(true);
    const updatedFields = {
      bankName: bankName.trim(),
      accountNumber: accountNumber.trim(),
      accountName: accountName.trim(),
      baseCity: editCity.trim() || rider.baseCity,
      baseState: editState.trim() || rider.baseState,
      plateNumber: editPlate.trim(),
      handlesInterstate: editInterstate,
      coverageZones: Array.from(
        new Set([editCity.trim() || rider.baseCity, editState.trim() || rider.baseState, ...(editInterstate ? ['Interstate'] : [])])
      ),
    };

    if (isDemoMode) {
      await new Promise((r) => setTimeout(r, 300));
      setRider({ ...rider, ...updatedFields });
      setIsSavingProfile(false);
      notify(`${label} saved (Demo).`, 'emerald');
      return;
    }

    try {
      const res = await fetch('/api/dispatch/riders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rider.id, ...updatedFields }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.rider) {
        const { accessCode: _omit, ...safe } = data.rider;
        setRider(safe);
        try {
          localStorage.setItem(RIDER_SESSION_KEY, JSON.stringify(safe));
        } catch {}
        notify(`${label} saved.`, 'emerald');
      } else {
        notify(data.error || 'Could not save changes.', 'rose');
      }
    } catch {
      notify('Network error saving changes.', 'rose');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePodUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isDemoMode) {
      setPodPhotoUrl(URL.createObjectURL(file));
      notify('Delivery photo attached.', 'emerald');
      return;
    }
    setIsUploadingPod(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setPodPhotoUrl(data.url);
        notify('Delivery photo uploaded.', 'emerald');
      } else {
        notify(data.error || 'Photo upload failed.', 'rose');
      }
    } catch {
      notify('Network error uploading photo.', 'rose');
    } finally {
      setIsUploadingPod(false);
      if (e.target) e.target.value = '';
    }
  };

  const runJobAction = async (
    job: DispatchJobItem,
    action: 'accept' | 'picked_up' | 'in_transit' | 'delivered' | 'add_interstate_partner',
    extra?: Record<string, any>
  ) => {
    if (!rider) return;
    setBusyJobId(job.jobId);

    if (isDemoMode) {
      await new Promise((r) => setTimeout(r, 350));
      const nowIso = new Date().toISOString();
      if (action === 'accept') {
        const activeGps = liveRiderGps || { lat: 6.8245, lng: 3.9088, updatedAt: nowIso };
        setLiveRiderGps(activeGps);
        setIsSharingGps(true);
        const claimed: DispatchJobItem = {
          ...job,
          assignedRiderId: rider.id,
          assignedRiderName: rider.fullName,
          dispatchStatus: 'accepted',
          riderLocation: activeGps,
          checkpointNote: 'Accepted · heading to vendor for pickup',
          lastUpdated: nowIso,
        };
        setPoolJobs((p) => p.filter((x) => x.jobId !== job.jobId));
        setActiveJobs((p) => [claimed, ...p.filter((x) => x.jobId !== job.jobId)]);
        setDeliveryFilter('active');
        setDetailJobId(claimed.jobId);
        notify(`Accepted ${job.orderNumber}! Follow the blue route to ${job.vendorName} for pickup.`, 'emerald');
      } else if (action === 'picked_up') {
        const activeGps = liveRiderGps || { lat: 6.8199, lng: 3.9182, updatedAt: nowIso };
        setActiveJobs((p) =>
          p.map((x) =>
            x.jobId === job.jobId
              ? {
                  ...x,
                  dispatchStatus: 'picked_up',
                  trackingStage: 3,
                  riderLocation: activeGps,
                  waybillNumber: x.waybillNumber || `IR-DSP-${Math.floor(100000 + Math.random() * 900000)}`,
                  checkpointNote: 'Picked up · on the way to shopper',
                  lastUpdated: nowIso,
                }
              : x
          )
        );
        notify('Picked up! Map now routes you straight to the shopper.', 'emerald');
      } else if (action === 'in_transit') {
        setActiveJobs((p) =>
          p.map((x) =>
            x.jobId === job.jobId
              ? { ...x, dispatchStatus: 'in_transit', trackingStage: 3, checkpointNote: extra?.checkpointNote || x.checkpointNote, lastUpdated: nowIso }
              : x
          )
        );
        setNoteInput('');
        notify('Update sent to shopper.', 'neutral');
      } else if (action === 'add_interstate_partner') {
        if (job.dispatchStatus !== 'picked_up' && job.dispatchStatus !== 'in_transit') {
          notify('Pick up the package from the brand first before handing off to an interstate driver.', 'rose');
          setBusyJobId(null);
          return;
        }
        const ip = extra?.interstatePartner;
        const waybill = ip?.waybillCode || job.waybillNumber || 'IR-INT-44021';
        const origin = typeof window !== 'undefined' ? window.location.origin : 'https://irisi.ng';
        const demoUrl = `${origin}/dispatch-portal/handoff/demo-${job.orderId}`;
        const partnerWa = getWhatsAppUrl(
          ip?.partnerPhone || '',
          `ÌRÍSÍ INTERSTATE HANDOFF · ${job.orderNumber}\nFrom: ${rider.fullName} (${rider.phone})\nWaybill: ${waybill}\nDeliver to: ${job.customerName} (${job.customerPhone})\nAddress: ${job.dropoffAddress}\nOpen live map & mark delivered (no login): ${demoUrl}`
        );
        setActiveJobs((p) =>
          p.map((x) =>
            x.jobId === job.jobId
              ? {
                  ...x,
                  dispatchStatus: 'in_transit',
                  trackingStage: 3,
                  interstatePartner: {
                    ...ip,
                    waybillCode: waybill,
                    handoffToken: `demo-${job.orderId}`,
                    handoffUrl: demoUrl,
                    partnerWhatsappUrl: partnerWa,
                    partnerStatus: 'handed_off',
                  },
                  waybillNumber: waybill,
                  checkpointNote: `Handed to ${ip?.partnerName} (${ip?.parkOrCourier})`,
                  lastUpdated: nowIso,
                }
              : x
          )
        );
        setShowInterstateForm(false);
        notify(`Handoff confirmed! SMS + WhatsApp slip ready for ${ip?.partnerName}.`, 'emerald');
      } else if (action === 'delivered') {
        const done: DispatchJobItem = {
          ...job,
          dispatchStatus: 'delivered',
          trackingStage: 4,
          deliveredAt: nowIso,
          deliveryProofUrl: extra?.deliveryProofUrl || podPhotoUrl || '',
          checkpointNote: 'Delivered · Buyer 48h inspection started',
        };
        setActiveJobs((p) => p.filter((x) => x.jobId !== job.jobId));
        setCompletedJobs((p) => [done, ...p]);
        setStats((s) => ({
          ...s,
          activeCount: Math.max(0, s.activeCount - 1),
          completedCount: s.completedCount + 1,
          totalEarnings: s.totalEarnings + job.riderEarning,
        }));
        setPodPhotoUrl('');
        confetti({ particleCount: 75, spread: 68, origin: { y: 0.55 }, colors: ['#c4972e', '#10b981', '#18181b'] });
        notify(`Delivered! ₦${job.riderEarning.toLocaleString()} added to your earnings.`, 'emerald');
      }
      setBusyJobId(null);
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
          ...(liveRiderGps ? { lat: liveRiderGps.lat, lng: liveRiderGps.lng } : {}),
          ...(extra || {}),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify(data.message || 'Updated live.', action === 'delivered' || action === 'accept' ? 'emerald' : 'neutral');
        if (action === 'delivered') {
          setPodPhotoUrl('');
          confetti({ particleCount: 75, spread: 68, origin: { y: 0.55 }, colors: ['#c4972e', '#10b981', '#18181b'] });
        }
        if (action === 'in_transit') setNoteInput('');
        if (action === 'add_interstate_partner') setShowInterstateForm(false);
        if (action === 'accept') {
          setDeliveryFilter('active');
          setDetailJobId(job.jobId);
          startLiveGpsWatch(true);
        }
        await fetchLiveJobs(rider.id, true);
      } else {
        notify(data.error || 'Could not update delivery.', 'rose');
      }
    } catch {
      notify('Network error updating delivery.', 'rose');
    } finally {
      setBusyJobId(null);
    }
  };

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  // =========================================================================
  // 1. DEAD-SIMPLE SIGN IN / CREATE RIDER ACCOUNT SCREEN
  // =========================================================================
  if (!rider) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col">
        {/* Top Bar */}
        <header className="h-16 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-xl sticky top-0 z-30">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between">
            <div className="flex items-center gap-3">
              <BrandWordmark size="sm" withSubtitle={false} />
              <span className="h-4 w-[1px] bg-[var(--border-subtle)]" />
              <span className="text-[11px] font-mono-luxury uppercase tracking-widest text-[var(--text-muted)]">
                Dispatch
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="h-9 w-9 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <Link
                href="/"
                className="px-3.5 py-1.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[11px] font-mono-luxury text-[var(--text-primary)]"
              >
                Shop
              </Link>
            </div>
          </div>
        </header>

        {/* Centered Clear Auth + 3D Studio Preview */}
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* AUTH CARD FIRST ON MOBILE (So user immediately sees Sign In / Sign Up with zero scrolling!) */}
          <div className="lg:col-span-6 lg:order-2">
            <div className="p-6 sm:p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm space-y-5">
              {/* Clear Heading */}
              <div className="space-y-1">
                <h1 className="font-editorial text-3xl font-normal text-[var(--text-primary)] leading-tight">
                  {authTab === 'login' ? 'Dispatch Rider Sign In' : 'Become a Dispatch Rider'}
                </h1>
                <p className="text-xs text-[var(--text-secondary)] font-light">
                  {authTab === 'login'
                    ? 'Enter your phone number and password (or Admin PIN) to view deliveries.'
                    : 'Create your free rider account in 30 seconds to accept local & interstate runs.'}
                </p>
              </div>

              {/* Obvious 2-Tab Switcher: Sign In | Create Account */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setAuthError('');
                  }}
                  className={`py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setAuthError('');
                  }}
                  className={`py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {authError && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              {authTab === 'login' ? (
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-[var(--text-secondary)] block">
                      Phone Number or Email
                    </label>
                    <input
                      type="text"
                      required
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder="e.g. 08031234567"
                      className="w-full h-11 px-4 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-primary)] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-[var(--text-secondary)] block">
                      Password or Access PIN
                    </label>
                    <div className="relative">
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        value={loginPass}
                        onChange={(e) => setLoginPass(e.target.value)}
                        placeholder="Enter password or 6-digit PIN"
                        className="w-full h-11 pl-4 pr-11 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-primary)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((p) => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] cursor-pointer"
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isAuthBusy}
                    className="w-full h-12 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-xs font-mono-luxury uppercase tracking-widest hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isAuthBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                    <span>{isAuthBusy ? 'Signing In...' : 'Sign In'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSignUp} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[var(--text-secondary)] block">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="e.g. Tunde Adeyemi"
                        className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[var(--text-secondary)] block">Phone (WhatsApp) *</label>
                      <input
                        type="tel"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="08031234567"
                        className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[var(--text-secondary)] block">Gmail (for Alerts)</label>
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="rider@gmail.com"
                        className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[var(--text-secondary)] block">Create Password *</label>
                      <input
                        type="password"
                        required
                        minLength={4}
                        value={regPass}
                        onChange={(e) => setRegPass(e.target.value)}
                        placeholder="Min. 4 characters"
                        className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[var(--text-secondary)] block">City</label>
                      <input
                        type="text"
                        value={regCity}
                        onChange={(e) => setRegCity(e.target.value)}
                        placeholder="Ijebu-Ode"
                        className="w-full h-10 px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[var(--text-secondary)] block">State</label>
                      <input
                        type="text"
                        value={regState}
                        onChange={(e) => setRegState(e.target.value)}
                        placeholder="Ogun"
                        className="w-full h-10 px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[var(--text-secondary)] block">Vehicle</label>
                      <select
                        value={regVehicle}
                        onChange={(e) => setRegVehicle(e.target.value as RiderVehicleType)}
                        className="w-full h-10 px-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                      >
                        <option value="motorbike">Bike</option>
                        <option value="car">Car</option>
                        <option value="van">Van</option>
                        <option value="bicycle">Bicycle</option>
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] cursor-pointer text-xs text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={regInterstate}
                      onChange={(e) => setRegInterstate(e.target.checked)}
                      className="h-4 w-4 accent-[var(--text-primary)]"
                    />
                    <span>I also handle interstate deliveries (via partners)</span>
                  </label>

                  <button
                    type="submit"
                    disabled={isAuthBusy}
                    className="w-full h-12 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-xs font-mono-luxury uppercase tracking-widest hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isAuthBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    <span>{isAuthBusy ? 'Creating Account...' : 'Create Rider Account'}</span>
                  </button>
                </form>
              )}

              {/* Subtle Demo Shortcut */}
              <div className="pt-4 border-t border-[var(--border-subtle)] text-center">
                <button
                  type="button"
                  onClick={handleOpenDemo}
                  className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="h-3 w-3 text-[var(--gold-accent)] fill-current" />
                  <span>Just exploring? Try Sample Demo Dashboard</span>
                </button>
              </div>
            </div>
          </div>

          {/* LEFT (DESKTOP) / BELOW (MOBILE): REAL LIVE ROUTE MAP PREVIEW */}
          <div className="lg:col-span-6 lg:order-1 space-y-5">
            <LiveDispatchMap
              pickupAddress="14 Folagbade Street, Ijebu-Ode, Ogun State"
              pickupCity="Ijebu-Ode"
              pickupState="Ogun"
              pickupLabel="Brand Studio · Ijebu-Ode"
              dropoffAddress="19 Admiralty Way, Lekki Phase 1, Lagos State"
              dropoffCity="Lekki"
              dropoffState="Lagos"
              dropoffLabel="Shopper Doorstep · Lagos"
              status="in_transit"
              isDark={isDark}
              heightClassName="h-[240px] sm:h-[310px] lg:h-[340px]"
              showControls
              showDirectionsToggle
              viewer="rider"
            />

            <div className="space-y-2.5 px-1">
              <h2 className="font-editorial text-2xl font-normal text-[var(--text-primary)]">
                Live road directions for every pickup &amp; drop-off.
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-[var(--text-secondary)]">
                <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <strong className="text-[var(--text-primary)] block font-medium">Real Road Map</strong>
                  Live route lines, km &amp; driving ETA
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <strong className="text-[var(--text-primary)] block font-medium">1-Tap Navigation</strong>
                  Call, WhatsApp &amp; Google Maps
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <strong className="text-[var(--text-primary)] block font-medium">Interstate Slips</strong>
                  Send no-login handoff links via SMS
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 2. CLEAN, DEAD-SIMPLE RIDER DASHBOARD (SIDEBAR ON DESKTOP · BOTTOM NAV ON MOBILE)
  // =========================================================================
  const renderSingleDeliveryCard = (job: DispatchJobItem) => {
    const statusInfo = getFriendlyStatus(job.dispatchStatus);
    const isBusy = busyJobId === job.jobId;

    const primaryAction =
      job.dispatchStatus === 'unassigned' || job.dispatchStatus === 'assigned'
        ? { action: 'accept' as const, label: 'Accept Delivery', style: 'bg-[var(--text-primary)] text-[var(--bg-primary)]' }
        : job.dispatchStatus === 'accepted'
        ? { action: 'picked_up' as const, label: 'I Picked Up the Package', style: 'bg-[var(--text-primary)] text-[var(--bg-primary)]' }
        : job.dispatchStatus === 'picked_up' || job.dispatchStatus === 'in_transit'
        ? { action: 'delivered' as const, label: 'Mark as Delivered', style: 'bg-emerald-600 text-white hover:bg-emerald-700' }
        : null;

    return (
      <div
        key={job.jobId}
        className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden shadow-xs hover:border-[var(--border-hover)] transition-colors"
      >
        {/* Top Summary Row */}
        <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <span className="font-editorial text-lg text-[var(--text-primary)] leading-none">
              {job.orderNumber}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[10.5px] text-[var(--text-secondary)]">
              <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
              <span>{statusInfo.label}</span>
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">{job.zoneTier}</span>
          </div>

          <span className="font-editorial text-xl text-emerald-600 dark:text-emerald-400 shrink-0">
            ₦{job.riderEarning.toLocaleString()}
          </span>
        </div>

        {/* Simple 2-Step Pickup -> Drop-Off Block */}
        <div className="p-4 space-y-3.5">
          {/* 1. PICK UP */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="mt-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--text-primary)] shrink-0" />
              <div className="min-w-0">
                <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)] block">
                  1. Pick Up From
                </span>
                <p className="text-xs font-medium text-[var(--text-primary)]">{job.vendorName}</p>
                <p className="text-xs text-[var(--text-secondary)] font-light">{job.pickupAddress}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {job.vendorPhone && (
                <a
                  href={`tel:${job.vendorPhone}`}
                  className="h-8 w-8 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] flex items-center justify-center"
                  title="Call Brand"
                >
                  <Phone className="h-3.5 w-3.5" />
                </a>
              )}
              <a
                href={getMapsUrl(job.pickupAddress)}
                target="_blank"
                rel="noreferrer"
                className="h-8 w-8 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] flex items-center justify-center"
                title="Directions to Pickup"
              >
                <Navigation className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="border-t border-dashed border-[var(--border-subtle)]" />

          {/* 2. DELIVER TO */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <MapPin className="mt-0.5 h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 -ml-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                  2. Deliver To
                </span>
                <p className="text-xs font-medium text-[var(--text-primary)]">{job.customerName}</p>
                <p className="text-xs text-[var(--text-secondary)] font-light">{job.dropoffAddress}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {job.customerPhone && (
                <>
                  <a
                    href={`tel:${job.customerPhone}`}
                    className="h-8 w-8 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] flex items-center justify-center"
                    title="Call Buyer"
                  >
                    <Phone className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={getWhatsAppUrl(job.customerPhone, `Hi ${job.customerName}, I'm delivering your ÌRÍSÍ order ${job.orderNumber}.`)}
                    target="_blank"
                    rel="noreferrer"
                    className="h-8 w-8 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center"
                    title="WhatsApp Buyer"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </a>
                </>
              )}
              <a
                href={getMapsUrl(job.dropoffAddress)}
                target="_blank"
                rel="noreferrer"
                className="h-8 w-8 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] flex items-center justify-center"
                title="Directions to Buyer"
              >
                <Navigation className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {job.interstatePartner && (
            <div className="px-3 py-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] flex items-center justify-between gap-2 flex-wrap">
              <span className="truncate">
                Handed to: <strong className="text-[var(--text-primary)]">{job.interstatePartner.partnerName}</strong>
                {job.interstatePartner.partnerStatus === 'out_for_delivery' ? ' · Out for Delivery' : ''}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                {job.interstatePartner.partnerWhatsappUrl && (
                  <a
                    href={job.interstatePartner.partnerWhatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-600 dark:text-emerald-400 font-medium underline"
                  >
                    WhatsApp Slip
                  </a>
                )}
                <a href={`tel:${job.interstatePartner.partnerPhone}`} className="text-[var(--gold-accent)] underline">
                  Call
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Clean Single Action Bar + Open Live Map & Details */}
        <div className="px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 flex items-center gap-2">
          {primaryAction && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => runJobAction(job, primaryAction.action)}
              className={`flex-1 h-10 px-4 rounded-full text-xs font-medium flex items-center justify-center gap-2 transition-opacity hover:opacity-90 cursor-pointer disabled:opacity-50 ${primaryAction.style}`}
            >
              {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              <span>{isBusy ? 'Updating...' : primaryAction.label}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setDetailJobId(job.jobId);
              setShowInterstateForm(false);
            }}
            className="h-10 px-4 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--text-primary)] text-xs text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>Map &amp; Details</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const totalOpenBadge = activeJobs.length + poolJobs.length;
  const visibleDeliveries =
    deliveryFilter === 'active'
      ? activeJobs
      : deliveryFilter === 'available'
      ? poolJobs
      : completedJobs;

  const navItems: Array<{ id: 'home' | 'deliveries' | 'earnings' | 'account'; label: string; icon: any; badge?: number }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'deliveries', label: 'Deliveries', icon: Package, badge: totalOpenBadge },
    { id: 'earnings', label: 'Earnings', icon: Wallet },
    { id: 'account', label: 'Account', icon: User },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col md:flex-row">
      <input
        ref={podFileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePodUpload}
        className="hidden"
      />

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md"
          >
            <div
              className={`px-4 py-3 rounded-2xl shadow-lg text-xs flex items-center gap-2 ${
                toast.tone === 'emerald'
                  ? 'bg-emerald-600 text-white'
                  : toast.tone === 'rose'
                  ? 'bg-rose-600 text-white'
                  : 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{toast.text}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* DESKTOP LEFT SIDEBAR (EXACT SAME FAMILIAR NAVIGATION AS VENDOR PORTAL) */}
      {/* ===================================================================== */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] p-5 justify-between z-30">
        <div className="space-y-6">
          <div className="space-y-3">
            <BrandWordmark size="sm" withSubtitle={false} />
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono-luxury uppercase tracking-widest text-[var(--text-muted)]">
                Dispatch Portal
              </span>
              {isDemoMode && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[9.5px] font-mono-luxury text-[var(--gold-accent)]">
                  Demo
                </span>
              )}
            </div>
          </div>

          {/* Big Clear Online / Offline Switch */}
          <button
            type="button"
            onClick={handleToggleOnline}
            className={`w-full px-4 py-3 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
              rider.isOnline
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                : 'bg-[var(--bg-secondary)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <div>
              <span className="text-xs font-medium block">{rider.isOnline ? 'You are Online' : 'You are Offline'}</span>
              <span className="text-[10.5px] opacity-80 block">
                {rider.isOnline ? 'Receiving new pickups' : 'Tap to go online'}
              </span>
            </div>
            <span className={`h-3 w-3 rounded-full ${rider.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'}`} />
          </button>

          {/* Primary Navigation Links */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = navSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNavSection(item.id)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm flex items-center justify-between transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] font-medium'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono-luxury ${
                        active ? 'bg-[var(--bg-primary)] text-[var(--text-primary)]' : 'bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Rider Info + Theme + Sign Out */}
        <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
          <div className="px-1">
            <p className="text-xs font-medium text-[var(--text-primary)] truncate">{rider.fullName}</p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              {rider.baseCity}, {rider.baseState}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex-1 h-9 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="h-9 px-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] hover:text-rose-500 flex items-center justify-center cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* ===================================================================== */}
      {/* MOBILE TOP BAR                                                        */}
      {/* ===================================================================== */}
      <header className="md:hidden sticky top-0 z-30 h-14 px-4 bg-[var(--bg-surface)]/95 backdrop-blur-xl border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-editorial text-xl text-[var(--text-primary)] capitalize">
            {navSection === 'home' ? 'ÌRÍSÍ Dispatch' : navSection}
          </span>
          {isDemoMode && (
            <span className="px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[9.5px] font-mono-luxury text-[var(--gold-accent)]">
              Demo
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleOnline}
            className={`px-3 py-1 rounded-full border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
              rider.isOnline
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                : 'bg-[var(--bg-secondary)] border-[var(--border-subtle)] text-[var(--text-muted)]'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${rider.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'}`} />
            <span>{rider.isOnline ? 'Online' : 'Offline'}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="h-8 w-8 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* MAIN WORKSPACE CONTENT                                                */}
      {/* ===================================================================== */}
      <main className="flex-1 md:ml-64 pb-24 md:pb-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
          {/* Persistent Live GPS Status Banner (Always-On Rider Tracking for Admin, Brands & Shoppers) */}
          {gpsPermissionBlocked ? (
            <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-[var(--text-primary)]">
                    GPS Location is Required for Live Dispatch Tracking
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] font-light">
                    Allow location access so the map routes you from your live position to the Vendor Pickup first, and lets Admin, Brands &amp; Shoppers track your run.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => startLiveGpsWatch(false)}
                className="h-9 px-4 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-[11px] font-medium shrink-0 cursor-pointer"
              >
                Enable GPS Now
              </button>
            </div>
          ) : isSharingGps ? (
            <div className="px-3.5 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-400">
              <span className="inline-flex items-center gap-2">
                <Radio className="h-3.5 w-3.5 animate-pulse shrink-0" />
                <span>
                  <strong>Live GPS Always On</strong> · Syncing route with Admin, Brands &amp; Shoppers
                </span>
              </span>
              <span className="font-mono-luxury text-[10px] opacity-80 hidden sm:inline">
                {liveRiderGps ? `${liveRiderGps.lat.toFixed(3)}, ${liveRiderGps.lng.toFixed(3)}` : 'Locating...'}
              </span>
            </div>
          ) : null}

          {/* SECTION 1: HOME */}
          {navSection === 'home' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="font-editorial text-2xl sm:text-3xl font-normal text-[var(--text-primary)]">
                    Hello, {rider.fullName.split(' ')[0]}
                  </h1>
                  <p className="text-xs text-[var(--text-muted)] font-light">
                    {rider.baseCity}, {rider.baseState} · {activeJobs.length} active, {poolJobs.length} available nearby
                  </p>
                </div>
                {!isDemoMode && (
                  <button
                    type="button"
                    onClick={() => fetchLiveJobs(rider.id)}
                    className="h-9 px-3.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isLoadingJobs ? 'animate-spin' : ''}`} />
                    <span className="hidden sm:inline">Refresh</span>
                  </button>
                )}
              </div>

              {/* REAL LIVE INTERACTIVE ROAD MAP FOR CURRENT DELIVERY */}
              <LiveDispatchMap
                pickupAddress={heroJob ? heroJob.pickupAddress : `${rider.baseCity}, ${rider.baseState}`}
                pickupCity={heroJob ? heroJob.pickupCity : rider.baseCity}
                pickupState={heroJob ? heroJob.pickupState : rider.baseState}
                pickupLabel={heroJob ? `${heroJob.vendorName} (${heroJob.pickupCity})` : `${rider.baseCity} Hub`}
                dropoffAddress={heroJob ? heroJob.dropoffAddress : `${rider.baseCity}, ${rider.baseState}`}
                dropoffCity={heroJob ? heroJob.dropoffCity : rider.baseCity}
                dropoffState={heroJob ? heroJob.dropoffState : rider.baseState}
                dropoffLabel={heroJob ? `${heroJob.customerName} (${heroJob.dropoffCity})` : 'Awaiting Order'}
                status={heroJob?.dispatchStatus || 'unassigned'}
                riderGps={liveRiderGps || heroJob?.riderLocation || null}
                isDark={isDark}
                heightClassName="h-[240px] sm:h-[290px]"
                showControls={Boolean(heroJob)}
                showDirectionsToggle={Boolean(heroJob)}
                isSharingGps={isSharingGps}
                onToggleGps={heroJob && heroJob.dispatchStatus !== 'delivered' ? handleToggleLiveGps : undefined}
                viewer="rider"
              />

              {/* 3 Simple Numbers */}
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setNavSection('deliveries');
                    setDeliveryFilter('active');
                  }}
                  className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-left cursor-pointer hover:border-[var(--border-hover)]"
                >
                  <span className="text-[10.5px] text-[var(--text-muted)] block">Active</span>
                  <span className="font-editorial text-2xl sm:text-3xl text-[var(--text-primary)] mt-0.5 block">
                    {activeJobs.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNavSection('deliveries');
                    setDeliveryFilter('available');
                  }}
                  className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-left cursor-pointer hover:border-[var(--border-hover)]"
                >
                  <span className="text-[10.5px] text-[var(--text-muted)] block">Available</span>
                  <span className="font-editorial text-2xl sm:text-3xl text-[var(--gold-accent)] mt-0.5 block">
                    {poolJobs.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setNavSection('earnings')}
                  className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-left cursor-pointer hover:border-[var(--border-hover)]"
                >
                  <span className="text-[10.5px] text-[var(--text-muted)] block">Earned</span>
                  <span className="font-editorial text-xl sm:text-3xl text-emerald-600 dark:text-emerald-400 mt-0.5 block truncate">
                    ₦{stats.totalEarnings.toLocaleString()}
                  </span>
                </button>
              </div>

              {/* Next Delivery Up Right Here (Zero Hunting!) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-editorial text-xl font-normal text-[var(--text-primary)]">
                    {activeJobs.length > 0 ? 'Current Delivery' : poolJobs.length > 0 ? 'New Delivery Available' : 'Deliveries'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setNavSection('deliveries')}
                    className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>See all</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {heroJob ? (
                  renderSingleDeliveryCard(heroJob)
                ) : (
                  <div className="p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-2">
                    <Radio className="h-7 w-7 mx-auto text-[var(--text-muted)]" />
                    <p className="text-sm font-medium text-[var(--text-primary)]">No deliveries right now</p>
                    <p className="text-xs text-[var(--text-muted)] font-light max-w-xs mx-auto">
                      Keep your status Online — you&apos;ll get an instant SMS &amp; Email alert as soon as a new order drops in {rider.baseCity}.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 2: DELIVERIES */}
          {navSection === 'deliveries' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h1 className="font-editorial text-2xl sm:text-3xl font-normal text-[var(--text-primary)]">
                  Deliveries
                </h1>
                {!isDemoMode && (
                  <button
                    type="button"
                    onClick={() => fetchLiveJobs(rider.id)}
                    className="h-9 px-3.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isLoadingJobs ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                )}
              </div>

              {/* Simple 3-Filter Pill */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                {[
                  { id: 'active' as const, label: `Active (${activeJobs.length})` },
                  { id: 'available' as const, label: `Available (${poolJobs.length})` },
                  { id: 'done' as const, label: `Done (${completedJobs.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDeliveryFilter(tab.id)}
                    className={`py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                      deliveryFilter === tab.id
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {visibleDeliveries.length === 0 ? (
                <div className="p-10 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-2">
                  <Package className="h-7 w-7 mx-auto text-[var(--text-muted)]" strokeWidth={1.5} />
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    No {deliveryFilter} deliveries
                  </p>
                  <p className="text-xs text-[var(--text-muted)] font-light">
                    {deliveryFilter === 'active'
                      ? 'Check the Available tab to claim a pickup.'
                      : deliveryFilter === 'available'
                      ? `New orders in ${rider.baseCity} & ${rider.baseState} will appear here.`
                      : 'Completed runs will show up here.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {visibleDeliveries.map((job) => renderSingleDeliveryCard(job))}
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: EARNINGS & PAYOUT BANK */}
          {navSection === 'earnings' && (
            <div className="space-y-6">
              <h1 className="font-editorial text-2xl sm:text-3xl font-normal text-[var(--text-primary)]">
                Earnings &amp; Payouts
              </h1>

              <div className="p-6 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs text-[var(--text-muted)] block">Total Completed Earnings</span>
                  <div className="font-editorial text-4xl text-emerald-600 dark:text-emerald-400 mt-1">
                    ₦{stats.totalEarnings.toLocaleString()}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] font-light mt-1">
                    {stats.completedCount || completedJobs.length} completed deliveries · ₦{activeJobs.reduce((s, j) => s + j.riderEarning, 0).toLocaleString()} in progress
                  </p>
                </div>
                <div className="px-4 py-2.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs">
                  <span className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)] block">Payout Bank</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {rider.bankName ? `${rider.bankName} · ${rider.accountNumber}` : 'Add your bank below'}
                  </span>
                </div>
              </div>

              {/* Editable Rider Payout Bank Form */}
              <form
                onSubmit={(e) => handleSaveProfileOrBank(e, 'Payout bank details')}
                className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[var(--gold-accent)]" />
                  <h2 className="font-editorial text-xl font-normal text-[var(--text-primary)]">
                    Your Payout Bank Account
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Bank Name (e.g. GTBank, OPay)"
                    className="h-11 px-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="Account Number"
                    className="h-11 px-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="Account Name"
                    className="h-11 px-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--text-primary)] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="px-6 h-10 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  {isSavingProfile ? 'Saving...' : 'Save Bank Account'}
                </button>
              </form>

              {completedJobs.length > 0 && (
                <div className="space-y-3">
                  <h2 className="font-editorial text-xl font-normal text-[var(--text-primary)]">
                    Completed Runs
                  </h2>
                  <div className="divide-y divide-[var(--border-subtle)] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
                    {completedJobs.map((j) => (
                      <div key={j.jobId} className="px-4 py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {j.orderNumber} · {j.vendorName} → {j.dropoffCity}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">{j.zoneTier}</p>
                        </div>
                        <span className="font-editorial text-lg text-emerald-600 dark:text-emerald-400 shrink-0">
                          +₦{j.riderEarning.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 4: ACCOUNT & COVERAGE SETTINGS */}
          {navSection === 'account' && (
            <div className="space-y-6">
              <h1 className="font-editorial text-2xl sm:text-3xl font-normal text-[var(--text-primary)]">
                Rider Account
              </h1>

              <form
                onSubmit={(e) => handleSaveProfileOrBank(e, 'Profile & coverage')}
                className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4"
              >
                <div className="flex items-center gap-3 pb-3 border-b border-[var(--border-subtle)]">
                  <div className="h-12 w-12 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center font-editorial text-2xl">
                    {rider.fullName.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">{rider.fullName}</p>
                    <p className="text-xs text-[var(--text-muted)]">{rider.phone} {rider.email ? `· ${rider.email}` : ''}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-[var(--text-muted)] block">Operating City</label>
                    <input
                      type="text"
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[var(--text-muted)] block">State</label>
                    <input
                      type="text"
                      value={editState}
                      onChange={(e) => setEditState(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[var(--text-muted)] block">Vehicle Plate No.</label>
                    <input
                      type="text"
                      value={editPlate}
                      onChange={(e) => setEditPlate(e.target.value)}
                      placeholder="Optional"
                      className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] cursor-pointer text-xs text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={editInterstate}
                    onChange={(e) => setEditInterstate(e.target.checked)}
                    className="h-4 w-4 accent-[var(--text-primary)]"
                  />
                  <span>I handle interstate deliveries via partner drivers</span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="px-6 h-10 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    {isSavingProfile ? 'Saving...' : 'Save Changes'}
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-5 h-10 rounded-full border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </main>

      {/* ===================================================================== */}
      {/* MOBILE 4-TAB BOTTOM BAR                                               */}
      {/* ===================================================================== */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-xl border-t border-[var(--border-subtle)] px-2 py-1.5">
        <div className="grid grid-cols-4 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = navSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNavSection(item.id)}
                className={`py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  active ? 'text-[var(--text-primary)] bg-[var(--bg-secondary)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <div className="relative">
                  <Icon className="h-4 w-4" strokeWidth={active ? 2.2 : 1.7} />
                  {item.badge ? (
                    <span className="absolute -top-1.5 -right-2.5 px-1.5 py-0.5 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-[9px] leading-none">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <span className="text-[10px] font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ===================================================================== */}
      {/* FOCUSED 3D DELIVERY DETAIL SHEET (3D Route + Updates + Photo + Interstate) */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {detailJob && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setDetailJobId(null)}
          >
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl"
            >
              {/* Sheet Header */}
              <div className="sticky top-0 z-20 px-5 py-4 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] flex items-center justify-between">
                <div>
                  <h3 className="font-editorial text-xl font-normal text-[var(--text-primary)] leading-none">
                    Order {detailJob.orderNumber}
                  </h3>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {detailJob.zoneTier} · Payout ₦{detailJob.riderEarning.toLocaleString()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailJobId(null)}
                  className="h-8 w-8 rounded-full bg-[var(--bg-secondary)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-5 space-y-5">
                {/* REAL LIVE ROAD MAP WITH TURN-BY-TURN DIRECTIONS & LIVE GPS */}
                <LiveDispatchMap
                  pickupAddress={detailJob.pickupAddress}
                  pickupCity={detailJob.pickupCity}
                  pickupState={detailJob.pickupState}
                  pickupLabel={`${detailJob.vendorName} (${detailJob.pickupCity})`}
                  dropoffAddress={detailJob.dropoffAddress}
                  dropoffCity={detailJob.dropoffCity}
                  dropoffState={detailJob.dropoffState}
                  dropoffLabel={`${detailJob.customerName} (${detailJob.dropoffCity})`}
                  status={detailJob.dispatchStatus}
                  riderGps={liveRiderGps || detailJob.riderLocation || null}
                  isDark={isDark}
                  heightClassName="h-[240px]"
                  showControls
                  showDirectionsToggle
                  isSharingGps={isSharingGps}
                  onToggleGps={
                    detailJob.dispatchStatus !== 'delivered' && detailJob.assignedRiderId === rider.id
                      ? handleToggleLiveGps
                      : undefined
                  }
                  viewer="rider"
                />

                {/* Quick Live Status Message to Shopper */}
                {detailJob.dispatchStatus !== 'delivered' && detailJob.assignedRiderId === rider.id && (
                  <div className="space-y-2.5">
                    <span className="text-xs font-medium text-[var(--text-primary)] block">
                      Send Quick Update to Shopper
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_UPDATES.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => runJobAction(detailJob, 'in_transit', { checkpointNote: q })}
                          className="px-3 py-1.5 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] text-[11px] text-[var(--text-secondary)] transition-colors cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Write custom update..."
                        className="flex-1 h-10 px-3.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!noteInput.trim()}
                        onClick={() => runJobAction(detailJob, 'in_transit', { checkpointNote: noteInput.trim() })}
                        className="h-10 px-4 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Send</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Active Interstate Handoff Card (Shows Partner Slip, WhatsApp & Copy Link!) */}
                {detailJob.interstatePartner && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                          Interstate Handoff Active · SMS Sent
                        </span>
                        <p className="text-xs font-medium text-[var(--text-primary)] mt-0.5">
                          {detailJob.interstatePartner.partnerName} · {detailJob.interstatePartner.partnerPhone}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {detailJob.interstatePartner.parkOrCourier}
                          {detailJob.interstatePartner.waybillCode ? ` · Waybill ${detailJob.interstatePartner.waybillCode}` : ''}
                        </p>
                      </div>
                      <a
                        href={`tel:${detailJob.interstatePartner.partnerPhone}`}
                        className="h-8 px-3 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1 shrink-0"
                      >
                        <Phone className="h-3 w-3" />
                        <span>Call</span>
                      </a>
                    </div>

                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                      We texted {detailJob.interstatePartner.partnerName} a zero-login delivery slip with the buyer&apos;s address, live map &amp; <strong>Mark Delivered</strong> button. Tap below to also forward it on WhatsApp:
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {detailJob.interstatePartner.partnerWhatsappUrl && (
                        <a
                          href={detailJob.interstatePartner.partnerWhatsappUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 h-9 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium inline-flex items-center justify-center gap-1.5"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Send on WhatsApp</span>
                        </a>
                      )}
                      {detailJob.interstatePartner.handoffUrl && (
                        <button
                          type="button"
                          onClick={() => handleCopyPartnerLink(detailJob.jobId, detailJob.interstatePartner!.handoffUrl!)}
                          className="h-9 px-3 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedLinkId === detailJob.jobId ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{copiedLinkId === detailJob.jobId ? 'Copied' : 'Copy Link'}</span>
                        </button>
                      )}
                      {detailJob.interstatePartner.handoffUrl && !isDemoMode && (
                        <a
                          href={detailJob.interstatePartner.handoffUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="h-9 px-3 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] inline-flex items-center gap-1"
                          title="Open partner slip"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>View Slip</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Proof of Delivery Photo & STRICTLY-GATED Interstate Partner Handoff */}
                {detailJob.dispatchStatus !== 'delivered' && (() => {
                  const canHandoffInterstate =
                    detailJob.assignedRiderId === rider.id &&
                    (detailJob.dispatchStatus === 'picked_up' || detailJob.dispatchStatus === 'in_transit');

                  return (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={!canHandoffInterstate}
                          onClick={() => podFileRef.current?.click()}
                          className="h-11 px-3 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {isUploadingPod ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                          <span>{podPhotoUrl ? 'Photo Added ✓' : 'Delivery Photo'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={!canHandoffInterstate}
                          onClick={() => {
                            setShowInterstateForm((s) => !s);
                            setPartnerName(detailJob.interstatePartner?.partnerName || '');
                            setPartnerPhone(detailJob.interstatePartner?.partnerPhone || '');
                            setPartnerLine(detailJob.interstatePartner?.parkOrCourier || '');
                            setPartnerWaybill(detailJob.interstatePartner?.waybillCode || detailJob.waybillNumber || '');
                          }}
                          className="h-11 px-3 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {canHandoffInterstate ? <Truck className="h-4 w-4" /> : <Lock className="h-3.5 w-3.5" />}
                          <span>{detailJob.interstatePartner ? 'Update Partner' : 'Interstate Handoff'}</span>
                        </button>
                      </div>

                      {!canHandoffInterstate && (
                        <p className="text-[11px] text-[var(--text-muted)] text-center">
                          Step 1: Accept delivery → Step 2: Pick up parcel from brand to unlock Delivery Photo &amp; Interstate Handoff.
                        </p>
                      )}
                    </div>
                  );
                })()}

                {/* Expandable Interstate Partner Form (ONLY reachable once picked up!) */}
                {showInterstateForm &&
                  detailJob.assignedRiderId === rider.id &&
                  (detailJob.dispatchStatus === 'picked_up' || detailJob.dispatchStatus === 'in_transit') && (
                  <div className="p-4 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] space-y-2.5">
                    <div>
                      <span className="text-xs font-medium text-[var(--text-primary)] block">
                        Hand Off to Interstate Driver / Destination Partner
                      </span>
                      <p className="text-[11px] text-[var(--text-muted)] font-light mt-0.5">
                        We&apos;ll automatically SMS them a zero-login delivery slip (live map, buyer phone &amp; Mark Delivered button) and give you a 1-tap WhatsApp slip.
                      </p>
                    </div>
                    <input
                      type="text"
                      value={partnerName}
                      onChange={(e) => setPartnerName(e.target.value)}
                      placeholder="Partner / Driver Full Name *"
                      className="w-full h-10 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="tel"
                      value={partnerPhone}
                      onChange={(e) => setPartnerPhone(e.target.value)}
                      placeholder="Partner WhatsApp / Phone Number *"
                      className="w-full h-10 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={partnerLine}
                        onChange={(e) => setPartnerLine(e.target.value)}
                        placeholder="Bus / Park / Partner Co."
                        className="h-10 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                      />
                      <input
                        type="text"
                        value={partnerWaybill}
                        onChange={(e) => setPartnerWaybill(e.target.value)}
                        placeholder="Waybill Code (optional)"
                        className="h-10 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!partnerName.trim() || !partnerPhone.trim() || busyJobId === detailJob.jobId}
                      onClick={() =>
                        runJobAction(detailJob, 'add_interstate_partner', {
                          interstatePartner: {
                            partnerName: partnerName.trim(),
                            partnerPhone: partnerPhone.trim(),
                            parkOrCourier: partnerLine.trim() || 'Interstate Partner',
                            waybillCode: partnerWaybill.trim(),
                          },
                        })
                      }
                      className="w-full h-10 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-xs font-medium cursor-pointer disabled:opacity-40"
                    >
                      Confirm Handoff &amp; Text Partner Link
                    </button>
                  </div>
                )}

                {/* Final Primary Step Button */}
                {detailJob.dispatchStatus !== 'delivered' && (
                  <button
                    type="button"
                    disabled={busyJobId === detailJob.jobId}
                    onClick={() =>
                      runJobAction(
                        detailJob,
                        detailJob.dispatchStatus === 'unassigned' || detailJob.dispatchStatus === 'assigned'
                          ? 'accept'
                          : detailJob.dispatchStatus === 'accepted'
                          ? 'picked_up'
                          : 'delivered',
                        podPhotoUrl ? { deliveryProofUrl: podPhotoUrl } : undefined
                      )
                    }
                    className={`w-full h-12 rounded-full text-xs font-mono-luxury uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                      detailJob.dispatchStatus === 'picked_up' || detailJob.dispatchStatus === 'in_transit'
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {detailJob.dispatchStatus === 'unassigned' || detailJob.dispatchStatus === 'assigned'
                        ? 'Accept Delivery'
                        : detailJob.dispatchStatus === 'accepted'
                        ? 'I Picked Up the Package'
                        : 'Mark as Delivered'}
                    </span>
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
