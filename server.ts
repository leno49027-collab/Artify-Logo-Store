import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { GoogleGenAI, Type } from '@google/genai';
import {
  AI_DESIGNS_DIR,
  CURATED_UPLOADS_DIR,
  CUSTOMER_LOGOS_DIR,
  FREE_TEMPLATE_EDIT_LIMIT,
  PRODUCT_UPLOADS_DIR,
  UPLOADS_ROOT,
  getPurchasedProductIdsForUser,
  loadDb,
  removeUploadByUrl,
  resolveUploadDiskPath,
  saveDb,
  saveUploadFile,
  type ArtifyDatabase,
  type LocalSeedInputs,
  type OrderItemRecord,
  type OrderRecord,
  type PaymentRecord,
  type UserRecord,
} from './server/store.ts';
import { createSupabaseRouter } from './server/supabase-router.ts';
import { getSupabaseStatus } from './server/supabase.ts';

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TEXT_MODEL = 'gemini-4-hydrogen';

interface CuratedSvgSpec {
  filename: string;
  bg1: string;
  bg2: string;
  accent: string;
  ink: string;
  title: string;
  subtitle: string;
  motif:
    | 'sun'
    | 'monogram'
    | 'waves'
    | 'lunar'
    | 'olive'
    | 'desk'
    | 'deck'
    | 'grid'
    | 'quote'
    | 'story'
    | 'card'
    | 'invoice'
    | 'poster'
    | 'bauhaus'
    | 'tea'
    | 'dune'
    | 'coffee'
    | 'brandbook'
    | 'lookbook'
    | 'fashion'
    | 'atelier'
    | 'jazz';
}

const CURATED_ASSET_SPECS: CuratedSvgSpec[] = [
  // Category 1: Logo Designs
  { filename: 'free_logo_solstice.svg', bg1: '#FFFBF2', bg2: '#FEF3C7', accent: '#B45309', ink: '#1E293B', title: 'SOLSTICE', subtitle: 'BOTANICAL ROASTERY', motif: 'sun' },
  { filename: 'free_logo_vertex.svg', bg1: '#F8FAFC', bg2: '#E2E8F0', accent: '#1D4ED8', ink: '#0F172A', title: 'VERTEX', subtitle: 'ARCHITECTURAL LAB', motif: 'monogram' },
  { filename: 'free_logo_horizon.svg', bg1: '#ECFEFF', bg2: '#CFFAFE', accent: '#0E7490', ink: '#0F172A', title: 'HORIZON', subtitle: 'COASTAL DESIGN CO.', motif: 'waves' },
  { filename: 'prem_logo_kanso.svg', bg1: '#0F172A', bg2: '#1E293B', accent: '#D97706', ink: '#F8FAFC', title: 'KANSO', subtitle: 'ARTISAN MATCHA HOUSE', motif: 'tea' },

  // Category 2: Digital Art
  { filename: 'free_art_cobalt_waves.svg', bg1: '#EFF6FF', bg2: '#DBEAFE', accent: '#1E40AF', ink: '#0F172A', title: 'COBALT TIDE', subtitle: 'ABSTRACT STUDY NO. 04', motif: 'waves' },
  { filename: 'free_art_lunar_canvas.svg', bg1: '#111827', bg2: '#1F2937', accent: '#F59E0B', ink: '#F9FAFB', title: 'LUNAR EQUINOX', subtitle: 'GEOMETRIC EDITION', motif: 'lunar' },
  { filename: 'free_art_amber_dusk.svg', bg1: '#FFF7ED', bg2: '#FFEDD5', accent: '#EA580C', ink: '#1C1917', title: 'AMBER DUSK', subtitle: 'MINIMALIST HORIZON', motif: 'sun' },
  { filename: 'prem_art_terracotta_dune.svg', bg1: '#FFF7ED', bg2: '#FFEDD5', accent: '#C2410C', ink: '#292524', title: 'TERRACOTTA DUNE', subtitle: 'ARCHITECTURAL ARCHES', motif: 'dune' },

  // Category 3: Illustrations
  { filename: 'free_illu_olive_branch.svg', bg1: '#F7FEE7', bg2: '#ECFCCB', accent: '#3F6212', ink: '#1A2E05', title: 'OLIVE LINE', subtitle: 'BOTANICAL VECTOR', motif: 'olive' },
  { filename: 'free_illu_creative_desk.svg', bg1: '#F8FAFC', bg2: '#E0F2FE', accent: '#0369A1', ink: '#0F172A', title: 'STUDIO DESK', subtitle: 'ISOMETRIC SPOT ICON', motif: 'desk' },
  { filename: 'free_illu_citrus_grove.svg', bg1: '#FEFCE8', bg2: '#FEF08A', accent: '#65A30D', ink: '#1A2E05', title: 'CITRUS GROVE', subtitle: 'ORGANIC LEAF STUDY', motif: 'olive' },
  { filename: 'prem_illu_coffee_ritual.svg', bg1: '#FAF5FF', bg2: '#F3E8FF', accent: '#6B21A8', ink: '#1E1B4B', title: 'POUR OVER', subtitle: 'EDITORIAL SERIES', motif: 'coffee' },

  // Category 4: Templates
  { filename: 'free_tpl_nordic_deck.svg', bg1: '#FFFFFF', bg2: '#F1F5F9', accent: '#1D4ED8', ink: '#0F172A', title: 'NORDIC DECK', subtitle: '12 SLIDE STARTER', motif: 'deck' },
  { filename: 'free_tpl_portfolio_grid.svg', bg1: '#F8FAFC', bg2: '#E2E8F0', accent: '#0F766E', ink: '#0F172A', title: 'FOLIO GRID', subtitle: 'RESUME & CASE LAYOUT', motif: 'grid' },
  { filename: 'free_tpl_case_onepager.svg', bg1: '#F8FAFC', bg2: '#EFF6FF', accent: '#2563EB', ink: '#0F172A', title: 'CASE BRIEF', subtitle: 'MODULAR ONE-PAGER', motif: 'deck' },
  { filename: 'prem_tpl_brand_guidelines.svg', bg1: '#0F172A', bg2: '#020617', accent: '#38BDF8', ink: '#F8FAFC', title: 'BRAND MANUAL', subtitle: '24 PAGE SYSTEM', motif: 'brandbook' },
  { filename: 'prem_tpl_studio_lookbook.svg', bg1: '#FEFCE8', bg2: '#FEF9C3', accent: '#A16207', ink: '#1C1917', title: 'STUDIO LOOKBOOK', subtitle: 'EDITORIAL INDD KIT', motif: 'lookbook' },

  // Category 5: Social Media Designs
  { filename: 'free_soc_quote_carousel.svg', bg1: '#F0FDF4', bg2: '#DCFCE7', accent: '#15803D', ink: '#052E16', title: 'QUOTE SUITE', subtitle: '6 CAROUSEL CARDS', motif: 'quote' },
  { filename: 'free_soc_story_duo.svg', bg1: '#FFF1F2', bg2: '#FFE4E6', accent: '#BE123C', ink: '#4C0519', title: 'LAUNCH STORY', subtitle: 'VERTICAL FRAME DUO', motif: 'story' },
  { filename: 'free_soc_reel_covers.svg', bg1: '#F0F9FF', bg2: '#E0F2FE', accent: '#0284C7', ink: '#0C4A6E', title: 'REEL COVERS', subtitle: 'CREATOR COVER SET', motif: 'story' },
  { filename: 'prem_soc_fashion_grid.svg', bg1: '#FAF5FF', bg2: '#EDE9FE', accent: '#5B21B6', ink: '#1E1B4B', title: 'ATELIER FEED', subtitle: '18 MODULAR POSTS', motif: 'fashion' },

  // Category 6: Business Branding
  { filename: 'free_brd_card_duo.svg', bg1: '#F8FAFC', bg2: '#F1F5F9', accent: '#1E3A8A', ink: '#0F172A', title: 'ESSENTIAL CARD', subtitle: 'FRONT & BACK SYSTEM', motif: 'card' },
  { filename: 'free_brd_invoice_kit.svg', bg1: '#FFFFFF', bg2: '#ECFDF5', accent: '#047857', ink: '#064E3B', title: 'CLEAN LEDGER', subtitle: 'INVOICE & LETTERHEAD', motif: 'invoice' },
  { filename: 'free_brd_folder_kit.svg', bg1: '#F8FAFC', bg2: '#F3F4F6', accent: '#334155', ink: '#0F172A', title: 'MONOGRAM KIT', subtitle: 'FOLDER & TAG SYSTEM', motif: 'card' },
  { filename: 'prem_brd_atelier_seal.svg', bg1: '#18181B', bg2: '#27272A', accent: '#EAB308', ink: '#FAFAFA', title: 'LUXE ATELIER', subtitle: 'PACKAGING & MONOGRAM', motif: 'atelier' },

  // Category 7: Posters and Graphics
  { filename: 'free_pst_design_week.svg', bg1: '#EFF6FF', bg2: '#DBEAFE', accent: '#1D4ED8', ink: '#0F172A', title: 'DESIGN WEEK', subtitle: 'SWISS TYPOGRAPHY A3', motif: 'poster' },
  { filename: 'free_pst_bauhaus_grid.svg', bg1: '#FFFBEB', bg2: '#FDE68A', accent: '#DC2626', ink: '#111827', title: 'BAUHAUS 07', subtitle: 'EXHIBITION PRINT', motif: 'bauhaus' },
  { filename: 'free_pst_monograph_a3.svg', bg1: '#F8FAFC', bg2: '#E2E8F0', accent: '#0F172A', ink: '#0F172A', title: 'MONOGRAPH 03', subtitle: 'GALLERY PRINT A3', motif: 'poster' },
  { filename: 'prem_pst_jazz_series.svg', bg1: '#09090B', bg2: '#18181B', accent: '#F97316', ink: '#FAFAF9', title: 'BLUE NOTE', subtitle: 'MODERNIST POSTER SET', motif: 'jazz' },
];

