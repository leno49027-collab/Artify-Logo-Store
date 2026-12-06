export type LogoCategoryId =
  | 'logo-designs'
  | 'bakery-cafe'
  | 'tech-saas'
  | 'fashion-boutique'
  | 'architecture-studio'
  | 'botanical-wellness'
  | 'creative-agency'
  | 'education-campus';

export type LogoLayoutId =
  | 'stacked-center'
  | 'horizontal-left'
  | 'badge-emblem'
  | 'split-monogram'
  | 'minimal-wordmark'
  | 'banner-crest';

export type LogoShapeId =
  | 'none'
  | 'circle'
  | 'ring'
  | 'rounded-square'
  | 'hexagon'
  | 'diamond'
  | 'shield'
  | 'double-frame';

export type LogoIconId =
  | 'monogram'
  | 'sunburst'
  | 'mountain'
  | 'leaf'
  | 'crown'
  | 'compass'
  | 'prism'
  | 'coffee'
  | 'sparkles'
  | 'waves'
  | 'arch'
  | 'bolt'
  | 'gem'
  | 'book';

export type LogoBackgroundMode = 'solid' | 'gradient' | 'transparent';

export interface LogoPalette {
  id: string;
  name: string;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  taglineColor: string;
  bgMode: LogoBackgroundMode;
  bgColor1: string;
  bgColor2: string;
}

export interface LogoConfig {
  businessName: string;
  tagline: string;
  category: LogoCategoryId;
  layout: LogoLayoutId;
  shape: LogoShapeId;
  icon: LogoIconId;
  fontFamily: string;
  fontWeight: '500' | '600' | '700' | '800';
  fontSize: number;
  letterSpacing: number;
  uppercase: boolean;
  iconScale: number;
  shapeStrokeWidth: number;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  taglineColor: string;
  bgMode: LogoBackgroundMode;
  bgColor1: string;
  bgColor2: string;
}

export interface LogoVariation {
  id: string;
  label: string;
  description: string;
  config: LogoConfig;
  svg: string;
}

export interface CategoryPreset {
  id: LogoCategoryId;
  label: string;
  defaultTagline: string;
  icon: LogoIconId;
  layout: LogoLayoutId;
  shape: LogoShapeId;
  fontFamily: string;
  paletteId: string;
}

export const LOGO_FONTS: string[] = [
  'Outfit',
  'Plus Jakarta Sans',
  'Playfair Display',
  'Montserrat',
  'Space Grotesk',
  'JetBrains Mono',
  'Georgia',
];

export const LOGO_PALETTES: LogoPalette[] = [
  {
    id: 'cobalt-alabaster',
    name: 'Cobalt & Alabaster',
    primaryColor: '#1D4ED8',
    accentColor: '#0F172A',
    textColor: '#0F172A',
    taglineColor: '#475569',
    bgMode: 'solid',
    bgColor1: '#FFFFFF',
    bgColor2: '#EFF6FF',
  },
  {
    id: 'midnight-gold',
    name: 'Midnight & Gold',
    primaryColor: '#D4AF37',
    accentColor: '#FDE68A',
    textColor: '#FFFFFF',
    taglineColor: '#CBD5E1',
    bgMode: 'gradient',
    bgColor1: '#090D16',
    bgColor2: '#1E293B',
  },
  {
    id: 'botanical-sage',
    name: 'Botanical Sage',
    primaryColor: '#047857',
    accentColor: '#A7F3D0',
    textColor: '#064E3B',
    taglineColor: '#3F6212',
    bgMode: 'gradient',
    bgColor1: '#F0FDF4',
    bgColor2: '#ECFDF5',
  },
  {
    id: 'warm-terracotta',
    name: 'Artisan Terracotta',
    primaryColor: '#B45309',
    accentColor: '#F59E0B',
    textColor: '#451A03',
    taglineColor: '#78350F',
    bgMode: 'solid',
    bgColor1: '#FFFBEB',
    bgColor2: '#FEF3C7',
  },
  {
    id: 'obsidian-tangerine',
    name: 'Obsidian & Coral',
    primaryColor: '#F97316',
    accentColor: '#FB923C',
    textColor: '#F8FAFC',
    taglineColor: '#94A3B8',
    bgMode: 'solid',
    bgColor1: '#0F172A',
    bgColor2: '#1E293B',
  },
  {
    id: 'royal-indigo',
    name: 'Royal Indigo',
    primaryColor: '#4F46E5',
    accentColor: '#06B6D4',
    textColor: '#1E1B4B',
    taglineColor: '#4338CA',
    bgMode: 'gradient',
    bgColor1: '#FFFFFF',
    bgColor2: '#EEF2FF',
  },
  {
    id: 'crimson-editorial',
    name: 'Crimson Editorial',
    primaryColor: '#BE123C',
    accentColor: '#FDA4AF',
    textColor: '#18181B',
    taglineColor: '#52525B',
    bgMode: 'solid',
    bgColor1: '#FFF1F2',
    bgColor2: '#FFE4E6',
  },
  {
    id: 'monochrome-swiss',
    name: 'Swiss Monochrome',
    primaryColor: '#111827',
    accentColor: '#6B7280',
    textColor: '#111827',
    taglineColor: '#4B5563',
    bgMode: 'solid',
    bgColor1: '#F8FAFC',
    bgColor2: '#E2E8F0',
  },
];

