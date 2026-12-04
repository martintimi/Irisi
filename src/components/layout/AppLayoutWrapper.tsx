'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useStore } from '@/lib/store/useStore';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import SplitCartDrawer from '@/components/cart/SplitCartDrawer';
import BodyTwinWizard from '@/components/profile/BodyTwinWizard';
import LuxuryLoader from '@/components/common/LuxuryLoader';
import SmoothScrollProvider from '@/components/common/SmoothScrollProvider';
import MobileBottomNav from '@/components/layout/MobileBottomNav';
import WardrobeVaultDrawer from '@/components/vault/WardrobeVaultDrawer';
import AmbientScreenSaver from '@/components/common/AmbientScreenSaver';
import WhatsAppConciergeWidget from '@/components/common/WhatsAppConciergeWidget';
import { supabase } from '@/lib/supabase/client';

export default function AppLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const isReelStudio = pathname.startsWith('/reel');
  const { theme, setTheme, fetchProductsFromDb } = useStore();

  // Supabase Realtime: Automatically syncs new product drops live across the app!
  // Skip on standalone /reel promo studio so mobile loads instantaneously
  useEffect(() => {
    if (isReelStudio) return;

    fetchProductsFromDb();

    const channel = supabase
      .channel('global-live-product-drops')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        () => {
          fetchProductsFromDb(true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'product_variants' },
        () => {
          fetchProductsFromDb(true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchProductsFromDb, isReelStudio]);
  
  // Synchronize default theme: Light mode by default unless user manually toggled
  useEffect(() => {
    const hasManualOverride = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('irisi_manual_theme_override') === 'true';
    if (!hasManualOverride) {
      if (theme !== 'light') {
        setTheme('light');
      }
    }
  }, [theme, setTheme]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      } else {
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
      }
    }
  }, [theme]);

  // Handle incoming Supabase auth recovery and error hashes when landing outside auth pages
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash || '';
      if (hash.includes('error_code=otp_expired') || hash.includes('type=recovery') || hash.includes('access_token')) {
        if (!pathname.startsWith('/auth') && !pathname.startsWith('/vendor-portal/auth')) {
          window.location.href = `/auth${hash}`;
        }
      }
    }
  }, [pathname]);

  // Standalone portals (Auth, Vendor Portal, Super Admin, Promo Reel Studio, and Coming Soon Teaser)
  if (isReelStudio) {
    return <main className="min-h-screen">{children}</main>;
  }

  const isStandalonePage =
    pathname.startsWith('/auth') ||
    pathname.startsWith('/vendor') ||
    pathname.startsWith('/dispatch-portal') ||
    pathname.startsWith('/admin') ||
    pathname === '/coming-soon';

  return (
    <SmoothScrollProvider>
      {!isReelStudio && <LuxuryLoader />}
      {!isStandalonePage && (
        <>
          {/* Desktop Top Navbar (Fixed at the very top of the page - never scrolls away) */}
          <div className="hidden md:block fixed top-0 left-0 right-0 z-50">
            <Navbar />
          </div>
          {/* Topnav height spacer so content starts cleanly below the fixed header */}
          <div className="hidden md:block h-20" aria-hidden="true" />
        </>
      )}
      <main className={!isStandalonePage ? "min-h-screen pb-24 md:pb-0" : "min-h-screen"}>
        {children}
      </main>
      
      {/* Footer across both Mobile and Desktop */}
      {!isStandalonePage && (
        <Footer />
      )}

      {!isStandalonePage && (
        <>
          <SplitCartDrawer />
          <WardrobeVaultDrawer />
          <BodyTwinWizard />
          {/* Floating Glassmorphic Mobile Bottom Dock (Strictly Mobile) */}
          <MobileBottomNav />
        </>
      )}

      {/* WhatsApp VIP Concierge & Style Advisor */}
      {!isReelStudio && <WhatsAppConciergeWidget />}

      {/* Ambient Netflix-Style Idle Lookbook Screensaver (Commented out temporarily - will add back later) */}
      {/* <AmbientScreenSaver /> */}
    </SmoothScrollProvider>
  );
}
