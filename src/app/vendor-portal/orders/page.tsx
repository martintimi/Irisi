'use client';

import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useStore } from '@/lib/store/useStore';
import Image from 'next/image';
import {
  PackageCheck, Clock, CheckCircle2, ShieldCheck,
  Phone, MapPin, User, Truck, ShoppingBag, Scissors, Layers,
  Ruler, Sparkles, ChevronRight, Check, AlertCircle, Package,
  Send, Loader2, X, Navigation, RefreshCw, Star, Printer, Building
} from 'lucide-react';
import MobileVendorOrders from '@/components/vendor/MobileVendorOrders';
import VendorLuxuryLoader from '@/components/vendor/VendorLuxuryLoader';
import ShippingWaybillModal from '@/components/vendor/ShippingWaybillModal';
import OrderStatusAnimation from '@/components/vendor/OrderStatusAnimation';
import { getVendorCache, setVendorCache } from '@/lib/cache/vendorPortalCache';
import confetti from 'canvas-confetti';

import { isBoutiqueVendor } from '@/types';
import { supabase } from '@/lib/supabase/client';
import { computePackageSlaInfo, computeEscrowInspectionWindow, hasAnyFitNotes } from '@/lib/utils/orderSla';

const LiveDispatchMap = dynamic(() => import('@/components/dispatch/LiveDispatchMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[210px] rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center">
      <Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" />
    </div>
  ),
});