export const CATEGORY_PRESETS: CategoryPreset[] = [
  {
    id: 'logo-designs',
    label: 'Brand & Logo Identity',
    defaultTagline: 'DESIGN STUDIO',
    icon: 'prism',
    layout: 'stacked-center',
    shape: 'hexagon',
    fontFamily: 'Outfit',
    paletteId: 'cobalt-alabaster',
  },
  {
    id: 'bakery-cafe',
    label: 'Bakery, Cafe & Culinary',
    defaultTagline: 'ARTISAN ROASTERY & BAKEHOUSE',
    icon: 'coffee',
    layout: 'badge-emblem',
    shape: 'circle',
    fontFamily: 'Playfair Display',
    paletteId: 'warm-terracotta',
  },
  {
    id: 'tech-saas',
    label: 'Tech, Software & SaaS',
    defaultTagline: 'NEXT-GEN SYSTEMS',
    icon: 'bolt',
    layout: 'horizontal-left',
    shape: 'rounded-square',
    fontFamily: 'Space Grotesk',
    paletteId: 'royal-indigo',
  },
  {
    id: 'fashion-boutique',
    label: 'Fashion & Luxury Boutique',
    defaultTagline: 'ATELIER & COUTURE',
    icon: 'crown',
    layout: 'banner-crest',
    shape: 'diamond',
    fontFamily: 'Playfair Display',
    paletteId: 'midnight-gold',
  },
  {
    id: 'architecture-studio',
    label: 'Architecture & Real Estate',
    defaultTagline: 'SPATIAL DESIGN',
    icon: 'arch',
    layout: 'split-monogram',
    shape: 'double-frame',
    fontFamily: 'Montserrat',
    paletteId: 'monochrome-swiss',
  },
  {
    id: 'botanical-wellness',
    label: 'Botanical, Tea & Wellness',
    defaultTagline: 'ORGANIC CRAFT',
    icon: 'leaf',
    layout: 'stacked-center',
    shape: 'ring',
    fontFamily: 'Georgia',
    paletteId: 'botanical-sage',
  },
  {
    id: 'creative-agency',
    label: 'Creative Agency & Media',
    defaultTagline: 'VISUAL COLLECTIVE',
    icon: 'sunburst',
    layout: 'minimal-wordmark',
    shape: 'none',
    fontFamily: 'Plus Jakarta Sans',
    paletteId: 'obsidian-tangerine',
  },
  {
    id: 'education-campus',
    label: 'Academy, Books & Campus',
    defaultTagline: 'KNOWLEDGE & RESEARCH',
    icon: 'book',
    layout: 'badge-emblem',
    shape: 'shield',
    fontFamily: 'Montserrat',
    paletteId: 'crimson-editorial',
  },
];