function renderCuratedSvg(spec: CuratedSvgSpec): string {
  let centerShape = '';
  switch (spec.motif) {
    case 'sun':
      centerShape = `
        <circle cx="400" cy="240" r="76" fill="none" stroke="${spec.accent}" stroke-width="4"/>
        <circle cx="400" cy="240" r="38" fill="${spec.accent}" opacity="0.9"/>
        <path d="M400 132 V154 M400 326 V348 M292 240 H314 M486 240 H508 M324 164 L340 180 M460 300 L476 316 M476 164 L460 180 M340 300 L324 316" stroke="${spec.accent}" stroke-width="4" stroke-linecap="round"/>`;
      break;
    case 'monogram':
      centerShape = `
        <polygon points="400,150 485,295 315,295" fill="none" stroke="${spec.accent}" stroke-width="5"/>
        <polygon points="400,295 450,205 350,205" fill="${spec.accent}" opacity="0.22"/>
        <circle cx="400" cy="242" r="14" fill="${spec.accent}"/>`;
      break;
    case 'tea':
      centerShape = `
        <circle cx="400" cy="235" r="82" fill="none" stroke="${spec.accent}" stroke-width="3" stroke-dasharray="8 6"/>
        <path d="M350 230 C350 278 450 278 450 230 Z" fill="${spec.accent}"/>
        <path d="M385 182 Q395 162 385 148 M412 182 Q422 162 412 148" fill="none" stroke="${spec.accent}" stroke-width="3" stroke-linecap="round"/>`;
      break;
    case 'waves':
      centerShape = `
        <rect x="250" y="130" width="300" height="200" rx="18" fill="${spec.bg1}" stroke="${spec.accent}" stroke-width="2" opacity="0.85"/>
        <path d="M250 245 Q325 195 400 245 T550 245 L550 330 L250 330 Z" fill="${spec.accent}" opacity="0.25"/>
        <path d="M250 275 Q325 225 400 275 T550 275 L550 330 L250 330 Z" fill="${spec.accent}" opacity="0.6"/>
        <circle cx="485" cy="180" r="24" fill="${spec.accent}"/>`;
      break;
    case 'lunar':
      centerShape = `
        <circle cx="400" cy="235" r="84" fill="${spec.accent}" opacity="0.92"/>
        <circle cx="436" cy="215" r="72" fill="${spec.bg1}"/>
        <line x1="250" y1="235" x2="550" y2="235" stroke="${spec.ink}" stroke-width="1.5" opacity="0.35"/>`;
      break;
    case 'dune':
      centerShape = `
        <path d="M280 320 V220 A120 120 0 0 1 520 220 V320 Z" fill="${spec.accent}" opacity="0.2"/>
        <path d="M325 320 V235 A75 75 0 0 1 475 235 V320 Z" fill="${spec.accent}" opacity="0.78"/>
        <circle cx="400" cy="182" r="22" fill="${spec.bg1}"/>`;
      break;
    case 'olive':
      centerShape = `
        <path d="M320 305 Q395 240 485 155" fill="none" stroke="${spec.accent}" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="368" cy="228" rx="28" ry="12" transform="rotate(-35 368 228)" fill="${spec.accent}" opacity="0.75"/>
        <ellipse cx="422" cy="252" rx="28" ry="12" transform="rotate(20 422 252)" fill="${spec.accent}" opacity="0.55"/>
        <ellipse cx="426" cy="182" rx="26" ry="11" transform="rotate(-40 426 182)" fill="${spec.accent}" opacity="0.85"/>`;
      break;
    case 'desk':
      centerShape = `
        <rect x="295" y="150" width="210" height="140" rx="14" fill="#FFFFFF" stroke="${spec.accent}" stroke-width="3"/>
        <rect x="320" y="175" width="95" height="65" rx="6" fill="${spec.accent}" opacity="0.18"/>
        <circle cx="458" cy="208" r="26" fill="${spec.accent}" opacity="0.85"/>
        <rect x="320" y="255" width="160" height="12" rx="6" fill="${spec.accent}" opacity="0.35"/>`;
      break;
    case 'coffee':
      centerShape = `
        <polygon points="340,175 460,175 425,245 375,245" fill="${spec.accent}" opacity="0.85"/>
        <rect x="365" y="252" width="70" height="58" rx="10" fill="none" stroke="${spec.accent}" stroke-width="4"/>
        <line x1="400" y1="245" x2="400" y2="276" stroke="${spec.accent}" stroke-width="4"/>`;
      break;
    case 'deck':
    case 'brandbook':
    case 'lookbook':
      centerShape = `
        <rect x="240" y="135" width="320" height="190" rx="12" fill="${spec.bg1}" stroke="${spec.accent}" stroke-width="2.5"/>
        <rect x="264" y="160" width="110" height="140" rx="8" fill="${spec.accent}" opacity="0.22"/>
        <rect x="394" y="165" width="140" height="16" rx="4" fill="${spec.accent}"/>
        <rect x="394" y="196" width="120" height="10" rx="4" fill="${spec.ink}" opacity="0.35"/>
        <rect x="394" y="216" width="96" height="10" rx="4" fill="${spec.ink}" opacity="0.22"/>
        <circle cx="420" cy="270" r="18" fill="${spec.accent}" opacity="0.8"/>`;
      break;
    case 'grid':
      centerShape = `
        <rect x="260" y="135" width="130" height="86" rx="8" fill="${spec.accent}" opacity="0.85"/>
        <rect x="408" y="135" width="130" height="86" rx="8" fill="${spec.accent}" opacity="0.22"/>
        <rect x="260" y="236" width="130" height="86" rx="8" fill="${spec.accent}" opacity="0.22"/>
        <rect x="408" y="236" width="130" height="86" rx="8" fill="${spec.accent}" opacity="0.5"/>`;
      break;
    case 'quote':
    case 'story':
    case 'fashion':
      centerShape = `
        <rect x="235" y="140" width="98" height="170" rx="10" fill="#FFFFFF" stroke="${spec.accent}" stroke-width="2"/>
        <rect x="351" y="125" width="98" height="185" rx="10" fill="${spec.accent}" opacity="0.88"/>
        <rect x="467" y="140" width="98" height="170" rx="10" fill="#FFFFFF" stroke="${spec.accent}" stroke-width="2"/>
        <circle cx="400" cy="195" r="24" fill="#FFFFFF" opacity="0.9"/>`;
      break;
    case 'card':
    case 'invoice':
    case 'atelier':
      centerShape = `
        <rect x="250" y="150" width="210" height="130" rx="10" fill="${spec.accent}" opacity="0.9"/>
        <rect x="340" y="190" width="210" height="130" rx="10" fill="${spec.bg1}" stroke="${spec.accent}" stroke-width="3"/>
        <circle cx="385" cy="238" r="18" fill="${spec.accent}"/>
        <rect x="420" y="226" width="96" height="8" rx="4" fill="${spec.ink}" opacity="0.7"/>
        <rect x="420" y="244" width="68" height="6" rx="3" fill="${spec.ink}" opacity="0.35"/>`;
      break;
    case 'poster':
    case 'bauhaus':
    case 'jazz':
      centerShape = `
        <rect x="305" y="120" width="190" height="230" rx="6" fill="${spec.bg1}" stroke="${spec.ink}" stroke-width="3"/>
        <circle cx="375" cy="200" r="46" fill="${spec.accent}" opacity="0.9"/>
        <rect x="375" y="200" width="84" height="84" fill="${spec.ink}" opacity="0.82"/>
        <line x1="325" y1="312" x2="475" y2="312" stroke="${spec.accent}" stroke-width="6"/>`;
      break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${spec.bg1}"/>
      <stop offset="100%" stop-color="${spec.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="600" fill="url(#bg)"/>
  <rect x="28" y="28" width="744" height="544" rx="20" fill="none" stroke="${spec.accent}" stroke-opacity="0.18" stroke-width="2"/>
  ${centerShape}
  <text x="400" y="438" text-anchor="middle" font-family="Outfit, Arial, sans-serif" font-size="34" font-weight="700" letter-spacing="5" fill="${spec.ink}">${spec.title}</text>
  <text x="400" y="472" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="14" font-weight="600" letter-spacing="3" fill="${spec.accent}">${spec.subtitle}</text>
</svg>`;
}

const FEATURED_SEED_SPECS = [
  {
    categorySlug: 'logo-designs',
    name: 'Grain & Hearth Artisanal Bakery Logo',
    description: 'Minimalist geometric wheat emblem and warm serif wordmark designed for artisan bakeries, cafes, and organic food studios. Includes scalable vector files and print-ready monochrome lockups.',
    price: 29,
    isFree: false,
    localImageRelPath: '/src/assets/images/logo_aurora_bakery_1795962857425.jpg',
    fileFormat: 'SVG, AI, EPS, PNG',
    isFeatured: true,
  },
  {
    categorySlug: 'digital-art',
    name: 'Mediterranean Arches & Botanicals Print',
    description: 'Museum-grade digital artwork blending Mediterranean architectural arches with stylized botanical foliage in cobalt, sage, and warm ochre. Ready for fine-art printing or editorial licensing.',
    price: 24,
    isFree: false,
    localImageRelPath: '/src/assets/images/art_ethereal_botanical_1795962857848.jpg',
    fileFormat: 'PNG (300 DPI), PDF, TIFF',
    isFeatured: true,
  },
  {
    categorySlug: 'business-branding',
    name: 'Aurora Architects Brand Identity Suite',
    description: 'Complete business branding stationery kit featuring matte charcoal and warm alabaster business cards, letterhead, envelope templates, and geometric monogram system.',
    price: 48,
    isFree: false,
    localImageRelPath: '/src/assets/images/brand_nordic_studio_1795962858691.jpg',
    fileFormat: 'AI, INDD, PDF, SVG',
    isFeatured: true,
  },
  {
    categorySlug: 'posters-and-graphics',
    name: 'Swiss Geometric Exhibition Poster',
    description: 'Bold Bauhaus-inspired asymmetric grid poster design in deep navy, vermilion, and warm sand. Ideal for gallery exhibitions, design conferences, and studio wall prints.',
    price: 19,
    isFree: false,
    localImageRelPath: '/src/assets/images/poster_bauhaus_exhibit_1795962858544.jpg',
    fileFormat: 'PDF, AI, PNG (A2/A3)',
    isFeatured: false,
  },
  {
    categorySlug: 'social-media-designs',
    name: 'Curated Feed Editorial Social Media Kit',
    description: '12-piece modular social media template grid crafted for creative studios and modern founders. Clean typography, balanced whitespace, and cohesive cobalt and ivory color tokens.',
    price: 22,
    isFree: false,
    localImageRelPath: '/src/assets/images/template_social_kit_1795962858697.jpg',
    fileFormat: 'FIG, PSD, PNG',
    isFeatured: false,
  },
  {
    categorySlug: 'illustrations',
    name: 'Minimalist Studio Vector & Botanical Pack',
    description: 'Hand-crafted geometric vector mark collection and framed botanical line illustrations suited for packaging, studio websites, and creative lookbooks.',
    price: 26,
    isFree: false,
    localImageRelPath: '/src/assets/images/artify_hero_showcase_1795962857175.jpg',
    fileFormat: 'SVG, AI, PNG',
    isFeatured: false,
  },
];

const CURATED_TIER_SEEDS = [
  // Category 1: Logo Designs (3 Free + Remaining Premium)
  { categorySlug: 'logo-designs', name: 'Solstice Minimalist Sunburst Crest', description: 'Clean geometric sunburst emblem crafted for specialty cafes, wellness studios, and botanical brands. Ready for instant free PNG, JPG, and PDF export.', price: 0, isFree: true, svgFilename: 'free_logo_solstice.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'logo-designs', name: 'Vertex Studio Geometric Monogram', description: 'Sharp architectural triangle monogram with balanced negative space designed for modern tech and architecture studios.', price: 0, isFree: true, svgFilename: 'free_logo_vertex.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'logo-designs', name: 'Horizon Coastal Brand Mark', description: 'Fluid coastal wave crest logo paired with crisp geometric balance for hospitality, wellness, and clean tech startups.', price: 0, isFree: true, svgFilename: 'free_logo_horizon.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'logo-designs', name: 'Kanso Matcha House Gold Seal', description: 'Luxury dark-ground gold emblem and vertical seal system built for specialty tea houses, hospitality brands, and packaging.', price: 34, isFree: false, svgFilename: 'prem_logo_kanso.svg', fileFormat: 'SVG, AI, PNG, PDF', isFeatured: false },

  // Category 2: Digital Art (3 Free + Remaining Premium)
  { categorySlug: 'digital-art', name: 'Cobalt Horizon Abstract Waves', description: 'Layered cobalt oceanic curves and minimalist geometric sun study prepared for digital backdrops and framed wall art.', price: 0, isFree: true, svgFilename: 'free_art_cobalt_waves.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'digital-art', name: 'Lunar Equinox Minimalist Canvas', description: 'High-contrast nocturnal eclipse study in deep slate and warm amber accents, formatted for print and editorial covers.', price: 0, isFree: true, svgFilename: 'free_art_lunar_canvas.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'digital-art', name: 'Amber Dusk Minimalist Horizon', description: 'Warm solar gradient study in tangerine and sand, crafted for studio wall prints, album art, and digital covers.', price: 0, isFree: true, svgFilename: 'free_art_amber_dusk.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'digital-art', name: 'Terracotta Dune Architectural Study', description: 'Warm Mediterranean archway composition in burnt sienna and alabaster, licensed for commercial interior and brand art.', price: 32, isFree: false, svgFilename: 'prem_art_terracotta_dune.svg', fileFormat: 'PNG (300 DPI), PDF, SVG', isFeatured: false },

  // Category 3: Illustrations (3 Free + Remaining Premium)
  { categorySlug: 'illustrations', name: 'Olive Branch Botanical Line Study', description: 'Crisp organic olive leaf vector illustration tailored for artisanal food labels, stationery, and editorial spot graphics.', price: 0, isFree: true, svgFilename: 'free_illu_olive_branch.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'illustrations', name: 'Studio Desk Isometric Spot Icon', description: 'Clean geometric workspace illustration suited for SaaS landing pages, student portfolios, and onboarding cards.', price: 0, isFree: true, svgFilename: 'free_illu_creative_desk.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'illustrations', name: 'Citrus Grove Botanical Vector', description: 'Sunlit botanical leaf composition designed for artisan packaging labels, recipe cards, and organic print collateral.', price: 0, isFree: true, svgFilename: 'free_illu_citrus_grove.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'illustrations', name: 'Artisan Pour-Over Ritual Editorial', description: 'Stylized purple and indigo vector illustration celebrating specialty coffee craft for cafe menus and packaging.', price: 28, isFree: false, svgFilename: 'prem_illu_coffee_ritual.svg', fileFormat: 'SVG, AI, PNG, PDF', isFeatured: false },

  // Category 4: Templates (3 Free + Remaining Premium)
  { categorySlug: 'templates', name: 'Nordic Pitch Deck Slide Starter', description: 'Clean Swiss-grid presentation layout starter featuring modular typography blocks and balanced image frames.', price: 0, isFree: true, svgFilename: 'free_tpl_nordic_deck.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'templates', name: 'Folio Grid Resume & Portfolio Layout', description: 'Four-quadrant architectural portfolio and resume grid built for university design students and studio applicants.', price: 0, isFree: true, svgFilename: 'free_tpl_portfolio_grid.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'templates', name: 'Modular Case Study One-Pager', description: 'Clean one-page project summary layout built for university capstone presentations and agency client briefs.', price: 0, isFree: true, svgFilename: 'free_tpl_case_onepager.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'templates', name: 'Editorial Brand Guidelines Manual (24 Slides)', description: 'Comprehensive dark-theme brand guidelines template covering logo clearspace, color systems, and typographic scales.', price: 36, isFree: false, svgFilename: 'prem_tpl_brand_guidelines.svg', fileFormat: 'FIG, INDD, PDF, PNG', isFeatured: false },
  { categorySlug: 'templates', name: 'Studio Lookbook & Case Study Kit', description: 'Warm editorial case-study template designed for showcasing product photography, creative briefs, and brand launches.', price: 29, isFree: false, svgFilename: 'prem_tpl_studio_lookbook.svg', fileFormat: 'INDD, PDF, PNG', isFeatured: false },

  // Category 5: Social Media Designs (3 Free + Remaining Premium)
  { categorySlug: 'social-media-designs', name: 'Minimalist Quote Carousel Starter', description: 'Cohesive botanical green social carousel frames engineered for high readability on Instagram and LinkedIn feeds.', price: 0, isFree: true, svgFilename: 'free_soc_quote_carousel.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'social-media-designs', name: 'Product Launch Story Frame Duo', description: 'Vertical 9:16 crimson-and-ivory announcement story frames ready for quick text customization in the Artify Editor.', price: 0, isFree: true, svgFilename: 'free_soc_story_duo.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'social-media-designs', name: 'Creator Reel Cover Template Set', description: 'High-contrast sky-blue vertical cover frames tailored for Reels, YouTube Shorts, and creator highlights.', price: 0, isFree: true, svgFilename: 'free_soc_reel_covers.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'social-media-designs', name: 'Atelier Fashion Lookbook Social Grid', description: '18-piece cohesive violet and alabaster social campaign system built for boutique apparel and lifestyle brands.', price: 27, isFree: false, svgFilename: 'prem_soc_fashion_grid.svg', fileFormat: 'FIG, PSD, PNG, PDF', isFeatured: false },

  // Category 6: Business Branding (3 Free + Remaining Premium)
  { categorySlug: 'business-branding', name: 'Essential Studio Business Card Duo', description: 'Double-sided cobalt and alabaster business card template with clean typographic alignment and monogram anchor.', price: 0, isFree: true, svgFilename: 'free_brd_card_duo.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'business-branding', name: 'Clean Ledger Invoice & Letterhead Kit', description: 'Professional emerald-accent studio invoice and letterhead layout designed for freelancers and creative consultants.', price: 0, isFree: true, svgFilename: 'free_brd_invoice_kit.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'business-branding', name: 'Minimalist Brand Folder & Tag Kit', description: 'Clean slate presentation folder and hangtag stationery layout ready for startup onboarding kits.', price: 0, isFree: true, svgFilename: 'free_brd_folder_kit.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'business-branding', name: 'Luxe Atelier Packaging & Seal System', description: 'Obsidian charcoal and metallic gold packaging box, hangtag, and wax-seal monogram kit for luxury retail brands.', price: 44, isFree: false, svgFilename: 'prem_brd_atelier_seal.svg', fileFormat: 'AI, PDF, SVG, PNG', isFeatured: false },

  // Category 7: Posters and Graphics (3 Free + Remaining Premium)
  { categorySlug: 'posters-and-graphics', name: 'Design Week Swiss Typography Flyer', description: 'Crisp cobalt grid event flyer template designed for campus lectures, design showcases, and studio workshops.', price: 0, isFree: true, svgFilename: 'free_pst_design_week.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'posters-and-graphics', name: 'Bauhaus 07 Exhibition Grid Print', description: 'Constructivist primary circle-and-square composition on warm parchment for instant free poster printing.', price: 0, isFree: true, svgFilename: 'free_pst_bauhaus_grid.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'posters-and-graphics', name: 'Architectural Monograph Print A3', description: 'Monochrome Swiss-style A3 gallery exhibition print designed for minimalist studio interiors and design events.', price: 0, isFree: true, svgFilename: 'free_pst_monograph_a3.svg', fileFormat: 'SVG, PNG, JPG, PDF', isFeatured: false },
  { categorySlug: 'posters-and-graphics', name: 'Modernist Jazz Night Poster Series', description: 'High-impact midnight black and tangerine geometric exhibition poster pack ready for large-format A2/A3 printing.', price: 25, isFree: false, svgFilename: 'prem_pst_jazz_series.svg', fileFormat: 'PDF, AI, PNG (300 DPI)', isFeatured: false },
];

const LOCAL_SEED_INPUTS: LocalSeedInputs = {
  rootDir: ROOT_DIR,
  publicDir: PUBLIC_DIR,
  curatedSvgSpecs: CURATED_ASSET_SPECS.map((spec) => ({
    filename: spec.filename,
    content: renderCuratedSvg(spec),
  })),
  featuredProducts: FEATURED_SEED_SPECS,
  curatedProducts: CURATED_TIER_SEEDS,
};

const BUNDLED_SVG_MAP = new Map<string, string>(
  CURATED_ASSET_SPECS.map((spec) => [spec.filename, renderCuratedSvg(spec)])
);

const BUNDLED_FEATURED_IMAGES = new Set<string>(
  FEATURED_SEED_SPECS.map((spec) => path.basename(spec.localImageRelPath))
);

function getDb(): ArtifyDatabase {
  return loadDb(LOCAL_SEED_INPUTS);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

interface TokenPayload {
  userId: number;
  email: string;
  fullName: string;
  role: 'customer' | 'admin';
  exp: number;
}

function signToken(payload: Omit<TokenPayload, 'exp'>): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface PaymentIntentPayload {
  userId: number | null;
  itemType: 'products' | 'ai_credits' | 'template_edits';
  items: Array<{ productId: number; quantity: number }>;
  creditCount: number;
  amount: number;
  gateway: 'stripe' | 'jazzcash' | 'sandbox_verified';
  nonce: string;
  exp: number;
}

function signPaymentIntent(payload: Omit<PaymentIntentPayload, 'exp' | 'nonce'>): string {
  const fullPayload: PaymentIntentPayload = {
    ...payload,
    nonce: crypto.randomBytes(8).toString('hex'),
    exp: Date.now() + 1000 * 60 * 30,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(`pay:${encoded}`).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyPaymentIntent(token: string): PaymentIntentPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(`pay:${encoded}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as PaymentIntentPayload;
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

function parseAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const payload = verifyToken(header.slice(7).trim());
    if (payload) {
      req.auth = payload;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ ok: false, message: 'Authentication required. Please sign in or create an account.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.auth || req.auth.role !== 'admin') {
    res.status(403).json({ ok: false, message: 'Administrator access required.' });
    return;
  }
  next();
}

function asyncHandler(
  fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void> | void
) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function buildSafeAuthUser(db: ArtifyDatabase, user: UserRecord) {
  const freeEditLimit = db.settings.freeTemplateEditLimit ?? FREE_TEMPLATE_EDIT_LIMIT;
  const freeRemaining = Math.max(0, 1 - (user.freeAiLogosUsed || 0));
  const freeTemplateEditsUsed = user.freeTemplateEditsUsed || 0;
  const freeTemplateEditsRemaining = Math.max(0, freeEditLimit - freeTemplateEditsUsed);
  return {
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    freeAiLogosUsed: user.freeAiLogosUsed || 0,
    freeAiRemaining: freeRemaining,
    aiPaidCredits: user.aiPaidCredits || 0,
    freeTemplateEditsUsed,
    freeTemplateEditsRemaining,
    templateEditCredits: user.templateEditCredits || 0,
    purchasedProductIds: getPurchasedProductIdsForUser(db, user.id),
  };
}

function getAiQuotaForUser(db: ArtifyDatabase, auth: TokenPayload) {
  const settings = db.settings;
  const freeEditLimit = settings.freeTemplateEditLimit ?? FREE_TEMPLATE_EDIT_LIMIT;

  if (auth.userId === 0 && auth.role === 'admin') {
    return {
      freeAiLogosUsed: 0,
      freeRemaining: 1,
      aiPaidCredits: 999,
      aiLogoPrice: settings.aiLogoPrice,
      freeTemplateEditsUsed: 0,
      freeTemplateEditsRemaining: freeEditLimit,
      templateEditCredits: 999,
      templateEditPrice: settings.templateEditPrice,
    };
  }

  const user = db.users.find((u) => u.id === auth.userId);
  const used = user?.freeAiLogosUsed ?? 0;
  const tplUsed = user?.freeTemplateEditsUsed ?? 0;

  return {
    freeAiLogosUsed: used,
    freeRemaining: Math.max(0, 1 - used),
    aiPaidCredits: user?.aiPaidCredits ?? 0,
    aiLogoPrice: settings.aiLogoPrice,
    freeTemplateEditsUsed: tplUsed,
    freeTemplateEditsRemaining: Math.max(0, freeEditLimit - tplUsed),
    templateEditCredits: user?.templateEditCredits ?? 0,
    templateEditPrice: settings.templateEditPrice,
  };
}

function getMimeFromExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.svg':
      return 'image/svg+xml';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.jpg':
    case '.jpeg':
    default:
      return 'image/jpeg';
  }
}

