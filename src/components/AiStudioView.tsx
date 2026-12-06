import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Sparkles,
  Wand2,
  Download,
  RefreshCw,
  Layers,
  Lock,
  CreditCard,
  Sliders,
  CheckCircle2,
} from 'lucide-react';
import type {
  AiDesign,
  AiQuota,
  AuthUser,
  Category,
  EditorSeedTemplate,
  PageRoute,
  Product,
} from '../types';
import { ProductCard } from './ProductCard';
import { DesignEditor } from './DesignEditor';
import {
  downloadProtectedAsset,
  exportSvgStringAsFormat,
  type ExportFormat,
} from '../utils/exportImage';
import {
  buildPresetLogoConfig,
  CATEGORY_PRESETS,
  generateLogoVariations,
  ICON_OPTIONS,
  LAYOUT_OPTIONS,
  LOGO_FONTS,
  LOGO_PALETTES,
  renderLogoSvg,
  SHAPE_OPTIONS,
  type LogoBackgroundMode,
  type LogoCategoryId,
  type LogoConfig,
  type LogoVariation,
} from '../utils/logoTemplates';

export type AiStudioTab = 'image-gen' | 'editor' | 'recommend';

interface AiStudioViewProps {
  categories: Category[];
  aiConfigured: boolean;
  aiLogoPrice: number;
  templateEditPrice?: number;
  authToken: string | null;
  user: AuthUser | null;
  requestedTab?: AiStudioTab;
  editorSeedImage?: EditorSeedTemplate | null;
  onViewDetails: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onPurchaseAiCredits: (count: number) => void;
  onPurchaseTemplateEditCredits?: (count: number) => void;
  onBuyProductById?: (productId: number) => void;
  onUserUpdated: (nextUser: AuthUser) => void;
  onNavigate: (route: PageRoute) => void;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function AiStudioView({
  categories,
  aiLogoPrice,
  templateEditPrice = 4.99,
  authToken,
  user,
  requestedTab,
  editorSeedImage,
  onViewDetails,
  onAddToCart,
  onPurchaseAiCredits,
  onPurchaseTemplateEditCredits,
  onBuyProductById,
  onUserUpdated,
  onNavigate,
}: AiStudioViewProps) {
  const [activeTab, setActiveTab] = useState<AiStudioTab>(requestedTab || 'image-gen');

  const [editorImage, setEditorImage] = useState<EditorSeedTemplate | null>(
    editorSeedImage || null
  );

  useEffect(() => {
    if (requestedTab) setActiveTab(requestedTab);
  }, [requestedTab]);

  useEffect(() => {
    if (editorSeedImage) {
      setEditorImage(editorSeedImage);
      setActiveTab('editor');
    }
  }, [editorSeedImage]);

  // Quota & Saved User Logos State
  const [quota, setQuota] = useState<AiQuota>({
    freeAiLogosUsed: user?.freeAiLogosUsed ?? 0,
    freeRemaining: user?.freeAiRemaining ?? 1,
    aiPaidCredits: user?.aiPaidCredits ?? 0,
    aiLogoPrice,
    freeTemplateEditsUsed: user?.freeTemplateEditsUsed ?? 0,
    freeTemplateEditsRemaining: user?.freeTemplateEditsRemaining ?? 5,
    templateEditCredits: user?.templateEditCredits ?? 0,
    templateEditPrice,
  });
  const [designs, setDesigns] = useState<AiDesign[]>([]);
  const [activeSavedDesign, setActiveSavedDesign] = useState<AiDesign | null>(null);

  // Browser-Based SVG & Canvas Logo Creator State
  const [logoConfig, setLogoConfig] = useState<LogoConfig>(() =>
    buildPresetLogoConfig('logo-designs', 'Artify Atelier', 'DESIGN STUDIO')
  );
  const [variations, setVariations] = useState<LogoVariation[]>(() =>
    generateLogoVariations(buildPresetLogoConfig('logo-designs', 'Artify Atelier', 'DESIGN STUDIO'))
  );
  const [activeVariationId, setActiveVariationId] = useState<string>('primary-selection');
  const [customizerSection, setCustomizerSection] = useState<'brand' | 'layout' | 'colors'>('brand');

  // Track which SVG string has been unlocked & saved on the backend in this session
  const [unlockedSvgContent, setUnlockedSvgContent] = useState<string | null>(null);
  const [savingLogo, setSavingLogo] = useState(false);
  const [creatorError, setCreatorError] = useState<string | null>(null);
  const [creatorSuccess, setCreatorSuccess] = useState<string | null>(null);
  const [requiresPayment, setRequiresPayment] = useState(false);
  const [downloadingFmt, setDownloadingFmt] = useState<ExportFormat | null>(null);

  // Catalog Match State
  const [recCategory, setRecCategory] = useState('all');
  const [recInterest, setRecInterest] = useState('');
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const [recRationale, setRecRationale] = useState<string | null>(null);
  const [recProducts, setRecProducts] = useState<Product[]>([]);

  const loadQuotaAndDesigns = useCallback(async () => {
    if (!authToken) {
      setDesigns([]);
      setQuota({
        freeAiLogosUsed: 0,
        freeRemaining: 1,
        aiPaidCredits: 0,
        aiLogoPrice,
        freeTemplateEditsUsed: 0,
        freeTemplateEditsRemaining: 5,
        templateEditCredits: 0,
        templateEditPrice,
      });
      return;
    }
    try {
      const res = await fetch('/api/ai/quota', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (json.ok) {
        setQuota(json.quota);
        setDesigns(json.designs || []);
        if (!activeSavedDesign && json.designs?.length > 0) {
          setActiveSavedDesign(json.designs[0]);
        }
        if (user) {
          onUserUpdated({
            ...user,
            freeAiLogosUsed: json.quota.freeAiLogosUsed,
            freeAiRemaining: json.quota.freeRemaining,
            aiPaidCredits: json.quota.aiPaidCredits,
            freeTemplateEditsUsed: json.quota.freeTemplateEditsUsed,
            freeTemplateEditsRemaining: json.quota.freeTemplateEditsRemaining,
            templateEditCredits: json.quota.templateEditCredits,
          });
        }
      }
    } catch {
      // ignore transient fetch errors
    }
  }, [authToken, aiLogoPrice, templateEditPrice]);

  useEffect(() => {
    loadQuotaAndDesigns();
  }, [loadQuotaAndDesigns]);

  const liveSvg = useMemo(() => renderLogoSvg(logoConfig), [logoConfig]);
  const isCurrentSvgUnlocked = Boolean(unlockedSvgContent && unlockedSvgContent === liveSvg);
  const hasFreeOrPaidAccess = quota.freeRemaining > 0 || quota.aiPaidCredits > 0;

  const updateLogoConfig = (patch: Partial<LogoConfig>) => {
    setLogoConfig((prev) => ({ ...prev, ...patch }));
    setCreatorSuccess(null);
  };

  const handleCategoryChange = (nextCat: LogoCategoryId) => {
    const preset = buildPresetLogoConfig(nextCat, logoConfig.businessName, logoConfig.tagline);
    setLogoConfig(preset);
    setVariations(generateLogoVariations(preset));
    setActiveVariationId('primary-selection');
    setCreatorSuccess(null);
  };

  const handleGenerateVariations = (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!logoConfig.businessName.trim()) {
      setCreatorError('Enter your Business or Brand Name first.');
      return;
    }
    setCreatorError(null);
    setCreatorSuccess(null);
    const nextVariations = generateLogoVariations(logoConfig);
    setVariations(nextVariations);
    setActiveVariationId(nextVariations[0].id);
  };

  const handleSelectVariation = (v: LogoVariation) => {
    setActiveVariationId(v.id);
    setLogoConfig({ ...v.config });
    setCreatorError(null);
    setCreatorSuccess(null);
  };

  const handleUnlockAndSaveLogo = async (): Promise<AiDesign | null> => {
    if (!authToken) {
      setCreatorError('Please sign in or create an account first to claim your 1 free custom logo.');
      return null;
    }
    if (!logoConfig.businessName.trim()) {
      setCreatorError('Please enter a business name for your logo.');
      return null;
    }

    setSavingLogo(true);
    setCreatorError(null);
    setCreatorSuccess(null);
    setRequiresPayment(false);

    const categoryLabel =
      CATEGORY_PRESETS.find((c) => c.id === logoConfig.category)?.label || 'Logo Design';

    try {
      const res = await fetch('/api/logos/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          businessName: logoConfig.businessName.trim(),
          categoryName: categoryLabel,
          prompt: `${logoConfig.businessName.trim()} — ${categoryLabel} (${logoConfig.layout}, ${logoConfig.icon})`,
          svgContent: liveSvg,
          aspectRatio: '1:1',
        }),
      });
      const json = await res.json();
      if (json.quota) setQuota(json.quota);