export const LAYOUT_OPTIONS: Array<{ id: LogoLayoutId; label: string }> = [
  { id: 'stacked-center', label: 'Stacked Emblem' },
  { id: 'horizontal-left', label: 'Horizontal Lockup' },
  { id: 'badge-emblem', label: 'Circular Seal' },
  { id: 'split-monogram', label: 'Split Monogram' },
  { id: 'minimal-wordmark', label: 'Minimal Editorial' },
  { id: 'banner-crest', label: 'Shield Crest' },
];

export const SHAPE_OPTIONS: Array<{ id: LogoShapeId; label: string }> = [
  { id: 'none', label: 'No Frame' },
  { id: 'circle', label: 'Circle' },
  { id: 'ring', label: 'Clean Ring' },
  { id: 'rounded-square', label: 'Rounded Box' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'shield', label: 'Shield' },
  { id: 'double-frame', label: 'Double Frame' },
];

export const ICON_OPTIONS: Array<{ id: LogoIconId; label: string }> = [
  { id: 'monogram', label: 'Initials' },
  { id: 'prism', label: 'Prism' },
  { id: 'sunburst', label: 'Sunburst' },
  { id: 'crown', label: 'Crown' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'mountain', label: 'Peak' },
  { id: 'compass', label: 'Compass' },
  { id: 'arch', label: 'Arch' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'gem', label: 'Gem' },
  { id: 'waves', label: 'Waves' },
  { id: 'sparkles', label: 'Sparkles' },
  { id: 'book', label: 'Book' },
];

export function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeHexColor(value: string, fallback = '#1D4ED8'): string {
  const clean = String(value || '').trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(clean) ? clean : fallback;
}

function sanitizeFontName(font: string): string {
  return LOGO_FONTS.includes(font) ? font : 'Outfit';
}

export function getInitials(businessName: string): string {
  const words = businessName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'AR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function buildPresetLogoConfig(
  category: LogoCategoryId,
  businessName = 'Artify Atelier',
  tagline?: string
): LogoConfig {
  const preset = CATEGORY_PRESETS.find((p) => p.id === category) || CATEGORY_PRESETS[0];
  const palette = LOGO_PALETTES.find((p) => p.id === preset.paletteId) || LOGO_PALETTES[0];
  return {
    businessName: businessName.trim() || 'Artify Atelier',
    tagline: tagline !== undefined ? tagline : preset.defaultTagline,
    category,
    layout: preset.layout,
    shape: preset.shape,
    icon: preset.icon,
    fontFamily: preset.fontFamily,
    fontWeight: '700',
    fontSize: 52,
    letterSpacing: 4,
    uppercase: true,
    iconScale: 1,
    shapeStrokeWidth: 6,
    primaryColor: palette.primaryColor,
    accentColor: palette.accentColor,
    textColor: palette.textColor,
    taglineColor: palette.taglineColor,
    bgMode: palette.bgMode,
    bgColor1: palette.bgColor1,
    bgColor2: palette.bgColor2,
  };
}

