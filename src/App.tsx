import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Search, ArrowRight, Sparkles } from 'lucide-react';
import type { AuthUser, CartItem, Category, EditorSeedTemplate, Order, PageRoute, Product } from './types';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProductCard } from './components/ProductCard';
import { AiStudioView, type AiStudioTab } from './components/AiStudioView';
import { AdminDashboardView } from './components/AdminDashboardView';
import {
  AdminLoginView,
  CustomerLoginView,
  CustomerRegisterView,
  OrdersView,
} from './components/AccountAndAuthViews';
import { CartView, CheckoutView } from './components/CheckoutAndCartViews';
import {
  AboutView,
  CategoriesView,
  ContactView,
  PrivacyView,
  ProductDetailView,
  TermsView,
} from './components/StaticAndInfoViews';
import { downloadProtectedAsset } from './utils/exportImage';
import heroShowcaseImage from './assets/images/artify_hero_showcase_1795962857175.jpg';

const HERO_FALLBACK_PATH = '/src/assets/images/artify_hero_showcase_1795962857175.jpg';

export default function App() {
  const [route, setRoute] = useState<PageRoute>('home');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategorySlug, setActiveCategorySlug] = useState('all');
  const [activeTierFilter, setActiveTierFilter] = useState<'all' | 'free' | 'premium'>('all');

  // Cart & Credit Checkout State (token kept strictly in React memory)
  const [cart, setCart] = useState<CartItem[]>([]);
  const [creditPackCount, setCreditPackCount] = useState<number | null>(null);
  const [creditPackType, setCreditPackType] = useState<'ai_credits' | 'template_edits'>('ai_credits');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Studio & Template Editor routing helpers
  const [aiTabRequest, setAiTabRequest] = useState<AiStudioTab>('image-gen');
  const [editorSeedImage, setEditorSeedImage] = useState<EditorSeedTemplate | null>(null);

  // Server status
  const [hasAdmin, setHasAdmin] = useState(true);
  const [primaryAdminEmail, setPrimaryAdminEmail] = useState('');
  const [envAdminConfigured, setEnvAdminConfigured] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [aiLogoPrice, setAiLogoPrice] = useState(9.99);
  const [templateEditPrice, setTemplateEditPrice] = useState(4.99);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [jazzCashConfigured, setJazzCashConfigured] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const fetchStatus = useCallback(async (tokenOverride?: string | null) => {
    try {
      const activeTok = tokenOverride !== undefined ? tokenOverride : authToken;
      const headers: Record<string, string> = {};
      if (activeTok) headers.Authorization = `Bearer ${activeTok}`;
      const res = await fetch('/api/status', { headers });
      const json = await res.json();
      if (json.ok) {
        setHasAdmin(Boolean(json.hasAdmin));
        if (json.primaryAdminEmail) setPrimaryAdminEmail(String(json.primaryAdminEmail));
        setEnvAdminConfigured(Boolean(json.envAdminConfigured));
        setAiConfigured(Boolean(json.aiConfigured));
        if (typeof json.aiLogoPrice === 'number') setAiLogoPrice(json.aiLogoPrice);
        if (typeof json.templateEditPrice === 'number') setTemplateEditPrice(json.templateEditPrice);
        setStripeConfigured(Boolean(json.stripeConfigured));
        setJazzCashConfigured(Boolean(json.jazzCashConfigured));
        if (json.user && activeTok) {
          setUser(json.user);
        }
      }
    } catch {
      // Ignore transient startup status check error
    }
  }, [authToken]);

  const fetchCatalog = useCallback(async (tokenOverride?: string | null) => {
    try {
      const activeTok = tokenOverride !== undefined ? tokenOverride : authToken;
      const headers: Record<string, string> = {};
      if (activeTok) headers.Authorization = `Bearer ${activeTok}`;
      const [prodRes, catRes] = await Promise.all([
        fetch('/api/products', { headers }),
        fetch('/api/categories'),
      ]);
      const prodJson = await prodRes.json();
      const catJson = await catRes.json();
      if (prodJson.ok) setProducts(prodJson.products || []);
      if (catJson.ok) setCategories(catJson.categories || []);
    } catch {
      // Handled gracefully with empty catalog fallback
    }
  }, [authToken]);

  useEffect(() => {
    fetchStatus();
    fetchCatalog();
  }, [fetchStatus, fetchCatalog]);

  const navigate = (nextRoute: PageRoute) => {
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewDetails = async (product: Product) => {
    setSelectedProduct(product);
    setRelatedProducts(
      products.filter((p) => p.categoryId === product.categoryId && p.id !== product.id).slice(0, 3)
    );
    navigate('product');
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(`/api/products/${product.id}`, { headers });
      const json = await res.json();
      if (json.ok) {
        setSelectedProduct(json.product);
        setRelatedProducts(json.related || []);
      }
    } catch {
      // Local state already populated
    }
  };

  const handleQuickDownload = async (product: Product) => {
    try {
      await downloadProtectedAsset(
        `/api/products/${product.id}/download`,
        product.name,
        'png',
        authToken
      );
      showToast(`Downloaded "${product.name}" (PNG)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const handleAddToCart = (product: Product) => {
    if (product.isFree || product.isUnlocked) {
      handleViewDetails(product);
      return;
    }
    setCreditPackCount(null);
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    showToast(`Added "${product.name}" to cart`);
  };

  const handleBuyNow = (product: Product) => {
    if (product.isFree || product.isUnlocked) {
      handleViewDetails(product);
      return;
    }
    setCreditPackCount(null);
    setCart((prev) =>
      prev.some((i) => i.product.id === product.id) ? prev : [...prev, { product, quantity: 1 }]
    );
    navigate('checkout');
  };

  const handlePurchaseAiCredits = (count: number) => {
    setCreditPackType('ai_credits');
    setCreditPackCount(count);
    navigate('checkout');
  };

  const handlePurchaseTemplateEditCredits = (count: number) => {
    setCreditPackType('template_edits');
    setCreditPackCount(count);
    navigate('checkout');
  };

  const handleOpenInEditor = (product: Product) => {
    setEditorSeedImage({
      url: product.imagePath,
      title: product.name,
      productId: product.id,
      isFree: product.isFree,
      isUnlocked: product.isUnlocked,
      price: product.price,
    });
    setAiTabRequest('editor');
    navigate('ai-studio');
  };

  const handleBuyProductById = (productId: number) => {
    const prod = products.find((p) => p.id === productId);
    if (prod) handleBuyNow(prod);
  };

  const handleUpdateQty = (productId: number, qty: number) => {
    setCart((prev) =>
      prev.map((i) => (i.product.id === productId ? { ...i, quantity: qty } : i))
    );
  };

  const handleRemoveCartItem = (productId: number) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const handleHomeSearch = (e: FormEvent) => {
    e.preventDefault();
    navigate('explore');
  };

  const handleSelectCategory = (slug: string) => {
    setActiveCategorySlug(slug);
    navigate('explore');
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        const matchesCat = activeCategorySlug === 'all' || p.categorySlug === activeCategorySlug;
        const matchesTier =
          activeTierFilter === 'all' ||
          (activeTierFilter === 'free' && p.isFree) ||
          (activeTierFilter === 'premium' && !p.isFree);
        const matchesQ =
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q);
        return matchesCat && matchesTier && matchesQ;
      })
      .sort((a, b) => (a.isFree !== b.isFree ? (a.isFree ? -1 : 1) : 0));
  }, [products, activeCategorySlug, activeTierFilter, searchQuery]);

  const freeShowcaseProducts = useMemo(() => {
    return products.filter((p) => p.isFree).slice(0, 6);
  }, [products]);

  const premiumShowcaseProducts = useMemo(() => {
    const prem = products.filter((p) => !p.isFree);
    const feat = prem.filter((p) => p.isFeatured);
    const rest = prem.filter((p) => !p.isFeatured);
    return [...feat, ...rest].slice(0, 6);
  }, [products]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar
        currentRoute={route}
        cartCount={cartCount}
        user={user}
        onNavigate={(next) => {
          if (next === 'admin-dashboard' && user?.role !== 'admin') {
            navigate('admin-login');
            return;
          }
          if (next === 'ai-studio') {
            setAiTabRequest('image-gen');
          }
          navigate(next);
        }}
        onLogout={() => {
          setAuthToken(null);
          setUser(null);
          fetchCatalog(null);
          navigate('home');
          showToast('Signed out');
        }}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      <main className="flex-1">
        {route === 'home' && (
          <>
            {/* Hero Section */}
            <section className="border-b border-slate-200 bg-white">
              <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 lg:grid-cols-12">
                <div className="lg:col-span-6">
                  <p className="text-xs font-semibold text-blue-700">
                    Digital Art &amp; Logo Marketplace
                  </p>
                  <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-slate-900 text-balance sm:text-5xl">
                    Curated logos, artwork, and brand kits ready for launch.
                  </h1>
                  <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                    Start with 3 handpicked Free designs in every category, unlock studio-grade Premium brand kits, or customize your own vector logo live in our Logo Studio &amp; Editor.
                  </p>

                  <form onSubmit={handleHomeSearch} className="mt-6 flex gap-2.5">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search logos, posters, templates..."
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm focus:bg-white focus:outline-2 focus:outline-blue-700"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Search
                    </button>
                  </form>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('explore')}
                      className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap cursor-pointer"
                    >
                      Explore Designs
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAiTabRequest('image-gen');
                        navigate('ai-studio');
                      }}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      <Sparkles className="h-4 w-4 text-blue-700" />
                      Logo Creator &amp; Editor
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    <img
                      src={heroShowcaseImage}
                      alt="Artify design studio showcase with geometric logos and botanical prints"
                      loading="eager"
                      decoding="async"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.retried) return;
                        img.dataset.retried = '1';
                        img.src = HERO_FALLBACK_PATH;
                      }}
                      className="aspect-[16/10] w-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Free Designs First */}
            <section className="mx-auto max-w-6xl px-6 py-14">
              <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">Free Designs &amp; Logos</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    3 handpicked Free designs in every category — customize with your brand name or download instantly in PNG, JPG, or PDF.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTierFilter('free');
                    navigate('explore');
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  View All Free Designs
                </button>
              </div>

              <div className="grid gap-6 md:grid-cols-3">
                {freeShowcaseProducts.map((item) => (
                  <ProductCard
                    key={item.id}
                    product={item}
                    onViewDetails={handleViewDetails}
                    onAddToCart={handleAddToCart}
                    onQuickDownload={handleQuickDownload}
                    onEditTemplate={handleOpenInEditor}
                  />
                ))}
              </div>
            </section>

            {/* Popular Categories + Premium Designs After */}
            <section className="border-y border-slate-200 bg-white py-14">
              <div className="mx-auto max-w-6xl px-6">
                <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900">Popular Categories</h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Each category opens with 3 Free instant downloads, followed by individual Premium commercial designs.
                    </p>
                  </div>
                </div>

                <div className="mb-10 flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectCategory(cat.slug)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-900 hover:text-white whitespace-nowrap cursor-pointer"
                    >
                      {cat.name} ({cat.productCount ?? 0})
                    </button>
                  ))}
                </div>

                <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900">Premium Designs</h2>
                    <p className="mt-1 text-sm text-slate-600">Commercial brand identities, artwork, and studio templates available for purchase.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTierFilter('premium');
                      navigate('explore');
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    View All Premium
                  </button>
                </div>

                <div className="grid gap-6 md:grid-cols-3">
                  {premiumShowcaseProducts.map((item) => (
                    <ProductCard
                      key={item.id}
                      product={item}
                      onViewDetails={handleViewDetails}
                      onAddToCart={handleAddToCart}
                      onQuickDownload={handleQuickDownload}
                      onEditTemplate={handleOpenInEditor}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* Logo Studio & Commercial Licensing Callout */}
            <section className="mx-auto max-w-6xl px-6 py-14">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-7">
                  <p className="text-xs font-semibold text-blue-700">SVG &amp; Canvas Logo Creator</p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                    1 Free Custom Logo + Interactive Design Editor
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Create custom vector logos by business name, category, colors, fonts, shapes, and icons — preview 4 variations live and export SVG, PNG, or JPG without any paid API.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAiTabRequest('image-gen');
                      navigate('ai-studio');
                    }}
                    className="mt-5 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
                  >
                    Open Logo Creator Studio
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-7">
                  <p className="text-xs font-semibold text-blue-700">Free &amp; Commercial Licensing</p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                    Instant SVG, PNG, JPG &amp; Print-Ready Exports
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Every category includes 3 Free starter designs alongside Premium brand suites ready for commercial launch, backed by clear usage rights.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('explore')}
                      className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      Browse Catalog
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('terms')}
                      className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      Terms &amp; Licensing
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {route === 'explore' && (
          <section className="mx-auto max-w-6xl px-6 py-12">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl font-bold text-slate-900">Explore Designs</h1>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
                  Browse free instant-download starter assets alongside signature commercial designs crafted to bring your brand to life.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500">
                {filteredProducts.length} design(s)
              </span>
            </div>

            <div className="mb-5 flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[240px] max-w-xl">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by title, description, or category..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:outline-2 focus:outline-blue-700"
                />
              </div>

              <div className="flex rounded-lg border border-slate-200 bg-white p-1">
                {(['all', 'free', 'premium'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setActiveTierFilter(tier)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      activeTierFilter === tier ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tier === 'all' ? 'All Tiers' : tier === 'free' ? 'Free (3/Cat)' : 'Premium'}
                  </button>
                ))}
              </div>

              {(searchQuery || activeCategorySlug !== 'all' || activeTierFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategorySlug('all');
                    setActiveTierFilter('all');
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="mb-8 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveCategorySlug('all')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeCategorySlug === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategorySlug(cat.slug)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    activeCategorySlug === cat.slug
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8">
                <h2 className="text-lg font-semibold text-slate-900">No matching products found</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Only designs currently published in the database are displayed. Try resetting your filter.
                </p>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-3">
                {filteredProducts.map((item) => (
                  <ProductCard
                    key={item.id}
                    product={item}
                    onViewDetails={handleViewDetails}
                    onAddToCart={handleAddToCart}
                    onQuickDownload={handleQuickDownload}
                    onEditTemplate={handleOpenInEditor}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {route === 'categories' && (
          <CategoriesView categories={categories} onSelectCategory={handleSelectCategory} />
        )}

        {route === 'product' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            related={relatedProducts}
            authToken={authToken}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onViewDetails={handleViewDetails}
            onQuickDownload={handleQuickDownload}
            onOpenInEditor={handleOpenInEditor}
            onNavigate={navigate}
          />
        )}

        {route === 'ai-studio' && (
          <AiStudioView
            categories={categories}
            aiConfigured={aiConfigured}
            aiLogoPrice={aiLogoPrice}
            templateEditPrice={templateEditPrice}
            authToken={authToken}
            user={user}
            requestedTab={aiTabRequest}
            editorSeedImage={editorSeedImage}
            onViewDetails={handleViewDetails}
            onAddToCart={handleAddToCart}
            onPurchaseAiCredits={handlePurchaseAiCredits}
            onPurchaseTemplateEditCredits={handlePurchaseTemplateEditCredits}
            onBuyProductById={handleBuyProductById}
            onUserUpdated={(nextU) => setUser(nextU)}
            onNavigate={navigate}
          />
        )}

        {route === 'cart' && (
          <CartView
            items={cart}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveCartItem}
            onNavigate={navigate}
          />
        )}

        {route === 'checkout' && (
          <CheckoutView
            items={cart}
            creditPackCount={creditPackCount}
            creditPackType={creditPackType}
            aiLogoPrice={aiLogoPrice}
            templateEditPrice={templateEditPrice}
            user={user}
            token={authToken}
            stripeConfigured={stripeConfigured}
            jazzCashConfigured={jazzCashConfigured}
            onClearCreditPack={() => setCreditPackCount(null)}
            onOrderComplete={(order, updatedUser) => {
              if (order.orderType === 'products') setCart([]);
              if (updatedUser) setUser(updatedUser);
              fetchCatalog();
              setConfirmedOrder(order);
              navigate('orders');
              showToast(`Payment verified — Order ${order.orderNumber} confirmed`);
            }}
            onNavigate={navigate}
          />
        )}

        {route === 'orders' && (
          <OrdersView token={authToken} confirmedOrder={confirmedOrder} onNavigate={navigate} />
        )}

        {route === 'login' && (
          <CustomerLoginView
            onSuccess={(token, u) => {
              setAuthToken(token);
              setUser(u);
              fetchCatalog(token);
              navigate(u.role === 'admin' ? 'admin-dashboard' : 'home');
              showToast(`Welcome back, ${u.fullName}`);
            }}
            onNavigate={navigate}
          />
        )}

        {route === 'register' && (
          <CustomerRegisterView
            onSuccess={(token, u) => {
              setAuthToken(token);
              setUser(u);
              fetchCatalog(token);
              navigate('home');
              showToast('Account created — 1 Free AI Logo unlocked');
            }}
            onNavigate={navigate}
          />
        )}

        {route === 'about' && <AboutView onNavigate={navigate} />}

        {route === 'contact' && <ContactView />}

        {route === 'terms' && <TermsView onNavigate={navigate} />}

        {route === 'privacy' && <PrivacyView onNavigate={navigate} />}

        {route === 'admin-login' && (
          <AdminLoginView
            hasAdmin={hasAdmin}
            primaryAdminEmail={primaryAdminEmail}
            envAdminConfigured={envAdminConfigured}
            onClaimed={() => setHasAdmin(true)}
            onSuccess={(token, u) => {
              setAuthToken(token);
              setUser(u);
              fetchCatalog(token);
              navigate('admin-dashboard');
              showToast('Signed in to Admin Dashboard');
            }}
          />
        )}

        {route === 'admin-dashboard' && authToken && user?.role === 'admin' && (
          <AdminDashboardView
            token={authToken}
            adminName={user.fullName}
            onRefreshCatalog={() => fetchCatalog()}
            onRefreshStatus={() => fetchStatus()}
            onLogout={() => {
              setAuthToken(null);
              setUser(null);
              fetchCatalog(null);
              navigate('home');
              showToast('Signed out of Admin Dashboard');
            }}
          />
        )}
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}
