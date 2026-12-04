'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { GarmentCategory, GenderTarget, VendorSpecialty, getVendorSpecialty, isBoutiqueVendor } from '@/types';
import {
  UploadCloud, Sparkles, Plus, Trash2,
  Tag, ArrowRight, X, Palette,
  Check, AlertTriangle, ShieldCheck, Camera,
  RefreshCw, Minus, ChevronDown, Sparkle,
  Shirt, Footprints, Gem, Layers, CheckCircle2, ExternalLink,
  Video, Play, Store, Navigation
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import { useStore } from '@/lib/store/useStore';
import { vendorFetch } from '@/lib/services/apiClient';
import { compressImage, compressImageToFile } from '@/lib/utils/imageUtils';
import { detectGarmentColor, FASHION_COLOR_PALETTE } from '@/lib/utils/colorDetector';
import { trimVideoInBrowser } from '@/lib/utils/clientVideoTrimmer';
import { uploadVideoDirectToCloudinary } from '@/lib/utils/directVideoUpload';
import { parseAndNormalizeColors, STANDARD_FASHION_COLORS, resolveColorNameToHex } from '@/lib/utils/colorUtils';
import { matchesVendorSpecialtyCategory, getSpecialtyFocusLabel } from '@/lib/utils/vendorCategoryMatcher';

const STANDARD_COLORS = STANDARD_FASHION_COLORS;

const MALE_CATEGORIES = [
  // Native & Cultural
  { id: 'senator_kaftan', label: 'Senator Sets & Kaftans (native)', generalCat: 'native' as GarmentCategory, group: 'native' },
  { id: 'agbada_robes', label: 'Grand Agbada 3-Piece (native)', generalCat: 'native' as GarmentCategory, group: 'native' },
  { id: 'jalabiya_tunics', label: 'Jalabiya & Tunics (native)', generalCat: 'native' as GarmentCategory, group: 'native' },
  { id: 'men_caps_fila', label: 'Aso-Oke Fila & Caps (native)', generalCat: 'native' as GarmentCategory, group: 'native' },
  // Apparel
  { id: 'streetwear_hoodie', label: 'Hoodies & Sweatshirts (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'suits_blazers', label: 'Suits, Tuxedos & Blazers (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'tshirts_tees', label: 'T-Shirts & Graphic Tees (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'shirts_polos', label: 'Luxury Shirts & Polos (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'jackets_coats', label: 'Jackets & Windbreakers (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'jeans_trousers', label: 'Baggy Jeans & Cargo Pants (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'joggers_sweats', label: 'Joggers & Sweatpants (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'shorts_sets', label: 'Shorts & Casual Sets (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'men_underwears', label: 'Underwear & Loungewear (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  // Footwear
  { id: 'men_slides_palms', label: 'Slides, Palms & Slippers (footwear)', generalCat: 'footwear' as GarmentCategory, group: 'footwear' },
  { id: 'men_shoes_sneakers', label: 'Sneakers, Loafers & All Shoes (footwear)', generalCat: 'footwear' as GarmentCategory, group: 'footwear' },
  { id: 'men_shoes_clogs', label: 'Crocs & Foam Clogs (footwear)', generalCat: 'footwear' as GarmentCategory, group: 'footwear' },
  // Bags
  { id: 'men_bags_backpacks', label: 'Backpacks & Travel Bags (bags)', generalCat: 'bags' as GarmentCategory, group: 'bags' },
  { id: 'men_bags_crossbody', label: 'Crossbody & Chest Rigs (bags)', generalCat: 'bags' as GarmentCategory, group: 'bags' },
  // Accessories & Jewelry
  { id: 'men_jewelry_chains', label: 'Chains, Rings & Jewelry (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'men_watches', label: 'Luxury Wristwatches (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'men_eyewear', label: 'Sunglasses & Glasses (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'men_belts', label: 'Designer Belts & Leather Belts (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'men_caps_hats', label: 'Caps, Hats & Beanies (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  // Perfumes & Scents
  { id: 'men_perfumes', label: 'Perfumes & Colognes (perfume)', generalCat: 'perfume' as GarmentCategory, group: 'perfume' },
  { id: 'men_oud', label: 'Arabian Oud & Attars (perfume)', generalCat: 'perfume' as GarmentCategory, group: 'perfume' },
  // Hair & Wigs
  { id: 'women_bone_straight', label: 'Bone Straight & Raw Hair (wigs)', generalCat: 'wigs' as GarmentCategory, group: 'wigs' },
];

const FEMALE_CATEGORIES = [
  // Native & Cultural
  { id: 'boubou_kaftans', label: 'Silk Boubou, Kaftans & Abayas (native)', generalCat: 'native' as GarmentCategory, group: 'native' },
  { id: 'lace_ankara', label: 'Lace & Ankara Tailored Sets (native)', generalCat: 'native' as GarmentCategory, group: 'native' },
  // Apparel
  { id: 'dresses_gowns', label: 'Dresses, Gowns & Maxis (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'two_piece_sets', label: 'Two-Piece Co-ord Sets (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'corsets_tops', label: 'Tops, Corsets & Blouses (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'female_streetwear', label: 'Hoodies & Sweatshirts (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'women_jeans_trousers', label: 'Jeans, Cargo & Pants (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'skirts_minis', label: 'Skirts & Mini Skirts (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'women_shorts', label: 'Shorts & Biker Sets (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'women_underwears', label: 'Underwear, Shapewear & Loungewear (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  // Footwear
  { id: 'women_heels_mules', label: 'Heels, Pumps & Mules (footwear)', generalCat: 'footwear' as GarmentCategory, group: 'footwear' },
  { id: 'women_slides_palms', label: 'Slides, Palms & Flats (footwear)', generalCat: 'footwear' as GarmentCategory, group: 'footwear' },
  { id: 'women_sneakers', label: 'Designer Sneakers (footwear)', generalCat: 'footwear' as GarmentCategory, group: 'footwear' },
  { id: 'women_shoes_clogs', label: 'Crocs & Foam Clogs (footwear)', generalCat: 'footwear' as GarmentCategory, group: 'footwear' },
  // Bags
  { id: 'women_bags_handbags', label: 'Handbags & Totes (bags)', generalCat: 'bags' as GarmentCategory, group: 'bags' },
  { id: 'women_bags_clutches', label: 'Clutches & Crossbody Minis (bags)', generalCat: 'bags' as GarmentCategory, group: 'bags' },
  // Accessories & Jewelry
  { id: 'women_jewelry', label: 'Jewelry, Necklaces & Bangles (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'women_watches', label: 'Women’s Luxury Watches (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'women_sunglasses', label: 'Sunglasses & Shades (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'women_belts', label: 'Belts, Corset Belts & Chains (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'women_caps_scarves', label: 'Headbands, Scarves & Caps (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  // Perfumes & Scents
  { id: 'women_perfumes', label: 'Perfumes & Fragrances (perfume)', generalCat: 'perfume' as GarmentCategory, group: 'perfume' },
  { id: 'women_oud', label: 'Arabian Oud & Perfume Oils (perfume)', generalCat: 'perfume' as GarmentCategory, group: 'perfume' },
  // Hair & Wigs
  { id: 'women_bone_straight', label: 'Bone Straight & Raw Hair (wigs)', generalCat: 'wigs' as GarmentCategory, group: 'wigs' },
  { id: 'women_curly_wigs', label: 'Curly & Deep Wave Wigs (wigs)', generalCat: 'wigs' as GarmentCategory, group: 'wigs' },
  { id: 'women_braided_wigs', label: 'Braided Wigs (wigs)', generalCat: 'wigs' as GarmentCategory, group: 'wigs' },
  { id: 'women_frontals', label: 'Frontals & Closures (wigs)', generalCat: 'wigs' as GarmentCategory, group: 'wigs' },
  { id: 'women_bob_wigs', label: 'Bob & Pixie Wigs (wigs)', generalCat: 'wigs' as GarmentCategory, group: 'wigs' },
];

const UNISEX_CATEGORIES = [
  // Apparel
  { id: 'unisex_hoodie', label: 'Streetwear Hoodies & Sweaters (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'unisex_tees', label: 'Graphic Tees & Oversized Shirts (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  { id: 'unisex_denim', label: 'Denim Jeans & Cargo Pants (clothing)', generalCat: 'clothing' as GarmentCategory, group: 'clothing' },
  // Footwear
  { id: 'unisex_slides_palms', label: 'Slides & Palms (footwear)', generalCat: 'footwear' as GarmentCategory, group: 'footwear' },
  { id: 'unisex_shoes_clogs', label: 'Crocs & Foam Clogs (footwear)', generalCat: 'footwear' as GarmentCategory, group: 'footwear' },
  { id: 'unisex_sneakers', label: 'Sneakers & Casual Shoes (footwear)', generalCat: 'footwear' as GarmentCategory, group: 'footwear' },
  // Bags
  { id: 'unisex_bags', label: 'Crossbody Bags & Backpacks (bags)', generalCat: 'bags' as GarmentCategory, group: 'bags' },
  // Accessories & Jewelry
  { id: 'unisex_jewelry', label: 'Chains, Rings & Jewelry (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'unisex_watches', label: 'Wristwatches & Timepieces (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'unisex_sunglasses', label: 'Sunglasses & Eyewear (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'unisex_belts', label: 'Belts & Buckles (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  { id: 'unisex_caps_hats', label: 'Caps, Beanies & Hats (accessories)', generalCat: 'accessories' as GarmentCategory, group: 'accessories' },
  // Perfumes & Scents
  { id: 'unisex_perfumes', label: 'Perfumes, Colognes & Fragrances (perfume)', generalCat: 'perfume' as GarmentCategory, group: 'perfume' },
  { id: 'unisex_oud', label: 'Arabian Oud, Attars & Perfume Oils (perfume)', generalCat: 'perfume' as GarmentCategory, group: 'perfume' },
  // Hair & Wigs
  { id: 'women_bone_straight', label: 'Bone Straight & Raw Hair (wigs)', generalCat: 'wigs' as GarmentCategory, group: 'wigs' },
  { id: 'women_curly_wigs', label: 'Curly & Deep Wave Wigs (wigs)', generalCat: 'wigs' as GarmentCategory, group: 'wigs' },
  { id: 'women_braided_wigs', label: 'Braided Wigs (wigs)', generalCat: 'wigs' as GarmentCategory, group: 'wigs' },
  { id: 'women_frontals', label: 'Frontals & Closures (wigs)', generalCat: 'wigs' as GarmentCategory, group: 'wigs' },
  { id: 'women_bob_wigs', label: 'Bob & Pixie Wigs (wigs)', generalCat: 'wigs' as GarmentCategory, group: 'wigs' },
];

const APPAREL_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const FOOTWEAR_SIZES = ['38', '39', '40', '41', '42', '43', '44', '45', '46', '47', '48'];
const ACCESSORY_SIZES = ['One Size'];
const PERFUME_SIZES = ['30ml', '50ml', '100ml', '200ml', 'One Size'];
const WIG_SIZES = ['10"', '12"', '14"', '16"', '18"', '20"', '22"', '24"', '26"', '28"', '30"', 'One Size'];

interface MobileVendorPublishProps {
  onPublishSuccess: (productId: string) => void;
  vendorProfile: any;
  getActiveVendorId: () => string;
  onSwitchToBatch?: () => void;
}

export default function MobileVendorPublish({
  onPublishSuccess,
  vendorProfile,
  getActiveVendorId,
  onSwitchToBatch
}: MobileVendorPublishProps) {
  const vendorSpecialty: VendorSpecialty = getVendorSpecialty(vendorProfile);
  const isBoutique = isBoutiqueVendor(vendorProfile);

  const initialMaleList = useMemo(() => {
    return isBoutique ? MALE_CATEGORIES.filter(c => c.group !== 'native' && c.generalCat !== 'native') : MALE_CATEGORIES;
  }, [isBoutique]);

  const [genderTarget, setGenderTarget] = useState<GenderTarget | ''>('');
  const genderSectionRef = useRef<HTMLDivElement>(null);
  const [catFilterTab, setCatFilterTab] = useState<'all' | 'apparel' | 'footwear' | 'accessories' | 'perfume' | 'wigs'>(
    vendorSpecialty === 'perfume' ? 'perfume' :
    vendorSpecialty === 'wigs' ? 'wigs' :
    vendorSpecialty === 'caps' || vendorSpecialty === 'accessories' || vendorSpecialty === 'jewelry' ? 'accessories' :
    vendorSpecialty === 'footwear' ? 'footwear' :
    vendorSpecialty === 'apparel' || vendorSpecialty === 'native_tailoring' || vendorSpecialty === 'streetwear' ? 'apparel' : 'all'
  );
  const [name, setName] = useState('');
  const [subCategory, setSubCategory] = useState(
    vendorSpecialty === 'perfume' ? 'men_perfumes' :
    vendorSpecialty === 'wigs' ? 'women_bone_straight' :
    vendorSpecialty === 'caps' ? 'men_caps_hats' :
    vendorSpecialty === 'jewelry' ? 'men_jewelry_chains' :
    vendorSpecialty === 'accessories' ? 'men_bags_backpacks' :
    vendorSpecialty === 'footwear' ? 'men_slides_palms' :
    (vendorSpecialty === 'native_tailoring' && !isBoutique) ? 'senator_kaftan' :
    (initialMaleList[0]?.id || 'streetwear_hoodie')
  );
  const [category, setCategory] = useState<GarmentCategory>(
    vendorSpecialty === 'perfume' ? 'perfume' :
    vendorSpecialty === 'wigs' ? 'wigs' :
    vendorSpecialty === 'caps' || vendorSpecialty === 'accessories' || vendorSpecialty === 'jewelry' ? 'accessories' :
    vendorSpecialty === 'footwear' ? 'footwear' :
    (initialMaleList[0]?.generalCat || 'clothing')
  );
  const [rawPrice, setRawPrice] = useState<string>('');
  
  // Multi-Hub Dispatch Origin (only active if vendor has 2 dispatch hubs)
  const [shipsFrom, setShipsFrom] = useState('');
  const [fulfillmentType, setFulfillmentType] = useState<'ready_to_ship' | 'made_to_order'>('ready_to_ship');
  const [productionLeadTime, setProductionLeadTime] = useState('5-7 business days');

  useEffect(() => {
    if (vendorProfile?.city && !shipsFrom) {
      const primary = vendorProfile.city && vendorProfile.state ? `${vendorProfile.city}, ${vendorProfile.state}` : vendorProfile.city;
      setShipsFrom(primary);
    }
  }, [vendorProfile, shipsFrom]);

  // Colors (for apparel and footwear)
  const [selectedColors, setSelectedColors] = useState<{ name: string; hex: string }[]>([]);
  const [customHex, setCustomHex] = useState('#2563eb');
  const [customName, setCustomName] = useState('');
  const [showCustomColor, setShowCustomColor] = useState(false);

  // Description, Tags & AI Generator
  const [description, setDescription] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiToast, setAiToast] = useState('');

  // Sizing & Stock
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [showCustomSizeInput, setShowCustomSizeInput] = useState(false);
  const [sizeStock, setSizeStock] = useState<{ [size: string]: { enabled: boolean; quantity: number | string } }>(
    vendorSpecialty === 'perfume'
      ? {
          '30ml': { enabled: false, quantity: '' },
          '50ml': { enabled: false, quantity: '' },
          '100ml': { enabled: false, quantity: '' },
          '200ml': { enabled: false, quantity: '' },
          'One Size': { enabled: false, quantity: '' },
        }
      : vendorSpecialty === 'wigs'
      ? {
          '10"': { enabled: false, quantity: '' },
          '12"': { enabled: false, quantity: '' },
          '14"': { enabled: false, quantity: '' },
          '16"': { enabled: false, quantity: '' },
          '18"': { enabled: false, quantity: '' },
          '20"': { enabled: false, quantity: '' },
          '22"': { enabled: false, quantity: '' },
          '24"': { enabled: false, quantity: '' },
          '26"': { enabled: false, quantity: '' },
          '28"': { enabled: false, quantity: '' },
          '30"': { enabled: false, quantity: '' },
          'One Size': { enabled: false, quantity: '' },
        }
      :
    vendorSpecialty === 'caps' || vendorSpecialty === 'accessories' || vendorSpecialty === 'jewelry'
      ? { 'One Size': { enabled: false, quantity: '' } }
      : vendorSpecialty === 'footwear'
      ? {
          '38': { enabled: false, quantity: '' },
          '39': { enabled: false, quantity: '' },
          '40': { enabled: false, quantity: '' },
          '41': { enabled: false, quantity: '' },
          '42': { enabled: false, quantity: '' },
          '43': { enabled: false, quantity: '' },
          '44': { enabled: false, quantity: '' },
          '45': { enabled: false, quantity: '' },
          '46': { enabled: false, quantity: '' },
          '47': { enabled: false, quantity: '' },
          '48': { enabled: false, quantity: '' },
        }
      : {
          'S': { enabled: false, quantity: '' },
          'M': { enabled: false, quantity: '' },
          'L': { enabled: false, quantity: '' },
          'XL': { enabled: false, quantity: '' },
          'XXL': { enabled: false, quantity: '' },
        }
  );

  // Photos (Multi-angle & multi-view support: Front, Back, Details, Jewelry, Bags, optional Colorway)
  const [uploadedImages, setUploadedImages] = useState<Array<{
    id: string;
    url: string;
    label?: string;
    colorName?: string;
    colorHex?: string;
    isCover?: boolean;
    showColorTag?: boolean;
    isDetectingColor?: boolean;
    isAiDetected?: boolean;
    isUploading?: boolean;
  }>>([]);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Unique colorways derived strictly from uploaded photos with assigned colors
  const photoDerivedColors = useMemo(() => {
    const map = new Map<string, { name: string; hex: string; imageUrl?: string }>();
    uploadedImages.forEach((img) => {
      if (img.colorName && img.colorName.trim() && img.colorName !== 'none' && img.colorName !== 'General / All Colors') {
        const key = img.colorName.trim().toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            name: img.colorName.trim(),
            hex: img.colorHex || '#111111',
            imageUrl: img.url,
          });
        }
      }
    });
    return Array.from(map.values());
  }, [uploadedImages]);

  // Catwalk / Movement Video (3-5s micro-clip)
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [isVideoUploading, setIsVideoUploading] = useState(false);
  const [videoError, setVideoError] = useState('');
  const [pendingTrimFile, setPendingTrimFile] = useState<File | null>(null);
  const [isTrimmingVideo, setIsTrimmingVideo] = useState(false);
  const [trimProgress, setTrimProgress] = useState(0);
  const videoInputRef = useRef<HTMLInputElement>(null);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isPublishSuccess, setIsPublishSuccess] = useState(false);
  const [publishedProductId, setPublishedProductId] = useState<string | null>(null);
  const [lastPublishedName, setLastPublishedName] = useState('');
  const [successToast, setSuccessToast] = useState('');

  // Auto-scroll to top whenever an error is encountered
  useEffect(() => {
    if (errorMessage) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [errorMessage]);

  // Sync vendor specialty when vendorProfile is resolved
  useEffect(() => {
    if (!vendorProfile) return;
    const spec = getVendorSpecialty(vendorProfile);
    if (!name && uploadedImages.length === 0) {
      if (spec === 'perfume') {
        setCatFilterTab('perfume');
        setCategory('perfume');
        setSubCategory('men_perfumes');
        setSizeStock({
          '30ml': { enabled: false, quantity: '' },
          '50ml': { enabled: false, quantity: '' },
          '100ml': { enabled: false, quantity: '' },
          '200ml': { enabled: false, quantity: '' },
          'One Size': { enabled: false, quantity: '' },
        });
      } else if (spec === 'wigs') {
        setCatFilterTab('wigs');
        setCategory('wigs');
        setSubCategory('women_bone_straight');
        setSizeStock({
          '10"': { enabled: false, quantity: '' },
          '12"': { enabled: false, quantity: '' },
          '14"': { enabled: false, quantity: '' },
          '16"': { enabled: false, quantity: '' },
          '18"': { enabled: false, quantity: '' },
          '20"': { enabled: false, quantity: '' },
          '22"': { enabled: false, quantity: '' },
          '24"': { enabled: false, quantity: '' },
          '26"': { enabled: false, quantity: '' },
          '28"': { enabled: false, quantity: '' },
          '30"': { enabled: false, quantity: '' },
          'One Size': { enabled: false, quantity: '' },
        });
      } else if (spec === 'accessories' || spec === 'jewelry' || spec === 'caps') {
        setCatFilterTab('accessories');
        setCategory('accessories');
        setSubCategory(spec === 'caps' ? 'men_caps_hats' : spec === 'jewelry' ? 'men_jewelry_chains' : 'men_bags_backpacks');
        setSizeStock({ 'One Size': { enabled: false, quantity: '' } });
      } else if (spec === 'footwear') {
        setCatFilterTab('footwear');
        setCategory('footwear');
        setSubCategory('men_slides_palms');
        setSizeStock({
          '38': { enabled: false, quantity: '' },
          '39': { enabled: false, quantity: '' },
          '40': { enabled: false, quantity: '' },
          '41': { enabled: false, quantity: '' },
          '42': { enabled: false, quantity: '' },
          '43': { enabled: false, quantity: '' },
          '44': { enabled: false, quantity: '' },
          '45': { enabled: false, quantity: '' },
          '46': { enabled: false, quantity: '' },
          '47': { enabled: false, quantity: '' },
          '48': { enabled: false, quantity: '' },
        });
      }
    }
  }, [vendorProfile, name, uploadedImages.length]);

  const rawCategoryList = genderTarget === 'male' ? MALE_CATEGORIES : genderTarget === 'female' ? FEMALE_CATEGORIES : UNISEX_CATEGORIES;

  const currentCategoryList = useMemo(() => {
    if (vendorSpecialty === 'perfume') {
      return rawCategoryList.filter(c => c.group === 'perfume' || c.generalCat === 'perfume');
    }
    if (vendorSpecialty === 'wigs') {
      return rawCategoryList.filter(c => c.group === 'wigs' || c.generalCat === 'wigs');
    }
    if (isBoutique) {
      return rawCategoryList.filter(c => c.group !== 'native' && c.generalCat !== 'native');
    }
    return rawCategoryList;
  }, [rawCategoryList, isBoutique, vendorSpecialty]);

  const [showAllDepartments, setShowAllDepartments] = useState(vendorSpecialty === 'multi_department');

  const filteredCategoryList = useMemo(() => {
    if (!showAllDepartments && vendorSpecialty !== 'multi_department') {
      const focused = rawCategoryList.filter((c) => matchesVendorSpecialtyCategory(c, vendorSpecialty));
      if (focused.length > 0) return focused;
    }
    return currentCategoryList;
  }, [rawCategoryList, currentCategoryList, vendorSpecialty, showAllDepartments]);

  const [smartDetectedCat, setSmartDetectedCat] = useState<string | null>(null);

  const detectCategoryFromTitle = (title: string, list: typeof MALE_CATEGORIES) => {
    const lower = title.toLowerCase().trim();
    if (!lower || lower.length < 3) return null;

    const rules: { keywords: string[]; match: (id: string) => boolean }[] = [
      // Footwear
      { keywords: ['slide', 'palm', 'slipper', 'croc', 'flat', 'clog'], match: id => id.includes('slides_palms') },
      { keywords: ['sneaker', 'trainer', 'kicks', 'runner', 'dunk'], match: id => id.includes('sneakers') },
      { keywords: ['heel', 'pump', 'stiletto', 'mule', 'wedge'], match: id => id.includes('heels') || id.includes('mules') },
      { keywords: ['loafer', 'shoe', 'derby', 'oxford', 'brogue', 'boot'], match: id => id.includes('loafers') || id.includes('shoes') },
      
      // Native
      { keywords: ['agbada'], match: id => id.includes('agbada') },
      { keywords: ['senator', 'kaftan', 'dashiki'], match: id => id.includes('senator') || id.includes('kaftan') },
      { keywords: ['jalabiya', 'jalab', 'thobe', 'tunic', 'loungewear'], match: id => id.includes('jalabiya') },
      { keywords: ['boubou', 'bubu', 'abaya'], match: id => id.includes('boubou') },
      { keywords: ['lace', 'ankara', 'iro', 'buba'], match: id => id.includes('lace') || id.includes('ankara') },
      
      // Accessories / Headwear / Watches / Jewelry / Bags / Belts
      // Perfumes & Fragrances
      { keywords: ['perfume', 'fragrance', 'cologne', 'eau de parfum', 'edp', 'edt', 'scent', 'body mist'], match: id => id.includes('perfume') },
      { keywords: ['oud', 'attar', 'perfume oil'], match: id => id.includes('oud') },

      // Hair & Wigs
      { keywords: ['bone straight', 'raw hair', 'silky straight', 'vietnamese hair', 'cambodian hair'], match: id => id.includes('bone_straight') },
      { keywords: ['curly', 'deep wave', 'water wave', 'kinky curly'], match: id => id.includes('curly') },
      { keywords: ['braided wig', 'braids', 'knotless'], match: id => id.includes('braided') },
      { keywords: ['frontal', 'closure', 'lace frontal', 'hd lace'], match: id => id.includes('frontals') },
      { keywords: ['bob wig', 'pixie', 'blunt bob'], match: id => id.includes('bob') },
      { keywords: ['wig', 'bundle', 'bundles', 'weave', 'hair'], match: id => id.includes('wig') || id.includes('hair') },

      { keywords: ['fila', 'aso-oke', 'asooke'], match: id => id.includes('caps_fila') },
      { keywords: ['cap', 'hat', 'beanie', 'snapback', 'beret', 'bucket hat'], match: id => id.includes('caps') || id.includes('hats') },
      { keywords: ['watch', 'wristwatch', 'rolex', 'timepiece', 'chronograph'], match: id => id.includes('watches') },
      { keywords: ['sunglasses', 'glasses', 'shades', 'eyewear', 'spectacles'], match: id => id.includes('sunglasses') || id.includes('eyewear') },
      { keywords: ['chain', 'necklace', 'pendant', 'cuban', 'ring', 'bangle', 'bracelet', 'earring', 'jewelry', 'jewellery'], match: id => id.includes('jewelry') || id.includes('chains') },
      { keywords: ['belt', 'belts', 'buckle', 'leather belt'], match: id => id.includes('belts') },
      { keywords: ['backpack', 'duffel', 'travel bag', 'gym bag', 'rucksack'], match: id => id.includes('backpacks') },
      { keywords: ['crossbody', 'chest rig', 'waist bag', 'fanny pack', 'sling bag'], match: id => id.includes('crossbody') },
      { keywords: ['handbag', 'tote bag', 'shoulder bag', 'tote', 'leather tote'], match: id => id.includes('handbags') },
      { keywords: ['clutch', 'mini bag', 'evening clutch', 'wristlet'], match: id => id.includes('clutches') },
      
      // Apparel
      { keywords: ['hoodie', 'sweatshirt', 'sweat jacket', 'pullover'], match: id => id.includes('hoodie') || id.includes('streetwear') },
      { keywords: ['suit', 'blazer', 'tuxedo', 'waistcoat'], match: id => id.includes('suits_blazers') },
      { keywords: ['tee', 't-shirt', 'graphic tee', 'oversized tee'], match: id => id.includes('tees') || id.includes('tshirts') },
      { keywords: ['polo', 'button down', 'oxford shirt', 'dress shirt', 'collar shirt', 'shirt'], match: id => id.includes('polos') || id.includes('shirts') },
      { keywords: ['jacket', 'windbreaker', 'bomber', 'varsity', 'coat'], match: id => id.includes('jackets') },
      { keywords: ['skirt', 'mini skirt', 'pleated skirt', 'skirts'], match: id => id.includes('skirts') },
      { keywords: ['cargo', 'jeans', 'denim', 'baggy jean', 'baggy pants'], match: id => id.includes('jeans') || id.includes('denim') },
      { keywords: ['jogger', 'sweatpants', 'track pants'], match: id => id.includes('joggers') },
      { keywords: ['shorts', 'short set', 'biker short'], match: id => id.includes('shorts') },
      { keywords: ['dress', 'gown', 'maxi', 'midi', 'mini dress'], match: id => id.includes('dresses') },
      { keywords: ['two piece', 'two-piece', 'co-ord', 'set'], match: id => id.includes('two_piece') },
      { keywords: ['corset', 'blouse', 'crop top'], match: id => id.includes('corsets') },
    ];

    for (const rule of rules) {
      const isMatch = rule.keywords.some(kw => {
        const regex = new RegExp(`\\b${kw}`, 'i');
        return regex.test(lower);
      });
      if (isMatch) {
        const found = list.find(c => rule.match(c.id));
        if (found) return found;
      }
    }
    return null;
  };

  const handleTitleChange = (val: string) => {
    setName(val);
    const detected = detectCategoryFromTitle(val, filteredCategoryList);
    if (detected && detected.id !== subCategory) {
      handleCategorySelect(detected.id, detected.generalCat);
      setSmartDetectedCat(detected.label);
    } else if (!val.trim()) {
      setSmartDetectedCat(null);
    }
  };
  const currentSizeList = useMemo(() => {
    const base = category === 'footwear' ? FOOTWEAR_SIZES : category === 'perfume' ? PERFUME_SIZES : category === 'wigs' ? WIG_SIZES : (category === 'accessories' || category === 'bags') ? ACCESSORY_SIZES : APPAREL_SIZES;
    const custom = Object.keys(sizeStock).filter((sz) => !base.includes(sz) && sz !== 'One Size');
    return [...base, ...custom];
  }, [category, sizeStock]);

  const handleAddCustomSize = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customSizeInput.trim();
    if (!trimmed) return;

    setSizeStock((prev) => ({
      ...prev,
      [trimmed]: {
        enabled: true,
        quantity: prev[trimmed]?.quantity !== undefined && prev[trimmed]?.quantity !== '' ? prev[trimmed].quantity : '',
      },
    }));
    setCustomSizeInput('');
    setShowCustomSizeInput(false);
  };

  const handleRemoveCustomSize = (sizeToRemove: string) => {
    setSizeStock((prev) => {
      const copy = { ...prev };
      delete copy[sizeToRemove];
      return copy;
    });
  };

  const handleCategorySelect = (selectedSubCatId: string, generalCat: GarmentCategory) => {
    setSubCategory(selectedSubCatId);
    setCategory(generalCat);

    if (generalCat === 'footwear') {
      setSizeStock({
        '38': { enabled: false, quantity: '' },
        '39': { enabled: false, quantity: '' },
        '40': { enabled: false, quantity: '' },
        '41': { enabled: false, quantity: '' },
        '42': { enabled: false, quantity: '' },
        '43': { enabled: false, quantity: '' },
        '44': { enabled: false, quantity: '' },
        '45': { enabled: false, quantity: '' },
        '46': { enabled: false, quantity: '' },
        '47': { enabled: false, quantity: '' },
        '48': { enabled: false, quantity: '' },
      });
    } else if (generalCat === 'perfume') {
      setSizeStock({
        '30ml': { enabled: false, quantity: '' },
        '50ml': { enabled: false, quantity: '' },
        '100ml': { enabled: false, quantity: '' },
        '200ml': { enabled: false, quantity: '' },
        'One Size': { enabled: false, quantity: '' },
      });
    } else if (generalCat === 'wigs') {
      setSizeStock({
        '10"': { enabled: false, quantity: '' },
        '12"': { enabled: false, quantity: '' },
        '14"': { enabled: false, quantity: '' },
        '16"': { enabled: false, quantity: '' },
        '18"': { enabled: false, quantity: '' },
        '20"': { enabled: false, quantity: '' },
        '22"': { enabled: false, quantity: '' },
        '24"': { enabled: false, quantity: '' },
        '26"': { enabled: false, quantity: '' },
        '28"': { enabled: false, quantity: '' },
        '30"': { enabled: false, quantity: '' },
        'One Size': { enabled: false, quantity: '' },
      });
    } else if (generalCat === 'accessories' || generalCat === 'bags') {
      setSizeStock({
        'One Size': { enabled: false, quantity: '' },
      });
    } else {
      setSizeStock({
        'S': { enabled: false, quantity: '' },
        'M': { enabled: false, quantity: '' },
        'L': { enabled: false, quantity: '' },
        'XL': { enabled: false, quantity: '' },
        'XXL': { enabled: false, quantity: '' },
      });
    }
  };

  const handlePriceChange = (val: string) => {
    const cleanDigits = val.replace(/\D/g, '');
    if (!cleanDigits) {
      setRawPrice('');
      return;
    }
    const formatted = Number(cleanDigits).toLocaleString('en-NG');
    setRawPrice(formatted);
  };

  const handleGenerateAiDescription = async () => {
    if (!name.trim()) {
      setAiToast('Enter product title first (e.g. Leather Palms or Senator Kaftan)');
      setTimeout(() => setAiToast(''), 3500);
      return;
    }

    setIsGeneratingAi(true);
    try {
      const res = await fetch('/api/ai/generate-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: name.trim(),
          category: subCategory,
          genderTarget: genderTarget || 'unisex',
          vendorType: vendorProfile.vendorType,
          brandName: vendorProfile.brandName,
          imageUrl: uploadedImages[0]?.url || imagePreview || null
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        if (data.description) setDescription(data.description);
        if (data.tags && Array.isArray(data.tags)) setTags(prev => Array.from(new Set([...prev, ...data.tags])));
        if (!rawPrice && data.suggestedPrice) setRawPrice(Number(data.suggestedPrice).toLocaleString('en-NG'));
        setAiToast('AI generated description & tags!');
        setTimeout(() => setAiToast(''), 3500);
      }
    } catch (e) {
      console.error(e);
      setAiToast('AI generation timed out');
      setTimeout(() => setAiToast(''), 3000);
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessingImages(true);
    try {
      const fileList = Array.from(files).filter(f => f.type.startsWith('image/'));
      if (fileList.length === 0) return;

      for (const file of fileList) {
        const tempId = `img-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
        const localPreview = URL.createObjectURL(file);

        // Instantly display preview in UI with upload state
        setUploadedImages((prev) => {
          const newItem = {
            id: tempId,
            url: localPreview,
            label: '',
            colorName: undefined,
            colorHex: undefined,
            isCover: prev.length === 0,
            showColorTag: false,
            isDetectingColor: false,
            isUploading: true,
          };
          return [...prev, newItem];
        });

        // Compress and upload directly to Cloudinary CDN
        (async () => {
          try {
            const compressedFile = await compressImageToFile(file, 1400, 0.85);
            const formData = new FormData();
            formData.append('file', compressedFile);

            const res = await fetch('/api/upload', {
              method: 'POST',
              body: formData,
            });

            const data = await res.json();
            if (res.ok && data.url) {
              setUploadedImages((prev) =>
                prev.map((img) =>
                  img.id === tempId
                    ? { ...img, url: data.url, isUploading: false }
                    : img
                )
              );
            } else {
              setUploadedImages((prev) => prev.filter((img) => img.id !== tempId));
              setErrorMessage('Photo upload failed: ' + (data.error || 'Server error. Please try again.'));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          } catch (uploadErr: any) {
            console.error('Direct upload to CDN failed:', uploadErr);
            setUploadedImages((prev) => prev.filter((img) => img.id !== tempId));
            setErrorMessage('Photo upload failed. Please check your internet connection and re-upload.');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        })();
      }

      if (e.target) e.target.value = '';
    } catch (err) {
      console.error('Image upload/compression error:', err);
      setErrorMessage('Failed to optimize some uploaded photos. Please try again.');
    } finally {
      setIsProcessingImages(false);
    }
  };

  const handleUpdateImageLabel = (id: string, label: string) => {
    setUploadedImages((prev) =>
      prev.map((img) => (img.id === id ? { ...img, label: img.label === label ? '' : label } : img))
    );
  };

  const handleToggleColorTag = (id: string) => {
    setUploadedImages((prev) =>
      prev.map((img) =>
        img.id === id
          ? {
              ...img,
              showColorTag: !img.showColorTag,
              colorName: img.showColorTag ? undefined : (img.colorName || ''),
            }
          : img
      )
    );
  };

  const handleSetCover = (id: string) => {
    setUploadedImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (!target) return prev;
      const rest = prev.filter((img) => img.id !== id);
      return [{ ...target, isCover: true }, ...rest.map((img) => ({ ...img, isCover: false }))];
    });
  };

  const handleRemoveImage = (id: string) => {
    setUploadedImages((prev) => {
      const filtered = prev.filter((img) => img.id !== id);
      if (filtered.length > 0 && !filtered.some((img) => img.isCover)) {
        filtered[0].isCover = true;
      }
      return filtered;
    });
  };

  // Updates typing string without polluting selectedColors with partial keystrokes
  const handleImageColorNameChange = (id: string, colorName: string) => {
    const matched = FASHION_COLOR_PALETTE.find(
      (c) => c.name.toLowerCase() === colorName.trim().toLowerCase()
    );
    const existingImg = uploadedImages.find((i) => i.id === id);
    const resolvedHex = matched ? matched.hex : (resolveColorNameToHex(colorName) || existingImg?.colorHex || '#111111');

    setUploadedImages((prev) =>
      prev.map((img) =>
        img.id === id ? { ...img, colorName, colorHex: resolvedHex } : img
      )
    );

    if (matched) {
      handleCommitImageColor(id, matched.name, matched.hex);
    }
  };

  // Commits clean color name to selectedColors and image
  const handleCommitImageColor = (id: string, colorName: string, customHex?: string) => {
    const clean = colorName.trim();
    const matched = FASHION_COLOR_PALETTE.find(
      (c) => c.name.toLowerCase() === clean.toLowerCase()
    );
    const existingImg = uploadedImages.find((i) => i.id === id);
    const resolvedHex = customHex || (matched ? matched.hex : (resolveColorNameToHex(clean) || existingImg?.colorHex || '#111111'));

    setUploadedImages((prev) =>
      prev.map((img) =>
        img.id === id ? { ...img, colorName: clean, colorHex: resolvedHex, showColorTag: Boolean(clean) } : img
      )
    );

    if (clean && clean !== 'none' && clean !== 'General / All Colors') {
      setSelectedColors((prev) => {
        if (prev.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
          return prev.map((c) =>
            c.name.toLowerCase() === clean.toLowerCase()
              ? { ...c, hex: resolvedHex }
              : c
          );
        }
        return [...prev, { name: clean, hex: resolvedHex }];
      });
    }
  };

  const handleRemoveImageColorTag = (id: string) => {
    const target = uploadedImages.find(i => i.id === id);
    const removedName = target?.colorName;

    setUploadedImages(prev =>
      prev.map(img => (img.id === id ? { ...img, colorName: '', showColorTag: false } : img))
    );

    if (removedName) {
      const isUsedElsewhere = uploadedImages.some(img => img.id !== id && img.colorName?.toLowerCase() === removedName.toLowerCase());
      if (!isUsedElsewhere) {
        setSelectedColors(prev => prev.filter(c => c.name.toLowerCase() !== removedName.toLowerCase()));
      }
    }
  };

  const handleUpdateColorHex = (id: string, hex: string) => {
    setUploadedImages((prev) =>
      prev.map((img) => (img.id === id ? { ...img, colorHex: hex } : img))
    );

    const img = uploadedImages.find((i) => i.id === id);
    if (img && img.colorName) {
      setSelectedColors((prev) =>
        prev.map((c) =>
          c.name.toLowerCase() === img.colorName?.toLowerCase() ? { ...c, hex } : c
        )
      );
    }
  };

  const handleAiDetectForImage = async (id: string) => {
    const img = uploadedImages.find((i) => i.id === id);
    if (!img) return;

    setUploadedImages((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isDetectingColor: true, isAiDetected: false } : item))
    );

    try {
      const detected = await detectGarmentColor(img.url);
      handleCommitImageColor(id, detected.name, detected.hex);
      setUploadedImages((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isAiDetected: true } : item))
      );
    } catch (e) {
      console.error('AI color detection error:', e);
    } finally {
      setUploadedImages((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isDetectingColor: false } : item))
      );
    }
  };

  const processAndUploadVideo = async (fileToUpload: File, fallbackTrim = false) => {
    setIsVideoUploading(true);
    setVideoError('');
    setPendingTrimFile(null);
    setTrimProgress(0);
    try {
      const uploaded = await uploadVideoDirectToCloudinary(fileToUpload, {
        folder: 'veyra_drops',
        trimSeconds: fallbackTrim ? 10 : undefined,
        onProgress: (pct) => setTrimProgress(pct),
      });
      setVideoPreview(uploaded.url);
      setVideoFile(fileToUpload);
      setVideoError('');
      setPendingTrimFile(null);
    } catch (err: any) {
      console.error('Direct video upload error:', err);
      setVideoPreview(null);
      setVideoFile(null);
      setVideoError(err?.message || 'Video upload failed. Please check your connection and try again.');
    } finally {
      setIsVideoUploading(false);
      setTrimProgress(0);
    }
  };

  const handleVideoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setVideoError('');
    setPendingTrimFile(null);

    // 1. Enforce file size limit (max 40MB for raw videos, auto-trimmed to ~3–5MB)
    if (file.size > 40 * 1024 * 1024) {
      setVideoError('Video must be under 40MB. Please upload a clip up to 10 seconds.');
      return;
    }

    // 2. Validate video duration using in-memory video element
    const tempUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = tempUrl;

    video.onloadedmetadata = async () => {
      URL.revokeObjectURL(tempUrl);
      const roundedDur = Math.round(video.duration);
      if (video.duration > 10.5) {
        setPendingTrimFile(file);
        setVideoError(`Video is ${roundedDur}s long (recommended catalog length is up to 10s for fast loading).`);
        return;
      }

      setPendingTrimFile(null);
      await processAndUploadVideo(file);
    };

    video.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      setVideoError('Could not read video file. Please use MP4 or WebM format.');
    };
  };

  const handleAutoTrimVideo = async () => {
    if (!pendingTrimFile) return;
    const fileToTrim = pendingTrimFile;
    setIsTrimmingVideo(true);
    setTrimProgress(0);
    setVideoError('');
    setPendingTrimFile(null);
    try {
      const trimmed = await trimVideoInBrowser(fileToTrim, {
        targetSeconds: 10,
        onProgress: (p) => setTrimProgress(p)
      });
      await processAndUploadVideo(trimmed);
    } catch (err: any) {
      console.warn('Browser video trimming fallback to server-side trim:', err);
      await processAndUploadVideo(fileToTrim, true);
    } finally {
      setIsTrimmingVideo(false);
      setTrimProgress(0);
      setVideoError('');
      setPendingTrimFile(null);
    }
  };

  const removeColor = (colorName: string) => {
    setSelectedColors(prev => prev.filter(c => c.name.toLowerCase() !== colorName.toLowerCase()));
  };

  const toggleColor = (color: { name: string; hex: string }) => {
    const clean = color.name.trim();
    if (!clean) return;
    const exists = selectedColors.some(c => c.name.toLowerCase() === clean.toLowerCase());
    if (exists) {
      setSelectedColors(selectedColors.filter(c => c.name.toLowerCase() !== clean.toLowerCase()));
    } else {
      setSelectedColors([...selectedColors, { name: clean, hex: color.hex || resolveColorNameToHex(clean) }]);
    }
  };

  const handleAddCustomColor = () => {
    const clean = customName.trim();
    if (!clean) return;
    if (!selectedColors.some(c => c.name.toLowerCase() === clean.toLowerCase())) {
      setSelectedColors(prev => [...prev, { name: clean, hex: customHex || resolveColorNameToHex(clean) }]);
    }
    setCustomName('');
    setShowCustomColor(false);
  };

  const handleSizeStockChange = (size: string, rawQuantity: number | string) => {
    const cleanQty = typeof rawQuantity === 'string'
      ? (rawQuantity.trim() === '' ? '' : parseInt(rawQuantity.replace(/[^0-9]/g, ''), 10))
      : rawQuantity;
    setSizeStock(prev => ({
      ...prev,
      [size]: {
        ...prev[size],
        enabled: cleanQty === '' ? false : Number(cleanQty) > 0,
        quantity: typeof cleanQty === 'number' && isNaN(cleanQty) ? '' : cleanQty
      }
    }));
  };

  const handleToggleSize = (size: string) => {
    setSizeStock(prev => {
      const willEnable = !prev[size]?.enabled;
      return {
        ...prev,
        [size]: {
          ...prev[size],
          enabled: willEnable,
          quantity: willEnable ? (prev[size]?.quantity && Number(prev[size]?.quantity) > 0 ? prev[size]?.quantity : 1) : 0,
        }
      };
    });
  };

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const clean = tagInput.trim().replace(/^#/, '');
      if (clean && !tags.includes(clean)) {
        setTags([...tags, clean]);
        setTagInput('');
      }
    }
  };

  const totalStock = Object.values(sizeStock)
    .filter(s => s?.enabled)
    .reduce((sum, s) => sum + (s?.quantity === '' ? 0 : Number(s?.quantity || 0)), 0);

  const handleResetForm = () => {
    setGenderTarget('');
    setName('');
    setRawPrice('');
    setDescription('');
    setTags([]);
    setTagInput('');
    setUploadedImages([]);
    setImageFile(null);
    setImagePreview(null);
    setVideoFile(null);
    setVideoPreview(null);
    setVideoError('');
    setSelectedColors([]);
    setSizeStock(
      category === 'footwear'
        ? {
            '38': { enabled: false, quantity: '' },
            '39': { enabled: false, quantity: '' },
            '40': { enabled: false, quantity: '' },
            '41': { enabled: false, quantity: '' },
            '42': { enabled: false, quantity: '' },
            '43': { enabled: false, quantity: '' },
            '44': { enabled: false, quantity: '' },
            '45': { enabled: false, quantity: '' },
            '46': { enabled: false, quantity: '' },
            '47': { enabled: false, quantity: '' },
            '48': { enabled: false, quantity: '' },
          }
        : (category === 'accessories' || category === 'bags')
        ? { 'One Size': { enabled: false, quantity: '' } }
        : {
            'S': { enabled: false, quantity: '' },
            'M': { enabled: false, quantity: '' },
            'L': { enabled: false, quantity: '' },
            'XL': { enabled: false, quantity: '' },
            'XXL': { enabled: false, quantity: '' },
          }
    );
    setIsPublishSuccess(false);
    setPublishedProductId(null);
    setErrorMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return; // Prevent double-clicks
    setErrorMessage('');

    if (uploadedImages.length === 0 && !imagePreview) {
      setErrorMessage('Please upload at least one product photo for your piece');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!genderTarget) {
      setErrorMessage('Please select who this piece is for (Men, Women, or Unisex)');
      genderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (!name.trim()) {
      setErrorMessage('Please enter product title');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const numericPrice = Number(rawPrice.replace(/,/g, ''));
    if (!rawPrice || isNaN(numericPrice) || numericPrice <= 0) {
      setErrorMessage('Please enter valid price in Naira');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const enabledSizes = Object.keys(sizeStock).filter(s => sizeStock[s]?.enabled && Number(sizeStock[s]?.quantity) > 0);
    if (enabledSizes.length === 0) {
      setErrorMessage((category === 'accessories' || category === 'bags') ? 'Please set stock quantity' : 'Enable at least one size with stock');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (uploadedImages.some(img => img.isUploading)) {
      setErrorMessage('Photos are currently optimizing and uploading to the Cloud CDN. Please wait a moment...');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (isVideoUploading || isTrimmingVideo) {
      setErrorMessage('Your product video is still uploading. Please wait a few seconds for it to finish before publishing.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsSubmitting(true);
    const activeVendorId = getActiveVendorId();

    try {
      const coverImg = uploadedImages.find((i) => i.isCover) || uploadedImages[0];
      const finalImg = coverImg?.url || imagePreview;
      if (!finalImg || typeof finalImg !== 'string' || !finalImg.trim() || finalImg.startsWith('/images/products/BlackTrapStar')) {
        setErrorMessage('A valid uploaded product photo is required before publishing.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setIsSubmitting(false);
        return;
      }

      const mergedColorMap = new Map<string, { name: string; hex: string; imageUrl?: string }>();
      
      // 1. Add explicitly selected colors
      selectedColors.forEach(c => {
        const key = c.name.trim().toLowerCase();
        if (key && !mergedColorMap.has(key)) {
          const matchedImg = uploadedImages.find(img => img.colorName && img.colorName.toLowerCase() === key);
          mergedColorMap.set(key, {
            name: c.name.trim(),
            hex: c.hex || resolveColorNameToHex(c.name),
            imageUrl: matchedImg?.url || finalImg,
          });
        }
      });

      // 2. Add photo-derived colors if not already in list
      photoDerivedColors.forEach(c => {
        const key = c.name.trim().toLowerCase();
        if (key && !mergedColorMap.has(key)) {
          mergedColorMap.set(key, c);
        }
      });

      const enrichedColorsToSubmit = (category === 'perfume' || vendorSpecialty === 'perfume')
        ? []
        : Array.from(mergedColorMap.values());
      if (enrichedColorsToSubmit.length === 0 && category !== 'accessories' && category !== 'perfume' && vendorSpecialty !== 'perfume') {
        enrichedColorsToSubmit.push({ name: 'As Pictured', hex: '#111111', imageUrl: finalImg });
      }

      const enhancedTags = Array.from(new Set([
        ...tags,
        subCategory,
        category,
        ...(subCategory.includes('bag') || subCategory.includes('backpack') ? ['bag', 'backpack', 'travel bag', 'luggage'] : []),
        ...(subCategory.includes('cap') || subCategory.includes('fila') ? ['cap', 'hat', 'fila'] : []),
        ...(subCategory.includes('shoe') || subCategory.includes('slide') || subCategory.includes('sneaker') ? ['footwear', 'shoes'] : []),
      ].filter(Boolean)));

      // If videoPreview is still a raw base64 data URL (CDN upload failed earlier),
      // strip it from the payload — sending it would cause Cloudinary to time out server-side
      // and leave the button spinning forever. Product publishes without video; can re-upload later.
      const safeVideoUrl = videoPreview && typeof videoPreview === 'string' && !videoPreview.startsWith('data:')
        ? videoPreview
        : undefined;

      const payload = {
        name: name.trim(),
        price: numericPrice,
        category,
        subcategory: subCategory,
        genderTarget,
        garmentOriginType: fulfillmentType === 'made_to_order' ? 'handmade_designer' : 'ready_made_boutique',
        fulfillmentType,
        productionLeadTime: fulfillmentType === 'made_to_order' ? productionLeadTime : '1-2 business days',
        imageUrl: finalImg,
        image_url: finalImg,
        images: uploadedImages.map(img => ({
          url: img.url,
          label: img.label || (img.isCover ? 'Cover' : ''),
          colorName: img.colorName || undefined,
        })),
        videoUrl: safeVideoUrl,
        description: description.trim(),
        tags: enhancedTags,
        colors: enrichedColorsToSubmit,
        sizes: enabledSizes,
        sizeStock,
        stockQuantity: totalStock,
        shipsFrom: shipsFrom || vendorProfile.city || vendorProfile.location || undefined,
        ships_from: shipsFrom || vendorProfile.city || vendorProfile.location || undefined,
        vendorId: activeVendorId,
        vendorName: vendorProfile.brandName || 'Verified Partner',
        is_published: true,
      };

      const res = await vendorFetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.success) {
        const prodId = data.product?.id || `prod-${Date.now()}`;
        setPublishedProductId(prodId);
        setLastPublishedName(name.trim());
        setIsPublishSuccess(true);
        try {
          useStore.getState().fetchProductsFromDb(true);
        } catch (e) {}
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
        onPublishSuccess(prodId);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setErrorMessage(data.error || 'Failed to publish piece');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage('Network error while publishing piece');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // If successfully published, render celebration confirmation screen
  if (isPublishSuccess) {
    return (
      <div className="p-2 sm:p-4 space-y-6 animate-fadeIn text-center pb-24 select-none">
        <div className="p-6 sm:p-8 rounded-3xl surface-card border border-emerald-500/30 space-y-5 shadow-2xl relative overflow-hidden">
          <div className="h-16 w-16 rounded-3xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto shadow-lg">
            <CheckCircle2 className="h-8 w-8 text-emerald-400" />
          </div>

          <div className="space-y-2">
            <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-mono-luxury font-bold uppercase tracking-wider">
              Live on Storefront
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              Piece Published!
            </h2>
            <p className="text-xs text-[var(--text-secondary)] font-mono-luxury leading-relaxed max-w-sm mx-auto">
              <strong className="text-[var(--text-primary)]">{lastPublishedName}</strong> is now live on your catalog with real-time stock sync and verified checkout.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-2">
            {publishedProductId && (
              <Link
                href={`/shop/${publishedProductId}`}
                className="w-full py-3.5 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] font-mono-luxury uppercase text-xs font-bold shadow-xl hover:opacity-90 active:scale-98 transition-all flex items-center justify-center gap-2"
              >
                <span>View Live in Shop</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}

            <Link
              href="/vendor-portal/products"
              className="w-full py-3.5 rounded-full surface-card border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono-luxury uppercase text-xs font-bold hover:border-[var(--gold-accent)] active:scale-98 transition-all flex items-center justify-center gap-2"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Manage Inventory Drops</span>
            </Link>

            {vendorProfile?.brandName && (
              <Link
                href={`/brand/${encodeURIComponent(vendorProfile.brandName)}`}
                className="w-full py-3.5 rounded-full surface-card border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono-luxury uppercase text-xs font-bold hover:border-[var(--gold-accent)] active:scale-98 transition-all flex items-center justify-center gap-2"
              >
                <Store className="h-3.5 w-3.5" />
                <span>View Brand Storefront</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}

            <button
              type="button"
              onClick={handleResetForm}
              className="w-full py-3 text-[var(--text-secondary)] hover:text-[var(--gold-accent)] text-xs font-mono-luxury uppercase font-bold transition-colors inline-flex items-center justify-center gap-1.5 pt-2 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Publish Another Piece</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 animate-fadeIn pb-24 select-none">
      
      {/* 1. Header & Department Switcher */}
      <div className="space-y-3">
        {/* Mode Switcher */}
        {onSwitchToBatch && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs font-mono-luxury font-bold">
            <button
              type="button"
              className="py-2 rounded-xl bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-sm text-center cursor-pointer"
            >
              Single Piece
            </button>
            <button
              type="button"
              onClick={onSwitchToBatch}
              className="py-2 rounded-xl text-[var(--gold-accent)] hover:text-white transition-all flex items-center justify-center gap-1 cursor-pointer"
            >
              <Sparkles className="h-3 w-3 fill-current" />
              <span>Multi-Photo Batch</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-editorial text-[26px] font-normal text-[var(--text-primary)] leading-tight">
              Publish Piece
            </h1>
            <p className="text-xs text-[var(--text-muted)] font-light">
              Ready-to-ship or made-to-order listing
            </p>
          </div>
          <span className="text-[10px] font-mono-luxury text-emerald-500 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 shrink-0">
            {totalStock} units
          </span>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono-luxury flex items-center gap-2 animate-fadeIn">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* 1. Multi-Photo Showcase (Multiple Views & Angles) */}
      <div className="p-4 rounded-3xl surface-card border border-[var(--border-subtle)] space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase font-bold text-[var(--text-primary)] font-mono-luxury flex items-center gap-1.5">
            <Camera className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
            <span>1. Product Showcase Photos <strong className="text-rose-400">*</strong></span>
          </span>
          <span className="text-[10px] font-mono-luxury text-[var(--gold-accent)] font-bold">
            {uploadedImages.length > 0 ? `${uploadedImages.length} ${uploadedImages.length === 1 ? 'Photo' : 'Photos'} Added` : 'Multi-Angle Supported'}
          </span>
        </div>

        <p className="text-[10px] text-[var(--text-muted)] font-mono-luxury leading-relaxed">
          Upload multiple photos to showcase your piece: Front view, back view, styling angles, or close-up craftsmanship (jewelry, shoes, bags & apparel). First photo is your main cover.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleImageChange}
          className="hidden"
        />

        {uploadedImages.length === 0 ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-[var(--border-subtle)] hover:border-[var(--gold-accent)]/60 rounded-2xl p-6 text-center cursor-pointer transition-all bg-[var(--bg-primary)] flex flex-col items-center justify-center min-h-[160px]"
          >
            {isProcessingImages ? (
              <div className="space-y-2 py-4 flex flex-col items-center">
                <Sparkles className="h-7 w-7 text-[var(--gold-accent)] animate-spin" />
                <span className="text-xs font-mono-luxury uppercase font-bold text-[var(--text-primary)]">
                  Optimizing Photos...
                </span>
              </div>
            ) : (
              <div className="space-y-2 py-3">
                <div className="h-12 w-12 rounded-2xl bg-[var(--gold-subtle)] text-[var(--gold-accent)] flex items-center justify-center mx-auto shadow-sm">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <span className="text-xs font-mono-luxury uppercase font-bold text-[var(--text-primary)] block">
                  Tap to Select Photos
                </span>
                <span className="text-[10px] font-mono-luxury text-[var(--text-muted)] block max-w-xs mx-auto">
                  Select multiple photos at once: Front view, back view, side profile, fabric or metal details
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              {uploadedImages.map((img, idx) => (
                <div
                  key={img.id}
                  className="relative rounded-2xl overflow-hidden surface-card border border-[var(--border-subtle)] flex flex-col group/card shadow-sm"
                >
                  <div className="relative h-36 w-full bg-black/40 overflow-hidden">
                    <Image
                      src={img.url}
                      alt={`Product view ${idx + 1}`}
                      fill
                      unoptimized
                      className="object-cover"
                    />

                    {/* Syncing to CDN Overlay */}
                    {img.isUploading && (
                      <div className="absolute inset-0 z-20 bg-black/75 flex flex-col items-center justify-center gap-1 backdrop-blur-[2px]">
                        <RefreshCw className="h-4 w-4 text-[var(--gold-accent)] animate-spin" />
                        <span className="text-[8px] font-mono-luxury font-bold text-white uppercase tracking-wider">
                          Syncing to CDN...
                        </span>
                      </div>
                    )}

                    {/* Cover Photo Badge / Set Cover Button */}
                    {idx === 0 ? (
                      <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full bg-[var(--gold-accent)] text-black text-[9px] font-mono-luxury font-extrabold uppercase tracking-wider flex items-center gap-1 shadow-md">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                        <span>Main Cover</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSetCover(img.id)}
                        className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full bg-black/80 hover:bg-black text-white text-[9px] font-mono-luxury font-bold uppercase tracking-wider border border-white/20 transition-all cursor-pointer shadow-md"
                      >
                        Set Cover
                      </button>
                    )}

                    {/* Delete Photo Button */}
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(img.id)}
                      className="absolute top-2 right-2 z-10 p-1.5 rounded-full bg-black/80 text-rose-400 hover:text-rose-300 border border-rose-500/30 cursor-pointer shadow-lg active:scale-90 transition-transform"
                      title="Remove photo"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>

                  {/* Photo View Label & Optional Color Tag */}
                  <div className="p-2.5 bg-[var(--bg-secondary)] border-t border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-mono-luxury uppercase text-[var(--text-muted)] font-bold">
                        View {idx + 1} {img.isCover ? '(Cover)' : ''}
                      </span>

                      {category !== 'perfume' && vendorSpecialty !== 'perfume' && (
                        <button
                          type="button"
                          onClick={() => handleToggleColorTag(img.id)}
                          className="text-[9px] font-mono-luxury font-bold text-[var(--text-secondary)] hover:text-[var(--gold-accent)] transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <Palette className="h-2.5 w-2.5" />
                          <span>{img.showColorTag || img.colorName ? 'Color Tagged' : '+ Color Tag'}</span>
                        </button>
                      )}
                    </div>

                    {/* Quick View Presets (Front, Back, Side, Detail, Model) */}
                    <div className="flex items-center gap-1 flex-wrap">
                      {['Front', 'Back', 'Side', 'Detail', 'Model'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleUpdateImageLabel(img.id, preset)}
                          className={`px-2 py-0.5 rounded text-[9px] font-mono-luxury font-bold transition-all cursor-pointer ${
                            img.label === preset
                              ? 'bg-[var(--gold-accent)] text-black shadow-sm'
                              : 'bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    {/* Optional Color Tagging (Only shown if vendor taps + Color Tag) */}
                    {(img.showColorTag || img.colorName) && (
                      <div className="pt-2 border-t border-[var(--border-subtle)]/60 space-y-2 animate-fadeIn">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-mono-luxury uppercase text-[var(--gold-accent)] font-bold">
                            Colorway
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAiDetectForImage(img.id)}
                            disabled={img.isDetectingColor}
                            className="text-[9px] font-mono-luxury font-bold text-[var(--gold-accent)] hover:text-amber-300 flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer px-2 py-0.5 rounded bg-[var(--gold-subtle)] border border-[var(--gold-accent)]/20"
                          >
                            {img.isDetectingColor ? (
                              <>
                                <Sparkles className="h-2.5 w-2.5 animate-spin" />
                                <span>Detecting...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-2.5 w-2.5" />
                                <span>AI Detect</span>
                              </>
                            )}
                          </button>
                        </div>

                        {/* AI Detection Success Feedback Badge */}
                        {img.isAiDetected && img.colorName && (
                          <div className="flex items-center gap-1 text-[8px] font-mono-luxury font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded animate-fadeIn">
                            <Sparkles className="h-2.5 w-2.5 text-emerald-400 shrink-0" />
                            <span>AI Detected: {img.colorName}</span>
                          </div>
                        )}

                        {/* Clean Color Picker & Name Row */}
                        <div className="flex items-center gap-1.5">
                          <label
                            className="relative flex-shrink-0 h-6 w-6 rounded-md border border-white/20 shadow-inner cursor-pointer overflow-hidden transition-transform active:scale-90"
                            style={{ backgroundColor: img.colorHex || '#111111' }}
                            title="Tap to adjust color shade"
                          >
                            <input
                              type="color"
                              value={img.colorHex || '#111111'}
                              onChange={(e) => handleUpdateColorHex(img.id, e.target.value)}
                              className="opacity-0 absolute inset-0 cursor-pointer w-full h-full"
                            />
                          </label>

                          <input
                            type="text"
                            list="fashion-colors-list-mobile"
                            placeholder="e.g. Black, Navy Blue, Wine"
                            value={img.colorName || ''}
                            onChange={(e) => handleImageColorNameChange(img.id, e.target.value)}
                            onBlur={(e) => {
                              if (e.target.value.trim()) {
                                handleCommitImageColor(img.id, e.target.value);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleCommitImageColor(img.id, (e.target as HTMLInputElement).value);
                              }
                            }}
                            className="flex-1 min-w-0 px-2 py-1 rounded bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[10px] font-mono-luxury font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
                          />

                          {img.colorName && (
                            <button
                              type="button"
                              onClick={() => handleRemoveImageColorTag(img.id)}
                              className="p-1 rounded text-neutral-400 hover:text-rose-400 text-xs cursor-pointer"
                              title="Remove color tag"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              <datalist id="fashion-colors-list-mobile">
                {FASHION_COLOR_PALETTE.map((c) => (
                  <option key={c.name} value={c.name} />
                ))}
              </datalist>


              {/* Add More Photos Card */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="h-full min-h-[160px] rounded-2xl border-2 border-dashed border-[var(--border-subtle)] hover:border-[var(--gold-accent)] bg-[var(--bg-primary)] flex flex-col items-center justify-center p-3 text-center cursor-pointer transition-all active:scale-95"
              >
                {isProcessingImages ? (
                  <Sparkles className="h-6 w-6 text-[var(--gold-accent)] animate-spin" />
                ) : (
                  <>
                    <div className="h-8 w-8 rounded-full bg-[var(--gold-subtle)] text-[var(--gold-accent)] flex items-center justify-center mb-1.5">
                      <Plus className="h-4 w-4" />
                    </div>
                    <span className="text-[11px] font-mono-luxury uppercase font-bold text-[var(--text-primary)] block">
                      + Add Photo
                    </span>
                    <span className="text-[9px] font-mono-luxury text-[var(--text-muted)]">
                      View or angle
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Product Video (Optional up to 10s clip) */}
      <div className="p-4 rounded-3xl surface-card border border-[var(--border-subtle)] space-y-2.5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase font-bold text-[var(--text-primary)] font-mono-luxury flex items-center gap-1.5">
            <Video className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
            <span>2. Product Video (Optional)</span>
          </span>
          <span className="text-[10px] font-mono-luxury text-[var(--gold-accent)] font-bold">
            Up to 10s clip
          </span>
        </div>

        {!videoPreview && videoError && (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] font-mono-luxury space-y-2 animate-fadeIn">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
              <div className="flex-1 space-y-0.5">
                <p className="font-bold text-amber-300">{videoError}</p>
                {pendingTrimFile && (
                  <p className="text-[10px] text-[var(--text-secondary)]">
                    We can automatically trim the first 10 seconds for you right now so it loads instantly for shoppers.
                  </p>
                )}
              </div>
            </div>

            {pendingTrimFile && (
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                <button
                  type="button"
                  onClick={handleAutoTrimVideo}
                  disabled={isTrimmingVideo}
                  className="px-3 py-1.5 rounded-xl bg-[var(--gold-accent)] text-black font-bold text-xs hover:bg-amber-400 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
                >
                  {isTrimmingVideo ? (
                    <>
                      <Sparkles className="h-3.5 w-3.5 animate-spin" />
                      <span>Trimming to 10s ({trimProgress}%)...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Auto-Trim to 10s &amp; Use</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingTrimFile(null);
                    setVideoError('');
                    videoInputRef.current?.click();
                  }}
                  disabled={isTrimmingVideo}
                  className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white text-xs cursor-pointer disabled:opacity-50"
                >
                  Choose Different Video
                </button>
              </div>
            )}
          </div>
        )}

        <div
          onClick={() => {
            if (!videoPreview && !isVideoUploading) videoInputRef.current?.click();
          }}
          className="border-2 border-dashed border-[var(--border-subtle)] rounded-2xl p-4 text-center cursor-pointer transition-all bg-[var(--bg-primary)] flex flex-col items-center justify-center min-h-[140px] relative overflow-hidden"
        >
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            onChange={handleVideoChange}
            className="hidden"
          />

          {isVideoUploading ? (
            <div className="space-y-2 py-4 flex flex-col items-center">
              <Sparkles className="h-7 w-7 text-[var(--gold-accent)] animate-spin" />
              <span className="text-xs font-mono-luxury uppercase font-bold text-[var(--text-primary)]">
                Processing Video Clip...
              </span>
            </div>
          ) : videoPreview ? (
            <div className="relative w-full rounded-xl overflow-hidden bg-black aspect-[16/9] max-h-56">
              <video
                src={videoPreview}
                autoPlay
                loop
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded bg-black/70 backdrop-blur-md text-[9px] font-mono-luxury text-emerald-400 uppercase font-bold flex items-center gap-1 border border-emerald-500/30">
                <Check className="h-3 w-3" />
                <span>Product Video Ready</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setVideoPreview(null);
                  setVideoFile(null);
                }}
                className="absolute top-2 right-2 z-10 p-1.5 rounded-full bg-black/80 text-rose-400 hover:text-rose-300 border border-rose-500/30 cursor-pointer shadow-lg active:scale-90 transition-transform"
                aria-label="Remove video"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="space-y-1 py-3">
              <Video className="h-7 w-7 text-[var(--gold-accent)] mx-auto" />
              <span className="text-xs font-mono-luxury uppercase font-bold text-[var(--text-primary)] block">
                Tap to Add Product Video
              </span>
              <span className="text-[10px] font-mono-luxury text-[var(--text-muted)] block max-w-xs mx-auto">
                Short 5–10 second clip of product or movement (Max 40MB)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 3. Select Target Gender (Required — Placed After Photos & Video, No Default) */}
      <div
        ref={genderSectionRef}
        className={`p-4 rounded-3xl surface-card border space-y-3 shadow-sm font-mono-luxury text-xs transition-colors ${
          !genderTarget && errorMessage.toLowerCase().includes('men, women')
            ? 'border-rose-500/60 bg-rose-500/[0.04]'
            : 'border-[var(--border-subtle)]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs uppercase font-bold text-[var(--text-primary)] block">
            3. Select Gender <strong className="text-rose-400">*</strong>
          </span>
          <span className={`text-[10px] ${genderTarget ? 'text-emerald-400 font-bold' : 'text-amber-400'}`}>
            {genderTarget
              ? genderTarget === 'male'
                ? 'Men Selected'
                : genderTarget === 'female'
                ? 'Women Selected'
                : 'Unisex Selected'
              : 'Tap to choose'}
          </span>
        </div>
        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
          Choose which department shoppers will find this piece under.
        </p>
        <div className="grid grid-cols-3 gap-2">
          {(['male', 'female', 'unisex'] as GenderTarget[]).map((gt) => {
            const isSelected = genderTarget === gt;
            return (
              <button
                key={gt}
                type="button"
                onClick={() => {
                  setGenderTarget(gt);
                  if (errorMessage.toLowerCase().includes('men, women')) {
                    setErrorMessage('');
                  }
                  const list = gt === 'male' ? MALE_CATEGORIES : gt === 'female' ? FEMALE_CATEGORIES : UNISEX_CATEGORIES;
                  const filtered = vendorSpecialty === 'perfume'
                    ? list.filter(c => c.group === 'perfume' || c.generalCat === 'perfume')
                    : vendorSpecialty === 'wigs'
                    ? list.filter(c => c.group === 'wigs' || c.generalCat === 'wigs')
                    : isBoutique
                    ? list.filter(c => c.group !== 'native' && c.generalCat !== 'native')
                    : list;
                  if (filtered.length > 0) {
                    handleCategorySelect(filtered[0].id, filtered[0].generalCat);
                  }
                }}
                className={`py-3 px-2 rounded-2xl text-xs font-mono-luxury uppercase font-bold tracking-wider border transition-all cursor-pointer active:scale-95 ${
                  isSelected
                    ? 'bg-[var(--gold-accent)] text-black border-[var(--gold-accent)] shadow-md'
                    : 'bg-[var(--bg-primary)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--gold-accent)]/50'
                }`}
              >
                {gt === 'male' ? 'Men' : gt === 'female' ? 'Women' : 'Unisex'}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Title, Price & Category */}
      <div className="p-4 rounded-3xl surface-card border border-[var(--border-subtle)] space-y-3 shadow-sm font-mono-luxury text-xs">
        <span className="text-xs uppercase font-bold text-[var(--text-primary)] block">
          4. Piece Details &amp; Category
        </span>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-[var(--text-secondary)] uppercase font-bold">
              Piece Name / Title <strong className="text-rose-400">*</strong>
            </label>
            {smartDetectedCat && (
              <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 animate-fadeIn">
                <Sparkles className="h-3 w-3" />
                <span>Auto-Locked: {smartDetectedCat}</span>
              </span>
            )}
          </div>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder={
              category === 'perfume' || vendorSpecialty === 'perfume'
                ? 'e.g. Lattafa Khamrah 100ml, Sauvage Elixir, Royal Oud Oil'
                : category === 'wigs' || vendorSpecialty === 'wigs'
                ? 'e.g. 30-Inch Bone Straight HD Lace Wig, Deep Wave Frontal'
                : 'e.g. Leather Crocodile Palms, Velvet Fila, Silk Boubou, Cuban Chain'
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none font-bold"
          />
          {smartDetectedCat && (
            <p className="mt-1 text-[10px] text-emerald-400/90 font-mono-luxury">
              ✨ Sizing format auto-adjusted to: <strong>{category === 'footwear' ? 'Shoe Sizes (39-46)' : category === 'perfume' ? 'Bottle Sizes (30ml-200ml)' : category === 'wigs' ? 'Hair Lengths (10"-30")' : category === 'accessories' ? 'One Size (Accessories)' : 'Apparel Sizes (S-XXL)'}</strong>
            </p>
          )}
        </div>

        <div>
          <label className="block text-[var(--text-secondary)] uppercase mb-1 font-bold">
            Price (₦ NGN) <strong className="text-rose-400">*</strong>
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[var(--gold-accent)] font-bold">₦</span>
            <input
              type="text"
              inputMode="numeric"
              required
              value={rawPrice}
              onChange={(e) => handlePriceChange(e.target.value)}
              placeholder="35,000"
              className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none font-bold"
            />
          </div>
        </div>

        {/* Multi-Hub Shipping Origin Selector (ONLY shown for vendors with 2 dispatch hubs configured) */}
        {vendorProfile?.hasSecondaryHub && vendorProfile?.secondaryCity && (
          <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-500/20 space-y-1.5 animate-fadeIn">
            <div className="flex items-center justify-between">
              <label className="text-[11px] uppercase font-bold text-blue-400 flex items-center gap-1.5">
                <Navigation className="h-3 w-3" />
                <span>Shipping From (Dispatch Hub)</span>
              </label>
              <span className="text-[9px] text-blue-400 font-bold uppercase">Multi-Hub</span>
            </div>
            <select
              value={shipsFrom}
              onChange={(e) => setShipsFrom(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-blue-500/30 text-xs font-bold text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none cursor-pointer"
            >
              <option value={vendorProfile.city && vendorProfile.state ? `${vendorProfile.city}, ${vendorProfile.state}` : vendorProfile.city || 'Primary Hub'}>
                📍 Primary Hub: {vendorProfile.city && vendorProfile.state ? `${vendorProfile.city}, ${vendorProfile.state}` : vendorProfile.city || 'Primary Hub'}
              </option>
              <option value={vendorProfile.secondaryCity && vendorProfile.secondaryState ? `${vendorProfile.secondaryCity}, ${vendorProfile.secondaryState}` : vendorProfile.secondaryCity || 'Secondary Hub'}>
                📍 Secondary Hub: {vendorProfile.secondaryCity && vendorProfile.secondaryState ? `${vendorProfile.secondaryCity}, ${vendorProfile.secondaryState}` : vendorProfile.secondaryCity || 'Secondary Hub'}
              </option>
            </select>
            <p className="text-[10px] text-blue-400 font-mono-luxury">
              Item will display as dispatching from this hub location.
            </p>
          </div>
        )}

        {/* Fulfillment Type: Ready to Ship vs Made to Order */}
        <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] space-y-2.5">
          <label className="block text-[var(--text-secondary)] uppercase text-[10px] font-mono-luxury">
            Fulfillment Mode
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setFulfillmentType('ready_to_ship')}
              className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                fulfillmentType === 'ready_to_ship'
                  ? 'border-[var(--gold-accent)] bg-[var(--gold-subtle)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <div className="text-[11px] font-mono-luxury uppercase">Ready to Ship</div>
              <div className="text-[9px] text-[var(--text-muted)]">Ships in 1–2 days</div>
            </button>
            <button
              type="button"
              onClick={() => setFulfillmentType('made_to_order')}
              className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                fulfillmentType === 'made_to_order'
                  ? 'border-[var(--gold-accent)] bg-[var(--gold-subtle)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <div className="text-[11px] font-mono-luxury uppercase">Made to Order</div>
              <div className="text-[9px] text-[var(--text-muted)]">Crafted per order</div>
            </button>
          </div>
          {fulfillmentType === 'made_to_order' && (
            <select
              value={productionLeadTime}
              onChange={(e) => setProductionLeadTime(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-mono-luxury focus:border-[var(--gold-accent)] focus:outline-none"
            >
              <option value="2-3 business days">2–3 business days</option>
              <option value="3-5 business days">3–5 business days</option>
              <option value="5-7 business days">5–7 business days</option>
              <option value="7-10 business days">7–10 business days</option>
            </select>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-[var(--text-secondary)] uppercase font-bold text-[10px]">
              {category === 'perfume' || vendorSpecialty === 'perfume'
                ? 'Fragrance / Scent Type'
                : category === 'wigs' || vendorSpecialty === 'wigs'
                ? 'Hair / Wig Type'
                : 'Category / Piece Type'} <strong className="text-rose-400">*</strong>
            </label>
            <span className="text-[9px] text-[var(--gold-accent)] font-bold uppercase">
              {category === 'perfume' ? 'Bottle Volumes (ml)' : category === 'wigs' ? 'Wig Lengths (Inches)' : category === 'footwear' ? 'Shoe Sizing' : (category === 'accessories' || category === 'bags') ? 'Accessories / One-Size' : 'Apparel Sizing'}
            </span>
          </div>

          {vendorSpecialty !== 'multi_department' && (
            <div className="mb-2 flex items-center justify-between gap-2 text-[10px] font-mono-luxury">
              <span className="text-[var(--text-muted)] truncate">
                {showAllDepartments ? 'All departments unlocked' : `Focused: ${getSpecialtyFocusLabel(vendorSpecialty)}`}
              </span>
              <button
                type="button"
                onClick={() => setShowAllDepartments((prev) => !prev)}
                className="text-[var(--gold-accent)] shrink-0 cursor-pointer"
              >
                {showAllDepartments ? 'My specialty only' : '+ All departments'}
              </button>
            </div>
          )}

          <select
            value={subCategory}
            onChange={(e) => {
              const selectedId = e.target.value;
              const matched = currentCategoryList.find(c => c.id === selectedId) || UNISEX_CATEGORIES.find(c => c.id === selectedId);
              if (matched) {
                handleCategorySelect(matched.id, matched.generalCat);
                setSmartDetectedCat(matched.label);
              }
            }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-mono-luxury font-bold focus:border-[var(--gold-accent)] focus:outline-none cursor-pointer"
          >
            {/* Perfumes, Ouds & Fragrances (shown first for perfume vendors) */}
            {vendorSpecialty === 'perfume' && filteredCategoryList.some(c => c.group === 'perfume') && (
              <optgroup label="Perfumes, Ouds & Fragrances">
                {filteredCategoryList.filter(c => c.group === 'perfume').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </optgroup>
            )}

            {/* Hair, Wigs & Bundles (shown first for wigs vendors) */}
            {vendorSpecialty === 'wigs' && filteredCategoryList.some(c => c.group === 'wigs') && (
              <optgroup label="Hair, Wigs & Bundles">
                {filteredCategoryList.filter(c => c.group === 'wigs').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </optgroup>
            )}

            {/* If vendor is accessories/jewelry/caps, show Bags & Accessories first */}
            {(vendorSpecialty === 'accessories' || vendorSpecialty === 'jewelry' || vendorSpecialty === 'caps') && (
              <>
                {filteredCategoryList.some(c => c.group === 'accessories') && (
                  <optgroup label={vendorSpecialty === 'caps' && !showAllDepartments ? 'Caps & Headwear' : vendorSpecialty === 'jewelry' && !showAllDepartments ? 'Jewelry & Watches' : 'Accessories, Bags & Jewelry'}>
                    {filteredCategoryList.filter(c => c.group === 'accessories').map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </optgroup>
                )}
                {filteredCategoryList.some(c => c.group === 'bags') && (
                  <optgroup label="Bags & Backpacks">
                    {filteredCategoryList.filter(c => c.group === 'bags').map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </optgroup>
                )}
              </>
            )}

            {/* Native & Cultural */}
            {filteredCategoryList.some(c => c.group === 'native') && (
              <optgroup label="Native & Cultural Wear">
                {filteredCategoryList.filter(c => c.group === 'native').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </optgroup>
            )}

            {/* Apparel & Streetwear */}
            {filteredCategoryList.some(c => c.group === 'clothing' || c.group === 'apparel') && (
              <optgroup label="Apparel & Streetwear">
                {filteredCategoryList.filter(c => c.group === 'clothing' || c.group === 'apparel').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </optgroup>
            )}

            {/* Footwear & Shoes */}
            {filteredCategoryList.some(c => c.group === 'footwear') && (
              <optgroup label="Footwear, Slides & Shoes">
                {filteredCategoryList.filter(c => c.group === 'footwear').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </optgroup>
            )}

            {/* Bags (for non-accessories vendors) */}
            {!(vendorSpecialty === 'accessories' || vendorSpecialty === 'jewelry' || vendorSpecialty === 'caps') && filteredCategoryList.some(c => c.group === 'bags') && (
              <optgroup label="Bags & Backpacks">
                {filteredCategoryList.filter(c => c.group === 'bags').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </optgroup>
            )}

            {/* Accessories & Jewelry (for non-accessories vendors) */}
            {!(vendorSpecialty === 'accessories' || vendorSpecialty === 'jewelry' || vendorSpecialty === 'caps') && filteredCategoryList.some(c => c.group === 'accessories') && (
              <optgroup label="Accessories, Caps & Jewelry">
                {filteredCategoryList.filter(c => c.group === 'accessories').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </optgroup>
            )}

            {/* Perfumes, Ouds & Fragrances (for multi-category vendors) */}
            {vendorSpecialty !== 'perfume' && filteredCategoryList.some(c => c.group === 'perfume') && (
              <optgroup label="Perfumes, Ouds & Fragrances">
                {filteredCategoryList.filter(c => c.group === 'perfume').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </optgroup>
            )}

            {/* Hair, Wigs & Bundles (for multi-category vendors) */}
            {vendorSpecialty !== 'wigs' && filteredCategoryList.some(c => c.group === 'wigs') && (
              <optgroup label="Hair, Wigs & Bundles">
                {filteredCategoryList.filter(c => c.group === 'wigs').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        {/* AI Generator Button */}
        <div className="pt-1">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[var(--text-secondary)] uppercase font-bold text-[10px]">Description</span>
            <button
              type="button"
              onClick={handleGenerateAiDescription}
              disabled={isGeneratingAi}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--gold-subtle)] text-[var(--gold-accent)] border border-[var(--gold-accent)]/30 text-[10px] font-bold"
            >
              {isGeneratingAi ? <Sparkles className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
              <span>Auto-Write</span>
            </button>
          </div>

          {aiToast && (
            <div className="p-2 rounded-lg bg-[var(--gold-subtle)] text-[var(--gold-accent)] text-[10px] mb-2 animate-fadeIn">
              {aiToast}
            </div>
          )}

          <textarea
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              category === 'perfume' || vendorSpecialty === 'perfume'
                ? 'Fragrance notes (top, heart, base), longevity, concentration (EDP/Oil)...'
                : category === 'wigs' || vendorSpecialty === 'wigs'
                ? 'Hair origin, lace type (HD/Transparent), density, styling notes...'
                : 'Fabric specs, tailoring notes, occasion...'
            }
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none min-h-[120px] leading-relaxed resize-y overflow-y-auto text-xs"
          />
        </div>
      </div>

      {/* 4. Adaptive Size Stocks */}
      <div className="p-4 rounded-3xl surface-card border border-[var(--border-subtle)] space-y-3 shadow-sm font-mono-luxury text-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase font-bold text-[var(--text-primary)] block">
            {category === 'footwear' ? '3. Shoe / Slide Sizing (EU)' : category === 'perfume' ? '3. Bottle Volumes (ml)' : category === 'wigs' ? '3. Hair Bundle / Wig Lengths (Inches)' : (category === 'accessories' || category === 'bags') ? '3. Inventory Stock' : '3. Ready-to-Wear Sizes'}
          </span>
          <div className="flex items-center gap-2">
            {(category !== 'accessories' && category !== 'bags') && (
              <button
                type="button"
                onClick={() => setShowCustomSizeInput(!showCustomSizeInput)}
                className="text-[10px] text-[var(--gold-accent)] font-bold hover:underline cursor-pointer flex items-center gap-1"
              >
                <Plus className="h-3 w-3" />
                <span>{showCustomSizeInput ? 'Cancel' : category === 'footwear' ? '+ Custom Shoe Size' : '+ Custom Size'}</span>
              </button>
            )}
            <span className="text-[10px] text-[var(--gold-accent)] font-bold">· {totalStock} Units</span>
          </div>
        </div>

        {showCustomSizeInput && category !== 'accessories' && category !== 'bags' && (
          <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--gold-accent)]/50 flex items-center gap-2 animate-fadeIn">
            <input
              type="text"
              value={customSizeInput}
              onChange={(e) => setCustomSizeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomSize();
                }
              }}
              placeholder={category === 'footwear' ? "e.g. 41.5, 42.5, 48, 10.5 US, Bespoke" : "e.g. 3XL, Petite, Custom Fit"}
              className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-bold focus:border-[var(--gold-accent)] focus:outline-none font-mono-luxury"
              autoFocus
            />
            <button
              type="button"
              onClick={handleAddCustomSize}
              className="px-3.5 py-2 rounded-xl bg-[var(--gold-accent)] text-black font-bold text-xs cursor-pointer active:scale-95 shrink-0"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCustomSizeInput(false);
                setCustomSizeInput('');
              }}
              className="p-2 rounded-xl bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-white cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {(category === 'accessories' || category === 'bags') ? (
          <div>
            <label className="block text-[var(--text-secondary)] uppercase mb-1 font-bold text-[11px]">
              Total Available Units <strong className="text-rose-400">*</strong>
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={sizeStock['One Size']?.quantity === '' ? '' : (sizeStock['One Size']?.quantity ?? '')}
              placeholder="Enter stock quantity (e.g. 10)"
              onFocus={(e) => e.target.select()}
              onChange={(e) => handleSizeStockChange('One Size', e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-sm font-bold text-[var(--text-primary)] focus:border-[var(--gold-accent)] focus:outline-none font-mono-luxury"
            />
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {currentSizeList.map((sz) => {
              const isEn = sizeStock[sz]?.enabled;
              const qty = sizeStock[sz]?.quantity;
              const isCustom = category === 'footwear' ? !FOOTWEAR_SIZES.includes(sz) : category === 'perfume' ? !PERFUME_SIZES.includes(sz) : category === 'wigs' ? !WIG_SIZES.includes(sz) : !APPAREL_SIZES.includes(sz);

              return (
                <div
                  key={sz}
                  className={`p-2 rounded-xl border text-center relative ${
                    isEn ? 'border-[var(--gold-accent)] bg-[var(--bg-primary)]' : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)] opacity-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1">
                      <span className="font-bold text-xs text-[var(--text-primary)]">{sz}</span>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveCustomSize(sz);
                          }}
                          className="p-0.5 text-rose-400 hover:text-rose-300 hover:bg-rose-500/20 rounded cursor-pointer"
                          title="Remove custom size"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <input
                      type="checkbox"
                      checked={isEn}
                      onChange={() => handleToggleSize(sz)}
                      className="rounded text-[var(--gold-accent)] cursor-pointer"
                    />
                  </div>
                  {isEn && (
                    <input
                      type="text"
                      inputMode="numeric"
                      value={qty === '' ? '' : (qty ?? '')}
                      placeholder="0"
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleSizeStockChange(sz, e.target.value)}
                      className="w-full text-center px-1 py-1 rounded bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--gold-accent)] font-mono-luxury"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Colorways & Finishes (Hidden for Perfume & Fragrances) */}
      {category !== 'perfume' && vendorSpecialty !== 'perfume' && (
      <div className="p-4 rounded-3xl surface-card border border-[var(--border-subtle)] space-y-3 shadow-sm font-mono-luxury text-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase font-bold text-[var(--text-primary)] flex items-center gap-1.5">
            <Palette className="h-3.5 w-3.5 text-[var(--gold-accent)]" />
            <span>4. Colorways &amp; Finishes</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCustomColor(!showCustomColor)}
              className="text-[10px] text-[var(--gold-accent)] font-bold hover:underline cursor-pointer flex items-center gap-1"
            >
              <Plus className="h-3 w-3" />
              <span>{showCustomColor ? 'Close' : '+ Custom Color'}</span>
            </button>
            <span className="text-[10px] text-[var(--text-secondary)]">
              {selectedColors.length === 0 && photoDerivedColors.length === 0 ? 'As Pictured' : `${selectedColors.length + photoDerivedColors.length} Active`}
            </span>
          </div>
        </div>

        <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
          Select or add the shades available for this piece. Shoppers will choose from these colorways when buying.
        </p>

        {/* Active Selected Colors with Remove Buttons */}
        {selectedColors.length > 0 && (
          <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] space-y-1.5">
            <label className="text-[9px] uppercase font-bold text-[var(--text-secondary)] block">
              Active Piece Colorways ({selectedColors.length})
            </label>
            <div className="flex flex-wrap gap-1.5 items-center">
              {selectedColors.map((col) => {
                const hex = col.hex || resolveColorNameToHex(col.name);
                const isMulti = col.name.toLowerCase().includes('multi');
                return (
                  <div
                    key={col.name}
                    className="px-2.5 py-1 rounded-xl bg-[var(--gold-subtle)] border border-[var(--gold-accent)]/50 text-[var(--text-primary)] text-xs font-bold flex items-center gap-1.5 shadow-sm"
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-white/20 shrink-0 shadow-xs"
                      style={{
                        background: isMulti
                          ? 'conic-gradient(from 180deg, #ec4899, #8b5cf6, #3b82f6, #10b981, #f59e0b, #ef4444, #ec4899)'
                          : hex
                      }}
                    />
                    <span>{col.name}</span>
                    <button
                      type="button"
                      onClick={() => removeColor(col.name)}
                      className="p-0.5 rounded-full hover:bg-rose-500/20 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer ml-0.5"
                      title={`Remove ${col.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Photo-derived Colorways (if any photo is tagged) */}
        {photoDerivedColors.length > 0 && (
          <div className="p-2.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] space-y-1">
            <span className="text-[9px] uppercase font-bold text-emerald-400 block flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3" />
              <span>Linked to Uploaded Photos ({photoDerivedColors.length})</span>
            </span>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {photoDerivedColors.map((c) => (
                <div
                  key={c.name}
                  className="px-2 py-0.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-[10px] font-bold flex items-center gap-1.5"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/30 shrink-0"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span>{c.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Custom Color Input Form */}
        {showCustomColor && (
          <div className="flex items-center gap-2 p-2.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--gold-accent)]/50 animate-fadeIn">
            <input
              type="color"
              value={customHex}
              onChange={(e) => setCustomHex(e.target.value)}
              className="h-8 w-8 rounded-lg border border-white/20 cursor-pointer bg-transparent shrink-0"
              title="Pick exact visual shade"
            />
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomColor();
                }
              }}
              placeholder="Type custom color (e.g. Sage Green, Pale Pink, Tie Dye)"
              className="flex-1 px-3 py-1.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--gold-accent)]"
              autoFocus
            />
            <button
              type="button"
              onClick={handleAddCustomColor}
              disabled={!customName.trim()}
              className="px-3.5 py-1.5 rounded-xl bg-[var(--gold-accent)] text-black font-bold text-[10px] uppercase tracking-wider shrink-0 cursor-pointer disabled:opacity-40 hover:bg-amber-400"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCustomColor(false);
                setCustomName('');
              }}
              className="p-1.5 rounded-xl bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Quick Palette Swatches */}
        <div className="space-y-1.5">
          <label className="text-[9px] uppercase font-bold text-[var(--text-secondary)] block">
            Quick Palette Selector (Tap to toggle)
          </label>
          <div className="flex flex-wrap gap-1.5 items-center">
            {STANDARD_COLORS.map((c) => {
              const isSel = selectedColors.some(sc => sc.name.toLowerCase() === c.name.toLowerCase());
              const isMulti = c.name.toLowerCase().includes('multi');
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => toggleColor(c)}
                  className={`px-2.5 py-1 rounded-xl border text-[11px] flex items-center gap-1.5 transition-all cursor-pointer ${
                    isSel
                      ? 'border-[var(--gold-accent)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-bold ring-1 ring-[var(--gold-accent)] shadow-sm'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:border-[var(--text-secondary)]'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/20 shrink-0"
                    style={{
                      background: isMulti
                        ? 'conic-gradient(from 180deg, #ec4899, #8b5cf6, #3b82f6, #10b981, #f59e0b, #ef4444, #ec4899)'
                        : c.hex
                    }}
                  />
                  <span>{c.name}</span>
                  {isSel && <Check className="h-3 w-3 text-[var(--gold-accent)] stroke-[3]" />}
                </button>
              );
            })}

            {/* Native Visual Color Wheel Trigger */}
            <label
              title="Pick exact shade on color wheel"
              className="px-2.5 py-1 rounded-xl border border-[var(--border-subtle)] text-[11px] flex items-center gap-1.5 cursor-pointer hover:border-[var(--gold-accent)] bg-[var(--bg-secondary)]"
            >
              <input
                type="color"
                value={customHex}
                onChange={(e) => {
                  setCustomHex(e.target.value);
                  setShowCustomColor(true);
                }}
                className="sr-only"
              />
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/20 shrink-0"
                style={{ background: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)' }}
              />
              <span className="text-[var(--gold-accent)] font-bold">Color Wheel</span>
            </label>
          </div>
        </div>
      </div>
      )}

      {/* Success Toast */}
      {successToast && (
        <div className="fixed top-6 left-4 right-4 z-50 p-4 rounded-2xl bg-emerald-500 text-black font-mono-luxury font-bold text-xs flex items-center gap-2 shadow-2xl animate-slideDown">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Submit Buttons */}
      <div className="pt-2 space-y-2.5">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-4 rounded-full bg-[var(--text-primary)] text-[var(--bg-primary)] font-mono-luxury uppercase text-xs font-bold shadow-xl hover:opacity-90 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Sparkles className="h-4 w-4 animate-spin text-[var(--gold-accent)]" />
              <span>Publishing Piece...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Publish Piece to Catalog</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={async (e) => {
            e.preventDefault();
            if (isSubmitting) return;
            // Execute quick submit & reset
            const numericPrice = Number(rawPrice.replace(/[^0-9.]/g, ''));
            if (!name.trim()) {
              setErrorMessage('Please enter garment title.');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              return;
            }
            if (!rawPrice || isNaN(numericPrice) || numericPrice <= 0) {
              setErrorMessage('Please enter a valid price in Naira.');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              return;
            }

            // Use same image resolution as main submit — uploadedImages is the source of truth
            if (uploadedImages.some(img => img.isUploading)) {
              setErrorMessage('Photos are still uploading. Please wait a moment...');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              return;
            }
            const quickCoverImg = uploadedImages.find(i => i.isCover) || uploadedImages[0];
            const quickFinalImg = quickCoverImg?.url || imagePreview;
            if (!quickFinalImg || typeof quickFinalImg !== 'string' || !quickFinalImg.trim() || quickFinalImg.startsWith('/images/products/BlackTrapStar') || quickFinalImg.startsWith('blob:')) {
              setErrorMessage('Please upload at least one product photo before publishing.');
              window.scrollTo({ top: 0, behavior: 'smooth' });
              return;
            }

            setIsSubmitting(true);
            setErrorMessage('');
            try {
              const activeVendorId = getActiveVendorId();
              const enabledSizes = Object.keys(sizeStock).filter(s => sizeStock[s]?.enabled && Number(sizeStock[s]?.quantity) > 0);
              const safeQuickVideoUrl = videoPreview && typeof videoPreview === 'string' && !videoPreview.startsWith('data:')
                ? videoPreview
                : undefined;

              const payload = {
                name: name.trim(),
                price: numericPrice,
                category,
                subcategory: subCategory,
                genderTarget,
                garmentOriginType: 'ready_made_boutique',
                imageUrl: quickFinalImg,
                image_url: quickFinalImg,
                images: uploadedImages.map(img => ({
                  url: img.url,
                  label: img.label || (img.isCover ? 'Cover' : ''),
                  colorName: img.colorName || undefined,
                })),
                videoUrl: safeQuickVideoUrl,
                description: description.trim(),
                tags,
                colors: (category === 'accessories' || category === 'perfume' || vendorSpecialty === 'perfume') ? [] : (photoDerivedColors.length > 0 ? photoDerivedColors : selectedColors.map(c => ({ name: c.name, hex: c.hex, imageUrl: quickFinalImg }))),
                sizes: enabledSizes.length > 0 ? enabledSizes : (category === 'perfume' ? ['100ml'] : category === 'wigs' ? ['20"'] : ['M', 'L', 'XL']),
                sizeStock,
                stockQuantity: totalStock,
                shipsFrom: shipsFrom || vendorProfile.city || vendorProfile.location || undefined,
                ships_from: shipsFrom || vendorProfile.city || vendorProfile.location || undefined,
                vendorId: activeVendorId,
                vendorName: vendorProfile.brandName || 'Verified Partner',
                is_published: true,
              };

              const res = await vendorFetch('/api/products', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });

              const data = await res.json();
              if (res.ok && data.success) {
                confetti({ particleCount: 60, spread: 60, origin: { y: 0.8 } });
                setSuccessToast(`"${name.trim()}" published! Form cleared for your next piece.`);
                setTimeout(() => setSuccessToast(''), 4000);
                // Reset form for next product
                setName('');
                setRawPrice('');
                setDescription('');
                setImageFile(null);
                setImagePreview(null);
                setUploadedImages([]);
                setSelectedColors([]);
                setVideoPreview(null);
                setVideoFile(null);
                setTags([]);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              } else {
                setErrorMessage(data.error || 'Failed to publish piece');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            } catch (err) {
              setErrorMessage('Network error while publishing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } finally {
              setIsSubmitting(false);
            }
          }}
          className="w-full py-3.5 rounded-full surface-card border border-[var(--border-subtle)] hover:border-[var(--gold-accent)] text-[var(--gold-accent)] font-mono-luxury uppercase text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Publish &amp; Add Another Piece</span>
        </button>
      </div>

    </form>
  );
}