function renderShapeMarkup(
  shape: LogoShapeId,
  radius: number,
  primary: string,
  accent: string,
  strokeW: number,
  isFilledBadge: boolean
): string {
  if (shape === 'none') return '';
  const sw = Math.max(2, Math.min(18, strokeW));
  const fillAttr = isFilledBadge ? primary : 'none';
  const strokeAttr = isFilledBadge ? accent : primary;

  switch (shape) {
    case 'circle':
      return `<circle cx="0" cy="0" r="${radius}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="${sw}" />`;
    case 'ring':
      return `<circle cx="0" cy="0" r="${radius}" fill="none" stroke="${primary}" stroke-width="${sw}" /><circle cx="0" cy="0" r="${Math.round(radius * 0.84)}" fill="none" stroke="${accent}" stroke-width="${Math.max(2, Math.round(sw * 0.4))}" stroke-dasharray="6 6" />`;
    case 'rounded-square': {
      const side = radius * 1.85;
      const half = side / 2;
      const rx = Math.round(radius * 0.3);
      return `<rect x="${-half}" y="${-half}" width="${side}" height="${side}" rx="${rx}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="${sw}" />`;
    }
    case 'hexagon': {
      const pts: string[] = [];
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 2;
        pts.push(`${Math.round(Math.cos(angle) * radius)},${Math.round(Math.sin(angle) * radius)}`);
      }
      return `<polygon points="${pts.join(' ')}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="${sw}" stroke-linejoin="round" />`;
    }
    case 'diamond': {
      const r = Math.round(radius * 1.05);
      return `<polygon points="0,${-r} ${r},0 0,${r} ${-r},0" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="${sw}" stroke-linejoin="round" />`;
    }
    case 'shield': {
      const w = radius * 0.92;
      const h = radius * 1.04;
      return `<path d="M0,${-h} L${w},${-h * 0.65} L${w},${h * 0.1} C${w},${h * 0.65} ${w * 0.4},${h * 0.9} 0,${h} C${-w * 0.4},${h * 0.9} ${-w},${h * 0.65} ${-w},${h * 0.1} L${-w},${-h * 0.65} Z" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="${sw}" stroke-linejoin="round" />`;
    }
    case 'double-frame': {
      const outer = radius * 1.85;
      const inner = radius * 1.62;
      return `<rect x="${-outer / 2}" y="${-outer / 2}" width="${outer}" height="${outer}" rx="12" fill="${fillAttr}" stroke="${primary}" stroke-width="${sw}" /><rect x="${-inner / 2}" y="${-inner / 2}" width="${inner}" height="${inner}" rx="6" fill="none" stroke="${accent}" stroke-width="${Math.max(2, Math.round(sw * 0.45))}" />`;
    }
    default:
      return '';
  }
}

