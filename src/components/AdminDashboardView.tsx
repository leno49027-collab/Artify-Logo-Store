import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, Sparkles, Upload, LogOut, DollarSign, ShieldCheck } from 'lucide-react';
import type { Category, ContactMessage, Order, Product } from '../types';

interface AdminUserRow {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  freeAiLogosUsed?: number;
  aiPaidCredits?: number;
  purchasedProductIds?: number[];
  createdAt: string;
}

interface AdminDashboardViewProps {
  token: string;
  adminName: string;
  onRefreshCatalog: () => Promise<void>;
  onRefreshStatus: () => Promise<void>;
  onLogout: () => void;
}

type AdminTab = 'products' | 'add-product' | 'categories' | 'ai-settings' | 'orders' | 'users' | 'messages';

export function AdminDashboardView({
  token,
  adminName,
  onRefreshCatalog,
  onRefreshStatus,
  onLogout,
}: AdminDashboardViewProps) {
  const [tab, setTab] = useState<AdminTab>('products');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [stats, setStats] = useState({
    products: 0,
    freeProducts: 0,
    premiumProducts: 0,
    customers: 0,
    orders: 0,
    messages: 0,
    aiDesigns: 0,
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);

  // Filter state for products tab
  const [tierFilter, setTierFilter] = useState<'all' | 'free' | 'premium'>('all');
  const [catFilter, setCatFilter] = useState<number | 'all'>('all');
  const [swapModalProduct, setSwapModalProduct] = useState<Product | null>(null);
  const [swapTargetFreeId, setSwapTargetFreeId] = useState<number | ''>('');
  const [swapDemotePrice, setSwapDemotePrice] = useState('19.00');

  // Add / Edit Product State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState<number>(1);
  const [prodIsFree, setProdIsFree] = useState(false);
  const [prodPrice, setProdPrice] = useState('25.00');
  const [prodFormat, setProdFormat] = useState('SVG, AI, PNG, PDF');
  const [prodFeatured, setProdFeatured] = useState(false);
  const [prodReplaceFreeId, setProdReplaceFreeId] = useState<string>('');
  const [prodImageFile, setProdImageFile] = useState<File | null>(null);
  const [prodPreviewUrl, setProdPreviewUrl] = useState<string | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [aiDescLoading, setAiDescLoading] = useState(false);

  // Category Form State
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // AI Logo Pricing State
  const [aiLogoPrice, setAiLogoPrice] = useState('9.99');
  const [savingSettings, setSavingSettings] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.ok) {
        setStats(json.stats);
        const catMap = new Map<number, Category>((json.categories || []).map((c: Category) => [c.id, c]));
        const hydratedProducts = (json.products || []).map((p: Product) => ({
          ...p,
          categoryName: catMap.get(p.categoryId)?.name || 'Uncategorized',
          categorySlug: catMap.get(p.categoryId)?.slug || 'uncategorized',
        }));
        setProducts(hydratedProducts);
        setCategories(json.categories || []);
        setOrders(json.orders || []);
        setUsers(json.users || []);
        setMessages(json.messages || []);
        if (json.settings?.aiLogoPrice !== undefined) {
          setAiLogoPrice(String(json.settings.aiLogoPrice));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [token]);

  const resetProductForm = () => {
    setEditingId(null);
    setProdName('');
    setProdDesc('');
    setProdCategoryId(categories[0]?.id || 1);
    setProdIsFree(false);
    setProdPrice('25.00');
    setProdFormat('SVG, AI, PNG, PDF');
    setProdFeatured(false);
    setProdReplaceFreeId('');
    setProdImageFile(null);
    setProdPreviewUrl(null);
  };

  const startEditProduct = (p: Product) => {
    setEditingId(p.id);
    setProdName(p.name);
    setProdDesc(p.description);
    setProdCategoryId(p.categoryId);
    setProdIsFree(p.isFree);
    setProdPrice(p.isFree ? '0.00' : String(p.price));
    setProdFormat(p.fileFormat);
    setProdFeatured(p.isFeatured);
    setProdReplaceFreeId('');
    setProdImageFile(null);
    setProdPreviewUrl(p.imagePath);
    setTab('add-product');
  };

  const handleImagePick = (file: File | null) => {
    setProdImageFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => setProdPreviewUrl(String(ev.target?.result || ''));
      reader.readAsDataURL(file);
    }
  };

  const handleAiSuggestDescription = async () => {
    if (!prodName.trim()) {
      setNotice({ type: 'error', text: 'Enter a Product Name first so AI can draft a description.' });
      return;
    }
    setAiDescLoading(true);
    setNotice(null);
    const catName = categories.find((c) => c.id === prodCategoryId)?.name || 'Digital Design';
    try {
      const res = await fetch('/api/ai/description', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productName: prodName,
          categoryName: catName,
          notes: prodDesc,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setNotice({ type: 'error', text: json.message || 'AI description suggestion unavailable.' });
      } else {
        const keywords = (json.data.keywords || []).join(', ');
        setProdDesc(`${json.data.description}${keywords ? `\n\nSuggested Keywords: ${keywords}` : ''}`);
        setNotice({ type: 'success', text: 'AI draft inserted. Edit anything before clicking Publish.' });
      }
    } catch {
      setNotice({ type: 'error', text: 'Could not reach AI service.' });
    } finally {
      setAiDescLoading(false);
    }
  };

  const handleProductSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!editingId && !prodImageFile) {
      setNotice({ type: 'error', text: 'Please upload a product image from your computer.' });
      return;
    }
    setSavingProduct(true);
    try {
      const formData = new FormData();
      formData.append('name', prodName);
      formData.append('description', prodDesc);
      formData.append('categoryId', String(prodCategoryId));
      formData.append('isFree', String(prodIsFree));
      formData.append('price', prodIsFree ? '0' : prodPrice);
      formData.append('fileFormat', prodFormat);
      formData.append('isFeatured', String(prodFeatured));
      if (prodIsFree && prodReplaceFreeId) {
        formData.append('replaceFreeId', prodReplaceFreeId);
      }
      if (prodImageFile) {
        formData.append('image', prodImageFile);
      }

      const url = editingId ? `/api/admin/products/${editingId}` : '/api/admin/products';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const json = await res.json();
      if (!json.ok) {
        setNotice({ type: 'error', text: json.message || 'Failed to save product.' });
      } else {
        setNotice({ type: 'success', text: editingId ? 'Product updated successfully.' : 'Product published to the marketplace.' });
        resetProductForm();
        await loadOverview();
        await onRefreshCatalog();
        setTab('products');
      }
    } catch {
      setNotice({ type: 'error', text: 'Network error saving product.' });
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleTier = async (p: Product, makeFree: boolean) => {
    setNotice(null);
    const otherFree = products.filter((item) => item.categoryId === p.categoryId && item.isFree && item.id !== p.id);
    if (makeFree && otherFree.length >= 3) {
      setSwapModalProduct(p);
      setSwapTargetFreeId(otherFree[0].id);
      setSwapDemotePrice('19.00');
      return;
    }

    const res = await fetch(`/api/admin/products/${p.id}/tier`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        isFree: makeFree,
        price: makeFree ? 0 : p.price > 0 ? p.price : 19,
      }),
    });
    const json = await res.json();
    if (!json.ok) {
      setNotice({ type: 'error', text: json.message || 'Could not update product tier.' });
    } else {
      setNotice({
        type: 'success',
        text: `"${p.name}" updated to ${makeFree ? 'FREE' : 'PREMIUM'}.`,
      });
      await loadOverview();
      await onRefreshCatalog();
    }
  };

  const handleConfirmSwapFree = async (e: FormEvent) => {
    e.preventDefault();
    if (!swapModalProduct || !swapTargetFreeId) return;
    const res = await fetch(`/api/admin/products/${swapModalProduct.id}/tier`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        isFree: true,
        replaceFreeId: Number(swapTargetFreeId),
        replacePrice: Number(swapDemotePrice) || 19,
      }),
    });
    const json = await res.json();
    if (!json.ok) {
      setNotice({ type: 'error', text: json.message || 'Swap failed.' });
    } else {
      setNotice({
        type: 'success',
        text: `Swapped Free slot cleanly: "${swapModalProduct.name}" is now FREE.`,
      });
      setSwapModalProduct(null);
      await loadOverview();
      await onRefreshCatalog();
    }
  };

  const handleDeleteProduct = async (id: number) => {
    const res = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (json.ok) {
      setNotice({ type: 'success', text: 'Product deleted from catalog.' });
      await loadOverview();
      await onRefreshCatalog();
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: newCatName, description: newCatDesc }),
    });
    const json = await res.json();
    if (json.ok) {
      setNewCatName('');
      setNewCatDesc('');
      setNotice({ type: 'success', text: 'Category created.' });
      await loadOverview();
      await onRefreshCatalog();
    } else {
      setNotice({ type: 'error', text: json.message || 'Could not add category.' });
    }
  };

  const handleDeleteCategory = async (id: number) => {
    const res = await fetch(`/api/admin/categories/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (json.ok) {
      await loadOverview();
      await onRefreshCatalog();
    } else {
      setNotice({ type: 'error', text: json.message || 'Cannot delete category.' });
    }
  };

  const handleSaveAiSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ aiLogoPrice: Number(aiLogoPrice) }),
      });
      const json = await res.json();
      if (!json.ok) {
        setNotice({ type: 'error', text: json.message || 'Failed to save AI price.' });
      } else {
        setNotice({ type: 'success', text: `Paid AI Logo price updated to $${json.settings.aiLogoPrice.toFixed(2)}.` });
        await onRefreshStatus();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleOrderStatusChange = async (orderId: number, orderStatus: string) => {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ orderStatus }),
    });
    const json = await res.json();
    if (json.ok) {
      await loadOverview();
    }
  };

  const handleMarkMessageRead = async (id: number) => {
    const res = await fetch(`/api/admin/messages/${id}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await loadOverview();
    }
  };

  const existingFreeInFormCat = products.filter(
    (p) => p.categoryId === prodCategoryId && p.isFree && p.id !== editingId
  );

  const visibleProducts = products
    .filter((p) => {
      if (tierFilter === 'free' && !p.isFree) return false;
      if (tierFilter === 'premium' && p.isFree) return false;
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      return true;
    })
    .sort((a, b) => (a.isFree !== b.isFree ? (a.isFree ? -1 : 1) : 0));

  return (
    <section className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-semibold text-blue-700">Artify Secure Administration</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as {adminName} &middot; Manage Free (2/category) &amp; Premium products, logo pricing, and orders
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              resetProductForm();
              setTab('add-product');
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Catalog Split (Free / Premium)</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {stats.freeProducts} <span className="text-sm font-normal text-slate-400">/</span> {stats.premiumProducts}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Paid AI Logo Price</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-blue-700">
            ${Number(aiLogoPrice || 9.99).toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Registered Customers</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">{stats.customers}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Verified Orders</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">{stats.orders}</div>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 rounded-xl bg-slate-100 p-1.5 w-fit">
        {(
          [
            ['products', 'Products & Tiers'],
            ['add-product', editingId ? 'Edit Product' : 'Add Product'],
            ['ai-settings', 'Logo Pricing'],
            ['categories', 'Categories'],
            ['orders', 'Orders & Payments'],
            ['users', 'Users & Logo Quota'],
            ['messages', 'Messages'],
          ] as Array<[AdminTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`mb-6 rounded-xl border p-4 text-sm ${
            notice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {notice.text}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading admin data...</div>
      ) : (
        <>
          {tab === 'products' && (
            <div className="space-y-6">
              {/* Category Free-Slot Overview */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Category Free-Slot Allocation (3 Free Per Category)</h2>
                  <span className="text-xs text-slate-500">Free designs appear first; remaining designs are paid Premium</span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {categories.map((c) => {
                    const freeCount = products.filter((p) => p.categoryId === c.id && p.isFree).length;
                    const premCount = products.filter((p) => p.categoryId === c.id && !p.isFree).length;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCatFilter(catFilter === c.id ? 'all' : c.id)}
                        className={`rounded-lg border p-3 text-left text-xs transition-colors cursor-pointer ${
                          catFilter === c.id ? 'border-blue-700 bg-blue-50' : 'border-slate-200 bg-slate-50 hover:bg-white'
                        }`}
                      >
                        <div className="font-semibold text-slate-900 truncate">{c.name}</div>
                        <div className="mt-1 flex items-center justify-between font-mono text-[11px]">
                          <span className={freeCount === 3 ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                            {freeCount}/3 Free
                          </span>
                          <span className="text-slate-500">{premCount} Prem</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {(['all', 'free', 'premium'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTierFilter(t)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                        tierFilter === t
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {t === 'all' ? 'All Products' : t === 'free' ? 'Free Only (3/Cat)' : 'Premium Only'}
                    </button>
                  ))}
                  {catFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setCatFilter('all')}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Clear Category Filter
                    </button>
                  )}
                </div>
                <span className="font-mono text-xs text-slate-500">{visibleProducts.length} shown</span>
              </div>

              {swapModalProduct && (
                <form
                  onSubmit={handleConfirmSwapFree}
                  className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-3"
                >
                  <div className="text-sm font-semibold text-amber-950">
                    Swap Free Slot in {swapModalProduct.categoryName}
                  </div>
                  <p className="text-xs text-amber-900">
                    This category already has 3 Free designs. Choose which existing Free design to move to Premium so{' '}
                    <strong>{swapModalProduct.name}</strong> can become Free:
                  </p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <select
                      value={swapTargetFreeId}
                      onChange={(e) => setSwapTargetFreeId(Number(e.target.value))}
                      className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs sm:col-span-2"
                    >
                      {products
                        .filter((item) => item.categoryId === swapModalProduct.categoryId && item.isFree)
                        .map((f) => (
                          <option key={f.id} value={f.id}>
                            Move "{f.name}" to Premium
                          </option>
                        ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={swapDemotePrice}
                      onChange={(e) => setSwapDemotePrice(e.target.value)}
                      placeholder="Premium Price ($)"
                      className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-mono"
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      Confirm Swap
                    </button>
                    <button
                      type="button"
                      onClick={() => setSwapModalProduct(null)}
                      className="rounded-lg border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Preview</th>
                      <th className="px-4 py-3">Product Name</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Tier</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleProducts.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3">
                          <img
                            src={p.imagePath}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="h-12 w-16 rounded-md border border-slate-200 object-cover"
                          />
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{p.name}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{p.categoryName}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                              p.isFree ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-900 text-white'
                            }`}
                          >
                            {p.isFree ? 'FREE' : 'PREMIUM'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums font-semibold">
                          {p.isFree ? '$0.00' : `$${p.price.toFixed(2)}`}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleTier(p, !p.isFree)}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                            >
                              {p.isFree ? 'Make Premium' : 'Make Free'}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditProduct(p)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'add-product' && (
            <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 md:p-8">
              <h2 className="text-xl font-semibold text-slate-900">
                {editingId ? 'Edit Digital Product' : 'Add New Digital Product'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Upload artwork manually, assign Free (max 2 per category) or Premium pricing, and publish.
              </p>

              <form onSubmit={handleProductSubmit} className="mt-6 space-y-5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {editingId ? 'Replace Product Image (Optional)' : 'Product Image Upload (JPG, PNG, WEBP, GIF, SVG)'}
                  </label>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600 hover:bg-slate-100">
                    <Upload className="h-4 w-4" />
                    <span>{prodImageFile ? prodImageFile.name : 'Choose image file from computer'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                      onChange={(e) => handleImagePick(e.target.files?.[0] || null)}
                      className="sr-only"
                    />
                  </label>
                  {prodPreviewUrl && (
                    <img
                      src={prodPreviewUrl}
                      alt="Product preview"
                      className="mt-3 h-40 w-56 rounded-lg border border-slate-200 object-cover"
                    />
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Product Name</label>
                  <input
                    type="text"
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="e.g., Minimalist Botanical Bakery Logo"
                    className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                    required
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Category</label>
                    <select
                      value={prodCategoryId}
                      onChange={(e) => setProdCategoryId(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Tier Status</label>
                    <select
                      value={prodIsFree ? 'free' : 'premium'}
                      onChange={(e) => {
                        const isFree = e.target.value === 'free';
                        setProdIsFree(isFree);
                        if (isFree) setProdPrice('0.00');
                        else if (Number(prodPrice) <= 0) setProdPrice('19.00');
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                    >
                      <option value="premium">Premium (Requires Payment)</option>
                      <option value="free">Free ($0.00 Direct Download)</option>
                    </select>
                  </div>
                </div>

                {prodIsFree && existingFreeInFormCat.length >= 3 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-2">
                    <div>
                      This category already has 3 Free products. Pick one to move to Premium so this product can take its Free slot:
                    </div>
                    <select
                      value={prodReplaceFreeId}
                      onChange={(e) => setProdReplaceFreeId(e.target.value)}
                      className="w-full rounded-md border border-amber-300 bg-white px-3 py-2 text-xs"
                      required
                    >
                      <option value="">-- Select Free product to move to Premium --</option>
                      {existingFreeInFormCat.map((item) => (
                        <option key={item.id} value={String(item.id)}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Price (USD) {prodIsFree && '— Locked at $0.00 for Free Tier'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={prodIsFree ? '0' : '0.50'}
                      disabled={prodIsFree}
                      value={prodIsFree ? '0.00' : prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono disabled:bg-slate-100"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Included File Formats</label>
                    <input
                      type="text"
                      value={prodFormat}
                      onChange={(e) => setProdFormat(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">Product Description</label>
                    <button
                      type="button"
                      onClick={handleAiSuggestDescription}
                      disabled={aiDescLoading}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                      {aiDescLoading ? 'Writing Draft...' : 'Suggest Description with AI'}
                    </button>
                  </div>
                  <textarea
                    rows={5}
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="Enter product description manually, or click 'Suggest Description with AI' and edit before publishing..."
                    className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                    required
                  />
                </div>

                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={prodFeatured}
                    onChange={(e) => setProdFeatured(e.target.checked)}
                  />
                  Feature this design on the homepage
                </label>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={savingProduct}
                    className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                  >
                    {savingProduct ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Product'}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        resetProductForm();
                        setTab('products');
                      }}
                      className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}

          {tab === 'ai-settings' && (
            <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-6 md:p-8 space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Custom Logo Pricing Configuration</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Every registered user receives 1 Free custom logo creation &amp; unlock. Set the unit price charged per additional logo credit.
                </p>
              </div>
              <form onSubmit={handleSaveAiSettings} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Price Per Paid Logo Credit (USD)
                  </label>
                  <div className="relative">
                    <DollarSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="number"
                      step="0.01"
                      min="0.50"
                      max="1000"
                      value={aiLogoPrice}
                      onChange={(e) => setAiLogoPrice(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-4 text-sm font-mono"
                      required
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
                >
                  {savingSettings ? 'Saving...' : 'Save Logo Price'}
                </button>
              </form>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  Backend Quota &amp; Security Enforcement
                </div>
                <p>Free quota (1/user) and paid credits are stored and enforced server-side against user accounts. Live SVG previews do not consume credits until saved &amp; unlocked.</p>
              </div>
            </div>
          )}

          {tab === 'categories' && (
            <div className="grid gap-8 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="text-lg font-semibold text-slate-900">Add New Category</h2>
                <form onSubmit={handleAddCategory} className="mt-4 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Category Name</label>
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Description</label>
                    <textarea
                      rows={3}
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
                  >
                    Add Category
                  </button>
                </form>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Free / Premium</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {categories.map((c) => {
                      const inUse = products.some((p) => p.categoryId === c.id);
                      const freeCount = products.filter((p) => p.categoryId === c.id && p.isFree).length;
                      const premCount = products.filter((p) => p.categoryId === c.id && !p.isFree).length;
                      return (
                        <tr key={c.id}>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{c.name}</div>
                            <div className="font-mono text-xs text-slate-400">{c.slug}</div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">
                            {freeCount} Free / {premCount} Prem
                          </td>
                          <td className="px-4 py-3">
                            {inUse ? (
                              <span className="text-xs text-slate-400">In use</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(c.id)}
                                className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Order #</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Type &amp; Gateway</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-slate-500">No orders placed yet.</td>
                    </tr>
                  ) : (
                    orders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-mono text-xs font-semibold">{o.orderNumber}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{o.customerName}</div>
                          <div className="text-xs text-slate-500">{o.customerEmail} &middot; {o.customerPhone}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div className="font-medium text-slate-800">
                            {o.orderType === 'ai_credits' ? `AI Credits (${o.aiCreditsGranted || 1}x)` : 'Marketplace Design(s)'}
                          </div>
                          <div>{o.gateway}</div>
                          <div className="font-mono text-slate-400">{o.transactionRef}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold uppercase text-emerald-700">
                            {o.paymentStatus || 'paid'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums font-semibold">${o.totalAmount.toFixed(2)}</td>
                        <td className="px-4 py-3">
                          <select
                            value={o.orderStatus}
                            onChange={(e) => handleOrderStatusChange(o.id, e.target.value)}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs"
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'users' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Free AI Logo</th>
                    <th className="px-4 py-3">Paid AI Credits</th>
                    <th className="px-4 py-3">Unlocked Items</th>
                    <th className="px-4 py-3">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-slate-500">No registered users yet.</td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-medium text-slate-900">{u.fullName}</td>
                        <td className="px-4 py-3 text-slate-600">{u.email}</td>
                        <td className="px-4 py-3 capitalize text-slate-700">{u.role}</td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {(u.freeAiLogosUsed || 0) >= 1 ? (
                            <span className="text-slate-500">Used (1/1)</span>
                          ) : (
                            <span className="text-emerald-700 font-semibold">1 Available</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-blue-700">
                          {u.aiPaidCredits || 0}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">
                          {u.purchasedProductIds?.length || 0} unlocked
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{u.createdAt.slice(0, 10)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'messages' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Sender</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Message</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {messages.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-slate-500">No contact messages received yet.</td>
                    </tr>
                  ) : (
                    messages.map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{m.name}</div>
                          <div className="text-xs text-slate-500">{m.email}</div>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{m.subject}</td>
                        <td className="px-4 py-3 text-slate-600 max-w-md">{m.message}</td>
                        <td className="px-4 py-3">
                          {m.isRead ? (
                            <span className="text-xs text-slate-400">Read</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleMarkMessageRead(m.id)}
                              className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Mark Read
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