      if (!json.ok) {
        setCreatorError(json.message || 'Could not unlock logo.');
        if (res.status === 402 || json.requiresPayment) {
          setRequiresPayment(true);
        }
        return null;
      }

      setUnlockedSvgContent(liveSvg);
      setActiveSavedDesign(json.design);
      setDesigns((prev) => [json.design, ...prev]);
      setCreatorSuccess(
        json.design.usedFreeQuota
          ? 'Your 1 Free Custom Logo is saved and unlocked! Download SVG, PNG, or JPG below.'
          : 'Custom logo unlocked with 1 Paid Credit! Download SVG, PNG, or JPG below.'
      );
      if (user && json.quota) {
        onUserUpdated({
          ...user,
          freeAiLogosUsed: json.quota.freeAiLogosUsed,
          freeAiRemaining: json.quota.freeRemaining,
          aiPaidCredits: json.quota.aiPaidCredits,
          freeTemplateEditsUsed: json.quota.freeTemplateEditsUsed,
          freeTemplateEditsRemaining: json.quota.freeTemplateEditsRemaining,
          templateEditCredits: json.quota.templateEditCredits,
        });
      }
      return json.design as AiDesign;
    } catch {
      setCreatorError('Network error saving your custom logo.');
      return null;
    } finally {
      setSavingLogo(false);
    }
  };

  const handleDownloadCurrentLogo = async (format: 'svg' | 'png' | 'jpg') => {
    setCreatorError(null);
    if (!isCurrentSvgUnlocked) {
      setCreatorError('Click "Save & Unlock Logo" first to verify your free or paid quota before downloading.');
      return;
    }
    setDownloadingFmt(format);
    try {
      await exportSvgStringAsFormat(
        liveSvg,
        `${logoConfig.businessName || 'artify-logo'}`,
        format
      );
    } catch (err) {
      setCreatorError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingFmt(null);
    }
  };

  const handleDownloadSavedDesign = async (design: AiDesign, format: 'svg' | 'png' | 'jpg') => {
    setDownloadingFmt(format);
    setCreatorError(null);
    try {
      await downloadProtectedAsset(
        `/api/ai/designs/${design.id}/download`,
        `artify-logo-${design.id}`,
        format,
        authToken
      );
    } catch (err) {
      setCreatorError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingFmt(null);
    }
  };

  const handleRecommendSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setRecLoading(true);
    setRecError(null);
    try {
      const res = await fetch('/api/ai/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categorySlug: recCategory, interest: recInterest }),
      });
      const json = await res.json();
      if (!json.ok) {
        setRecError(json.message || 'Unable to fetch recommendations.');
      } else {
        setRecRationale(json.rationale);
        setRecProducts(json.products || []);
      }
    } catch {
      setRecError('Network error reaching recommendations service.');
    } finally {
      setRecLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-700">SVG &amp; Canvas Logo Studio &amp; Layer Editor</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">Logo Creator &amp; Design Studio</h1>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mb-8 flex flex-wrap gap-2 rounded-xl bg-slate-100 p-1.5 w-fit">
        {(
          [
            ['image-gen', 'Logo Creator', Wand2],
            ['editor', 'Layer Editor', Layers],
            ['recommend', 'Catalog Match', Sparkles],
          ] as Array<[AiStudioTab, string, typeof Wand2]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'image-gen' && (
        <div className="space-y-8">
          {/* Logo Quota & Access Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <div className="text-xs font-semibold text-blue-700">Custom Logo Creation Quota</div>
              {!authToken ? (
                <div className="mt-1 text-sm text-slate-700">
                  Every registered user receives <strong>1 Free custom logo unlock</strong>. Additional unlocked logos cost{' '}
                  <strong className="font-mono">${aiLogoPrice.toFixed(2)}</strong> per credit.
                </div>
              ) : quota.freeRemaining > 0 ? (
                <div className="mt-1 text-sm text-emerald-800 font-semibold">
                  1 Free Custom Logo Remaining on your account &middot;{' '}
                  <span className="font-normal text-slate-600">
                    Additional creations afterwards: ${quota.aiLogoPrice.toFixed(2)} each.
                  </span>
                </div>
              ) : (
                <div className="mt-1 text-sm text-slate-800">
                  Free custom logo used (1/1) &middot; Paid Credits Remaining:{' '}
                  <strong className="font-mono text-blue-700">{quota.aiPaidCredits}</strong> &middot; Unit Price:{' '}
                  <strong className="font-mono">${quota.aiLogoPrice.toFixed(2)}</strong>
                </div>
              )}
              <div className="mt-1 text-xs text-slate-500">
                Preview &amp; customize freely in real time. Credits are only used when you click &ldquo;Save &amp; Unlock Logo&rdquo; (validated on the backend).
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!authToken ? (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                  >
                    Register for 1 Free Logo
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onPurchaseAiCredits(1)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <CreditCard className="h-3.5 w-3.5 text-blue-700" />
                    Buy 1 Credit (${quota.aiLogoPrice.toFixed(2)})
                  </button>
                  <button
                    type="button"
                    onClick={() => onPurchaseAiCredits(3)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Buy 3-Pack (${(quota.aiLogoPrice * 3).toFixed(2)})
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 items-start">
            {/* Left Column: Live Browser SVG Customizer */}
            <div className="space-y-5 lg:col-span-5">
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Customize Logo</h2>
                  <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                    {(
                      [
                        ['brand', 'Brand'],
                        ['layout', 'Layout & Icon'],
                        ['colors', 'Colors'],
                      ] as const
                    ).map(([sec, label]) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setCustomizerSection(sec)}
                        className={`rounded-md px-2.5 py-1 cursor-pointer ${
                          customizerSection === sec ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {customizerSection === 'brand' && (
                  <form onSubmit={handleGenerateVariations} className="space-y-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Business Name</label>
                      <input
                        type="text"
                        maxLength={40}
                        value={logoConfig.businessName}
                        onChange={(e) => updateLogoConfig({ businessName: e.target.value })}
                        placeholder="e.g., Crescent Roasters"
                        className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium"
                        required
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Tagline (Optional)</label>
                      <input
                        type="text"
                        maxLength={56}
                        value={logoConfig.tagline}
                        onChange={(e) => updateLogoConfig({ tagline: e.target.value })}
                        placeholder="e.g., ARTISAN COFFEE & BAKERY"
                        className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-xs"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Logo Category</label>
                      <select
                        value={logoConfig.category}
                        onChange={(e) => handleCategoryChange(e.target.value as LogoCategoryId)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium"
                      >
                        {CATEGORY_PRESETS.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">Font Family</label>
                        <select
                          value={logoConfig.fontFamily}
                          onChange={(e) => updateLogoConfig({ fontFamily: e.target.value })}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                        >
                          {LOGO_FONTS.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">Font Weight</label>
                        <select
                          value={logoConfig.fontWeight}
                          onChange={(e) =>
                            updateLogoConfig({ fontWeight: e.target.value as LogoConfig['fontWeight'] })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                        >
                          <option value="500">Medium (500)</option>
                          <option value="600">SemiBold (600)</option>
                          <option value="700">Bold (700)</option>
                          <option value="800">ExtraBold (800)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Font Size ({logoConfig.fontSize}px)
                        </label>
                        <input
                          type="range"
                          min={28}
                          max={76}
                          value={logoConfig.fontSize}
                          onChange={(e) => updateLogoConfig({ fontSize: Number(e.target.value) })}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Letter Spacing ({logoConfig.letterSpacing}px)
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={12}
                          value={logoConfig.letterSpacing}
                          onChange={(e) => updateLogoConfig({ letterSpacing: Number(e.target.value) })}
                          className="w-full"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={logoConfig.uppercase}
                        onChange={(e) => updateLogoConfig({ uppercase: e.target.checked })}
                      />
                      Uppercase Brand Name
                    </label>

                    <button
                      type="submit"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Generate 4 Design Variations
                    </button>
                  </form>
                )}

                {customizerSection === 'layout' && (
                  <div className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Layout Structure</label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {LAYOUT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateLogoConfig({ layout: opt.id })}
                            className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium cursor-pointer ${
                              logoConfig.layout === opt.id
                                ? 'border-blue-700 bg-blue-50 text-blue-950 font-semibold'
                                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Container Shape</label>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {SHAPE_OPTIONS.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => updateLogoConfig({ shape: s.id })}
                            className={`rounded-md border px-2 py-1.5 text-[11px] font-medium cursor-pointer ${
                              logoConfig.shape === s.id
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Vector Symbol / Icon</label>
                      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                        {ICON_OPTIONS.map((ic) => (
                          <button
                            key={ic.id}
                            type="button"
                            onClick={() => updateLogoConfig({ icon: ic.id })}
                            className={`rounded-md border px-2 py-1.5 text-[11px] font-medium cursor-pointer ${
                              logoConfig.icon === ic.id
                                ? 'border-blue-700 bg-blue-700 text-white'
                                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {ic.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Emblem Scale ({Math.round(logoConfig.iconScale * 100)}%)
                        </label>
                        <input
                          type="range"
                          min={0.65}
                          max={1.35}
                          step={0.05}
                          value={logoConfig.iconScale}
                          onChange={(e) => updateLogoConfig({ iconScale: Number(e.target.value) })}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Frame Stroke ({logoConfig.shapeStrokeWidth}px)
                        </label>
                        <input
                          type="range"
                          min={2}
                          max={16}
                          value={logoConfig.shapeStrokeWidth}
                          onChange={(e) => updateLogoConfig({ shapeStrokeWidth: Number(e.target.value) })}
                          className="w-full"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {customizerSection === 'colors' && (
                  <div className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Curated Palettes</label>
                      <div className="grid grid-cols-2 gap-2">
                        {LOGO_PALETTES.map((pal) => (
                          <button
                            key={pal.id}
                            type="button"
                            onClick={() =>
                              updateLogoConfig({
                                primaryColor: pal.primaryColor,
                                accentColor: pal.accentColor,
                                textColor: pal.textColor,
                                taglineColor: pal.taglineColor,
                                bgMode: pal.bgMode,
                                bgColor1: pal.bgColor1,
                                bgColor2: pal.bgColor2,
                              })
                            }
                            className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-left text-[11px] font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                          >
                            <span className="flex shrink-0 -space-x-1">
                              <span
                                className="h-4 w-4 rounded-full border border-slate-300"
                                style={{ backgroundColor: pal.bgColor1 }}
                              />
                              <span
                                className="h-4 w-4 rounded-full border border-slate-300"
                                style={{ backgroundColor: pal.primaryColor }}
                              />
                              <span
                                className="h-4 w-4 rounded-full border border-slate-300"
                                style={{ backgroundColor: pal.accentColor }}
                              />
                            </span>
                            <span className="truncate">{pal.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700">
                        <span>Primary Mark</span>
                        <input
                          type="color"
                          value={logoConfig.primaryColor}
                          onChange={(e) => updateLogoConfig({ primaryColor: e.target.value })}
                          className="h-6 w-8 cursor-pointer rounded border border-slate-200"
                        />
                      </label>
                      <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700">
                        <span>Accent</span>
                        <input
                          type="color"
                          value={logoConfig.accentColor}
                          onChange={(e) => updateLogoConfig({ accentColor: e.target.value })}
                          className="h-6 w-8 cursor-pointer rounded border border-slate-200"
                        />
                      </label>
                      <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700">
                        <span>Brand Text</span>
                        <input
                          type="color"
                          value={logoConfig.textColor}
                          onChange={(e) => updateLogoConfig({ textColor: e.target.value })}
                          className="h-6 w-8 cursor-pointer rounded border border-slate-200"
                        />
                      </label>
                      <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700">
                        <span>Tagline Text</span>
                        <input
                          type="color"
                          value={logoConfig.taglineColor}
                          onChange={(e) => updateLogoConfig({ taglineColor: e.target.value })}
                          className="h-6 w-8 cursor-pointer rounded border border-slate-200"
                        />
                      </label>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">Background Style</label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['solid', 'gradient', 'transparent'] as LogoBackgroundMode[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => updateLogoConfig({ bgMode: mode })}
                            className={`rounded-md py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                              logoConfig.bgMode === mode
                                ? 'bg-slate-900 text-white'
                                : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {mode === 'transparent' ? 'Transparent' : mode}
                          </button>
                        ))}
                      </div>
                    </div>

                    {logoConfig.bgMode !== 'transparent' && (
                      <div className="grid grid-cols-2 gap-3">
                        <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700">
                          <span>BG Color 1</span>
                          <input
                            type="color"
                            value={logoConfig.bgColor1}
                            onChange={(e) => updateLogoConfig({ bgColor1: e.target.value })}
                            className="h-6 w-8 cursor-pointer rounded border border-slate-200"
                          />
                        </label>
                        {logoConfig.bgMode === 'gradient' && (
                          <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700">
                            <span>BG Color 2</span>
                            <input
                              type="color"
                              value={logoConfig.bgColor2}
                              onChange={(e) => updateLogoConfig({ bgColor2: e.target.value })}
                              className="h-6 w-8 cursor-pointer rounded border border-slate-200"
                            />
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Quick Variation Refresher */}
              <button
                type="button"
                onClick={() => handleGenerateVariations()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Sliders className="h-3.5 w-3.5 text-blue-700" />
                Refresh All 4 Design Variations From Current Settings
              </button>
            </div>

            {/* Right Column: Live Preview, 4 Editable Variations & Downloads */}
            <div className="space-y-6 lg:col-span-7">
              {creatorError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 space-y-2">
                  <div>{creatorError}</div>
                  {!authToken && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate('login')}
                        className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('register')}
                        className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Create Free Account
                      </button>
                    </div>
                  )}
                  {requiresPayment && (
                    <button
                      type="button"
                      onClick={() => onPurchaseAiCredits(1)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      Purchase Logo Credit (${quota.aiLogoPrice.toFixed(2)})
                    </button>
                  )}
                </div>
              )}

              {creatorSuccess && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{creatorSuccess}</span>
                </div>
              )}

              {/* Live SVG Preview Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-bold uppercase text-blue-700">
                      Live Vector Preview
                    </span>
                    <h2 className="mt-1 text-base font-semibold text-slate-900">
                      {logoConfig.businessName || 'Untitled Brand'}
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditorImage({
                          url: svgToDataUrl(liveSvg),
                          title: logoConfig.businessName || 'Custom Logo',
                        });
                        setActiveTab('editor');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <Layers className="h-3.5 w-3.5 text-blue-700" />
                      Open in Layer Editor
                    </button>
                  </div>
                </div>

                <div
                  className="mx-auto flex max-w-[420px] items-center justify-center overflow-hidden rounded-xl border border-slate-200"
                  style={{
                    backgroundImage:
                      logoConfig.bgMode === 'transparent'
                        ? 'repeating-conic-gradient(#e2e8f0 0% 25%, #ffffff 0% 50%)'
                        : undefined,
                    backgroundSize: logoConfig.bgMode === 'transparent' ? '24px 24px' : undefined,
                  }}
                >
                  <img
                    src={svgToDataUrl(liveSvg)}
                    alt={`${logoConfig.businessName} live logo preview`}
                    className="aspect-square w-full object-contain"
                  />
                </div>

                {/* Quota Unlock / Export Controls */}
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  {!isCurrentSvgUnlocked ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-slate-600">
                        {!authToken ? (
                          'Sign in or register to unlock & save this logo (1 Free logo per account).'
                        ) : quota.freeRemaining > 0 ? (
                          'Ready to finalize? Save & Unlock with your 1 Free Custom Logo allowance.'
                        ) : quota.aiPaidCredits > 0 ? (
                          `Ready to finalize? Save & Unlock using 1 Paid Credit (${quota.aiPaidCredits} available).`
                        ) : (
                          `Free logo limit reached. Purchase 1 credit ($${quota.aiLogoPrice.toFixed(2)}) to unlock.`
                        )}
                      </div>

                      {!authToken ? (
                        <button
                          type="button"
                          onClick={() => onNavigate('register')}
                          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                        >
                          Register for 1 Free Logo
                        </button>
                      ) : !hasFreeOrPaidAccess ? (
                        <button
                          type="button"
                          onClick={() => onPurchaseAiCredits(1)}
                          className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          Pay ${quota.aiLogoPrice.toFixed(2)} to Unlock Logo
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={savingLogo}
                          onClick={handleUnlockAndSaveLogo}
                          className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                        >
                          <Wand2 className="h-3.5 w-3.5" />
                          {savingLogo
                            ? 'Saving & Unlocking...'
                            : quota.freeRemaining > 0
                            ? 'Save & Unlock Free Logo'
                            : `Save & Unlock (Use 1 Credit · $${quota.aiLogoPrice.toFixed(2)})`}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-emerald-700">
                        Unlocked &amp; Saved — Download Formats:
                      </span>
                      <div className="flex items-center gap-2">
                        {(['svg', 'png', 'jpg'] as const).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            disabled={downloadingFmt !== null}
                            onClick={() => handleDownloadCurrentLogo(fmt)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold uppercase text-white hover:bg-emerald-800 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {downloadingFmt === fmt ? '...' : fmt}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 4 Editable Design Variations */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    4 Design Variations (Click Any to Edit)
                  </h3>
                  <span className="text-[11px] text-slate-500">Live SVG templates</span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {variations.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleSelectVariation(v)}
                      className={`group overflow-hidden rounded-lg border text-left transition-all cursor-pointer ${
                        activeVariationId === v.id
                          ? 'border-blue-700 ring-2 ring-blue-700/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="aspect-square w-full bg-slate-50 overflow-hidden">
                        <img
                          src={svgToDataUrl(v.svg)}
                          alt={v.label}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="p-2">
                        <div className="truncate text-[11px] font-semibold text-slate-900">{v.label}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Saved & Unlocked Logos History */}
              {designs.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Your Saved &amp; Unlocked Logos ({designs.length})
                    </h3>
                    {activeSavedDesign && (
                      <div className="flex items-center gap-1.5">
                        {(['svg', 'png', 'jpg'] as const).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            disabled={downloadingFmt !== null}
                            onClick={() => handleDownloadSavedDesign(activeSavedDesign, fmt)}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold uppercase text-white hover:bg-blue-700 cursor-pointer"
                          >
                            <Download className="h-3 w-3" />
                            {fmt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                    {designs.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setActiveSavedDesign(d)}
                        className={`overflow-hidden rounded-lg border text-left transition-all cursor-pointer ${
                          activeSavedDesign?.id === d.id
                            ? 'border-blue-700 ring-2 ring-blue-700/20'
                            : 'border-slate-200'
                        }`}
                      >
                        <img
                          src={d.imagePath}
                          alt={d.prompt}
                          className="aspect-square w-full bg-slate-50 object-contain"
                        />
                        <div className="truncate px-2 py-1.5 text-[10px] font-medium text-slate-600">
                          {d.prompt}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'editor' && (
        <DesignEditor
          initialImageUrl={editorImage?.url || activeSavedDesign?.imagePath || svgToDataUrl(liveSvg)}
          initialTitle={editorImage?.title || logoConfig.businessName || 'Artify Custom Design'}
          templateContext={editorImage}
          authToken={authToken}
          quota={quota}
          onQuotaOrUserUpdated={(nextQ, nextU) => {
            setQuota(nextQ);
            if (nextU) onUserUpdated(nextU);
          }}
          onPurchaseEditCredits={onPurchaseTemplateEditCredits}
          onBuyProduct={onBuyProductById}
          onNavigate={onNavigate}
        />
      )}

      {activeTab === 'recommend' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 md:p-8">
          <h2 className="text-xl font-semibold text-slate-900">Marketplace Catalog Matcher</h2>
          <p className="mt-1 text-sm text-slate-600">
            Select a category and describe what you are looking for to match Free and Premium designs published in the Artify catalog (works offline without any paid API).
          </p>
          <form onSubmit={handleRecommendSubmit} className="mt-5 grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Category</label>
              <select
                value={recCategory}
                onChange={(e) => setRecCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Interests or Keywords</label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={recInterest}
                  onChange={(e) => setRecInterest(e.target.value)}
                  placeholder="e.g., bakery, botanical, poster, branding..."
                  className="flex-1 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={recLoading}
                  className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
                >
                  {recLoading ? 'Matching...' : 'Recommend'}
                </button>
              </div>
            </div>
          </form>

          {recError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{recError}</div>
          )}

          {recRationale && (
            <div className="mt-6 border-t border-slate-100 pt-6">
              <p className="mb-5 text-sm text-slate-700">{recRationale}</p>
              {recProducts.length === 0 ? (
                <p className="text-sm text-slate-500">No matching products found in that category yet.</p>
              ) : (
                <div className="grid gap-6 md:grid-cols-3">
                  {recProducts.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      onViewDetails={onViewDetails}
                      onAddToCart={onAddToCart}
                      onEditTemplate={(prod) => {
                        setEditorImage({
                          url: prod.imagePath,
                          title: prod.name,
                          productId: prod.id,
                          isFree: prod.isFree,
                          isUnlocked: prod.isUnlocked,
                          price: prod.price,
                        });
                        setActiveTab('editor');
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
