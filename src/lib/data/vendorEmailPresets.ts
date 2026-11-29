import { getBaseUrl } from '@/lib/utils/url';

export interface VendorEmailPreset {
  id: string;
  label: string;
  badgeText: string;
  subject: string;
  headline: string;
  bodyText: string;
  buttonLabel: string;
  buttonUrl: string;
  defaultSegment?: 'all' | 'verified' | 'no_products' | 'low_catalog' | 'plus' | 'free';
}

export const VENDOR_EMAIL_PRESETS: VendorEmailPreset[] = [
  {
    id: 'upload_products',
    label: '📦 Upload Products Reminder',
    badgeText: 'PARTNER STUDIO NOTICE',
    subject: 'Shoppers are browsing ÌRÍSÍ — upload your pieces today',
    headline: 'Your Storefront Is Ready for Fresh Drops',
    bodyText: `We are driving fresh shopper traffic to ÌRÍSÍ every day, and verified stores with active listings and short product videos get the highest discovery and orders.

Take 3 minutes today to upload your best-selling pieces, add clear photos or a quick 5–10 second try-on video, and keep your sizes updated so shoppers can check out immediately with 100% Escrow protection.

Need help uploading your catalog? Reply to this email or tap Vendor Support inside your portal and our team will assist right away.`,
    buttonLabel: 'Upload New Pieces Now',
    buttonUrl: `${getBaseUrl()}/vendor-portal/publish`,
    defaultSegment: 'no_products',
  },
  {
    id: 'occasion_campaign',
    label: '🎉 Occasion & Festive Push',
    badgeText: 'SEASONAL CAMPAIGN SPOTLIGHT',
    subject: 'Upcoming Occasion Spotlight — get your collection featured on ÌRÍSÍ',
    headline: 'Get Your Brand Featured for the Upcoming Season',
    bodyText: `We are curating our upcoming seasonal & occasion lookbook for shoppers looking for standout pieces, native wear, footwear, bags, scents, and accessories.

Brands that upload fresh arrivals and post a 24h Lookbook Story this week will be prioritized across our Home Lookbook and shopper email broadcasts.

Refresh your catalog today, double-check your stock quantities, and make sure your dispatch hub & payout bank details are up to date.`,
    buttonLabel: 'Add Seasonal Drops',
    buttonUrl: `${getBaseUrl()}/vendor-portal/publish`,
    defaultSegment: 'verified',
  },
  {
    id: 'restock_boost',
    label: '🔁 Restock & Inventory Check',
    badgeText: 'INVENTORY & GROWTH NOTICE',
    subject: 'Quick catalog check: restock sold-out pieces to stay visible',
    headline: 'Keep Your Best-Sellers Live & Ready to Order',
    bodyText: `Quick reminder from the ÌRÍSÍ Partner Team: pieces that stay completely sold out for 48 hours are automatically hidden from Shop feeds so buyers only browse available styles.

Head to your Catalog & Stock tab to restock popular sizes, update pricing, or add a fresh showcase video to your existing pieces — restocking brings any hidden piece back live instantly.`,
    buttonLabel: 'Manage Catalog & Stock',
    buttonUrl: `${getBaseUrl()}/vendor-portal/products`,
    defaultSegment: 'verified',
  },
  {
    id: 'new_feature',
    label: '✨ Platform Feature Update',
    badgeText: 'WHAT IS NEW ON ÌRÍSÍ',
    subject: 'New Studio Upgrades: Product Videos, Followers & VIP Buyers + Escrow Plus',
    headline: 'Fresh Tools Just Landed in Your Seller Studio',
    bodyText: `We have rolled out major upgrades to help your brand sell faster and connect directly with your best shoppers:

• Full-Parity Catalog Editor — edit gender, add or replace short product videos, manage tags, and update fulfillment right from Catalog & Stock.
• Followers & VIP Buyers Hub — see who follows your brand, who buys the most, and live story reactions.
• Flexible ÌRÍSÍ Plus — activate Plus via Paystack or opt in to pay seamlessly from your Escrow earnings.

Log in to your Seller Portal now to explore these tools.`,
    buttonLabel: 'Open Seller Studio',
    buttonUrl: `${getBaseUrl()}/vendor-portal`,
    defaultSegment: 'all',
  },
  {
    id: 'plus_spotlight',
    label: '👑 ÌRÍSÍ Plus Spotlight',
    badgeText: 'ÌRÍSÍ PLUS PARTNER ACCESS',
    subject: 'Unlock Unlimited Listings, Gold Verified Badge & Lower Fees with ÌRÍSÍ Plus',
    headline: 'Elevate Your Brand with ÌRÍSÍ Plus',
    bodyText: `Ready to scale faster on ÌRÍSÍ? Upgrading to ÌRÍSÍ Plus unlocks your Gold Verified Plus badge across Shop and Brand pages, lower per-order commission, unlimited product listings, 24h Lookbook Stories, and full access to your Followers & VIP Buyers directory.

You can subscribe directly via Paystack or opt in to deduct ÌRÍSÍ Plus directly from your active Escrow earnings — completely on your terms.`,
    buttonLabel: 'View ÌRÍSÍ Plus Plans',
    buttonUrl: `${getBaseUrl()}/vendor-portal/plus`,
    defaultSegment: 'free',
  },
  {
    id: 'custom_blank',
    label: '✍️ Custom Vendor Announcement',
    badgeText: 'ÌRÍSÍ PARTNER ANNOUNCEMENT',
    subject: 'Important Update from the ÌRÍSÍ Partner Team',
    headline: 'An Update for Our Verified Brand Partners',
    bodyText: 'Write your announcement to vendors here...',
    buttonLabel: 'Open Vendor Portal',
    buttonUrl: `${getBaseUrl()}/vendor-portal`,
    defaultSegment: 'all',
  },
];