export default function VendorOrdersPage() {
  const { vendorProfile, updateOrderStatus, theme } = useStore();
  const isDark = theme === 'dark';
  const isBoutique = isBoutiqueVendor(vendorProfile);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'dispatched' | 'delivered'>('all');
  const cachedInitOrders = typeof window !== 'undefined'
    ? getVendorCache<any[]>(localStorage.getItem('irisi_vendor_id') || localStorage.getItem('veyra_vendor_id') || vendorProfile.email || 'default', 'orders')
    : null;
  const [dbOrders, setDbOrders] = useState<any[]>(() => cachedInitOrders || []);
  const [isLoading, setIsLoading] = useState(() => !cachedInitOrders);

  // Waybill Slip & Dispatch Modal State
  const [selectedWaybillOrder, setSelectedWaybillOrder] = useState<any | null>(null);
  const [dispatchModalOrder, setDispatchModalOrder] = useState<any | null>(null);
  const [waybillInput, setWaybillInput] = useState('');
  const [driverPhoneInput, setDriverPhoneInput] = useState('');
  const [preDispatchProofUrl, setPreDispatchProofUrl] = useState('');
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [dispatchError, setDispatchError] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Read active vendor ID reliably from store, localStorage, or cookie
  const getActiveVendorId = useCallback(() => {
    if (typeof window !== 'undefined') {
      const storedId = localStorage.getItem('irisi_vendor_id') || localStorage.getItem('veyra_vendor_id');
      if (storedId) return storedId;
    }
    return vendorProfile.email || '';
  }, [vendorProfile.email]);

  // Load orders from live PostgreSQL DB (renders cached data instantaneously while refreshing!)
  const loadVendorDbOrders = useCallback(async () => {
    const activeVendorId = getActiveVendorId();
    const cached = getVendorCache<any[]>(activeVendorId || 'default', 'orders');
    if (cached) {
      setDbOrders(cached);
      setIsLoading(false);
    }
    try {
      if (!cached) setIsLoading(true);
      const res = await fetch(`/api/orders?vendorId=${encodeURIComponent(activeVendorId)}`, {
        headers: {
          'x-vendor-id': activeVendorId,
          'Cache-Control': 'no-cache',
        },
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        setDbOrders(data.orders);
        setVendorCache(activeVendorId || 'default', 'orders', data.orders);
      } else if (!cached) {
        setDbOrders([]);
      }
    } catch (e) {
      console.error('Error fetching vendor orders from DB:', e);
      setDbOrders([]);
    } finally {
      setIsLoading(false);
    }
  }, [getActiveVendorId]);

  useEffect(() => {
    loadVendorDbOrders();

    // Supabase Realtime: Updates vendor orders list live when new orders are placed or status changes
    const channel = supabase
      .channel(`vendor-orders-live-${Math.random().toString(36).slice(2, 8)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          loadVendorDbOrders();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadVendorDbOrders]);

  // Helper to instantly update dbOrders and nested vendorPackages in memory
  const updateDbOrdersOptimistically = useCallback((orderIdentifier: string, updates: {
    status: string;
    trackingStage: number;
    pickupStatus?: string;
    waybillNumber?: string;
    driverPhone?: string;
  }) => {
    setDbOrders(prev => prev.map(o => {
      const isTarget = o.orderNumber === orderIdentifier || o.id === orderIdentifier;
      if (!isTarget) return o;

      const rawPkgs = o.vendorPackages || o.customer_measurements?.vendorPackages || {};
      const updatedPkgs: Record<string, any> = { ...rawPkgs };

      // Ensure every package record in vendorPackages gets updated
      Object.keys(updatedPkgs).forEach(key => {
        updatedPkgs[key] = {
          ...updatedPkgs[key],
          status: updates.status,
          trackingStage: updates.trackingStage,
          ...(updates.pickupStatus ? { pickupStatus: updates.pickupStatus } : {}),
          ...(updates.waybillNumber !== undefined ? { waybillNumber: updates.waybillNumber } : {}),
          ...(updates.driverPhone !== undefined ? { driverPhone: updates.driverPhone } : {}),
          lastUpdated: new Date().toISOString()
        };
      });

      // Also ensure default / fallback keys are present if empty
      const targetVendorId = getActiveVendorId();
      if (targetVendorId && !updatedPkgs[targetVendorId]) {
        updatedPkgs[targetVendorId] = {
          status: updates.status,
          trackingStage: updates.trackingStage,
          ...(updates.pickupStatus ? { pickupStatus: updates.pickupStatus } : {}),
          ...(updates.waybillNumber !== undefined ? { waybillNumber: updates.waybillNumber } : {}),
          ...(updates.driverPhone !== undefined ? { driverPhone: updates.driverPhone } : {}),
          lastUpdated: new Date().toISOString()
        };
      }

      const updatedTrackingDetails = {
        ...(o.trackingDetails || {}),
        status: updates.status,
        trackingStage: updates.trackingStage,
        ...(updates.waybillNumber !== undefined ? { waybillNumber: updates.waybillNumber } : {}),
        ...(updates.driverPhone !== undefined ? { driverPhone: updates.driverPhone } : {}),
        lastUpdated: new Date().toISOString()
      };

      return {
        ...o,
        status: updates.status,
        trackingStage: updates.trackingStage,
        ...(updates.pickupStatus ? { pickupStatus: updates.pickupStatus } : {}),
        ...(updates.waybillNumber !== undefined ? { waybillNumber: updates.waybillNumber } : {}),
        ...(updates.driverPhone !== undefined ? { driverPhone: updates.driverPhone } : {}),
        trackingDetails: updatedTrackingDetails,
        vendorPackages: updatedPkgs,
        customer_measurements: o.customer_measurements ? {
          ...o.customer_measurements,
          vendorPackages: updatedPkgs,
          trackingDetails: updatedTrackingDetails
        } : undefined
      };
    }));
  }, [getActiveVendorId]);

  // Process returned DB orders
  const vendorOrders = dbOrders.map((ord: any) => {
    const items = ord.items || [];
    if (items.length === 0) return null;

    const vendorSubtotal = items.reduce(
      (sum: number, i: any) => sum + (Number(i.price) || 0) * (i.quantity || 1),
      0
    );

    const activeVendorId = getActiveVendorId();
    const vendorPackages = ord.vendorPackages || ord.customer_measurements?.vendorPackages || {};
    
    // Find this vendor's package reliably across keys (vendor_id, vendorId, activeVendorId)
    const candidateKeys = Array.from(new Set<string>([
      activeVendorId,
      ...items.map((i: any) => i.vendorId || i.vendor_id || '')
    ])).filter(Boolean).map(k => String(k).toLowerCase().trim());

    let myPkg: any = null;
    for (const key of candidateKeys) {
      if (vendorPackages[key]) {
        myPkg = vendorPackages[key];
        break;
      }
      const matchedKey = Object.keys(vendorPackages).find(k => k.toLowerCase().trim() === key);
      if (matchedKey && vendorPackages[matchedKey]) {
        myPkg = vendorPackages[matchedKey];
        break;
      }
    }
    if (!myPkg) {
      myPkg = Object.values(vendorPackages)[0] || {};
    }

    const deliveryMethod = myPkg.deliveryMethod || ord.deliveryMethod || 'doorstep';
    const isParkPickup = deliveryMethod === 'park_pickup';
    // For motor park pickup, delivery fee is strictly 0 (customer pays the driver directly at terminal)
    const vendorDeliveryFee = isParkPickup ? 0 : Number(myPkg.shippingFee || 0);
    // The vendor payout is STRICTLY their item earnings! Delivery fees are paid to courier riders or collected at the park.
    const totalPayout = vendorSubtotal;

    const trackingStage = Number(myPkg.trackingStage || ord.trackingStage || (
      ord.status === 'delivered' ? 4 :
      ord.status === 'dispatched' ? 3 :
      (ord.status === 'packing' || ord.status === 'ready') ? 2 : 1
    ));
    const courierName = myPkg.courierName || (deliveryMethod === 'park_pickup' ? 'Motor Park Bus Waybill' : 'Shipbubble Courier');
    const waybillNumber = myPkg.waybillNumber || myPkg.trackingNumber || ord.waybillNumber || ord.trackingDetails?.waybillNumber || '';
    const driverPhone = myPkg.driverPhone || ord.driverPhone || ord.trackingDetails?.driverPhone || '';
    const courierServiceType = myPkg.courierServiceType || 'pickup';
    const pickupStatus = myPkg.pickupStatus || (trackingStage === 4 ? 'delivered' : trackingStage === 3 ? 'in_transit' : trackingStage === 2 ? (courierServiceType === 'pickup' ? 'ready_for_pickup' : 'ready_for_dropoff') : 'pending_packaging');
    const packageWeightKg = myPkg.packageWeightKg || 1.1;
    const packageDimensions = myPkg.packageDimensions || '35×25×6cm';
    const dropoffStation = myPkg.dropoffStation || myPkg.selectedParkTerminal;
    const instructions = myPkg.instructions
      ? myPkg.instructions.replace(/garment/gi, 'item(s)')
      : (deliveryMethod === 'park_pickup'
        ? 'Package item(s) securely and take to local motor park. Customer pays driver collection fee upon arrival.'
        : (courierServiceType === 'pickup' ? `${courierName} dispatch rider will arrive for pickup at your registered address.` : 'Drop off at nearest courier office.'));

    const slaInfo = computePackageSlaInfo(myPkg, ord.createdAt || ord.created_at, items);
    const escrowWindow = computeEscrowInspectionWindow(myPkg, ord);
    const fitNotes = ord.fitNotes || ord.customer_measurements?.fitNotes || null;

    return {
      id: ord.id,
      orderNumber: ord.orderNumber || ord.id,
      date: ord.date,
      createdAt: ord.createdAt || ord.created_at,
      customerName: ord.customerName || 'Customer',
      customerPhone: ord.customerPhone || '',
      customerEmail: ord.customerEmail || '',
      deliveryAddress: ord.deliveryAddress || 'Nigeria',
      deliveryCity: ord.deliveryCity || 'Lagos',
      items,
      vendorSubtotal,
      vendorDeliveryFee,
      totalPayout,
      status: myPkg.status || ord.status || 'escrow_secured',
      trackingStage,
      trackingDetails: {
        ...(ord.trackingDetails || {}),
        waybillNumber: waybillNumber || ord.trackingDetails?.waybillNumber || '',
        driverPhone: driverPhone || ord.trackingDetails?.driverPhone || '',
      },
      deliveryMethod,
      courierName,
      waybillNumber,
      driverPhone,
      courierServiceType,
      pickupStatus,
      packageWeightKg,
      packageDimensions,
      dropoffStation,
      instructions,
      deliveryIssue: myPkg.deliveryIssue || null,
      preDispatchProofUrl: myPkg.preDispatchProofUrl || '',
      dispatchStatus: myPkg.dispatchStatus || (trackingStage >= 4 ? 'delivered' : trackingStage === 3 ? 'in_transit' : myPkg.assignedRiderId ? 'accepted' : 'unassigned'),
      assignedRiderId: myPkg.assignedRiderId || '',
      driverName: myPkg.driverName || '',
      checkpointNote: myPkg.checkpointNote || '',
      riderLocation: myPkg.riderLocation || null,
      vendorCity: myPkg.vendorCity || vendorProfile?.city || 'Ijebu-Ode',
      vendorState: myPkg.vendorState || vendorProfile?.state || 'Ogun',
      vendorPickupAddress: [vendorProfile?.location, myPkg.vendorCity || vendorProfile?.city || 'Ijebu-Ode', myPkg.vendorState || vendorProfile?.state || 'Ogun'].filter(Boolean).join(', '),
      fitNotes,
      slaInfo,
      escrowWindow,
    };
  }).filter(Boolean);

  const filteredOrders = vendorOrders.filter((ord: any) => {
    if (activeTab === 'pending') return ord.trackingStage <= 2;
    if (activeTab === 'dispatched') return ord.trackingStage === 3;
    if (activeTab === 'delivered') return ord.trackingStage >= 4;
    return true;
  });

  // Action 1: Pack & Mark Ready (Stage 1 -> Stage 2) with instant optimistic update
  const handlePackReady = async (ord: any) => {
    const orderNumberOrId = ord.orderNumber || ord.id;
    const activeVendorId = getActiveVendorId();
    const targetVendorId = ord.items?.[0]?.vendorId || activeVendorId;
    const nextPickupStatus = ord.courierServiceType === 'pickup' ? 'ready_for_pickup' : 'ready_for_dropoff';

    // Instant optimistic update in memory
    updateDbOrdersOptimistically(orderNumberOrId, {
      status: 'packing',
      trackingStage: 2,
      pickupStatus: nextPickupStatus,
    });
    updateOrderStatus(ord.orderNumber, 'packing', 2, targetVendorId);
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });

    // Background server sync
    setIsUpdatingStatus(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-vendor-id': targetVendorId
        },
        body: JSON.stringify({
          orderNumber: ord.orderNumber,
          orderId: ord.id,
          status: 'packing',
          trackingStage: 2,
          pickupStatus: nextPickupStatus,
          customerEmail: ord.customerEmail,
          vendorId: targetVendorId
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        console.warn('Pack ready background sync response:', data);
      }
    } catch (e) {
      console.error('Failed to update packing status:', e);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Action 2: Open Dispatch Waybill Modal (Stage 2 -> Stage 3)
  const openDispatchModal = (ord: any) => {
    setDispatchModalOrder(ord);
    setWaybillInput(ord.waybillNumber || ord.trackingDetails?.waybillNumber || '');
    setDriverPhoneInput(ord.driverPhone || ord.trackingDetails?.driverPhone || '');
    setPreDispatchProofUrl(ord.preDispatchProofUrl || '');
    setDispatchError('');
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingProof(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setPreDispatchProofUrl(data.url);
      } else {
        setDispatchError(data.error || 'Could not upload dispatch proof.');
      }
    } catch {
      setDispatchError('Upload failed. Please try again.');
    } finally {
      setIsUploadingProof(false);
    }
  };

  // Action 3: Confirm Dispatch with Waybill / Driver info
  const handleConfirmDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchModalOrder) return;

    const waybill = waybillInput.trim();
    const driverPhone = driverPhoneInput.trim();

    if (!waybill && !driverPhone) {
      setDispatchError('Please provide at least a Waybill / Tracking Number or Driver Phone Number.');
      return;
    }

    const orderNumberOrId = dispatchModalOrder.orderNumber || dispatchModalOrder.id;
    const activeVendorId = getActiveVendorId();
    const targetVendorId = dispatchModalOrder.items?.[0]?.vendorId || activeVendorId;

    // Instant optimistic update in memory
    updateDbOrdersOptimistically(orderNumberOrId, {
      status: 'dispatched',
      trackingStage: 3,
      waybillNumber: waybill,
      driverPhone: driverPhone
    });
    updateOrderStatus(dispatchModalOrder.orderNumber, 'dispatched', 3, targetVendorId);
    confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
    setDispatchModalOrder(null);
    setDispatchError('');

    // Background server sync
    setIsUpdatingStatus(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-vendor-id': targetVendorId
        },
        body: JSON.stringify({
          orderNumber: dispatchModalOrder.orderNumber,
          orderId: dispatchModalOrder.id,
          status: 'dispatched',
          trackingStage: 3,
          waybillNumber: waybill,
          driverPhone: driverPhone,
          preDispatchProofUrl: preDispatchProofUrl || undefined,
          customerEmail: dispatchModalOrder.customerEmail,
          vendorId: targetVendorId
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        console.warn('Dispatch background sync response:', data);
      }
    } catch (e) {
      console.error('Failed to update dispatch status:', e);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleMobileConfirmDispatch = async (ord: any, waybill: string, driverPhone: string, proofUrl?: string) => {
    const orderNumberOrId = ord.orderNumber || ord.id;
    const activeVendorId = getActiveVendorId();
    const targetVendorId = ord.items?.[0]?.vendorId || activeVendorId;

    // Instant optimistic update in memory
    updateDbOrdersOptimistically(orderNumberOrId, {
      status: 'dispatched',
      trackingStage: 3,
      waybillNumber: waybill.trim(),
      driverPhone: driverPhone.trim()
    });
    updateOrderStatus(ord.orderNumber, 'dispatched', 3, targetVendorId);
    confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });

    // Background server sync
    setIsUpdatingStatus(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-vendor-id': targetVendorId
        },
        body: JSON.stringify({
          orderNumber: ord.orderNumber,
          orderId: ord.id,
          status: 'dispatched',
          trackingStage: 3,
          waybillNumber: waybill.trim(),
          driverPhone: driverPhone.trim(),
          preDispatchProofUrl: proofUrl || undefined,
          customerEmail: ord.customerEmail,
          vendorId: targetVendorId
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        console.warn('Mobile dispatch background sync response:', data);
      }
    } catch (e) {
      console.error('Failed to update dispatch status:', e);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <>
      {/* 1. DEDICATED MOBILE VENDOR ORDERS */}
      <div className="block md:hidden">
        <MobileVendorOrders
          vendorOrders={vendorOrders}
          isLoading={isLoading}
          onRefresh={loadVendorDbOrders}
          onPackReady={handlePackReady}
          onConfirmDispatch={handleMobileConfirmDispatch}
          onOpenWaybill={(ord) => setSelectedWaybillOrder(ord)}
          isUpdatingStatus={isUpdatingStatus}
        />
      </div>

      {/* 2. DESKTOP LUXURY VENDOR ORDERS */}
      <div className="hidden md:block space-y-8 animate-fadeIn max-w-7xl pb-20">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
            Store Orders & Dispatch Fulfillment
          </h1>
          <p className="text-xs text-[var(--text-secondary)] font-mono-luxury mt-1">
            Fulfill incoming customer orders, manage package dispatch, and track your escrow payouts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadVendorDbOrders}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-mono-luxury text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--gold-accent)] transition-all cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <div className="flex items-center gap-2 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] self-start sm:self-auto text-xs font-mono-luxury font-bold">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${activeTab === 'all' ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-sm' : 'text-[var(--text-secondary)]'}`}
            >
              All ({vendorOrders.length})
            </button>
            <button
              onClick={() => setActiveTab('pending')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${activeTab === 'pending' ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-sm' : 'text-[var(--text-secondary)]'}`}
            >
              To Pack ({vendorOrders.filter((o: any) => o.trackingStage <= 2).length})
            </button>
            <button
              onClick={() => setActiveTab('dispatched')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${activeTab === 'dispatched' ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-sm' : 'text-[var(--text-secondary)]'}`}
            >
              Dispatched ({vendorOrders.filter((o: any) => o.trackingStage === 3).length})
            </button>
            <button
              onClick={() => setActiveTab('delivered')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${activeTab === 'delivered' ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-sm' : 'text-[var(--text-secondary)]'}`}
            >
              Delivered & Settled ({vendorOrders.filter((o: any) => o.trackingStage >= 4).length})
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <VendorLuxuryLoader label="Retrieving incoming orders from PostgreSQL..." />
      ) : filteredOrders.length === 0 ? (
        <div className="p-16 rounded-3xl surface-card text-center space-y-4 border border-[var(--border-subtle)]">
          <Package className="h-10 w-10 text-[var(--gold-accent)] mx-auto opacity-70" />
          <h3 className="font-editorial text-2xl font-bold text-[var(--text-primary)]">
            No Orders in this Status
          </h3>
          <p className="text-xs font-mono-luxury text-[var(--text-secondary)]">
            Incoming orders containing your brand products will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredOrders.map((ord: any) => (
            <div key={ord.id} className="p-6 sm:p-8 rounded-3xl surface-card border border-[var(--border-subtle)] shadow-md space-y-6">
              
              {/* Order Top Meta */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono-luxury font-bold text-[var(--gold-accent)]">{ord.orderNumber}</span>
                    <span className="text-xs text-[var(--text-muted)] font-mono-luxury">· {ord.date}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono-luxury text-[var(--text-secondary)] mt-1">
                    <User className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
                    <span>Customer: <strong className="text-[var(--text-primary)]">{ord.customerName}</strong> {ord.customerPhone ? `(${ord.customerPhone})` : ''}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {ord.trackingStage < 3 && ord.slaInfo && (
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-mono-luxury border flex items-center gap-1.5 ${
                        ord.slaInfo.isCancelled
                          ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                          : ord.slaInfo.isOverdue
                          ? 'bg-rose-500/15 text-rose-400 border-rose-500/30 animate-pulse'
                          : ord.slaInfo.isMadeToOrder
                          ? 'bg-[var(--gold-subtle)] text-[var(--gold-accent)] border-[var(--gold-accent)]/30'
                          : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>
                        {ord.slaInfo.isMadeToOrder ? 'Made to Order · ' : 'Dispatch SLA · '}
                        {ord.slaInfo.humanRemaining}
                      </span>
                    </span>
                  )}
                  <span className={`px-3 py-1 rounded-full text-xs font-mono-luxury font-bold uppercase ${
                    ord.slaInfo?.isCancelled
                      ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                      : ord.trackingStage === 4
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : ord.trackingStage === 3
                      ? 'bg-[var(--gold-subtle)] text-[var(--gold-accent)] border border-[var(--gold-accent)]/30'
                      : ord.trackingStage === 2
                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                      : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  }`}>
                    {ord.slaInfo?.isCancelled
                      ? 'Cancelled (SLA)'
                      : ord.trackingStage === 4
                      ? (ord.escrowWindow?.isReleased ? 'Delivered · Settled' : 'Delivered · 48h Check')
                      : ord.trackingStage === 3
                      ? 'Dispatched'
                      : ord.trackingStage === 2
                      ? 'Packing Ready'
                      : 'Escrow Secured'}
                  </span>
                </div>
              </div>

              {/* Optional Buyer Tailoring Fit Notes (Made-to-Order) */}
              {hasAnyFitNotes(ord.fitNotes) && (
                <div className="p-3.5 rounded-2xl bg-[var(--gold-subtle)]/25 border border-[var(--gold-accent)]/35 flex flex-wrap items-center gap-3 text-xs font-mono-luxury">
                  <div className="flex items-center gap-1.5 text-[var(--gold-accent)] uppercase text-[10px] tracking-wider font-bold">
                    <Ruler className="h-3.5 w-3.5" />
                    <span>Buyer Fit Notes:</span>
                  </div>
                  {ord.fitNotes?.height && (
                    <span className="px-2.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                      Height: <strong>{ord.fitNotes.height}</strong>
                    </span>
                  )}
                  {ord.fitNotes?.topLength && (
                    <span className="px-2.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                      Top Length: <strong>{ord.fitNotes.topLength}</strong>
                    </span>
                  )}
                  {ord.fitNotes?.trouserLength && (
                    <span className="px-2.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                      Trouser Length: <strong>{ord.fitNotes.trouserLength}</strong>
                    </span>
                  )}
                </div>
              )}

              {/* Animated Visual Order Stage Strip (Rider In Transit / Needs Action / Delivered Seal) */}
              <div className="rounded-2xl overflow-hidden border border-[var(--border-subtle)]">
                <OrderStatusAnimation
                  trackingStage={ord.trackingStage}
                  deliveryMethod={ord.deliveryMethod}
                  courierName={ord.courierName}
                />
              </div>

              {/* Items bought strictly from THIS vendor */}
              <div className="space-y-3">
                <span className="text-[11px] font-mono-luxury uppercase text-[var(--text-muted)] font-bold block">
                  Items in this Package ({ord.items.length}):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {ord.items.map((item: any, idx: number) => (
                    <div key={idx} className="flex items-center gap-3.5 p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                      <div className="relative h-14 w-14 rounded-xl overflow-hidden bg-[var(--bg-secondary)] shrink-0 border border-[var(--border-subtle)]">
                        <Image src={item.imageUrl || '/images/no-product.svg'} alt={item.productName} fill unoptimized className="object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-xs text-[var(--text-primary)] truncate">{item.productName}</h4>
                        <div className="text-[11px] font-mono-luxury text-[var(--text-secondary)] flex items-center gap-2 flex-wrap mt-0.5">
                          <span>Size: <strong className="text-[var(--gold-accent)]">{item.size || 'M'}</strong></span>
                          <span>·</span>
                          <span className="flex items-center gap-1">
                            <span>Color:</span>
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full border border-white/20 shadow-xs shrink-0"
                              style={{ backgroundColor: item.colorHex || (typeof item.color === 'string' && item.color.startsWith('#') ? item.color : '#111111') }}
                            />
                            <strong className="text-[var(--text-primary)]">{item.colorName || item.color || 'Standard'}</strong>
                          </span>
                          <span>·</span>
                          <span>Qty: <strong className="text-[var(--gold-accent)]">{item.quantity || 1}</strong></span>
                        </div>
                        <div className="text-xs font-mono-luxury text-[var(--gold-accent)] font-bold mt-0.5">
                          ₦{(Number(item.price || 0) * Number(item.quantity || 1)).toLocaleString()}
                          {Number(item.quantity || 1) > 1 && (
                            <span className="text-[10px] text-[var(--text-muted)] font-normal ml-1.5">
                              (₦{Number(item.price || 0).toLocaleString()} × {item.quantity})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dedicated Nigerian Logistics & Pickup Dispatch Hub Ribbon */}
              <div className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-mono-luxury font-bold uppercase flex items-center gap-1.5 ${
                      ord.deliveryMethod === 'park_pickup'
                        ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                        : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    }`}>
                      {ord.deliveryMethod === 'park_pickup' ? <Building className="h-3.5 w-3.5" /> : <Truck className="h-3.5 w-3.5" />}
                      <span>{ord.deliveryMethod === 'park_pickup' ? 'Park Pickup Waybill' : 'Doorstep Delivery'}</span>
                    </span>

                    <span className="text-xs font-mono-luxury font-bold text-[var(--text-primary)]">
                      Courier: <span className="text-[var(--gold-accent)]">{ord.courierName}</span>
                    </span>
                  </div>

                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-mono-luxury font-bold uppercase ${
                    ord.trackingStage === 4
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : ord.trackingStage === 3
                      ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                      : ord.trackingStage === 2
                      ? 'bg-[var(--gold-subtle)] text-[var(--gold-accent)] border border-[var(--gold-accent)]/30'
                      : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                  }`}>
                    {ord.trackingStage === 1
                      ? 'Pending Packaging'
                      : ord.trackingStage === 2
                      ? (ord.courierServiceType === 'pickup' ? 'Ready for Pickup · Rider Notified' : 'Ready for Station Drop-off')
                      : ord.trackingStage === 3
                      ? 'In Transit with Courier'
                      : 'Delivered & Settled'}
                  </span>
                </div>

                <div className="text-xs font-mono-luxury pt-1 border-t border-[var(--border-subtle)]/60">
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                    <span className="text-[var(--text-muted)]">Waybill / Tracking:</span>
                    <span className="font-bold text-[var(--gold-accent)]">{ord.waybillNumber || ord.trackingDetails?.waybillNumber || 'Pending'}</span>
                  </div>
                </div>

                <div className="text-[11px] font-mono-luxury text-[var(--text-secondary)] flex items-start gap-1.5">
                  <Navigation className="h-3.5 w-3.5 text-[var(--gold-accent)] shrink-0 mt-0.5" />
                  <span>{ord.instructions}</span>
                </div>
              </div>

              {/* Delivery Address & THIS Vendor's Payout Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--border-subtle)] text-xs font-mono-luxury">
                <div className="p-3 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)] text-[10px] uppercase">Delivery Address:</div>
                  <div className="font-bold text-[var(--text-primary)] mt-0.5">{ord.deliveryAddress}</div>
                  {ord.deliveryMethod === 'park_pickup' && (
                    <div className="text-[10px] text-amber-400 mt-1 font-bold">Motor Park Waybill · Pay on Collection</div>
                  )}
                </div>

                <div className="p-3 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)] text-[10px] uppercase">Delivery Method / Transport:</div>
                  <div className="font-bold text-[var(--gold-accent)] text-sm mt-0.5">
                    {ord.deliveryMethod === 'park_pickup' ? 'Pay on Collection' : `₦${ord.vendorDeliveryFee.toLocaleString()}`}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {ord.deliveryMethod === 'park_pickup' ? 'Customer pays bus driver directly on collection' : 'Courier dispatch fee (remitted to courier partner)'}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)] text-[10px] uppercase">Your Total Escrow Payout:</div>
                  <div className="font-bold text-emerald-400 text-base mt-0.5">₦{ord.totalPayout.toLocaleString()}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">Item Earnings (100% Escrow Secured)</div>
                </div>
              </div>

              {/* Live Rider Tracking Map for Vendor (Shows rider heading to your store before pickup & en route to buyer after!) */}
              {(ord.assignedRiderId || ord.riderLocation || ord.trackingStage >= 3) && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-[11px] font-mono-luxury uppercase text-[var(--gold-accent)] font-bold flex items-center gap-1.5">
                      <Truck className="h-3.5 w-3.5" />
                      <span>
                        Live Rider Map · {ord.driverName || ord.courierName}
                        {ord.trackingStage < 3 ? ' (Heading to Your Store for Pickup)' : ''}
                      </span>
                    </span>
                    {ord.driverPhone && (
                      <a
                        href={`tel:${ord.driverPhone}`}
                        className="text-[11px] font-mono-luxury text-[var(--gold-accent)] underline inline-flex items-center gap-1"
                      >
                        <Phone className="h-3 w-3" />
                        <span>Call Rider ({ord.driverPhone})</span>
                      </a>
                    )}
                  </div>
                  {ord.checkpointNote && (
                    <p className="text-xs text-[var(--text-secondary)] font-mono-luxury">
                      {ord.checkpointNote}
                    </p>
                  )}
                  <LiveDispatchMap
                    pickupAddress={ord.vendorPickupAddress || `${ord.vendorCity}, ${ord.vendorState}`}
                    pickupCity={ord.vendorCity}
                    pickupState={ord.vendorState}
                    pickupLabel="Your Brand Store"
                    dropoffAddress={ord.deliveryAddress}
                    dropoffCity={ord.deliveryCity}
                    dropoffLabel={`${ord.customerName} (Shopper)`}
                    status={ord.dispatchStatus}
                    riderGps={ord.riderLocation}
                    riderName={ord.driverName || ''}
                    isDark={isDark}
                    heightClassName="h-[220px]"
                    showControls
                    showDirectionsToggle={false}
                    viewer="vendor"
                  />
                </div>
              )}

              {/* Courier & Driver contact details if already dispatched */}
              {ord.trackingStage >= 3 && (
                <div className="p-3.5 rounded-2xl bg-[var(--gold-subtle)]/40 border border-[var(--gold-accent)]/30 space-y-2 text-xs font-mono-luxury text-[var(--text-primary)]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-[var(--gold-accent)]" />
                      <span>Courier / Transporter: <strong>{ord.courierName}</strong></span>
                    </div>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold uppercase border border-emerald-500/30">
                      Dispatched · In Transit
                    </span>
                  </div>

                  <div className="flex items-center justify-between flex-wrap gap-3 pt-1 border-t border-[var(--border-subtle)]/50">
                    {(ord.waybillNumber || ord.trackingDetails?.waybillNumber) && (
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--text-muted)] text-[11px]">Waybill / Tracking No:</span>
                        <strong className="text-[var(--gold-accent)] font-mono">{ord.waybillNumber || ord.trackingDetails?.waybillNumber}</strong>
                      </div>
                    )}
                    {(ord.driverPhone || ord.trackingDetails?.driverPhone) && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
                        <span className="text-[var(--text-muted)] text-[11px]">Driver Phone:</span>
                        <a
                          href={`tel:${ord.driverPhone || ord.trackingDetails?.driverPhone}`}
                          className="font-bold text-[var(--gold-accent)] hover:underline"
                        >
                          {ord.driverPhone || ord.trackingDetails?.driverPhone}
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Customer Rating & Review Box if Delivered & Rated */}
              {ord.trackingStage >= 4 && ord.customer_measurements?.reviews && ord.customer_measurements.reviews.length > 0 && (
                <div className="p-4 rounded-2xl bg-[var(--gold-accent)]/[0.04] border border-[var(--gold-accent)]/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-mono-luxury text-[var(--gold-accent)] font-bold">
                      <Star className="h-4 w-4 fill-current text-[var(--gold-accent)]" />
                      <span>Verified Client Review from {ord.customerName}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--gold-subtle)] text-[var(--gold-accent)] text-[10px] font-mono-luxury font-bold">
                      {ord.customer_measurements.reviews[0].fitRating === 'true_to_size' ? 'True to Size' : ord.customer_measurements.reviews[0].fitRating?.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-primary)] italic font-mono-luxury">
                    "{ord.customer_measurements.reviews[0].comment}"
                  </p>
                  <div className="text-[10px] font-mono-luxury text-[var(--text-muted)]">
                    Rating: {ord.customer_measurements.reviews[0].rating}.0 / 5.0 ★ · Published on product lookbook & brand storefront
                  </div>
                </div>
              )}

              {/* Vendor Fulfillment Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-xs font-mono-luxury text-[var(--text-secondary)]">
                  {ord.trackingStage === 1 && (ord.courierServiceType === 'pickup' ? 'Package items in ÌRÍSÍ mailer and mark ready. Rider dispatched to your store/pickup location.' : 'Package items and mark ready for drop-off.')}
                  {ord.trackingStage === 2 && (ord.courierServiceType === 'pickup' ? 'Items packed! Courier rider arriving for pickup.' : 'Items packed! Drop off at designated station or dispatch point.')}
                  {ord.trackingStage === 3 && 'Package is in transit with courier/driver.'}
                  {ord.trackingStage === 4 && 'Customer has confirmed receipt. Funds credited to payout balance.'}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedWaybillOrder(ord)}
                    className="px-4 py-2.5 rounded-full surface-card border border-[var(--border-subtle)] hover:border-[var(--gold-accent)] text-[var(--text-primary)] font-mono-luxury uppercase text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer hover:bg-[var(--gold-subtle)]"
                  >
                    <Printer className="h-4 w-4 text-[var(--gold-accent)]" />
                    <span>Print Waybill</span>
                  </button>

                  {ord.trackingStage === 1 && (
                    <button
                      type="button"
                      onClick={() => handlePackReady(ord)}
                      disabled={isUpdatingStatus}
                      className="px-6 py-2.5 rounded-full bg-[var(--gold-accent)] text-black font-mono-luxury uppercase text-xs font-bold hover:opacity-90 transition-all shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <PackageCheck className="h-4 w-4" />
                      <span>
                        {ord.deliveryMethod === 'park_pickup'
                          ? 'Mark Ready for Motor Park'
                          : ord.courierServiceType === 'pickup'
                          ? 'Mark Ready for Courier Pickup'
                          : 'Mark Ready for Station Drop-off'}
                      </span>
                    </button>
                  )}

                  {ord.trackingStage === 2 && (
                    <button
                      type="button"
                      onClick={() => openDispatchModal(ord)}
                      className="px-6 py-2.5 rounded-full bg-[var(--gold-accent)] text-white font-mono-luxury uppercase text-xs font-bold hover:bg-[#d8b357] transition-all shadow-md flex items-center gap-2 cursor-pointer"
                    >
                      <Truck className="h-4 w-4 text-white" />
                      <span>Dispatch / Waybill to Driver</span>
                    </button>
                  )}

                  {ord.trackingStage === 3 && (
                    <span className="text-xs font-mono-luxury text-emerald-400 font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>In Transit with Courier</span>
                    </span>
                  )}
                  
                  {ord.trackingStage === 4 && (
                    <span className="text-xs font-mono-luxury text-emerald-400 font-bold flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Delivered & Settled</span>
                    </span>
                  )}
                </div>
              </div>

            </div>
          ))}
        </div>
      )}

      {/* Dispatch Waybill Modal (Desktop) */}
      {dispatchModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="surface-card rounded-3xl p-6 sm:p-8 max-w-md w-full border border-[var(--border-subtle)] space-y-5 animate-fadeIn shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-10 w-10 rounded-2xl bg-[var(--gold-subtle)] border border-[var(--gold-accent)]/30 text-[var(--gold-accent)] flex items-center justify-center">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-editorial text-lg font-bold text-[var(--text-primary)]">
                    Dispatch Order {dispatchModalOrder.orderNumber}
                  </h3>
                  <p className="text-[11px] font-mono-luxury text-[var(--text-secondary)]">
                    Enter waybill or driver details for live customer tracking.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDispatchModalOrder(null)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmDispatch} className="space-y-4 text-xs font-mono-luxury">
              {dispatchError && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-1.5 font-bold">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{dispatchError}</span>
                </div>
              )}

              <div>
                <label className="block uppercase text-[var(--text-secondary)] mb-1 font-bold">
                  Waybill / Tracking / Park Number:
                  <span className="text-[10px] text-[var(--text-muted)] font-normal normal-case ml-1">
                    (For couriers or bus waybills)
                  </span>
                </label>
                <input
                  type="text"
                  value={waybillInput}
                  onChange={(e) => { setWaybillInput(e.target.value); setDispatchError(''); }}
                  placeholder="e.g. GIG-918239 or PEACE-PARK-01"
                  className="w-full px-3.5 py-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block uppercase text-[var(--text-secondary)] mb-1 font-bold">
                  Dispatch Rider / Driver Phone Number:
                  <span className="text-[10px] text-[var(--text-muted)] font-normal normal-case ml-1">
                    (Optional if tracking code is provided)
                  </span>
                </label>
                <input
                  type="tel"
                  value={driverPhoneInput}
                  onChange={(e) => { setDriverPhoneInput(e.target.value); setDispatchError(''); }}
                  placeholder="e.g. 09043*****"
                  className="w-full px-3.5 py-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none font-bold"
                />
                <p className="text-[10px] text-[var(--text-muted)] mt-1">
                  Customer will receive this number to contact the rider directly upon arrival.
                </p>
              </div>

              {/* Pre-Dispatch Photo/Video Proof (Recommended for All Orders & Made-to-Order Craft) */}
              <div className="p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] space-y-2">
                <label className="block uppercase text-[10px] text-[var(--gold-accent)]">
                  Finished Piece Proof Photo (Protects Your Escrow Payout)
                </label>
                <p className="text-[10px] text-[var(--text-muted)] font-light">
                  Snap a quick photo of the finished item before sealing — shows the buyer their piece matches their order and prevents disputes.
                </p>
                <input
                  type="file"
                  accept="image/*,video/mp4,video/quicktime"
                  onChange={handleProofUpload}
                  className="block w-full text-[11px] text-[var(--text-secondary)] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-[10px] file:uppercase file:bg-[var(--gold-subtle)] file:text-[var(--gold-accent)] cursor-pointer"
                />
                {isUploadingProof && (
                  <p className="text-[10px] text-[var(--gold-accent)]">Uploading proof photo...</p>
                )}
                {preDispatchProofUrl && !isUploadingProof && (
                  <div className="flex items-center gap-2 pt-1">
                    <img src={preDispatchProofUrl} alt="Pre-dispatch proof" className="h-12 w-12 rounded-lg object-cover border border-[var(--border-subtle)]" />
                    <span className="text-[10px] text-emerald-500">✓ Proof attached &amp; visible to shopper</span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDispatchModalOrder(null)}
                  className="flex-1 py-3 rounded-full surface-card border border-[var(--border-subtle)] uppercase font-bold text-[var(--text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingStatus}
                  className="flex-1 py-3 rounded-full bg-[var(--gold-accent)] text-white uppercase font-bold hover:bg-[#d8b357] transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isUpdatingStatus ? <Sparkles className="h-4 w-4 animate-spin text-white" /> : <Send className="h-4 w-4 text-white" />}
                  <span>Confirm Dispatch</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      </div>

      {/* 3. PRINTABLE COURIER SHIPPING WAYBILL MODAL (Mounted globally for both mobile & desktop) */}
      {selectedWaybillOrder && (
        <ShippingWaybillModal
          order={selectedWaybillOrder}
          vendorProfile={vendorProfile}
          onClose={() => setSelectedWaybillOrder(null)}
        />
      )}
    </>
  );
}