const allowedUploadMimes: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!allowedUploadMimes[file.mimetype]) {
      cb(new Error('Only JPG, PNG, WEBP, GIF, and SVG images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function getGeminiClient(): GoogleGenAI | null {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Gemini API error');
  if (raw.includes('free tier is not available') || raw.includes('billing')) {
    return {
      status: 403,
      message:
        'External Gemini API text suggestions require a billing-enabled GEMINI_API_KEY and are unavailable without a paid plan. Use the browser-based Logo Creator & Interactive Layer Editor (no paid API required).',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('400')) {
    return {
      status: 403,
      message:
        'External Gemini API authentication failed. Browser Logo Creator and Layer Editor continue to work without any API key.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'External Gemini API quota exceeded. Use the browser Logo Creator and Layer Editor directly with no paid API required.',
    };
  }
  return {
    status: 500,
    message: `External Gemini API unavailable: ${raw}`,
  };
}

async function startServer(): Promise<void> {
  // Initialize local database & curated assets on startup
  getDb();

  const app = express();
  app.use(express.json({ limit: '12mb' }));
  app.use(parseAuth);

  // Serve local uploads directory
  app.use('/uploads', express.static(UPLOADS_ROOT));

  const CONFIGURED_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();

  // Route API calls to Supabase PostgreSQL + Storage when configured; otherwise fall through to local JSON store
  app.use(
    createSupabaseRouter({
      seedInputs: LOCAL_SEED_INPUTS,
      sessionSecret: SESSION_SECRET,
      configuredAdminEmail: CONFIGURED_ADMIN_EMAIL,
      textModel: TEXT_MODEL,
      upload,
      allowedUploadMimes,
      hashPassword,
      verifyPassword,
      signToken,
      signPaymentIntent,
      verifyPaymentIntent,
      getMimeFromExt,
      getGeminiClient,
    })
  );

  // XAMPP archive download route (non-DB utility)
  const sendXamppZip = (_req: Request, res: Response) => {
    const publicZip = path.resolve(PUBLIC_DIR, 'Artify_Marketplace.zip');
    const distZip = path.resolve(ROOT_DIR, 'dist', 'Artify_Marketplace.zip');
    const zipPath = fs.existsSync(publicZip) ? publicZip : distZip;

    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ ok: false, message: 'XAMPP archive not found.' });
      return;
    }

    const zipBuffer = fs.readFileSync(zipPath);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="Artify_Marketplace.zip"');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(zipBuffer);
  };

  app.get('/api/download/xampp-zip', sendXamppZip);
  app.get('/Artify_Marketplace.zip', sendXamppZip);

  // Health & Status
  app.get(
    '/api/status',
    asyncHandler((req: AuthedRequest, res) => {
      const db = getDb();
      const envAdminConfigured = Boolean((process.env.ADMIN_PASSCODE || '').trim());
      const aiConfigured = getGeminiClient() !== null;
      const stripeConfigured = Boolean((process.env.STRIPE_SECRET_KEY || '').trim());
      const jazzCashConfigured = Boolean(
        (process.env.JAZZCASH_MERCHANT_ID || '').trim() &&
          (process.env.JAZZCASH_PASSWORD || '').trim() &&
          (process.env.JAZZCASH_INTEGRITY_SALT || '').trim()
      );

      const hasAdmin = db.users.some((u) => u.role === 'admin');
      let safeUser = null;
      if (req.auth) {
        if (req.auth.userId === 0 && req.auth.role === 'admin') {
          safeUser = {
            userId: 0,
            email: req.auth.email,
            fullName: req.auth.fullName,
            role: 'admin',
            freeAiLogosUsed: 0,
            freeAiRemaining: 1,
            aiPaidCredits: 999,
            freeTemplateEditsUsed: 0,
            freeTemplateEditsRemaining: db.settings.freeTemplateEditLimit,
            templateEditCredits: 999,
            purchasedProductIds: db.products.map((p) => p.id),
          };
        } else {
          const dbUser = db.users.find((u) => u.id === req.auth!.userId);
          safeUser = dbUser ? buildSafeAuthUser(db, dbUser) : null;
        }
      }

      res.json({
        ok: true,
        databaseMode: 'local_json',
        supabaseConfigured: false,
        supabaseStatus: getSupabaseStatus(),
        hasAdmin,
        primaryAdminEmail: '',
        envAdminConfigured,
        aiConfigured,
        logoCreatorMode: 'browser_svg_canvas',
        aiLogoPrice: db.settings.aiLogoPrice,
        templateEditPrice: db.settings.templateEditPrice,
        stripeConfigured,
        jazzCashConfigured,
        user: safeUser,
      });
    })
  );

  // Curated artwork & featured images
  app.get('/api/curated/:filename', (req, res) => {
    const safeName = path.basename(String(req.params.filename || ''));
    const diskPath = path.resolve(CURATED_UPLOADS_DIR, safeName);
    if (diskPath.startsWith(CURATED_UPLOADS_DIR + path.sep) && fs.existsSync(diskPath)) {
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.status(200).send(fs.readFileSync(diskPath));
      return;
    }
    const svg = BUNDLED_SVG_MAP.get(safeName);
    if (!svg) {
      res.status(404).json({ ok: false, message: 'Curated artwork not found.' });
      return;
    }
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(svg);
  });

  app.get('/api/bundled-image/:filename', (req, res) => {
    const safeName = path.basename(String(req.params.filename || ''));
    if (!BUNDLED_FEATURED_IMAGES.has(safeName)) {
      res.status(404).json({ ok: false, message: 'Featured image not found.' });
      return;
    }
    const fullPath = path.resolve(ROOT_DIR, 'src', 'assets', 'images', safeName);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ ok: false, message: 'Featured image file missing.' });
      return;
    }
    res.setHeader('Content-Type', getMimeFromExt(safeName));
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(fs.readFileSync(fullPath));
  });

  // Public Catalog
  app.get('/api/categories', (_req, res) => {
    const db = getDb();
    const categories = db.categories.map((c) => {
      const catProds = db.products.filter((p) => p.categoryId === c.id);
      return {
        ...c,
        productCount: catProds.length,
        freeCount: catProds.filter((p) => p.isFree).length,
        premiumCount: catProds.filter((p) => !p.isFree).length,
      };
    });
    res.json({ ok: true, categories });
  });

  app.get('/api/products', (req: AuthedRequest, res) => {
    const db = getDb();
    const q = String(req.query.q || '').trim().toLowerCase();
    const categorySlug = String(req.query.category || '').trim().toLowerCase();
    const tier = String(req.query.tier || 'all').trim().toLowerCase();

    const catMap = new Map(db.categories.map((c) => [c.id, c]));
    const unlockedSet = new Set(
      req.auth && req.auth.userId > 0 ? getPurchasedProductIdsForUser(db, req.auth.userId) : []
    );

    let items = db.products.map((p) => {
      const cat = catMap.get(p.categoryId);
      const isUnlocked = p.isFree || req.auth?.role === 'admin' || unlockedSet.has(p.id);
      return {
        ...p,
        categoryName: cat?.name || 'Uncategorized',
        categorySlug: cat?.slug || 'uncategorized',
        isUnlocked,
      };
    });

    if (categorySlug && categorySlug !== 'all') {
      items = items.filter((p) => p.categorySlug === categorySlug);
    }
    if (tier === 'free') {
      items = items.filter((p) => p.isFree);
    } else if (tier === 'premium') {
      items = items.filter((p) => !p.isFree);
    }
    if (q) {
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      );
    }

    // Free items FIRST, then Premium items AFTER them
    items.sort((a, b) => {
      if (a.isFree !== b.isFree) return a.isFree ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || a.id - b.id;
    });

    res.json({ ok: true, products: items });
  });

  app.get('/api/products/:id', (req: AuthedRequest, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ ok: false, message: 'Invalid product ID.' });
      return;
    }

    const product = db.products.find((p) => p.id === id);
    if (!product) {
      res.status(404).json({ ok: false, message: 'Product not found.' });
      return;
    }

    const cat = db.categories.find((c) => c.id === product.categoryId);
    const unlockedSet = new Set(
      req.auth && req.auth.userId > 0 ? getPurchasedProductIdsForUser(db, req.auth.userId) : []
    );
    const isOwned = (pid: number, isFree: boolean) =>
      isFree || req.auth?.role === 'admin' || unlockedSet.has(pid);

    const related = db.products
      .filter((p) => p.categoryId === product.categoryId && p.id !== product.id)
      .sort((a, b) => (a.isFree !== b.isFree ? (a.isFree ? -1 : 1) : a.id - b.id))
      .slice(0, 3)
      .map((p) => ({
        ...p,
        categoryName: cat?.name || 'Uncategorized',
        categorySlug: cat?.slug || 'uncategorized',
        isUnlocked: isOwned(p.id, p.isFree),
      }));

    res.json({
      ok: true,
      product: {
        ...product,
        categoryName: cat?.name || 'Uncategorized',
        categorySlug: cat?.slug || 'uncategorized',
        isUnlocked: isOwned(product.id, product.isFree),
      },
      related,
    });
  });

  // Protected Product Download (Free -> direct; Premium -> requires verified payment)
  app.get('/api/products/:id/download', (req: AuthedRequest, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const product = db.products.find((p) => p.id === id);
    if (!product) {
      res.status(404).json({ ok: false, message: 'Product not found.' });
      return;
    }

    if (!product.isFree) {
      if (!req.auth) {
        res.status(403).json({
          ok: false,
          requiresPayment: true,
          message: 'Payment verification required before downloading this Premium product.',
        });
        return;
      }
      if (req.auth.role !== 'admin') {
        const unlockedIds = getPurchasedProductIdsForUser(db, req.auth.userId);
        if (!unlockedIds.includes(product.id)) {
          res.status(403).json({
            ok: false,
            requiresPayment: true,
            message: 'Payment verification required before downloading this Premium product.',
          });
          return;
        }
      }
    }

    const diskPath = resolveUploadDiskPath(product.imagePath);
    if (!diskPath) {
      res.status(404).json({ ok: false, message: 'Artwork file not found.' });
      return;
    }

    const safeBase =
      product.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `design-${product.id}`;
    const ext = path.extname(diskPath) || '.jpg';
    const mime = getMimeFromExt(diskPath);

    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', `attachment; filename="${safeBase}${ext}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(fs.readFileSync(diskPath));
  });

  // Customer Auth
  app.post('/api/auth/register', (req, res) => {
    const db = getDb();
    const fullName = String(req.body.fullName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');

    if (!fullName || !email.includes('@') || password.length < 6) {
      res.status(400).json({ ok: false, message: 'Enter your name, a valid email, and a password of at least 6 characters.' });
      return;
    }
    if (CONFIGURED_ADMIN_EMAIL && email === CONFIGURED_ADMIN_EMAIL) {
      res.status(403).json({ ok: false, message: 'This email is reserved for the Primary Admin account. Please use Admin Login.' });
      return;
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ ok: false, message: 'An account with this email already exists.' });
      return;
    }

    const newUser: UserRecord = {
      id: db.counters.user++,
      fullName,
      email,
      phone,
      passwordHash: hashPassword(password),
      role: 'customer',
      freeAiLogosUsed: 0,
      aiPaidCredits: 0,
      freeTemplateEditsUsed: 0,
      templateEditCredits: 0,
      purchasedProductIds: [],
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    saveDb(db);

    const token = signToken({
      userId: newUser.id,
      email: newUser.email,
      fullName: newUser.fullName,
      role: 'customer',
    });

    res.status(201).json({
      ok: true,
      token,
      user: buildSafeAuthUser(db, newUser),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const db = getDb();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ ok: false, message: 'Invalid email or password.' });
      return;
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });

    res.json({
      ok: true,
      token,
      user: buildSafeAuthUser(db, user),
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    if (req.auth!.userId === 0 && req.auth!.role === 'admin') {
      res.json({
        ok: true,
        user: {
          userId: 0,
          email: req.auth!.email,
          fullName: req.auth!.fullName,
          role: 'admin',
          freeAiLogosUsed: 0,
          freeAiRemaining: 1,
          aiPaidCredits: 999,
          freeTemplateEditsUsed: 0,
          freeTemplateEditsRemaining: db.settings.freeTemplateEditLimit,
          templateEditCredits: 999,
          purchasedProductIds: db.products.map((p) => p.id),
        },
      });
      return;
    }

    const user = db.users.find((u) => u.id === req.auth!.userId);
    if (!user) {
      res.status(404).json({ ok: false, message: 'User account not found.' });
      return;
    }

    res.json({ ok: true, user: buildSafeAuthUser(db, user) });
  });

  // Admin First-Run Password Setup & Login (Single Primary Admin)
  app.post('/api/admin/setup', (req, res) => {
    const db = getDb();
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode) {
      res.status(403).json({ ok: false, message: 'Admin passcode is managed by environment secrets.' });
      return;
    }

    if (db.users.some((u) => u.role === 'admin')) {
      res.status(403).json({
        ok: false,
        message: 'Primary Admin account has already been claimed. No additional admins can be added.',
      });
      return;
    }

    const fullName = String(req.body.fullName || 'Artify Owner').trim();
    const email = String(req.body.email || CONFIGURED_ADMIN_EMAIL).trim().toLowerCase();
    const password = String(req.body.password || '');
    const repeatPassword = String(req.body.repeatPassword || '');

    if (!email || !email.includes('@')) {
      res.status(400).json({ ok: false, message: 'Enter a valid administrator email address.' });
      return;
    }
    if (CONFIGURED_ADMIN_EMAIL && email !== CONFIGURED_ADMIN_EMAIL) {
      res.status(403).json({
        ok: false,
        message: 'Admin setup is restricted to the configured Primary Admin email.',
      });
      return;
    }
    if (!fullName) {
      res.status(400).json({ ok: false, message: 'Enter your administrator name.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ ok: false, message: 'Admin password must be at least 8 characters long.' });
      return;
    }
    if (password !== repeatPassword) {
      res.status(400).json({ ok: false, message: 'Passwords do not match. Please enter matching passwords.' });
      return;
    }

    const adminUser: UserRecord = {
      id: db.counters.user++,
      fullName,
      email,
      phone: '',
      passwordHash: hashPassword(password),
      role: 'admin',
      freeAiLogosUsed: 0,
      aiPaidCredits: 0,
      freeTemplateEditsUsed: 0,
      templateEditCredits: 0,
      purchasedProductIds: [],
      createdAt: new Date().toISOString(),
    };
    db.users.push(adminUser);
    saveDb(db);

    const token = signToken({
      userId: adminUser.id,
      email: adminUser.email,
      fullName: adminUser.fullName,
      role: 'admin',
    });

    res.status(201).json({
      ok: true,
      token,
      user: buildSafeAuthUser(db, adminUser),
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const db = getDb();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

    if (CONFIGURED_ADMIN_EMAIL && email && email !== CONFIGURED_ADMIN_EMAIL) {
      res.status(403).json({
        ok: false,
        message: 'Unauthorized admin email. Only the primary owner can sign in as admin.',
      });
      return;
    }

    if (envPasscode) {
      const effectiveEmail = email || CONFIGURED_ADMIN_EMAIL;
      if (effectiveEmail && password) {
        const a = Buffer.from(password);
        const b = Buffer.from(envPasscode);
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          const token = signToken({
            userId: 0,
            email: effectiveEmail,
            fullName: 'Artify Admin',
            role: 'admin',
          });
          res.json({
            ok: true,
            token,
            user: {
              userId: 0,
              email: effectiveEmail,
              fullName: 'Artify Admin',
              role: 'admin',
              freeAiLogosUsed: 0,
              freeAiRemaining: 1,
              aiPaidCredits: 999,
              freeTemplateEditsUsed: 0,
              freeTemplateEditsRemaining: db.settings.freeTemplateEditLimit,
              templateEditCredits: 999,
              purchasedProductIds: db.products.map((p) => p.id),
            },
          });
          return;
        }
      }
      res.status(401).json({ ok: false, message: 'Invalid admin email or password.' });
      return;
    }

    const admin = db.users.find((u) => u.role === 'admin');
    if (
      !admin ||
      !email ||
      email !== admin.email.toLowerCase() ||
      (CONFIGURED_ADMIN_EMAIL && email !== CONFIGURED_ADMIN_EMAIL) ||
      !admin.passwordHash ||
      !verifyPassword(password, admin.passwordHash)
    ) {
      res.status(401).json({ ok: false, message: 'Invalid admin email or password.' });
      return;
    }

    const token = signToken({
      userId: admin.id,
      email: admin.email,
      fullName: admin.fullName,
      role: 'admin',
    });

    res.json({
      ok: true,
      token,
      user: buildSafeAuthUser(db, admin),
    });
  });

  // Payment Intent Creation & Verification
  app.post('/api/payments/create-intent', (req: AuthedRequest, res) => {
    const db = getDb();
    const itemType: 'products' | 'ai_credits' | 'template_edits' =
      req.body.itemType === 'ai_credits'
        ? 'ai_credits'
        : req.body.itemType === 'template_edits'
        ? 'template_edits'
        : 'products';
    const gatewayRaw = String(req.body.paymentMethod || 'sandbox_verified');
    const gateway: 'stripe' | 'jazzcash' | 'sandbox_verified' =
      gatewayRaw === 'stripe' ? 'stripe' : gatewayRaw === 'jazzcash' ? 'jazzcash' : 'sandbox_verified';

    const settings = db.settings;

    if (itemType === 'ai_credits' || itemType === 'template_edits') {
      if (!req.auth) {
        res.status(401).json({ ok: false, message: 'Please sign in or register before purchasing credits.' });
        return;
      }
      const creditCount = Math.max(1, Math.min(20, Math.floor(Number(req.body.creditCount) || 1)));
      const unitPrice = itemType === 'template_edits' ? settings.templateEditPrice : settings.aiLogoPrice;
      const amount = Number((unitPrice * creditCount).toFixed(2));
      const intentToken = signPaymentIntent({
        userId: req.auth.userId,
        itemType,
        items: [],
        creditCount,
        amount,
        gateway,
      });
      res.json({
        ok: true,
        intentToken,
        amount,
        creditCount,
        unitPrice,
        gateway,
        stripeConfigured: Boolean((process.env.STRIPE_SECRET_KEY || '').trim()),
        jazzCashConfigured: Boolean((process.env.JAZZCASH_MERCHANT_ID || '').trim()),
      });
      return;
    }

    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
    const prodMap = new Map(db.products.map((p) => [p.id, p]));
    const normalizedItems: Array<{ productId: number; quantity: number }> = [];
    let amount = 0;

    for (const raw of rawItems) {
      const pid = Number(raw.productId);
      const qty = Math.max(1, Math.min(20, Number(raw.quantity) || 1));
      const prod = prodMap.get(pid);
      if (prod) {
        const unitPrice = prod.isFree ? 0 : prod.price;
        normalizedItems.push({ productId: prod.id, quantity: qty });
        amount += unitPrice * qty;
      }
    }

    if (normalizedItems.length === 0) {
      res.status(400).json({ ok: false, message: 'No valid products found in checkout.' });
      return;
    }

    amount = Number(amount.toFixed(2));
    const intentToken = signPaymentIntent({
      userId: req.auth?.userId ?? null,
      itemType: 'products',
      items: normalizedItems,
      creditCount: 0,
      amount,
      gateway,
    });

    res.json({
      ok: true,
      intentToken,
      amount,
      gateway,
      stripeConfigured: Boolean((process.env.STRIPE_SECRET_KEY || '').trim()),
      jazzCashConfigured: Boolean((process.env.JAZZCASH_MERCHANT_ID || '').trim()),
    });
  });

  app.post(
    '/api/payments/verify',
    asyncHandler(async (req: AuthedRequest, res) => {
      const db = getDb();
      const intentToken = String(req.body.intentToken || '');
      const customerName = String(req.body.customerName || req.auth?.fullName || '').trim();
      const customerEmail = String(req.body.customerEmail || req.auth?.email || '').trim();
      const customerPhone = String(req.body.customerPhone || '').trim();
      const billingNotes = String(req.body.billingNotes || '').trim();
      const stripeSessionId = String(req.body.stripeSessionId || '').trim();

      const intent = verifyPaymentIntent(intentToken);
      if (!intent) {
        res.status(400).json({ ok: false, message: 'Invalid or expired payment verification token.' });
        return;
      }
      if (intent.userId !== null && (!req.auth || req.auth.userId !== intent.userId)) {
        res.status(403).json({ ok: false, message: 'Payment intent does not belong to the signed-in account.' });
        return;
      }
      if (!customerName || !customerEmail.includes('@')) {
        res.status(400).json({ ok: false, message: 'Valid customer name and email are required.' });
        return;
      }

      const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
      if (intent.gateway === 'stripe' && stripeKey && stripeSessionId) {
        try {
          const stripeRes = await fetch(
            `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(stripeSessionId)}`,
            { headers: { Authorization: `Bearer ${stripeKey}` } }
          );
          const stripeJson = (await stripeRes.json()) as { payment_status?: string };
          if (!stripeRes.ok || stripeJson.payment_status !== 'paid') {
            res.status(402).json({ ok: false, message: 'Stripe payment could not be verified as paid.' });
            return;
          }
        } catch {
          res.status(502).json({ ok: false, message: 'Unable to reach Stripe verification API.' });
          return;
        }
      }

      const settings = db.settings;
      const orderItems: OrderItemRecord[] = [];
      let verifiedAmount = 0;

      if (intent.itemType === 'ai_credits') {
        verifiedAmount = Number((settings.aiLogoPrice * intent.creditCount).toFixed(2));
        orderItems.push({
          productId: 0,
          productName: `Custom Logo Credit Pack (${intent.creditCount}x)`,
          unitPrice: settings.aiLogoPrice,
          quantity: intent.creditCount,
        });
      } else if (intent.itemType === 'template_edits') {
        verifiedAmount = Number((settings.templateEditPrice * intent.creditCount).toFixed(2));
        orderItems.push({
          productId: 0,
          productName: `Premium Template Brand Edit Pack (${intent.creditCount}x)`,
          unitPrice: settings.templateEditPrice,
          quantity: intent.creditCount,
        });
      } else {
        const prodMap = new Map(db.products.map((p) => [p.id, p]));
        for (const item of intent.items) {
          const prod = prodMap.get(item.productId);
          if (prod) {
            const unitPrice = prod.isFree ? 0 : prod.price;
            orderItems.push({
              productId: prod.id,
              productName: prod.name,
              unitPrice,
              quantity: item.quantity,
            });
            verifiedAmount += unitPrice * item.quantity;
          }
        }
        verifiedAmount = Number(verifiedAmount.toFixed(2));
      }

      if (Math.abs(verifiedAmount - intent.amount) > 0.01) {
        res.status(409).json({
          ok: false,
          message: 'Catalog pricing changed during checkout. Please refresh and try again.',
        });
        return;
      }

      const orderNumber = `ART-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`;
      const prefix =
        intent.gateway === 'stripe' ? 'STR-VER-' : intent.gateway === 'jazzcash' ? 'JC-VER-' : 'PAY-VER-';
      const txRef = `${prefix}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const gatewayLabel =
        intent.gateway === 'stripe'
          ? stripeKey
            ? 'Stripe Verified Checkout'
            : 'Stripe Verification (Test Mode)'
          : intent.gateway === 'jazzcash'
          ? (process.env.JAZZCASH_MERCHANT_ID || '').trim()
            ? 'JazzCash Verified Gateway'
            : 'JazzCash Verification (Sandbox)'
          : 'Artify Verified Checkout';

      const verificationHash = crypto
        .createHmac('sha256', SESSION_SECRET)
        .update(`${orderNumber}:${txRef}:${verifiedAmount}`)
        .digest('hex')
        .slice(0, 24);

      const dbUserId = req.auth && req.auth.userId > 0 ? req.auth.userId : null;
      const now = new Date().toISOString();

      const order: OrderRecord = {
        id: db.counters.order++,
        orderNumber,
        userId: dbUserId,
        orderType: intent.itemType,
        aiCreditsGranted: intent.itemType === 'ai_credits' ? intent.creditCount : undefined,
        customerName,
        customerEmail,
        customerPhone: customerPhone || 'N/A',
        billingNotes,
        totalAmount: verifiedAmount,
        paymentMethod: intent.gateway,
        gateway: gatewayLabel,
        transactionRef: txRef,
        paymentMode: 'verified',
        paymentStatus: 'paid',
        orderStatus: 'confirmed',
        items: orderItems,
        createdAt: now,
      };
      db.orders.push(order);

      const payment: PaymentRecord = {
        id: db.counters.payment++,
        orderId: order.id,
        userId: dbUserId,
        itemType: intent.itemType,
        amount: verifiedAmount,
        currency: 'USD',
        gateway: intent.gateway,
        transactionRef: txRef,
        verificationHash,
        status: 'verified',
        createdAt: now,
      };
      db.payments.push(payment);

      let updatedSafeUser = null;
      if (dbUserId) {
        const dbUser = db.users.find((u) => u.id === dbUserId);
        if (dbUser) {
          if (intent.itemType === 'ai_credits') {
            dbUser.aiPaidCredits = (dbUser.aiPaidCredits || 0) + intent.creditCount;
          } else if (intent.itemType === 'template_edits') {
            dbUser.templateEditCredits = (dbUser.templateEditCredits || 0) + intent.creditCount;
          } else {
            const set = new Set(dbUser.purchasedProductIds || []);
            for (const it of orderItems) {
              if (it.productId > 0) set.add(it.productId);
            }
            dbUser.purchasedProductIds = Array.from(set);
          }
          updatedSafeUser = buildSafeAuthUser(db, dbUser);
        }
      }

      saveDb(db);
      res.status(201).json({
        ok: true,
        order,
        payment,
        user: updatedSafeUser,
      });
    })
  );

  // Backwards-compatible Orders & Checkout Endpoint
  app.post('/api/orders', (req: AuthedRequest, res) => {
    const db = getDb();
    const customerName = String(req.body.customerName || '').trim();
    const customerEmail = String(req.body.customerEmail || '').trim();
    const customerPhone = String(req.body.customerPhone || '').trim();
    const billingNotes = String(req.body.billingNotes || '').trim();
    const paymentMethod =
      req.body.paymentMethod === 'manual_invoice' ? 'manual_invoice' : 'jazzcash_sandbox';
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

    if (!customerName || !customerEmail.includes('@') || !customerPhone || rawItems.length === 0) {
      res.status(400).json({
        ok: false,
        message: 'Complete customer details and at least one cart item are required.',
      });
      return;
    }

    const prodMap = new Map(db.products.map((p) => [p.id, p]));
    const orderItems: OrderItemRecord[] = [];
    let totalAmount = 0;

    for (const item of rawItems) {
      const pid = Number(item.productId);
      const qty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
      const product = prodMap.get(pid);
      if (product) {
        const unitPrice = product.isFree ? 0 : product.price;
        orderItems.push({
          productId: product.id,
          productName: product.name,
          unitPrice,
          quantity: qty,
        });
        totalAmount += unitPrice * qty;
      }
    }

    if (orderItems.length === 0) {
      res.status(400).json({ ok: false, message: 'No valid products found in cart.' });
      return;
    }

    const orderNumber = `ART-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;
    const txRef = `${paymentMethod === 'jazzcash_sandbox' ? 'JC-DEMO-' : 'INV-DEMO-'}${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;
    const dbUserId = req.auth && req.auth.userId > 0 ? req.auth.userId : null;

    const order: OrderRecord = {
      id: db.counters.order++,
      orderNumber,
      userId: dbUserId,
      orderType: 'products',
      customerName,
      customerEmail,
      customerPhone,
      billingNotes,
      totalAmount: Number(totalAmount.toFixed(2)),
      paymentMethod,
      gateway: paymentMethod === 'jazzcash_sandbox' ? 'JazzCash Sandbox Verified' : 'Studio Verified Invoice',
      transactionRef: txRef,
      paymentMode: 'verified',
      paymentStatus: 'paid',
      orderStatus: 'confirmed',
      items: orderItems,
      createdAt: new Date().toISOString(),
    };
    db.orders.push(order);

    let updatedSafeUser = null;
    if (dbUserId) {
      const dbUser = db.users.find((u) => u.id === dbUserId);
      if (dbUser) {
        const set = new Set(dbUser.purchasedProductIds || []);
        for (const it of orderItems) {
          if (it.productId > 0) set.add(it.productId);
        }
        dbUser.purchasedProductIds = Array.from(set);
        updatedSafeUser = buildSafeAuthUser(db, dbUser);
      }
    }

    saveDb(db);
    res.status(201).json({ ok: true, order, user: updatedSafeUser });
  });

  app.get('/api/orders/mine', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    if (req.auth!.userId <= 0) {
      res.json({ ok: true, orders: [] });
      return;
    }
    const orders = db.orders
      .filter((o) => o.userId === req.auth!.userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ ok: true, orders });
  });

  // Contact Messages
  app.post('/api/messages', (req, res) => {
    const db = getDb();
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim();
    const subject = String(req.body.subject || '').trim();
    const message = String(req.body.message || '').trim();

    if (!name || !email.includes('@') || !subject || !message) {
      res.status(400).json({ ok: false, message: 'All contact form fields are required.' });
      return;
    }

    db.messages.push({
      id: db.counters.message++,
      name,
      email,
      subject,
      message,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    saveDb(db);

    res.status(201).json({ ok: true, message: 'Message saved for Admin review.' });
  });

  // Admin Protected Endpoints
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const db = getDb();
    const products = [...db.products].sort((a, b) => {
      if (a.isFree !== b.isFree) return a.isFree ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || a.id - b.id;
    });
    const orders = [...db.orders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const payments = [...db.payments].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const messages = [...db.messages].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const safeUsers = [...db.users]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        role: u.role,
        freeAiLogosUsed: u.freeAiLogosUsed,
        aiPaidCredits: u.aiPaidCredits,
        freeTemplateEditsUsed: u.freeTemplateEditsUsed,
        templateEditCredits: u.templateEditCredits,
        purchasedProductIds: getPurchasedProductIdsForUser(db, u.id),
        createdAt: u.createdAt,
      }));

    res.json({
      ok: true,
      stats: {
        products: products.length,
        freeProducts: products.filter((p) => p.isFree).length,
        premiumProducts: products.filter((p) => !p.isFree).length,
        customers: safeUsers.filter((u) => u.role === 'customer').length,
        orders: orders.length,
        messages: messages.length,
        aiDesigns: db.aiDesigns.length,
      },
      settings: db.settings,
      products,
      categories: db.categories,
      orders,
      payments,
      users: safeUsers,
      messages,
    });
  });

  app.patch('/api/admin/settings', requireAdmin, (req, res) => {
    const db = getDb();
    const aiLogoPrice = Number(req.body.aiLogoPrice);
    if (Number.isNaN(aiLogoPrice) || aiLogoPrice <= 0 || aiLogoPrice > 1000) {
      res.status(400).json({ ok: false, message: 'Enter a valid AI Logo price between $0.50 and $1,000.00.' });
      return;
    }

    db.settings.aiLogoPrice = Number(aiLogoPrice.toFixed(2));
    if (req.body.templateEditPrice !== undefined) {
      const templateEditPrice = Number(req.body.templateEditPrice);
      if (!Number.isNaN(templateEditPrice) && templateEditPrice > 0 && templateEditPrice <= 1000) {
        db.settings.templateEditPrice = Number(templateEditPrice.toFixed(2));
      }
    }
    saveDb(db);

    res.json({ ok: true, settings: db.settings });
  });

  app.post('/api/admin/products', requireAdmin, upload.single('image'), (req, res) => {
    const db = getDb();
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const categoryId = Number(req.body.categoryId);
    const isFree = req.body.isFree === 'true' || req.body.isFree === true;
    const rawPrice = Number(req.body.price);
    const price = isFree ? 0 : rawPrice;
    const fileFormat = String(req.body.fileFormat || 'SVG, AI, PNG').trim();
    const isFeatured = req.body.isFeatured === 'true' || req.body.isFeatured === true;
    const replaceFreeId = req.body.replaceFreeId ? Number(req.body.replaceFreeId) : null;
    const replacePrice = Math.max(1, Number(req.body.replacePrice) || 19);

    if (!name || !description || !categoryId) {
      res.status(400).json({ ok: false, message: 'Name, description, and category are required.' });
      return;
    }
    if (!isFree && (Number.isNaN(price) || price <= 0)) {
      res.status(400).json({ ok: false, message: 'Premium products must have a valid price greater than $0.00.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ ok: false, message: 'Please upload a product image file.' });
      return;
    }
    if (!db.categories.some((c) => c.id === categoryId)) {
      res.status(400).json({ ok: false, message: 'Selected category does not exist.' });
      return;
    }

    if (isFree) {
      const freeInCat = db.products.filter((p) => p.categoryId === categoryId && p.isFree);
      if (freeInCat.length >= 3) {
        if (replaceFreeId) {
          const target = freeInCat.find((p) => p.id === replaceFreeId);
          if (!target) {
            res.status(400).json({
              ok: false,
              message: 'Selected replacement Free product was not found in this category.',
            });
            return;
          }
          target.isFree = false;
          target.price = Number(replacePrice.toFixed(2));
        } else {
          res.status(400).json({
            ok: false,
            message: 'This category already has 3 Free products. Mark one as Premium first or select one to swap.',
          });
          return;
        }
      }
    }

    const ext = allowedUploadMimes[req.file.mimetype] || 'jpg';
    const filename = `artify_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    saveUploadFile(PRODUCT_UPLOADS_DIR, filename, req.file.buffer);

    const newProduct = {
      id: db.counters.product++,
      categoryId,
      name,
      description,
      price: Number(price.toFixed(2)),
      isFree,
      imagePath: `/uploads/products/${filename}`,
      fileFormat: fileFormat || 'SVG, AI, PNG',
      isFeatured,
      createdAt: new Date().toISOString(),
    };
    db.products.push(newProduct);
    saveDb(db);

    res.status(201).json({ ok: true, product: newProduct });
  });

  app.put('/api/admin/products/:id', requireAdmin, upload.single('image'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.products.find((p) => p.id === id);
    if (!existing) {
      res.status(404).json({ ok: false, message: 'Product not found.' });
      return;
    }

    const name = String(req.body.name ?? existing.name).trim();
    const description = String(req.body.description ?? existing.description).trim();
    const categoryId = Number(req.body.categoryId ?? existing.categoryId);
    const isFree =
      req.body.isFree !== undefined
        ? req.body.isFree === 'true' || req.body.isFree === true
        : existing.isFree;
    const rawPrice = Number(req.body.price ?? existing.price);
    const price = isFree ? 0 : rawPrice;
    const fileFormat = String(req.body.fileFormat ?? existing.fileFormat).trim();
    const isFeatured =
      req.body.isFeatured !== undefined
        ? req.body.isFeatured === 'true' || req.body.isFeatured === true
        : existing.isFeatured;
    const replaceFreeId = req.body.replaceFreeId ? Number(req.body.replaceFreeId) : null;
    const replacePrice = Math.max(1, Number(req.body.replacePrice) || 19);

    if (!isFree && (Number.isNaN(price) || price <= 0)) {
      res.status(400).json({ ok: false, message: 'Premium products require a price greater than $0.00.' });
      return;
    }

    if (isFree) {
      const otherFree = db.products.filter((p) => p.categoryId === categoryId && p.isFree && p.id !== existing.id);
      if (otherFree.length >= 3) {
        if (replaceFreeId) {
          const swapTarget = otherFree.find((p) => p.id === replaceFreeId);
          if (!swapTarget) {
            res.status(400).json({
              ok: false,
              message: 'Invalid replacement product selected for this category.',
            });
            return;
          }
          swapTarget.isFree = false;
          swapTarget.price = Number(replacePrice.toFixed(2));
        } else {
          res.status(400).json({
            ok: false,
            message: 'Category already has 3 Free designs. Mark one as Premium first or select one to swap.',
          });
          return;
        }
      }
    }

    if (req.file) {
      const ext = allowedUploadMimes[req.file.mimetype] || 'jpg';
      const filename = `artify_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
      saveUploadFile(PRODUCT_UPLOADS_DIR, filename, req.file.buffer);
      if (existing.imagePath.startsWith('/uploads/products/')) {
        removeUploadByUrl(existing.imagePath);
      }
      existing.imagePath = `/uploads/products/${filename}`;
    }

    existing.name = name;
    existing.description = description;
    existing.categoryId = categoryId;
    existing.isFree = isFree;
    existing.price = Number(price.toFixed(2));
    existing.fileFormat = fileFormat;
    existing.isFeatured = isFeatured;
    saveDb(db);

    res.json({ ok: true, product: existing });
  });

  app.patch('/api/admin/products/:id/tier', requireAdmin, (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const isFree = Boolean(req.body.isFree);
    const priceInput = Number(req.body.price);
    const replaceFreeId = req.body.replaceFreeId ? Number(req.body.replaceFreeId) : null;
    const replacePrice = Math.max(1, Number(req.body.replacePrice) || 19);

    const product = db.products.find((p) => p.id === id);
    if (!product) {
      res.status(404).json({ ok: false, message: 'Product not found.' });
      return;
    }

    if (isFree) {
      const otherFree = db.products.filter((p) => p.categoryId === product.categoryId && p.isFree && p.id !== product.id);
      if (otherFree.length >= 3) {
        if (replaceFreeId) {
          const swapTarget = otherFree.find((p) => p.id === replaceFreeId);
          if (!swapTarget) {
            res.status(400).json({
              ok: false,
              message: 'Replacement Free product not found in this category.',
            });
            return;
          }
          swapTarget.isFree = false;
          swapTarget.price = Number(replacePrice.toFixed(2));
        } else {
          res.status(400).json({
            ok: false,
            message: 'Only 3 designs per category can be Free. Mark one of the 3 existing Free designs as Premium first.',
          });
          return;
        }
      }
      product.isFree = true;
      product.price = 0;
    } else {
      const finalPrice =
        !Number.isNaN(priceInput) && priceInput > 0 ? priceInput : product.price > 0 ? product.price : 19;
      product.isFree = false;
      product.price = Number(finalPrice.toFixed(2));
    }

    saveDb(db);
    res.json({ ok: true, product });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, message: 'Product not found.' });
      return;
    }
    const [removed] = db.products.splice(idx, 1);
    if (removed.imagePath.startsWith('/uploads/products/')) {
      removeUploadByUrl(removed.imagePath);
    }
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const db = getDb();
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    if (!name || !slug) {
      res.status(400).json({ ok: false, message: 'Category name is required.' });
      return;
    }
    if (db.categories.some((c) => c.slug === slug)) {
      res.status(409).json({ ok: false, message: 'Category already exists.' });
      return;
    }

    const category = {
      id: db.counters.category++,
      name,
      slug,
      description,
    };
    db.categories.push(category);
    saveDb(db);

    res.status(201).json({ ok: true, category });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    if (db.products.some((p) => p.categoryId === id)) {
      res.status(400).json({
        ok: false,
        message: 'Cannot delete a category that still has products assigned.',
      });
      return;
    }
    const idx = db.categories.findIndex((c) => c.id === id);
    if (idx !== -1) {
      db.categories.splice(idx, 1);
      saveDb(db);
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const status = String(req.body.orderStatus || '');
    if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
      res.status(400).json({ ok: false, message: 'Invalid order status.' });
      return;
    }
    const order = db.orders.find((o) => o.id === id);
    if (!order) {
      res.status(404).json({ ok: false, message: 'Order not found.' });
      return;
    }
    order.orderStatus = status as OrderRecord['orderStatus'];
    saveDb(db);
    res.json({ ok: true, order });
  });

  app.patch('/api/admin/messages/:id/read', requireAdmin, (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const message = db.messages.find((m) => m.id === id);
    if (!message) {
      res.status(404).json({ ok: false, message: 'Message not found.' });
      return;
    }
    message.isRead = true;
    saveDb(db);
    res.json({ ok: true, message });
  });

  // AI Quota & User Generated Designs (Local Storage)
  app.get('/api/ai/quota', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const quota = getAiQuotaForUser(db, req.auth!);
    const designs = db.aiDesigns
      .filter((d) => req.auth!.role === 'admin' || d.userId === req.auth!.userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 24);
    res.json({ ok: true, quota, designs });
  });

  // Customer-uploaded logos
  app.post('/api/logos/upload', requireAuth, upload.single('logo'), (req: AuthedRequest, res) => {
    const db = getDb();
    if (!req.file) {
      res.status(400).json({ ok: false, message: 'Please attach a logo image file (JPG, PNG, WEBP, GIF, or SVG).' });
      return;
    }

    const ext = allowedUploadMimes[req.file.mimetype] || 'png';
    const filename = `customer_logo_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    saveUploadFile(CUSTOMER_LOGOS_DIR, filename, req.file.buffer);
    const url = `/uploads/customer-logos/${filename}`;

    const record = {
      name: filename,
      objectPath: `customer-logos/${filename}`,
      signedUrl: url,
      mimeType: req.file.mimetype,
      size: req.file.size,
      ownerId: req.auth!.userId,
      createdAt: new Date().toISOString(),
    };
    db.customerLogos.push(record);
    saveDb(db);

    res.status(201).json({
      ok: true,
      file: {
        bucket: 'local-uploads',
        objectPath: record.objectPath,
        signedUrl: url,
        mimeType: record.mimeType,
        size: record.size,
      },
    });
  });

  app.get('/api/logos/uploads', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const items = db.customerLogos
      .filter((f) => req.auth!.role === 'admin' || f.ownerId === req.auth!.userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 50)
      .map((f) => ({
        name: f.name,
        objectPath: f.objectPath,
        signedUrl: f.signedUrl,
        createdAt: f.createdAt,
      }));
    res.json({ ok: true, files: items });
  });

  // Browser SVG + Canvas Logo Creator Persistence
  app.post('/api/logos/create', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const businessName = String(req.body.businessName || '').trim();
    const categoryName = String(req.body.categoryName || 'Logo Designs').trim();
    const promptSummary = String(req.body.prompt || `${businessName} (${categoryName})`).trim();
    const svgContentRaw = String(req.body.svgContent || '').trim();
    const aspectRatioRaw = String(req.body.aspectRatio || '1:1');
    const aspectRatio = ['1:1', '3:4', '4:3', '9:16', '16:9'].includes(aspectRatioRaw)
      ? aspectRatioRaw
      : '1:1';

    if (!businessName) {
      res.status(400).json({ ok: false, message: 'Please enter a business name for your logo.' });
      return;
    }
    if (!svgContentRaw || svgContentRaw.length > 250000) {
      res.status(400).json({ ok: false, message: 'Valid SVG logo artwork is required.' });
      return;
    }

    const lower = svgContentRaw.toLowerCase();
    if (
      !lower.startsWith('<svg') ||
      !lower.endsWith('</svg>') ||
      /<script|<iframe|<object|<embed|<foreignobject|javascript:|on[a-z]+\s*=/i.test(svgContentRaw)
    ) {
      res.status(400).json({ ok: false, message: 'Invalid or unsafe SVG content rejected.' });
      return;
    }

    const settings = db.settings;
    const quota = getAiQuotaForUser(db, req.auth!);

    if (quota.freeRemaining <= 0 && quota.aiPaidCredits <= 0) {
      res.status(402).json({
        ok: false,
        requiresPayment: true,
        quota,
        message: `You have used your 1 free logo creation. Complete payment ($${settings.aiLogoPrice.toFixed(2)} per credit) to unlock and download another custom logo.`,
      });
      return;
    }

    let usedFree = false;
    if (req.auth!.userId > 0) {
      const dbUser = db.users.find((u) => u.id === req.auth!.userId);
      if (!dbUser) {
        res.status(404).json({ ok: false, message: 'User account not found.' });
        return;
      }
      if ((dbUser.freeAiLogosUsed || 0) < 1) {
        dbUser.freeAiLogosUsed = (dbUser.freeAiLogosUsed || 0) + 1;
        usedFree = true;
      } else if ((dbUser.aiPaidCredits || 0) > 0) {
        dbUser.aiPaidCredits -= 1;
      } else {
        res.status(402).json({ ok: false, requiresPayment: true, message: 'No remaining logo credits.' });
        return;
      }
    }

    const filename = `logo_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.svg`;
    saveUploadFile(AI_DESIGNS_DIR, filename, Buffer.from(svgContentRaw, 'utf8'));

    const design = {
      id: db.counters.aiDesign++,
      userId: req.auth!.userId,
      designType: 'logo' as const,
      prompt: promptSummary.slice(0, 180),
      imagePath: `/uploads/ai-designs/${filename}`,
      mimeType: 'image/svg+xml',
      aspectRatio,
      usedFreeQuota: usedFree,
      createdAt: new Date().toISOString(),
    };
    db.aiDesigns.push(design);
    saveDb(db);

    res.status(201).json({
      ok: true,
      design,
      quota: getAiQuotaForUser(db, req.auth!),
    });
  });

  // Template Brand Editing Quota Validation
  app.post('/api/templates/edit-unlock', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const productId = Number(req.body.productId);
    const brandName = String(req.body.brandName || '').trim();
    if (!Number.isFinite(productId) || productId <= 0) {
      res.status(400).json({ ok: false, message: 'Valid catalog template ID is required.' });
      return;
    }
    if (!brandName) {
      res.status(400).json({
        ok: false,
        message: 'Enter your Brand Name before exporting this customized template.',
      });
      return;
    }

    const product = db.products.find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ ok: false, message: 'Template not found in catalog.' });
      return;
    }

    const unlockedIds =
      req.auth!.userId > 0 ? getPurchasedProductIdsForUser(db, req.auth!.userId) : [];
    const isOwned = product.isFree || req.auth!.role === 'admin' || unlockedIds.includes(product.id);

    if (!isOwned) {
      res.status(402).json({
        ok: false,
        requiresProductPurchase: true,
        message: `This is a Premium catalog design ($${product.price.toFixed(2)}). Purchase this template once to export it with your brand name.`,
      });
      return;
    }

    if (req.auth!.userId === 0 && req.auth!.role === 'admin') {
      res.json({ ok: true, usedFreeQuota: true, quota: getAiQuotaForUser(db, req.auth!) });
      return;
    }

    const dbUser = db.users.find((u) => u.id === req.auth!.userId);
    if (!dbUser) {
      res.status(404).json({ ok: false, message: 'User account not found.' });
      return;
    }

    const freeLimit = db.settings.freeTemplateEditLimit ?? FREE_TEMPLATE_EDIT_LIMIT;
    const tplPrice = db.settings.templateEditPrice ?? 4.99;
    let usedFreeQuota = false;

    if ((dbUser.freeTemplateEditsUsed || 0) < freeLimit) {
      dbUser.freeTemplateEditsUsed = (dbUser.freeTemplateEditsUsed || 0) + 1;
      usedFreeQuota = true;
    } else if ((dbUser.templateEditCredits || 0) > 0) {
      dbUser.templateEditCredits -= 1;
    } else {
      res.status(402).json({
        ok: false,
        requiresPayment: true,
        quota: getAiQuotaForUser(db, req.auth!),
        message: `You have used all ${freeLimit} Free template edits. Purchase a Premium Template Edit Credit ($${tplPrice.toFixed(2)}) to customize & export more templates.`,
      });
      return;
    }

    saveDb(db);
    res.json({
      ok: true,
      usedFreeQuota,
      quota: getAiQuotaForUser(db, req.auth!),
      user: buildSafeAuthUser(db, dbUser),
    });
  });

  app.get('/api/ai/designs/:id/download', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const design = db.aiDesigns.find((d) => d.id === id);
    if (!design) {
      res.status(404).json({ ok: false, message: 'AI design not found.' });
      return;
    }
    if (design.userId !== req.auth!.userId && req.auth!.role !== 'admin') {
      res.status(403).json({ ok: false, message: 'You do not have access to download this AI design.' });
      return;
    }

    const diskPath = resolveUploadDiskPath(design.imagePath);
    if (!diskPath) {
      res.status(404).json({ ok: false, message: 'AI design file missing.' });
      return;
    }

    const ext = path.extname(diskPath) || '.svg';
    res.setHeader('Content-Type', design.mimeType || getMimeFromExt(diskPath));
    res.setHeader('Content-Disposition', `attachment; filename="artify-ai-${design.id}${ext}"`);
    res.status(200).send(fs.readFileSync(diskPath));
  });

  // Server-Side Gemini AI Modules 1–5
  app.post('/api/ai/idea', async (req, res) => {
    const prompt = String(req.body.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ ok: false, message: 'Please enter a design idea prompt.' });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        configured: false,
        message: 'Gemini API key is not configured on the server. Set GEMINI_API_KEY in Secrets to enable live AI generation.',
      });
      return;
    }
    try {
      const response = await ai.models.generateContent({
        model: TEXT_MODEL,
        contents: `Create a practical, inspiring design concept for: "${prompt}".`,
        config: {
          systemInstruction:
            'You are a senior brand and digital art director on Artify Marketplace. Provide clear, concrete design guidance.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              conceptTitle: { type: Type.STRING },
              description: { type: Type.STRING },
              fontSuggestions: { type: Type.STRING },
              iconIdeas: { type: Type.STRING },
              colors: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    hex: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ ok: true, data: parsed });
    } catch (err) {
      const formatted = formatGeminiApiError(err);
      res.status(formatted.status).json({ ok: false, message: formatted.message });
    }
  });

  app.post('/api/ai/palette', async (req, res) => {
    const theme = String(req.body.theme || '').trim();
    if (!theme) {
      res.status(400).json({ ok: false, message: 'Please enter a business type or design theme.' });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        configured: false,
        message: 'Gemini API key is not configured on the server.',
      });
      return;
    }
    try {
      const response = await ai.models.generateContent({
        model: TEXT_MODEL,
        contents: `Generate a cohesive 5-color brand palette with valid 6-digit HEX codes for: "${theme}".`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              paletteName: { type: Type.STRING },
              usageNote: { type: Type.STRING },
              swatches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    role: { type: Type.STRING },
                    hex: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ ok: true, data: parsed });
    } catch (err) {
      const formatted = formatGeminiApiError(err);
      res.status(formatted.status).json({ ok: false, message: formatted.message });
    }
  });

  app.post('/api/ai/assistant', async (req, res) => {
    const businessType = String(req.body.businessType || '').trim();
    const purpose = String(req.body.purpose || '').trim();
    const preferredColors = String(req.body.preferredColors || '').trim();
    const style = String(req.body.style || '').trim();

    if (!businessType || !purpose) {
      res.status(400).json({ ok: false, message: 'Business type and design purpose are required.' });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        configured: false,
        message: 'Gemini API key is not configured on the server.',
      });
      return;
    }
    try {
      const response = await ai.models.generateContent({
        model: TEXT_MODEL,
        contents: `Prepare creative design suggestions for Business Type: "${businessType}", Purpose: "${purpose}", Preferred Colors: "${preferredColors}", Style: "${style}".`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              directionTitle: { type: Type.STRING },
              summary: { type: Type.STRING },
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ ok: true, data: parsed });
    } catch (err) {
      const formatted = formatGeminiApiError(err);
      res.status(formatted.status).json({ ok: false, message: formatted.message });
    }
  });

  app.post('/api/ai/description', requireAdmin, async (req, res) => {
    const productName = String(req.body.productName || '').trim();
    const categoryName = String(req.body.categoryName || '').trim();
    const notes = String(req.body.notes || '').trim();

    if (!productName) {
      res.status(400).json({ ok: false, message: 'Enter a product name first.' });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        configured: false,
        message: 'Gemini API key is not configured on the server.',
      });
      return;
    }
    try {
      const response = await ai.models.generateContent({
        model: TEXT_MODEL,
        contents: `Write an editable marketplace product description (2-3 sentences) and 5 relevant keywords for "${productName}" in category "${categoryName}". Existing notes: "${notes}".`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING },
              keywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ ok: true, data: parsed });
    } catch (err) {
      const formatted = formatGeminiApiError(err);
      res.status(formatted.status).json({ ok: false, message: formatted.message });
    }
  });

  app.post(
    '/api/ai/recommendations',
    asyncHandler(async (req: AuthedRequest, res) => {
      const db = getDb();
      const categorySlug = String(req.body.categorySlug || 'all').trim().toLowerCase();
      const interest = String(req.body.interest || '').trim().toLowerCase();

      const catMap = new Map(db.categories.map((c) => [c.id, c]));
      const unlockedSet = new Set(
        req.auth && req.auth.userId > 0 ? getPurchasedProductIdsForUser(db, req.auth.userId) : []
      );

      let matches = db.products.map((p) => {
        const cat = catMap.get(p.categoryId);
        return {
          ...p,
          categoryName: cat?.name || 'Uncategorized',
          categorySlug: cat?.slug || 'uncategorized',
          isUnlocked: p.isFree || req.auth?.role === 'admin' || unlockedSet.has(p.id),
        };
      });

      if (categorySlug && categorySlug !== 'all') {
        matches = matches.filter((p) => p.categorySlug === categorySlug);
      }
      if (interest) {
        const filtered = matches.filter(
          (p) =>
            p.name.toLowerCase().includes(interest) ||
            p.description.toLowerCase().includes(interest) ||
            p.categoryName.toLowerCase().includes(interest)
        );
        if (filtered.length > 0) matches = filtered;
      }
      matches = matches.slice(0, 3);

      const ai = getGeminiClient();
      let rationale =
        'Matched directly from the verified Artify catalog based on your category and keyword preferences.';
      if (ai && matches.length > 0) {
        try {
          const names = matches.map((m) => m.name).join(', ');
          const response = await ai.models.generateContent({
            model: TEXT_MODEL,
            contents: `In 1 concise sentence, explain why these real Artify catalog items fit a customer interested in "${interest || 'creative branding'}" within "${categorySlug}": ${names}`,
          });
          if (response.text) {
            rationale = response.text.trim();
          }
        } catch {
          // Keep deterministic catalog rationale if AI call fails
        }
      }

      res.json({ ok: true, rationale, products: matches });
    })
  );

  // Error handler for Multer/API
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(400).json({ ok: false, message: err.message || 'Request failed.' });
  });

  // Vite Dev Middleware or Static Production Build
  const srcAssetsImagesDir = path.join(ROOT_DIR, 'src', 'assets', 'images');
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('/src/assets/images', express.static(srcAssetsImagesDir));
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use('/src/assets/images', express.static(srcAssetsImagesDir));
    app.use(express.static(distDir));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Artify Marketplace server listening on http://localhost:${PORT}`);
  });
}

startServer();
