'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft, Send, Sparkles, CheckCircle2, AlertCircle, Mail,
  Users, User, RefreshCw, Eye, Store, Bell, Megaphone
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { SHOPPER_EMAIL_PRESETS } from '@/lib/data/shopperEmailPresets';
import { VENDOR_EMAIL_PRESETS } from '@/lib/data/vendorEmailPresets';

type AudienceKind = 'vendors' | 'shoppers';
type VendorSegment = 'all' | 'verified' | 'no_products' | 'low_catalog' | 'plus' | 'free';

interface VendorOption {
  id: string;
  brandName: string;
  email: string;
  productCount: number;
  isVerified: boolean;
  hasPaidPlus: boolean;
}

function AdminCommunicationsContent() {
  const searchParams = useSearchParams();

  const initialAudience: AudienceKind =
    searchParams.get('audience') === 'vendors' || searchParams.get('target') === 'vendors'
      ? 'vendors'
      : 'shoppers';
  const initialMode = (searchParams.get('mode') === 'single' ? 'single' : 'broadcast') as 'broadcast' | 'single';
  const queryEmail = searchParams.get('email') || '';
  const queryName = searchParams.get('name') || '';
  const queryVendorId = searchParams.get('vendorId') || '';

  const [audience, setAudience] = useState<AudienceKind>(initialAudience);
  const [mode, setMode] = useState<'broadcast' | 'single'>(initialMode);
  const [recipientEmail, setRecipientEmail] = useState(queryEmail);
  const [recipientName, setRecipientName] = useState(queryName);
  const [selectedVendorId, setSelectedVendorId] = useState(queryVendorId);

  // Vendor-specific broadcast state
  const [vendorSegment, setVendorSegment] = useState<VendorSegment>('all');
  const [postInAppBell, setPostInAppBell] = useState(true);
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [vendorsList, setVendorsList] = useState<VendorOption[]>([]);
  const [segmentCounts, setSegmentCounts] = useState<Record<VendorSegment, number>>({
    all: 0,
    verified: 0,
    no_products: 0,
    low_catalog: 0,
    plus: 0,
    free: 0,
  });
  const [totalShoppersCount, setTotalShoppersCount] = useState(0);

  // Active Preset & Email Content State
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    initialAudience === 'vendors' ? VENDOR_EMAIL_PRESETS[0].id : SHOPPER_EMAIL_PRESETS[0].id
  );
  const [subject, setSubject] = useState(
    initialAudience === 'vendors' ? VENDOR_EMAIL_PRESETS[0].subject : SHOPPER_EMAIL_PRESETS[0].subject
  );
  const [headline, setHeadline] = useState(
    initialAudience === 'vendors' ? VENDOR_EMAIL_PRESETS[0].headline : SHOPPER_EMAIL_PRESETS[0].headline
  );
  const [badgeText, setBadgeText] = useState(
    initialAudience === 'vendors' ? VENDOR_EMAIL_PRESETS[0].badgeText : SHOPPER_EMAIL_PRESETS[0].badgeText
  );
  const [bodyText, setBodyText] = useState(
    initialAudience === 'vendors' ? VENDOR_EMAIL_PRESETS[0].bodyText : SHOPPER_EMAIL_PRESETS[0].bodyText
  );
  const [buttonLabel, setButtonLabel] = useState(
    initialAudience === 'vendors' ? VENDOR_EMAIL_PRESETS[0].buttonLabel : SHOPPER_EMAIL_PRESETS[0].buttonLabel
  );
  const [buttonUrl, setButtonUrl] = useState(
    initialAudience === 'vendors' ? VENDOR_EMAIL_PRESETS[0].buttonUrl : SHOPPER_EMAIL_PRESETS[0].buttonUrl
  );

  const [isSending, setIsSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load real live vendor & shopper counts
  useEffect(() => {
    let active = true;
    fetch('/api/admin/vendor-communications', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (!active || !d?.success) return;
        if (d.segmentCounts) setSegmentCounts(d.segmentCounts);
        if (Array.isArray(d.vendors)) setVendorsList(d.vendors);
      })
      .catch(() => {});

    fetch('/api/admin/shopper-communications', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (!active || !d?.success) return;
        setTotalShoppersCount(Number(d.totalShoppers || 0));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (queryEmail) {
      setMode('single');
      setRecipientEmail(queryEmail);
      if (queryName) setRecipientName(queryName);
    }
    if (queryVendorId) {
      setSelectedVendorId(queryVendorId);
      setAudience('vendors');
      setMode('single');
    }
  }, [queryEmail, queryName, queryVendorId]);

  const switchAudience = (next: AudienceKind) => {
    setAudience(next);
    setStatusMessage(null);
    if (next === 'vendors') {
      const first = VENDOR_EMAIL_PRESETS[0];
      setSelectedPresetId(first.id);
      setSubject(first.subject);
      setHeadline(first.headline);
      setBadgeText(first.badgeText);
      setBodyText(first.bodyText);
      setButtonLabel(first.buttonLabel);
      setButtonUrl(first.buttonUrl);
      if (first.defaultSegment) setVendorSegment(first.defaultSegment);
    } else {
      const first = SHOPPER_EMAIL_PRESETS[0];
      setSelectedPresetId(first.id);
      setSubject(first.subject);
      setHeadline(first.headline);
      setBadgeText(first.badgeText);
      setBodyText(first.bodyText);
      setButtonLabel(first.buttonLabel);
      setButtonUrl(first.buttonUrl);
    }
  };

  const handleSelectVendorPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = VENDOR_EMAIL_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setSubject(preset.subject);
      setHeadline(preset.headline);
      setBadgeText(preset.badgeText);
      setBodyText(preset.bodyText);
      setButtonLabel(preset.buttonLabel);
      setButtonUrl(preset.buttonUrl);
      if (preset.defaultSegment) setVendorSegment(preset.defaultSegment);
    }
  };

  const handleSelectShopperPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = SHOPPER_EMAIL_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setSubject(preset.subject);
      setHeadline(preset.headline);
      setBadgeText(preset.badgeText);
      setBodyText(preset.bodyText);
      setButtonLabel(preset.buttonLabel);
      setButtonUrl(preset.buttonUrl);
    }
  };

  const handleSendTest = async () => {
    if (!testEmailAddress.trim() || !testEmailAddress.includes('@')) {
      setStatusMessage({ type: 'error', text: 'Enter your test email address first.' });
      return;
    }
    if (!subject.trim() || !bodyText.trim()) {
      setStatusMessage({ type: 'error', text: 'Enter a subject line and message body first.' });
      return;
    }
    setIsSendingTest(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/admin/vendor-communications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'custom_announcement',
          sendTestOnly: true,
          targetEmail: testEmailAddress.trim(),
          recipientName: 'Your Brand (Preview)',
          subject: subject.trim(),
          headline: headline.trim(),
          badgeText: badgeText.trim(),
          bodyText: bodyText.trim(),
          buttonLabel: buttonLabel.trim(),
          buttonUrl: buttonUrl.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMessage({ type: 'success', text: data.message || `Test preview sent to ${testEmailAddress}!` });
      } else {
        setStatusMessage({ type: 'error', text: data.error || 'Could not send test preview.' });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Network error while sending test.' });
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleSend = async () => {
    if (mode === 'single' && (!recipientEmail || !recipientEmail.includes('@'))) {
      setStatusMessage({ type: 'error', text: 'Please enter a valid recipient email address.' });
      return;
    }
    if (!subject.trim()) {
      setStatusMessage({ type: 'error', text: 'Please enter an email subject line.' });
      return;
    }
    if (!bodyText.trim()) {
      setStatusMessage({ type: 'error', text: 'Please enter the email body message.' });
      return;
    }

    setIsSending(true);
    setStatusMessage(null);

    try {
      if (audience === 'vendors') {
        const res = await fetch('/api/admin/vendor-communications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'custom_announcement',
            mode,
            segment: vendorSegment,
            targetVendorId: mode === 'single' ? selectedVendorId || undefined : undefined,
            recipientEmail: mode === 'single' ? recipientEmail.trim() : undefined,
            recipientName: mode === 'single' ? recipientName.trim() : undefined,
            subject: subject.trim(),
            headline: headline.trim(),
            badgeText: badgeText.trim(),
            bodyText: bodyText.trim(),
            buttonLabel: buttonLabel.trim(),
            buttonUrl: buttonUrl.trim(),
            postInAppAnnouncement: postInAppBell,
          }),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          setStatusMessage({
            type: 'success',
            text: data.message || `Announcement delivered to ${data.sentCount || 1} brand(s)!`,
          });
          try {
            confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
          } catch {}
        } else {
          setStatusMessage({
            type: 'error',
            text: data.error || 'Failed to dispatch vendor announcement.',
          });
        }
      } else {
        const res = await fetch('/api/admin/shopper-communications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: mode,
            recipientEmail: mode === 'single' ? recipientEmail.trim() : undefined,
            recipientName: mode === 'single' ? recipientName.trim() : undefined,
            subject: subject.trim(),
            headline: headline.trim(),
            badgeText: badgeText.trim(),
            bodyText: bodyText.trim(),
            buttonLabel: buttonLabel.trim(),
            buttonUrl: buttonUrl.trim(),
          }),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          setStatusMessage({
            type: 'success',
            text:
              data.message ||
              (mode === 'broadcast'
                ? `Broadcast dispatched to ${data.sentCount || totalShoppersCount || 'all'} shoppers!`
                : `Message sent to ${recipientEmail}!`),
          });
          try {
            confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
          } catch {}
        } else {
          setStatusMessage({
            type: 'error',
            text: data.error || 'Failed to dispatch email. Please check server logs.',
          });
        }
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Network connection error while sending email.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const activeVendorTargetCount =
    mode === 'single' ? (recipientEmail.includes('@') ? 1 : 0) : segmentCounts[vendorSegment] || 0;

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors pb-24">
      {/* TOP HEADER */}
      <header className="sticky top-0 z-40 w-full border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/90 backdrop-blur-md px-4 sm:px-8 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={audience === 'vendors' ? '/admin/approvals' : '/admin/customers'}
            className="p-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all flex items-center gap-1.5 cursor-pointer text-xs font-mono-luxury shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Back to Admin</span>
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-editorial text-xl sm:text-2xl font-normal tracking-[0.2em] text-[var(--text-primary)]">
                Ì R Í S Í
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--gold-subtle)] text-[var(--gold-accent)] border border-[var(--gold-accent)]/35 text-[10px] font-mono-luxury uppercase tracking-widest">
                Broadcasts &amp; Mail
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] font-light mt-0.5 hidden sm:block truncate">
              Send occasion announcements, product upload reminders, and updates to Vendors or Shoppers.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSend}
          disabled={isSending}
          className="px-5 py-2.5 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] font-mono-luxury text-xs uppercase tracking-wider shadow-lg hover:opacity-90 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
        >
          {isSending ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>Sending...</span>
            </>
          ) : (
            <>
              <Send className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
              <span>
                {audience === 'vendors'
                  ? mode === 'broadcast'
                    ? `Send to ${activeVendorTargetCount} Brand${activeVendorTargetCount === 1 ? '' : 's'}`
                    : 'Send Brand Email'
                  : mode === 'broadcast'
                  ? 'Broadcast to Shoppers'
                  : 'Send Direct Email'}
              </span>
            </>
          )}
        </button>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {/* TOP AUDIENCE SWITCHER: VENDORS VS SHOPPERS */}
        <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl surface-card border border-[var(--border-subtle)] max-w-xl">
          <button
            type="button"
            onClick={() => switchAudience('vendors')}
            className={`py-3 px-4 rounded-xl text-xs font-mono-luxury uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
              audience === 'vendors'
                ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-md'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Store className={`h-4 w-4 ${audience === 'vendors' ? 'text-[var(--gold-accent)]' : ''}`} />
            <span>Vendors &amp; Brands ({segmentCounts.all})</span>
          </button>

          <button
            type="button"
            onClick={() => switchAudience('shoppers')}
            className={`py-3 px-4 rounded-xl text-xs font-mono-luxury uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
              audience === 'shoppers'
                ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-md'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Users className={`h-4 w-4 ${audience === 'shoppers' ? 'text-[var(--gold-accent)]' : ''}`} />
            <span>Shoppers ({totalShoppersCount})</span>
          </button>
        </div>

        {/* Status Message Banner */}
        {statusMessage && (
          <div
            className={`p-4 rounded-2xl flex items-start gap-3 border animate-fadeIn ${
              statusMessage.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-500'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            )}
            <div className="text-xs font-mono-luxury">{statusMessage.text}</div>
          </div>
        )}

        {/* Mode Switcher + Vendor Segment Targeting */}
        <div className="p-4 rounded-2xl surface-card border border-[var(--border-subtle)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setMode('broadcast')}
                className={`px-4 py-2 rounded-xl text-xs font-mono-luxury transition-all flex items-center gap-2 cursor-pointer ${
                  mode === 'broadcast'
                    ? 'bg-[var(--gold-accent)] text-black shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-primary)] border border-[var(--border-subtle)]'
                }`}
              >
                <Megaphone className="h-3.5 w-3.5" />
                <span>
                  {audience === 'vendors' ? 'Announcement Broadcast (Vendors)' : 'Platform Broadcast (All Shoppers)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMode('single')}
                className={`px-4 py-2 rounded-xl text-xs font-mono-luxury transition-all flex items-center gap-2 cursor-pointer ${
                  mode === 'single'
                    ? 'bg-[var(--gold-accent)] text-black shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-primary)] border border-[var(--border-subtle)]'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                <span>Direct 1-on-1 Email</span>
              </button>
            </div>

            {audience === 'vendors' && (
              <label className="inline-flex items-center gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={postInAppBell}
                  onChange={(e) => setPostInAppBell(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--gold-accent)] cursor-pointer"
                />
                <span className="inline-flex items-center gap-1.5 font-mono-luxury text-[11px]">
                  <Bell className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
                  <span>Also show in Vendor Portal Bell</span>
                </span>
              </label>
            )}
          </div>

          {/* Vendor Precision Segment Pills */}
          {audience === 'vendors' && mode === 'broadcast' && (
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
              <span className="text-[10px] font-mono-luxury uppercase tracking-wider text-[var(--text-muted)] block">
                Choose Which Brands Receive This Announcement
              </span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'all', label: `All Active Brands (${segmentCounts.all})` },
                    { id: 'verified', label: `Verified Brands (${segmentCounts.verified})` },
                    { id: 'no_products', label: `0 Products — Needs Upload (${segmentCounts.no_products})` },
                    { id: 'low_catalog', label: `Under 5 Products (${segmentCounts.low_catalog})` },
                    { id: 'plus', label: `ÌRÍSÍ Plus Brands (${segmentCounts.plus})` },
                    { id: 'free', label: `Free Plan Brands (${segmentCounts.free})` },
                  ] as Array<{ id: VendorSegment; label: string }>
                ).map((seg) => {
                  const active = vendorSegment === seg.id;
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => setVendorSegment(seg.id)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-mono-luxury border transition-all cursor-pointer ${
                        active
                          ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] border-[var(--text-primary)]'
                          : 'bg-[var(--bg-primary)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--gold-accent)]'
                      }`}
                    >
                      {seg.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Single Recipient Fields */}
        {mode === 'single' && (
          <div className="p-5 rounded-2xl surface-card border border-[var(--border-subtle)] space-y-4 animate-fadeIn">
            {audience === 'vendors' && vendorsList.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)] block">
                  Pick a Registered Brand (Auto-fills Name &amp; Email)
                </label>
                <select
                  value={selectedVendorId}
                  onChange={(e) => {
                    const vid = e.target.value;
                    setSelectedVendorId(vid);
                    const v = vendorsList.find((item) => item.id === vid);
                    if (v) {
                      setRecipientName(v.brandName);
                      setRecipientEmail(v.email);
                    }
                  }}
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
                >
                  <option value="">-- Select a brand or type manually below --</option>
                  {vendorsList.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.brandName} ({v.email}) · {v.productCount} piece{v.productCount === 1 ? '' : 's'}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)]">
                  {audience === 'vendors' ? 'Brand Name' : 'Shopper Name'}
                </label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder={audience === 'vendors' ? 'e.g. Roman Studio' : 'e.g. Babatunde or Leticia'}
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)]">
                  {audience === 'vendors' ? 'Vendor Email Address' : 'Shopper Email Address'} <span className="text-rose-400">*</span>
                </label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* 1-Click Presets */}
        <div className="space-y-2.5 surface-card p-5 rounded-2xl border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)] tracking-wider">
              {audience === 'vendors' ? 'Vendor Announcement Presets (1-Click Auto-Fill)' : 'Shopper Email Presets (1-Click Auto-Fill)'}
            </span>
            <span className="text-[10px] text-[var(--gold-accent)] font-mono-luxury">Editable below</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {(audience === 'vendors' ? VENDOR_EMAIL_PRESETS : SHOPPER_EMAIL_PRESETS).map((preset) => {
              const isActive = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    audience === 'vendors'
                      ? handleSelectVendorPreset(preset.id)
                      : handleSelectShopperPreset(preset.id)
                  }
                  className={`p-3 rounded-xl text-left border transition-all text-xs cursor-pointer ${
                    isActive
                      ? 'border-[var(--gold-accent)] bg-[var(--gold-subtle)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:border-[var(--gold-accent)]/50'
                  }`}
                >
                  <div className="line-clamp-2 leading-snug">{preset.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Two-Column Editor & Live Inbox Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {/* LEFT COLUMN: Editor */}
          <div className="space-y-5 surface-card p-6 rounded-3xl border border-[var(--border-subtle)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <span className="text-xs font-mono-luxury uppercase text-[var(--gold-accent)]">
                Message Composer
              </span>
              <span className="text-[10px] font-mono-luxury text-[var(--text-muted)]">
                Subject: {subject.length}/100 chars
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)]">
                Subject Line <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Write a clear, engaging email subject..."
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)]">
                  Top Badge Label
                </label>
                <input
                  type="text"
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  placeholder="e.g. PARTNER STUDIO NOTICE"
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)]">
                  Headline Title
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Main heading inside email..."
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)]">
                Message Body <span className="text-rose-400">*</span>
              </label>
              <textarea
                rows={8}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="Write your announcement here. Paragraph breaks are preserved automatically..."
                className="w-full px-4 py-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none resize-y leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)]">
                  Action Button Label
                </label>
                <input
                  type="text"
                  value={buttonLabel}
                  onChange={(e) => setButtonLabel(e.target.value)}
                  placeholder="e.g. Upload New Pieces Now"
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)]">
                  Action Button URL
                </label>
                <input
                  type="url"
                  value={buttonUrl}
                  onChange={(e) => setButtonUrl(e.target.value)}
                  placeholder="https://irisimi.ng/vendor-portal/publish"
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
                />
              </div>
            </div>

            {/* Optional Test Preview Row (for Vendor Broadcasts) */}
            {audience === 'vendors' && (
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                <label className="text-[10px] font-mono-luxury uppercase text-[var(--text-muted)] block">
                  Send Yourself a Test Email First (Optional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="email"
                    value={testEmailAddress}
                    onChange={(e) => setTestEmailAddress(e.target.value)}
                    placeholder="your-admin@gmail.com"
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSendTest}
                    disabled={isSendingTest}
                    className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--gold-accent)] text-[11px] font-mono-luxury uppercase text-[var(--text-primary)] cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {isSendingTest ? 'Sending...' : 'Send Test'}
                  </button>
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={handleSend}
                disabled={isSending}
                className="w-full h-12 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] font-mono-luxury text-xs uppercase tracking-wider shadow-lg hover:opacity-90 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSending ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Dispatching...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 text-[var(--gold-accent)]" />
                    <span>
                      {audience === 'vendors'
                        ? mode === 'broadcast'
                          ? `Send Announcement to ${activeVendorTargetCount} Brand${activeVendorTargetCount === 1 ? '' : 's'}`
                          : `Send Email to ${recipientName || 'Brand'}`
                        : mode === 'broadcast'
                        ? 'Dispatch Broadcast to All Shoppers'
                        : `Send Message to ${recipientName || 'Shopper'}`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: Live Inbox Preview */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono-luxury uppercase text-[var(--gold-accent)] flex items-center gap-1.5">
                <Eye className="h-4 w-4" />
                <span>Real-Time {audience === 'vendors' ? 'Vendor' : 'Shopper'} Inbox Preview</span>
              </span>
              <span className="text-[10px] font-mono-luxury text-[var(--text-muted)]">
                Branded ÌRÍSÍ Layout
              </span>
            </div>

            <div className="rounded-3xl border border-[var(--border-subtle)] bg-white dark:bg-[#0D0D10] p-6 sm:p-8 text-[var(--text-primary)] shadow-xl space-y-6">
              <div className="text-center border-b border-[var(--border-subtle)] pb-5">
                <div className="font-editorial text-2xl tracking-[0.28em] text-[var(--text-primary)]">
                  Ì R Í S Í
                </div>
                <div className="text-[9px] font-mono-luxury text-[var(--text-muted)] uppercase tracking-widest mt-1">
                  {audience === 'vendors' ? 'Merchant Partner Studio Dispatch' : 'Curated Fashion · Verified Escrow'}
                </div>
              </div>

              <div className="space-y-2 text-center">
                {badgeText && (
                  <span className="inline-block px-3.5 py-1 rounded-full text-[10px] font-mono-luxury uppercase tracking-wider bg-[var(--gold-subtle)] text-[var(--gold-accent)] border border-[var(--gold-accent)]/35">
                    {badgeText}
                  </span>
                )}
                <h4 className="font-editorial text-xl sm:text-2xl font-normal text-[var(--text-primary)] leading-snug">
                  {headline || 'A Special Update from ÌRÍSÍ'}
                </h4>
              </div>

              <div className="rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] p-5 space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
                <p className="font-medium text-[var(--text-primary)]">
                  Hello{' '}
                  {mode === 'single'
                    ? recipientName || (audience === 'vendors' ? 'Partner Brand' : 'there')
                    : audience === 'vendors'
                    ? '[Brand Name]'
                    : '[Shopper Name]'}
                  ,
                </p>
                <div className="whitespace-pre-line text-[13px] font-light">
                  {bodyText || 'Your announcement preview will appear here...'}
                </div>
              </div>

              {buttonLabel && (
                <div className="text-center">
                  <span className="inline-block px-7 py-3 rounded-full text-xs font-mono-luxury uppercase tracking-wider bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-md">
                    {buttonLabel} →
                  </span>
                </div>
              )}

              {audience === 'vendors' && postInAppBell && (
                <div className="rounded-xl bg-[var(--gold-subtle)] border border-[var(--gold-accent)]/30 px-4 py-2.5 text-center text-[11px] font-mono-luxury text-[var(--gold-accent)] flex items-center justify-center gap-1.5">
                  <Bell className="h-3.5 w-3.5" />
                  <span>Will also ring inside Vendor Portal Notifications</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function AdminCommunicationsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center text-xs font-mono-luxury text-[var(--text-muted)]">
          Loading Communications Hub...
        </div>
      }
    >
      <AdminCommunicationsContent />
    </Suspense>
  );
}
