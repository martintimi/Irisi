'use client';

import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  Truck, Plus, Save, RefreshCw, Phone, Mail, MapPin, Copy, Check,
  ExternalLink, MessageCircle, Trash2, ShieldCheck, Loader2,
  UserPlus, Bike, Car, Radio, Wallet, Sparkles, Pause, Play, Navigation
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { useStore } from '@/lib/store/useStore';
import {
  DEFAULT_DISPATCH_ZONE_CONFIG,
  DispatchRider,
  DispatchZoneConfig,
  RiderVehicleType,
  normalizePhoneDigits,
} from '@/lib/config/dispatchConfig';

const LiveDispatchMap = dynamic(() => import('@/components/dispatch/LiveDispatchMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[260px] rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center">
      <Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" />
    </div>
  ),
});

export default function AdminDispatchManager() {
  const { theme } = useStore();
  const isDark = theme === 'dark';
  const [config, setConfig] = useState<DispatchZoneConfig>(DEFAULT_DISPATCH_ZONE_CONFIG);
  const [riders, setRiders] = useState<DispatchRider[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [trackedJobId, setTrackedJobId] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    totalJobs: 0,
    unassignedCount: 0,
    inTransitCount: 0,
    deliveredCount: 0,
    totalRiderPayouts: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isAddingRider, setIsAddingRider] = useState(false);
  const [assigningJobId, setAssigningJobId] = useState<string | null>(null);
  const [selectedRiderByJob, setSelectedRiderByJob] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [latestWaWelcome, setLatestWaWelcome] = useState('');

  // New Rider Onboarding Form
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [vehicleType, setVehicleType] = useState<RiderVehicleType>('motorbike');
  const [plateNumber, setPlateNumber] = useState('');
  const [baseCity, setBaseCity] = useState('Ijebu-Ode');
  const [baseState, setBaseState] = useState('Ogun');
  const [coverageInput, setCoverageInput] = useState('Ijebu-Ode, Ogun, Lagos');
  const [handlesInterstate, setHandlesInterstate] = useState(true);
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');

  const flashBanner = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(''), 5500);
  };

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [jobsRes, ridersRes] = await Promise.all([
        fetch('/api/dispatch/jobs?mode=admin', { cache: 'no-store' }),
        fetch('/api/dispatch/riders?admin=1', { cache: 'no-store' }),
      ]);
      const jobsJson = await jobsRes.json();
      const ridersJson = await ridersRes.json();

      if (jobsJson?.success) {
        setJobs(jobsJson.jobs || []);
        if (jobsJson.config) setConfig(jobsJson.config);
        if (jobsJson.summary) setSummary(jobsJson.summary);
      }
      if (ridersJson?.success) {
        setRiders(ridersJson.riders || []);
      }
    } catch (err) {
      console.error('Error loading dispatch admin data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const channel = supabase
      .channel('admin-dispatch-live-gps')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, () => {
        loadAll();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadAll]);

  const handleSaveZones = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingConfig(true);
    try {
      const res = await fetch('/api/dispatch/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.config) setConfig(data.config);
        flashBanner(data.message || 'Flat zone delivery rates saved live!');
      } else {
        alert(data?.error || 'Could not save zone rates.');
      }
    } catch {
      alert('Network error saving zone rates.');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleOnboardRider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) return;
    setIsAddingRider(true);
    setLatestWaWelcome('');
    try {
      const res = await fetch('/api/dispatch/riders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          companyName: companyName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          vehicleType,
          plateNumber: plateNumber.trim(),
          baseCity: baseCity.trim() || 'Ijebu-Ode',
          baseState: baseState.trim() || 'Ogun',
          coverageZones: coverageInput,
          handlesInterstate,
          bankName: bankName.trim(),
          accountNumber: accountNumber.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        flashBanner(data.message || 'Dispatch rider onboarded & notified!');
        if (data.whatsappWelcomeUrl) setLatestWaWelcome(data.whatsappWelcomeUrl);
        setFullName('');
        setCompanyName('');
        setPhone('');
        setEmail('');
        setPlateNumber('');
        setBankName('');
        setAccountNumber('');
        await loadAll();
      } else {
        alert(data?.error || 'Could not onboard rider.');
      }
    } catch {
      alert('Network error onboarding rider.');
    } finally {
      setIsAddingRider(false);
    }
  };

  const handleAssignRider = async (job: any) => {
    const chosenRiderId = selectedRiderByJob[job.jobId] || riders.find((r) => r.status === 'active')?.id || '';
    if (!chosenRiderId) {
      alert('Onboard or select an active dispatch rider first.');
      return;
    }
    setAssigningJobId(job.jobId);
    try {
      const res = await fetch('/api/dispatch/jobs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: job.orderId,
          orderNumber: job.orderNumber,
          vendorKey: job.vendorKey,
          riderId: chosenRiderId,
          action: 'assign_rider',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        flashBanner(data.message || 'Rider assigned & notified!');
        await loadAll();
      } else {
        alert(data?.error || 'Could not assign rider.');
      }
    } catch {
      alert('Network error assigning rider.');
    } finally {
      setAssigningJobId(null);
    }
  };

  const handleToggleRiderStatus = async (rider: DispatchRider) => {
    const nextStatus = rider.status === 'active' ? 'paused' : 'active';
    try {
      const res = await fetch('/api/dispatch/riders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rider.id, status: nextStatus }),
      });
      if (res.ok) {
        flashBanner(`${rider.fullName} is now ${nextStatus}.`);
        await loadAll();
      }
    } catch {}
  };

  const handleDeleteRider = async (rider: DispatchRider) => {
    if (!confirm(`Remove ${rider.fullName} from ÌRÍSÍ Dispatch Fleet?`)) return;
    try {
      const res = await fetch(`/api/dispatch/riders?id=${encodeURIComponent(rider.id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        flashBanner(`${rider.fullName} removed.`);
        await loadAll();
      }
    } catch {}
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {}
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl surface-card border border-[var(--border-subtle)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-[var(--gold-accent)]" />
            <h2 className="font-editorial text-2xl font-normal text-[var(--text-primary)]">
              Dispatch Fleet, Rider Portal &amp; Flat Zone Pricing
            </h2>
          </div>
          <p className="text-xs font-mono-luxury text-[var(--text-secondary)] max-w-2xl">
            Set predictable upfront checkout delivery prices, onboard city &amp; interstate riders, and dispatch orders in 1 click with live Email, SMS &amp; WhatsApp slips.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/dispatch-portal"
            target="_blank"
            className="px-4 py-2.5 rounded-full bg-[var(--gold-accent)] text-black text-xs font-mono-luxury uppercase font-bold tracking-wider inline-flex items-center gap-1.5 shadow-md"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open Dispatch Rider Portal</span>
          </Link>
          <button
            type="button"
            onClick={loadAll}
            className="px-4 py-2.5 rounded-full surface-card border border-[var(--border-subtle)] text-xs font-mono-luxury uppercase text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-[var(--gold-accent)]' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-500 text-xs font-mono-luxury flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>{statusBanner}</span>
          </span>
          {latestWaWelcome && (
            <a
              href={latestWaWelcome}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-1.5 rounded-full bg-emerald-500 text-black font-bold uppercase text-[10px] inline-flex items-center gap-1"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Send Login via WhatsApp</span>
            </a>
          )}
        </div>
      )}

      {/* Quick KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Active Riders', value: riders.filter((r) => r.status === 'active').length, accent: 'text-[var(--gold-accent)]' },
          { label: 'Unassigned Runs', value: summary.unassignedCount, accent: 'text-amber-500' },
          { label: 'In Transit Live', value: summary.inTransitCount, accent: 'text-sky-400' },
          { label: 'Delivered Runs', value: summary.deliveredCount, accent: 'text-emerald-500' },
          { label: 'Rider Payouts', value: `₦${summary.totalRiderPayouts.toLocaleString()}`, accent: 'text-emerald-500' },
        ].map((k) => (
          <div key={k.label} className="p-4 rounded-2xl surface-card border border-[var(--border-subtle)]">
            <span className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)] block">{k.label}</span>
            <span className={`font-editorial text-2xl mt-1 block ${k.accent}`}>{k.value}</span>
          </div>
        ))}
      </div>

      {/* SECTION 1: FLAT ZONE DELIVERY RATES (INSTANT CHECKOUT PRICING) */}
      <form onSubmit={handleSaveZones} className="p-6 rounded-3xl surface-card border border-[var(--border-subtle)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-editorial text-xl font-normal text-[var(--text-primary)]">
              Flat Zone Delivery Pricing Matrix (Checkout Upfront Rates)
            </h3>
            <p className="text-xs font-mono-luxury text-[var(--text-secondary)]">
              Shoppers pay these clean zone rates immediately at checkout — no waiting on manual WhatsApp quotes!
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setConfig((prev) => ({ ...prev, usePlatformZoneRates: !prev.usePlatformZoneRates }))}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-mono-luxury uppercase border cursor-pointer ${
                config.usePlatformZoneRates
                  ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40'
                  : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] border-[var(--border-subtle)]'
              }`}
            >
              Flat Zone Rates: {config.usePlatformZoneRates ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setConfig((prev) => ({ ...prev, autoAssignEnabled: !prev.autoAssignEnabled }))}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-mono-luxury uppercase border cursor-pointer ${
                config.autoAssignEnabled
                  ? 'bg-[var(--gold-subtle)] text-[var(--gold-accent)] border-[var(--gold-accent)]/40'
                  : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] border-[var(--border-subtle)]'
              }`}
            >
              Auto-Alert Rider on New Order: {config.autoAssignEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { key: 'sameCityFee', label: `Same-City Rate (e.g. ${config.primaryHubCity} → ${config.primaryHubCity}) ₦` },
            { key: 'sameStateFee', label: `Within State Rate (e.g. within ${config.primaryHubState} State) ₦` },
            { key: 'nearbyRegionFee', label: 'Nearby Region (e.g. Ogun ↔ Lagos / Ibadan) ₦' },
            { key: 'interstateFee', label: 'Nationwide Interstate (Partner Network) ₦' },
            { key: 'extraKgFee', label: 'Extra Weight Surcharge (per kg above 2kg) ₦' },
            { key: 'riderPayoutSharePercent', label: 'Rider Payout Share (% of Delivery Fee)' },
          ].map((field) => (
            <div key={field.key}>
              <label className="block text-[10px] font-mono-luxury uppercase text-[var(--text-muted)] mb-1">
                {field.label}
              </label>
              <input
                type="number"
                min="0"
                value={(config as any)[field.key]}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    [field.key]: Number(e.target.value || 0),
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs font-mono-luxury text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="submit"
            disabled={isSavingConfig}
            className="px-5 py-2.5 rounded-full bg-[var(--gold-accent)] hover:bg-[#d8b357] text-black text-xs font-mono-luxury uppercase font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSavingConfig ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Save Flat Zone Rates</span>
          </button>
        </div>
      </form>

      {/* SECTION 2: ONBOARD DISPATCH RIDER + FLEET ROSTER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Onboard Form */}
        <form
          onSubmit={handleOnboardRider}
          className="lg:col-span-5 p-6 rounded-3xl surface-card border border-[var(--border-subtle)] space-y-4"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[var(--gold-accent)]" />
            <h3 className="font-editorial text-xl font-normal text-[var(--text-primary)]">
              Onboard New Dispatch Rider
            </h3>
          </div>
          <p className="text-[11px] font-mono-luxury text-[var(--text-secondary)]">
            Automatically generates a 6-character Access PIN and sends login details via Email &amp; SMS (plus a 1-tap WhatsApp welcome button).
          </p>

          <div className="space-y-3 text-xs font-mono-luxury">
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Rider Full Name *"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
            />
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Dispatch Business Name (Optional, e.g. Ijebu Swift)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone / WhatsApp *"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Gmail (for Alerts)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as RiderVehicleType)}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
              >
                <option value="motorbike">Dispatch Motorbike</option>
                <option value="bicycle">Bicycle / E-Bike</option>
                <option value="car">Sedan / Car</option>
                <option value="van">Cargo Van</option>
                <option value="interstate_partner">Interstate Logistics Hub</option>
              </select>
              <input
                type="text"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                placeholder="Plate No. (Optional)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={baseCity}
                onChange={(e) => setBaseCity(e.target.value)}
                placeholder="Base City (e.g. Ijebu-Ode)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
              />
              <input
                type="text"
                value={baseState}
                onChange={(e) => setBaseState(e.target.value)}
                placeholder="Base State (e.g. Ogun)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
              />
            </div>

            <input
              type="text"
              value={coverageInput}
              onChange={(e) => setCoverageInput(e.target.value)}
              placeholder="Coverage Cities/States (comma-separated)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
            />

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] cursor-pointer">
              <input
                type="checkbox"
                checked={handlesInterstate}
                onChange={(e) => setHandlesInterstate(e.target.checked)}
                className="accent-[var(--gold-accent)] h-4 w-4"
              />
              <span className="text-[11px] text-[var(--text-primary)]">
                Has interstate partner network (can hand off interstate runs)
              </span>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Bank Name (Optional)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
              />
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="Account Number"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isAddingRider}
              className="w-full py-3 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] text-xs uppercase font-bold tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isAddingRider ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span>{isAddingRider ? 'Onboarding & Sending PIN...' : 'Onboard Rider & Send Login PIN'}</span>
            </button>
          </div>
        </form>

        {/* Fleet Roster */}
        <div className="lg:col-span-7 p-6 rounded-3xl surface-card border border-[var(--border-subtle)] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-xl font-normal text-[var(--text-primary)]">
              Onboarded Dispatch Fleet ({riders.length})
            </h3>
          </div>

          {riders.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-center space-y-2">
              <Bike className="h-8 w-8 mx-auto text-[var(--gold-accent)] opacity-70" />
              <p className="text-xs font-mono-luxury text-[var(--text-secondary)]">
                No riders onboarded yet. Add your Ijebu-Ode dispatch partner on the left to generate their instant Access PIN!
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {riders.map((r) => {
                const portalUrl = typeof window !== 'undefined' ? `${window.location.origin}/dispatch-portal` : 'https://irisimi.ng/dispatch-portal';
                const credsText = `ÌRÍSÍ Dispatch Portal: ${portalUrl}\nPhone: ${r.phone}\nAccess PIN: ${r.accessCode}`;
                const waUrl = `https://wa.me/${normalizePhoneDigits(r.whatsapp || r.phone)}?text=${encodeURIComponent(
                  `Hi ${r.fullName}, your ÌRÍSÍ Dispatch Portal is live!\n\n${credsText}`
                )}`;

                return (
                  <div
                    key={r.id}
                    className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-[var(--text-primary)]">{r.fullName}</span>
                          {r.companyName && (
                            <span className="text-[11px] font-mono-luxury text-[var(--text-muted)]">
                              · {r.companyName}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono-luxury uppercase border ${
                              r.status === 'active'
                                ? r.isOnline
                                  ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/35'
                                  : 'bg-amber-500/15 text-amber-500 border-amber-500/35'
                                : 'bg-rose-500/15 text-rose-400 border-rose-500/35'
                            }`}
                          >
                            {r.status === 'paused' ? 'Paused' : r.isOnline ? 'Online' : 'Offline'}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-luxury text-[var(--text-secondary)] mt-1 flex flex-wrap gap-2">
                          <span>{r.phone}</span>
                          {r.email && <span>· {r.email}</span>}
                          <span>· {r.baseCity}, {r.baseState}</span>
                          {r.handlesInterstate && <span className="text-sky-400">· Interstate Ready</span>}
                          {r.lastLocation && (
                            <span className="text-emerald-500 inline-flex items-center gap-1">
                              · <Radio className="h-3 w-3 animate-pulse" /> GPS Live
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-[9px] font-mono-luxury uppercase text-[var(--text-muted)] block">
                          Access PIN
                        </span>
                        <span className="font-mono-luxury font-bold text-sm tracking-widest text-[var(--gold-accent)]">
                          {r.accessCode}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)] text-[10.5px] font-mono-luxury">
                      <button
                        type="button"
                        onClick={() => copyText(r.id, credsText)}
                        className="px-3 py-1.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === r.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedKey === r.id ? 'Copied' : 'Copy Login'}</span>
                      </button>

                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 inline-flex items-center gap-1"
                      >
                        <MessageCircle className="h-3 w-3" />
                        <span>WhatsApp Login</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleToggleRiderStatus(r)}
                        className="px-3 py-1.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {r.status === 'active' ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                        <span>{r.status === 'active' ? 'Pause' : 'Activate'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteRider(r)}
                        className="ml-auto p-1.5 rounded-full text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                        title="Remove Rider"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 3: ADMIN LIVE TRACKING MAP + ORDER DISPATCH QUEUE */}
      <div className="p-6 rounded-3xl surface-card border border-[var(--border-subtle)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-editorial text-xl font-normal text-[var(--text-primary)]">
              Live Dispatch Radar &amp; Order Queue ({jobs.length})
            </h3>
            <p className="text-xs font-mono-luxury text-[var(--text-secondary)]">
              Watch live rider GPS from pickup to drop-off, expand full-screen map, and assign riders with instant Email + SMS + WhatsApp slips.
            </p>
          </div>
        </div>

        {/* Live Interactive Tracking Map for Selected / Active Order */}
        {(() => {
          const activeTrackedJob =
            jobs.find((j) => j.jobId === trackedJobId) ||
            jobs.find((j) => j.riderLocation && j.dispatchStatus !== 'delivered') ||
            jobs.find((j) => j.dispatchStatus !== 'delivered') ||
            jobs[0] ||
            null;

          if (!activeTrackedJob) return null;

          return (
            <div className="space-y-2.5 p-4 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-luxury">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-[var(--gold-accent)] font-bold">
                    <Radio className="h-3.5 w-3.5 animate-pulse" />
                    <span>Tracking {activeTrackedJob.orderNumber}</span>
                  </span>
                  <span className="text-[var(--text-secondary)]">
                    {activeTrackedJob.vendorName} ({activeTrackedJob.pickupCity}) → {activeTrackedJob.customerName} ({activeTrackedJob.dropoffCity})
                  </span>
                </div>
                {activeTrackedJob.assignedRiderName && (
                  <span className="text-emerald-500">
                    Rider: <strong>{activeTrackedJob.assignedRiderName}</strong>
                    {activeTrackedJob.riderLocation ? ' · Live GPS' : ' · Awaiting GPS'}
                  </span>
                )}
              </div>

              <LiveDispatchMap
                pickupAddress={activeTrackedJob.pickupAddress}
                pickupCity={activeTrackedJob.pickupCity}
                pickupState={activeTrackedJob.pickupState}
                pickupLabel={`${activeTrackedJob.vendorName} (${activeTrackedJob.pickupCity})`}
                dropoffAddress={activeTrackedJob.dropoffAddress}
                dropoffCity={activeTrackedJob.dropoffCity}
                dropoffState={activeTrackedJob.dropoffState}
                dropoffLabel={`${activeTrackedJob.customerName} (${activeTrackedJob.dropoffCity})`}
                status={activeTrackedJob.dispatchStatus}
                riderGps={activeTrackedJob.riderLocation || null}
                riderName={activeTrackedJob.assignedRiderName || ''}
                isDark={isDark}
                heightClassName="h-[270px] sm:h-[320px]"
                showControls
                showDirectionsToggle
                viewer="admin"
              />
            </div>
          );
        })()}

        {jobs.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-center text-xs font-mono-luxury text-[var(--text-muted)]">
            No active orders awaiting dispatch right now.
          </div>
        ) : (
          <div className="space-y-3">
            {jobs.slice(0, 35).map((job) => (
              <div
                key={job.jobId}
                className={`p-4 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                  trackedJobId === job.jobId
                    ? 'bg-[var(--bg-primary)] border-[var(--gold-accent)]'
                    : 'bg-[var(--bg-secondary)] border-[var(--border-subtle)]'
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-luxury text-xs font-bold text-[var(--gold-accent)]">
                      {job.orderNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[10px] font-mono-luxury uppercase text-[var(--text-secondary)]">
                      {job.zoneTier} · ₦{Number(job.shippingFee || 0).toLocaleString()}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono-luxury uppercase border ${
                        job.dispatchStatus === 'delivered'
                          ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/35'
                          : job.assignedRiderId
                          ? 'bg-sky-500/15 text-sky-400 border-sky-500/35'
                          : 'bg-amber-500/15 text-amber-500 border-amber-500/35'
                      }`}
                    >
                      {job.dispatchStatus.replace('_', ' ')}
                    </span>
                    {job.riderLocation && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-mono-luxury inline-flex items-center gap-1">
                        <Radio className="h-2.5 w-2.5 animate-pulse" />
                        <span>Live GPS</span>
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[var(--text-primary)] font-mono-luxury">
                    <strong>{job.vendorName}</strong> ({job.pickupCity}) → <strong>{job.customerName}</strong> ({job.dropoffCity}, {job.dropoffState})
                  </div>
                  {job.assignedRiderName && (
                    <div className="text-[11px] font-mono-luxury text-emerald-500">
                      Assigned Rider: <strong>{job.assignedRiderName}</strong> ({job.assignedRiderPhone}) · Rider Payout: ₦{Number(job.riderEarning || 0).toLocaleString()}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setTrackedJobId(job.jobId)}
                    className={`px-3 py-2 rounded-full border text-[11px] font-mono-luxury uppercase inline-flex items-center gap-1 cursor-pointer ${
                      trackedJobId === job.jobId
                        ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] border-[var(--text-primary)]'
                        : 'bg-[var(--bg-primary)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    <Navigation className="h-3 w-3" />
                    <span>Live Map</span>
                  </button>
                  {job.dispatchStatus !== 'delivered' && (
                    <>
                      <select
                        value={selectedRiderByJob[job.jobId] || job.assignedRiderId || ''}
                        onChange={(e) =>
                          setSelectedRiderByJob((prev) => ({
                            ...prev,
                            [job.jobId]: e.target.value,
                          }))
                        }
                        className="px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs font-mono-luxury text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
                      >
                        <option value="">Select Rider...</option>
                        {riders
                          .filter((r) => r.status === 'active')
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.fullName} ({r.baseCity})
                            </option>
                          ))}
                      </select>

                      <button
                        type="button"
                        disabled={assigningJobId === job.jobId}
                        onClick={() => handleAssignRider(job)}
                        className="px-4 py-2 rounded-full bg-[var(--gold-accent)] text-black text-[11px] font-mono-luxury uppercase font-bold cursor-pointer disabled:opacity-50"
                      >
                        {assigningJobId === job.jobId
                          ? 'Assigning...'
                          : job.assignedRiderId
                          ? 'Reassign & Alert'
                          : 'Assign & Alert'}
                      </button>
                    </>
                  )}

                  {job.whatsappSlipUrl && (
                    <a
                      href={job.whatsappSlipUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-500 text-[11px] font-mono-luxury uppercase inline-flex items-center gap-1"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp Slip</span>
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