function renderIconMarkup(
  icon: LogoIconId,
  color: string,
  accent: string,
  initials: string,
  fontFamily: string
): string {
  // All icons authored around origin (0,0) in a ~110x110 box
  switch (icon) {
    case 'monogram':
      return `<text x="0" y="18" text-anchor="middle" font-family="'${escapeXml(fontFamily)}', sans-serif" font-size="56" font-weight="800" letter-spacing="2" fill="${color}">${escapeXml(initials)}</text>`;
    case 'prism':
      return `<polygon points="0,-52 48,38 -48,38" fill="none" stroke="${color}" stroke-width="6" stroke-linejoin="round" /><polygon points="0,-24 24,26 -24,26" fill="${accent}" opacity="0.88" /><line x1="0" y1="-52" x2="0" y2="38" stroke="${color}" stroke-width="4" />`;
    case 'sunburst':
      return `<circle cx="0" cy="0" r="22" fill="${color}" /><g stroke="${accent}" stroke-width="5" stroke-linecap="round"><line x1="0" y1="-48" x2="0" y2="-33" /><line x1="0" y1="33" x2="0" y2="48" /><line x1="-48" y1="0" x2="-33" y2="0" /><line x1="33" y1="0" x2="48" y2="0" /><line x1="-34" y1="-34" x2="-23" y2="-23" /><line x1="23" y1="23" x2="34" y2="34" /><line x1="34" y1="-34" x2="23" y2="-23" /><line x1="-23" y1="23" x2="-34" y2="34" /></g>`;
    case 'crown':
      return `<path d="M-44,24 L-48,-18 L-20,6 L0,-30 L20,6 L48,-18 L44,24 Z" fill="${color}" stroke="${accent}" stroke-width="4" stroke-linejoin="round" /><rect x="-44" y="30" width="88" height="10" rx="4" fill="${accent}" />`;
    case 'leaf':
      return `<path d="M0,48 C-34,36 -44,-4 -12,-38 C6,-54 34,-50 42,-44 C46,-14 34,26 0,48 Z" fill="${color}" /><path d="M0,48 C0,14 14,-16 36,-38" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" /><path d="M2,12 L-16,-4 M8,-4 L-10,-18" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round" />`;
    case 'coffee':
      return `<path d="M-34,-8 L30,-8 L26,28 C25,40 14,46 0,46 L-4,46 C-18,46 -29,40 -30,28 Z" fill="${color}" /><path d="M30,-2 C44,-2 48,16 30,22" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" /><path d="M-16,-20 C-18,-32 -8,-36 -10,-46 M0,-18 C-2,-32 8,-36 6,-46 M16,-20 C14,-32 24,-36 22,-46" fill="none" stroke="${accent}" stroke-width="4.5" stroke-linecap="round" />`;
    case 'mountain':
      return `<polygon points="-50,36 -10,-38 30,36" fill="${color}" /><polygon points="-6,36 24,-20 52,36" fill="${accent}" opacity="0.9" /><polygon points="-10,-38 2,-15 -8,-10 -20,-17" fill="#FFFFFF" opacity="0.85" />`;
    case 'compass':
      return `<circle cx="0" cy="0" r="42" fill="none" stroke="${color}" stroke-width="5" /><polygon points="0,-32 11,0 0,32 -11,0" fill="none" stroke="${color}" stroke-width="3.5" /><polygon points="0,-30 9,0 -9,0" fill="${accent}" /><circle cx="0" cy="0" r="5" fill="${color}" />`;
    case 'arch':
      return `<path d="M-36,42 L-36,-6 A36,36 0 0,1 36,-6 L36,42" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" /><path d="M-18,42 L-18,-4 A18,18 0 0,1 18,-4 L18,42" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round" /><line x1="-46" y1="42" x2="46" y2="42" stroke="${color}" stroke-width="6" stroke-linecap="round" />`;
    case 'bolt':
      return `<polygon points="8,-50 -30,4 -2,4 -12,50 32,-6 4,-6" fill="${color}" stroke="${accent}" stroke-width="3" stroke-linejoin="round" />`;
    case 'gem':
      return `<polygon points="-24,-40 24,-40 48,-12 0,46 -48,-12" fill="none" stroke="${color}" stroke-width="6" stroke-linejoin="round" /><polyline points="-48,-12 48,-12" stroke="${accent}" stroke-width="4" /><polyline points="-24,-40 -14,-12 0,46 14,-12 24,-40" fill="none" stroke="${accent}" stroke-width="3.5" />`;
    case 'waves':
      return `<path d="M-48,-16 C-28,-36 -10,4 10,-16 C28,-36 38,-14 48,-16" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" /><path d="M-48,8 C-28,-12 -10,28 10,8 C28,-12 38,10 48,8" fill="none" stroke="${accent}" stroke-width="7" stroke-linecap="round" /><path d="M-48,32 C-28,12 -10,50 10,32 C28,12 38,34 48,32" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" opacity="0.8" />`;
    case 'sparkles':
      return `<path d="M0,-48 Q6,-6 48,0 Q6,6 0,48 Q-6,6 -48,0 Q-6,-6 0,-48 Z" fill="${color}" /><path d="M32,-38 Q35,-24 48,-21 Q35,-18 32,-4 Q29,-18 16,-21 Q29,-24 32,-38 Z" fill="${accent}" />`;
    case 'book':
      return `<path d="M-46,-28 C-22,-36 -6,-30 0,-20 C6,-30 22,-36 46,-28 L46,32 C22,24 6,30 0,40 C-6,30 -22,24 -46,32 Z" fill="none" stroke="${color}" stroke-width="6" stroke-linejoin="round" /><line x1="0" y1="-20" x2="0" y2="40" stroke="${accent}" stroke-width="5" /><line x1="-32" y1="-8" x2="-12" y2="-10" stroke="${accent}" stroke-width="4" stroke-linecap="round" /><line x1="12" y1="-10" x2="32" y2="-8" stroke="${accent}" stroke-width="4" stroke-linecap="round" />`;
    default:
      return `<circle cx="0" cy="0" r="32" fill="${color}" />`;
  }
}

export function renderLogoSvg(rawConfig: LogoConfig): string {
  const businessNameRaw = (rawConfig.businessName || 'Artify Studio').trim().slice(0, 40);
  const businessName = rawConfig.uppercase ? businessNameRaw.toUpperCase() : businessNameRaw;
  const tagline = (rawConfig.tagline || '').trim().slice(0, 56);
  const font = sanitizeFontName(rawConfig.fontFamily);
  const primary = sanitizeHexColor(rawConfig.primaryColor, '#1D4ED8');
  const accent = sanitizeHexColor(rawConfig.accentColor, '#0F172A');
  const textColor = sanitizeHexColor(rawConfig.textColor, '#0F172A');
  const taglineColor = sanitizeHexColor(rawConfig.taglineColor, '#475569');
  const bg1 = sanitizeHexColor(rawConfig.bgColor1, '#FFFFFF');
  const bg2 = sanitizeHexColor(rawConfig.bgColor2, '#EFF6FF');

  const safeName = escapeXml(businessName);
  const safeTagline = escapeXml(tagline);
  const initials = getInitials(businessNameRaw);
  const fontSize = Math.max(24, Math.min(82, Number(rawConfig.fontSize) || 52));
  const letterSpacing = Math.max(-2, Math.min(16, Number(rawConfig.letterSpacing) || 3));
  const iconScale = Math.max(0.55, Math.min(1.5, Number(rawConfig.iconScale) || 1));
  const strokeW = Number(rawConfig.shapeStrokeWidth) || 6;

  // Auto-fit horizontal font size slightly if brand name is long
  const autoScale =
    businessName.length > 18 ? Math.max(0.62, 18 / businessName.length) : 1;
  const effectiveFontSize = Math.round(fontSize * autoScale);

  const defsMarkup =
    rawConfig.bgMode === 'gradient'
      ? `<defs><linearGradient id="artifyBgGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${bg1}" /><stop offset="100%" stop-color="${bg2}" /></linearGradient></defs>`
      : '';

  const bgMarkup =
    rawConfig.bgMode === 'transparent'
      ? ''
      : rawConfig.bgMode === 'gradient'
      ? `<rect x="0" y="0" width="800" height="800" fill="url(#artifyBgGrad)" />`
      : `<rect x="0" y="0" width="800" height="800" fill="${bg1}" />`;

  let bodyMarkup = '';

  if (rawConfig.layout === 'stacked-center') {
    const emblemFilled = rawConfig.shape === 'shield' || rawConfig.shape === 'circle';
    const iconColor = emblemFilled ? '#FFFFFF' : primary;
    const iconAccent = emblemFilled ? accent : accent;
    const shapeSvg = renderShapeMarkup(rawConfig.shape, 128, primary, accent, strokeW, emblemFilled);
    const iconSvg = renderIconMarkup(rawConfig.icon, iconColor, iconAccent, initials, font);

    bodyMarkup = `
      <g transform="translate(400, 290) scale(${iconScale})">
        ${shapeSvg}
        <g transform="scale(1.18)">${iconSvg}</g>
      </g>
      <text x="400" y="515" text-anchor="middle" font-family="'${escapeXml(font)}', sans-serif" font-size="${effectiveFontSize}" font-weight="${rawConfig.fontWeight}" letter-spacing="${letterSpacing}" fill="${textColor}">${safeName}</text>
      ${
        tagline
          ? `<line x1="330" y1="544" x2="470" y2="544" stroke="${primary}" stroke-width="3" stroke-linecap="round" /><text x="400" y="582" text-anchor="middle" font-family="'${escapeXml(font)}', sans-serif" font-size="20" font-weight="600" letter-spacing="4" fill="${taglineColor}">${safeTagline}</text>`
          : ''
      }
    `;
  } else if (rawConfig.layout === 'horizontal-left') {
    const emblemFilled = rawConfig.shape === 'rounded-square' || rawConfig.shape === 'circle';
    const iconColor = emblemFilled ? '#FFFFFF' : primary;
    const shapeSvg = renderShapeMarkup(rawConfig.shape, 96, primary, accent, strokeW, emblemFilled);
    const iconSvg = renderIconMarkup(rawConfig.icon, iconColor, accent, initials, font);
    const horizSize = Math.round(effectiveFontSize * 0.86);

    bodyMarkup = `
      <g transform="translate(185, 400) scale(${iconScale * 0.92})">
        ${shapeSvg}
        <g transform="scale(1.05)">${iconSvg}</g>
      </g>
      <line x1="315" y1="335" x2="315" y2="465" stroke="${accent}" stroke-width="4" opacity="0.45" />
      <text x="348" y="396" text-anchor="start" font-family="'${escapeXml(font)}', sans-serif" font-size="${horizSize}" font-weight="${rawConfig.fontWeight}" letter-spacing="${letterSpacing}" fill="${textColor}">${safeName}</text>
      ${
        tagline
          ? `<text x="350" y="442" text-anchor="start" font-family="'${escapeXml(font)}', sans-serif" font-size="18" font-weight="600" letter-spacing="3.5" fill="${taglineColor}">${safeTagline}</text>`
          : ''
      }
    `;
  } else if (rawConfig.layout === 'badge-emblem') {
    const shapeUsed = rawConfig.shape === 'none' ? 'circle' : rawConfig.shape;
    const shapeSvg = renderShapeMarkup(shapeUsed, 245, primary, accent, strokeW, false);
    const innerRing = `<circle cx="0" cy="0" r="218" fill="none" stroke="${accent}" stroke-width="2.5" opacity="0.7" />`;
    const iconSvg = renderIconMarkup(rawConfig.icon, primary, accent, initials, font);
    const sealFont = Math.round(effectiveFontSize * 0.78);

    bodyMarkup = `
      <g transform="translate(400, 400)">
        ${shapeSvg}
        ${innerRing}
        <g transform="translate(0, -78) scale(${iconScale * 0.95})">${iconSvg}</g>
        <line x1="-155" y1="6" x2="155" y2="6" stroke="${primary}" stroke-width="3" opacity="0.55" />
        <text x="0" y="68" text-anchor="middle" font-family="'${escapeXml(font)}', sans-serif" font-size="${sealFont}" font-weight="${rawConfig.fontWeight}" letter-spacing="${letterSpacing}" fill="${textColor}">${safeName}</text>
        ${
          tagline
            ? `<text x="0" y="114" text-anchor="middle" font-family="'${escapeXml(font)}', sans-serif" font-size="16" font-weight="600" letter-spacing="3" fill="${taglineColor}">${safeTagline}</text>`
            : ''
        }
      </g>
    `;
  } else if (rawConfig.layout === 'split-monogram') {
    const shapeSvg = renderShapeMarkup(rawConfig.shape === 'none' ? 'double-frame' : rawConfig.shape, 118, primary, accent, strokeW, false);
    const iconSvg = renderIconMarkup(rawConfig.icon, primary, accent, initials, font);

    bodyMarkup = `
      <g transform="translate(400, 268) scale(${iconScale})">
        ${shapeSvg}
        <text x="0" y="20" text-anchor="middle" font-family="'${escapeXml(font)}', sans-serif" font-size="72" font-weight="800" letter-spacing="4" fill="${primary}">${escapeXml(initials)}</text>
      </g>
      <g transform="translate(400, 422)">
        <line x1="-190" y1="0" x2="-45" y2="0" stroke="${accent}" stroke-width="3.5" />
        <g transform="scale(0.32)">${iconSvg}</g>
        <line x1="45" y1="0" x2="190" y2="0" stroke="${accent}" stroke-width="3.5" />
      </g>
      <text x="400" y="510" text-anchor="middle" font-family="'${escapeXml(font)}', sans-serif" font-size="${effectiveFontSize}" font-weight="${rawConfig.fontWeight}" letter-spacing="${letterSpacing + 1}" fill="${textColor}">${safeName}</text>
      ${
        tagline
          ? `<text x="400" y="558" text-anchor="middle" font-family="'${escapeXml(font)}', sans-serif" font-size="18" font-weight="600" letter-spacing="4" fill="${taglineColor}">${safeTagline}</text>`
          : ''
      }
    `;
  } else if (rawConfig.layout === 'minimal-wordmark') {
    const iconSvg = renderIconMarkup(rawConfig.icon, primary, accent, initials, font);
    const wordSize = Math.round(effectiveFontSize * 1.1);

    bodyMarkup = `
      <g transform="translate(400, 295) scale(${iconScale * 0.72})">
        ${renderShapeMarkup(rawConfig.shape, 92, primary, accent, strokeW, false)}
        ${iconSvg}
      </g>
      <text x="400" y="438" text-anchor="middle" font-family="'${escapeXml(font)}', sans-serif" font-size="${wordSize}" font-weight="${rawConfig.fontWeight}" letter-spacing="${letterSpacing + 3}" fill="${textColor}">${safeName}</text>
      <rect x="330" y="468" width="140" height="5" rx="2.5" fill="${primary}" />
      ${
        tagline
          ? `<text x="400" y="518" text-anchor="middle" font-family="'${escapeXml(font)}', sans-serif" font-size="19" font-weight="600" letter-spacing="4.5" fill="${taglineColor}">${safeTagline}</text>`
          : ''
      }
    `;
  } else {
    // banner-crest
    const crestShape = renderShapeMarkup(rawConfig.shape === 'none' ? 'shield' : rawConfig.shape, 165, primary, accent, strokeW, true);
    const iconSvg = renderIconMarkup(rawConfig.icon, '#FFFFFF', accent, initials, font);

    bodyMarkup = `
      <g transform="translate(400, 315) scale(${iconScale * 0.96})">
        ${crestShape}
        <g transform="translate(0, -10) scale(1.15)">${iconSvg}</g>
      </g>
      <rect x="135" y="465" width="530" height="86" rx="14" fill="${primary}" stroke="${accent}" stroke-width="4" />
      <text x="400" y="523" text-anchor="middle" font-family="'${escapeXml(font)}', sans-serif" font-size="${Math.round(effectiveFontSize * 0.84)}" font-weight="${rawConfig.fontWeight}" letter-spacing="${letterSpacing}" fill="#FFFFFF">${safeName}</text>
      ${
        tagline
          ? `<text x="400" y="602" text-anchor="middle" font-family="'${escapeXml(font)}', sans-serif" font-size="19" font-weight="600" letter-spacing="4" fill="${taglineColor}">${safeTagline}</text>`
          : ''
      }
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">${defsMarkup}${bgMarkup}${bodyMarkup}</svg>`;
}

export function generateLogoVariations(base: LogoConfig): LogoVariation[] {
  const darkPalette = LOGO_PALETTES[1]; // Midnight & Gold
  const altPalette =
    LOGO_PALETTES.find((p) => p.bgColor1 !== base.bgColor1 && p.primaryColor !== base.primaryColor) ||
    LOGO_PALETTES[4];

  const configs: Array<{ id: string; label: string; description: string; config: LogoConfig }> = [
    {
      id: 'primary-selection',
      label: 'Tailored Primary',
      description: 'Your selected colors, layout & icon',
      config: { ...base },
    },
    {
      id: 'horizontal-lockup',
      label: 'Horizontal Brand Lockup',
      description: 'Side-by-side emblem for headers & cards',
      config: {
        ...base,
        layout: base.layout === 'horizontal-left' ? 'stacked-center' : 'horizontal-left',
        shape: base.shape === 'none' ? 'rounded-square' : base.shape,
      },
    },
    {
      id: 'midnight-luxury',
      label: 'Dark Luxury Edition',
      description: 'High-contrast metallic gold on dark slate',
      config: {
        ...base,
        layout: 'badge-emblem',
        shape: 'double-frame',
        primaryColor: darkPalette.primaryColor,
        accentColor: darkPalette.accentColor,
        textColor: darkPalette.textColor,
        taglineColor: darkPalette.taglineColor,
        bgMode: darkPalette.bgMode,
        bgColor1: darkPalette.bgColor1,
        bgColor2: darkPalette.bgColor2,
      },
    },
    {
      id: 'minimal-crest',
      label: 'Minimalist Emblem',
      description: 'Refined clean geometry with accent bar',
      config: {
        ...base,
        layout: base.layout === 'minimal-wordmark' ? 'split-monogram' : 'minimal-wordmark',
        icon: base.icon === 'monogram' ? 'prism' : 'monogram',
        shape: 'ring',
        primaryColor: altPalette.primaryColor,
        accentColor: altPalette.accentColor,
        textColor: altPalette.textColor,
        taglineColor: altPalette.taglineColor,
        bgMode: altPalette.bgMode,
        bgColor1: altPalette.bgColor1,
        bgColor2: altPalette.bgColor2,
      },
    },
  ];

  return configs.map((item) => ({
    ...item,
    svg: renderLogoSvg(item.config),
  }));
}
