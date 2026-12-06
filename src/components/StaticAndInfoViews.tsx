import { useState, type FormEvent } from 'react';
import { Phone, MessageSquare, Download, Lock, CheckCircle2, Sparkles, ShoppingBag, CreditCard } from 'lucide-react';
import type { Category, PageRoute, Product } from '../types';
import { ProductCard } from './ProductCard';
import { downloadProtectedAsset, type ExportFormat } from '../utils/exportImage';

export function CategoriesView({
  categories,
  onSelectCategory,
}: {
  categories: Category[];
  onSelectCategory: (slug: string) => void;
}) {
  return (
    <section className="mx-auto max-w-6xl px-6 py-12">
      <div className="mb-8">
        <p className="text-xs font-semibold text-blue-700">Browse by Discipline</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">Design Categories</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          Discover studio-crafted collections featuring free starter downloads in every category alongside signature commercial brand assets ready to launch.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {categories.map((cat) => (
          <article key={cat.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between font-mono text-xs text-slate-500">
              <span>{cat.productCount ?? 0} total design(s)</span>
              <span>
                {cat.freeCount ?? 0} Free &middot; {cat.premiumCount ?? 0} Premium
              </span>
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold text-slate-900">{cat.name}</h2>
            <p className="mt-2 flex-1 text-sm text-slate-600">{cat.description}</p>
            <button
              type="button"
              onClick={() => onSelectCategory(cat.slug)}
              className="mt-5 w-fit rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              Browse {cat.name}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ProductDetailView({
  product,
  related,
  authToken,
  onAddToCart,
  onBuyNow,
  onViewDetails,
  onQuickDownload,
  onOpenInEditor,
  onNavigate,
}: {
  product: Product;
  related: Product[];
  authToken: string | null;
  onAddToCart: (p: Product) => void;
  onBuyNow: (p: Product) => void;
  onViewDetails: (p: Product) => void;
  onQuickDownload: (p: Product) => void;
  onOpenInEditor: (product: Product) => void;
  onNavigate: (route: PageRoute) => void;
}) {
  const [downloadingFmt, setDownloadingFmt] = useState<ExportFormat | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const canDownload = Boolean(product.isFree || product.isUnlocked);

  const handleDownload = async (format: ExportFormat) => {
    setDownloadingFmt(format);
    setDownloadError(null);
    try {
      await downloadProtectedAsset(
        `/api/products/${product.id}/download`,
        product.name,
        format,
        authToken
      );
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingFmt(null);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-12">
      <div className="mb-6 flex items-center gap-2 text-xs text-slate-500">
        <button type="button" onClick={() => onNavigate('explore')} className="hover:text-slate-900 cursor-pointer">
          Explore
        </button>
        <span aria-hidden="true">&middot;</span>
        <span>{product.categoryName}</span>
        <span aria-hidden="true">&middot;</span>
        <span className="text-slate-800">{product.name}</span>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 lg:col-span-7">
          <span
            className={`absolute left-4 top-4 z-10 rounded-md px-3 py-1 text-xs font-bold tracking-wide shadow-sm ${
              product.isFree ? 'bg-emerald-600 text-white' : product.isUnlocked ? 'bg-blue-700 text-white' : 'bg-slate-900 text-white'
            }`}
          >
            {product.isFree ? 'FREE DESIGN' : product.isUnlocked ? 'PURCHASED & UNLOCKED' : 'PREMIUM DESIGN'}
          </span>
          <img
            src={product.imagePath}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="aspect-[4/3] w-full object-cover"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 md:p-8 lg:col-span-5">
          <div className="text-xs font-semibold text-blue-700">{product.categoryName}</div>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">{product.name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            {product.isFree ? (
              <span className="font-mono text-2xl font-bold text-emerald-700">Free ($0.00)</span>
            ) : (
              <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                ${product.price.toFixed(2)}
              </span>
            )}
            {!product.isFree && product.isUnlocked && (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Purchased &amp; Unlocked
              </span>
            )}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600">{product.description}</p>

          <div className="my-6 space-y-2 border-y border-slate-100 py-4 text-xs text-slate-600">
            <div><strong className="text-slate-900">Deliverable Formats:</strong> {product.fileFormat}</div>
            <div><strong className="text-slate-900">Export Options:</strong> Instant PNG, JPG &amp; Print-Ready PDF</div>
            <div><strong className="text-slate-900">Licensing:</strong> Commercial &amp; Personal Use</div>
          </div>

          {downloadError && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {downloadError}
            </div>
          )}

          {canDownload ? (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-700">
                {product.isFree ? 'Free Instant Download (No Payment Required):' : 'Unlocked Commercial Downloads:'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['png', 'jpg', 'pdf'] as ExportFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    disabled={downloadingFmt !== null}
                    onClick={() => handleDownload(fmt)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2.5 text-xs font-semibold uppercase text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloadingFmt === fmt ? '...' : fmt}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onOpenInEditor(product)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                Add Brand Name &amp; Edit Template
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                <span>
                  <strong>Payment Required:</strong> Purchase this Premium design once to unlock high-resolution PNG, JPG, and print-ready PDF downloads.
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onBuyNow(product)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
                >
                  <CreditCard className="h-4 w-4" />
                  Buy Now (${product.price.toFixed(2)})
                </button>
                <button
                  type="button"
                  onClick={() => onAddToCart(product)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Add to Cart
                </button>
              </div>
              <button
                type="button"
                onClick={() => onOpenInEditor(product)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                Preview With Your Brand Name in Editor
              </button>
              {!authToken && (
                <p className="text-[11px] text-slate-500">
                  Sign in before checkout to keep purchased designs permanently unlocked in your account.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <div className="mt-16">
          <h2 className="mb-6 font-display text-2xl font-bold text-slate-900">
            More in {product.categoryName}
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onViewDetails={onViewDetails}
                onAddToCart={onAddToCart}
                onQuickDownload={onQuickDownload}
                onEditTemplate={onOpenInEditor}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function AboutView({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  return (
    <section className="mx-auto max-w-6xl px-6 py-12 space-y-10">
      <div className="grid gap-8 lg:grid-cols-12 items-center">
        <div className="lg:col-span-7">
          <p className="text-xs font-semibold text-blue-700">About Artify</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-slate-900 text-balance">
            Curated digital craftsmanship with full creator control.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Artify is a digital art and logo marketplace built to showcase original brand marks, botanical illustrations, social media templates, and exhibition posters. Every category provides 3 Free designs for immediate download alongside Premium commercial suites, a browser-based SVG Logo Creator, and an interactive Design Editor.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              Explore Catalog
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai-studio')}
              className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              Open Logo Studio &amp; Editor
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-lg font-semibold text-slate-900">Marketplace Tiers &amp; Licensing</h2>
          <p className="mt-2 text-sm text-slate-600">
            Artify combines free starter resources with commercial brand suites and browser-based logo customization.
          </p>
          <ul className="mt-4 list-disc space-y-1.5 pl-4 text-xs text-slate-600">
            <li>3 curated Free designs available in every catalog category</li>
            <li>Premium designs unlocked permanently after one-time checkout</li>
            <li>1 Free custom logo per registered customer account</li>
            <li>Instant SVG, PNG, JPG, and print-ready PDF exports</li>
          </ul>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ContactView() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    setStatus(null);
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const json = await res.json();
      if (!json.ok) {
        setStatus({ type: 'error', text: json.message || 'Could not send message.' });
      } else {
        setStatus({ type: 'success', text: 'Your message has been saved and is visible in the Admin Dashboard.' });
        setName('');
        setEmail('');
        setSubject('');
        setMessage('');
      }
    } catch {
      setStatus({ type: 'error', text: 'Network error sending message.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-12">
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="rounded-xl border border-slate-200 bg-white p-6 md:p-8 lg:col-span-5">
          <p className="text-xs font-semibold text-blue-700">Direct Contact</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">Contact Us</h1>
          <p className="mt-2 text-sm text-slate-600">
            Have a custom branding request or order question? Reach out directly or submit the inquiry form.
          </p>

          <div className="mt-6 space-y-4 border-t border-slate-100 pt-6 text-sm">
            <div>
              <div className="text-xs text-slate-500">Contact Name</div>
              <div className="font-semibold text-slate-900">Aleena Zainab</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Phone</div>
              <a href="tel:03467467950" className="inline-flex items-center gap-1.5 font-mono font-medium text-blue-700 hover:underline">
                <Phone className="h-3.5 w-3.5" />
                03467467950
              </a>
            </div>
            <div>
              <div className="text-xs text-slate-500">WhatsApp</div>
              <a
                href="https://wa.me/923467467950"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chat on WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 md:p-8 lg:col-span-7">
          <h2 className="text-xl font-semibold text-slate-900">Send a Message</h2>

          {status && (
            <div
              className={`mt-4 rounded-lg border p-3 text-sm ${
                status.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              {status.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Your Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                  required
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Message</label>
              <textarea
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                required
              />
            </div>
            <button
              type="submit"
              disabled={sending}
              className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              {sending ? 'Sending...' : 'Submit Message'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

export function TermsView({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  return (
    <section className="mx-auto max-w-4xl px-6 py-12">
      <div className="rounded-xl border border-slate-200 bg-white p-8 md:p-10">
        <p className="text-xs font-semibold text-blue-700">Legal Agreement</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">Terms &amp; Conditions</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated: December 2026 &middot; Artify Digital Art &amp; Logo Marketplace</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-600">
          <div>
            <h2 className="text-base font-semibold text-slate-900">1. Acceptance of Terms</h2>
            <p className="mt-1.5">
              By browsing, registering an account, downloading Free designs, creating logos in the Logo Studio, or purchasing Premium products on Artify, you agree to comply with these Terms &amp; Conditions.
            </p>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">2. Free &amp; Premium Design Licensing</h2>
            <p className="mt-1.5">
              Each catalog category includes 3 Free designs for immediate download, while remaining designs require a one-time Premium purchase. Upon download of a Free design or completed payment for a Premium design, Artify grants you a non-exclusive, worldwide license to use the artwork for personal and commercial branding, websites, social media, and printed materials.
            </p>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">3. Prohibited Uses</h2>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li>You may not resell, redistribute, or sublicense raw Artify design files as standalone stock assets or templates on competing marketplaces.</li>
              <li>You may not attempt to bypass payment verification, download gates, or free-quota limits.</li>
              <li>Automated scraping or unauthorized access to admin endpoints is strictly prohibited.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">4. Browser Logo Creator &amp; Free Quota</h2>
            <p className="mt-1.5">
              Registered customer accounts receive 1 Free custom logo generation in the browser-based SVG &amp; Canvas Logo Creator. Additional custom logo credits can be purchased through checkout. Customizations exported by you belong to your brand project subject to these Terms.
            </p>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">5. Payments, Delivery &amp; Support</h2>
            <p className="mt-1.5">
              All products on Artify are digital downloads delivered immediately after checkout confirmation in SVG, PNG, JPG, and PDF formats. Because digital files are delivered instantaneously, refunds are evaluated case-by-case for duplicate charges or verified technical defects.
            </p>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">6. Contact Information</h2>
            <p className="mt-1.5">
              For licensing questions or order support, contact Aleena Zainab at{' '}
              <a href="tel:03467467950" className="font-medium text-blue-700 hover:underline">
                03467467950
              </a>{' '}
              or reach us through the{' '}
              <button type="button" onClick={() => onNavigate('contact')} className="font-medium text-blue-700 hover:underline cursor-pointer">
                Contact Us
              </button>{' '}
              page.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            Read Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            Explore Designs
          </button>
        </div>
      </div>
    </section>
  );
}

export function PrivacyView({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  return (
    <section className="mx-auto max-w-4xl px-6 py-12">
      <div className="rounded-xl border border-slate-200 bg-white p-8 md:p-10">
        <p className="text-xs font-semibold text-blue-700">Data Protection</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-slate-900">Privacy Policy</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated: December 2026 &middot; Artify Digital Art &amp; Logo Marketplace</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-600">
          <div>
            <h2 className="text-base font-semibold text-slate-900">1. Information We Collect</h2>
            <p className="mt-1.5">
              When you register on Artify, place an order, or submit a contact inquiry, we collect only the details needed to operate your account and deliver your purchases: your full name, email address, phone number (if provided at checkout), order history, and saved custom logo records.
            </p>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">2. How We Use Your Information</h2>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li>To authenticate your account and enforce your 1 Free custom logo quota and unlocked Premium purchases.</li>
              <li>To process payments, verify order references, and provide ongoing access to downloaded designs.</li>
              <li>To respond to customer support requests sent via the Contact Us page.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">3. Local Logo Generation &amp; File Exports</h2>
            <p className="mt-1.5">
              Custom logo creation and image editing in the Artify SVG &amp; Canvas Logo Studio run directly in your browser. Exported SVG, PNG, JPG, and PDF files are generated locally without sending your business name or brand artwork to third-party AI image APIs.
            </p>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">4. Account Security &amp; Data Storage</h2>
            <p className="mt-1.5">
              Passwords are stored using salted cryptographic hashes, and authentication tokens remain scoped to your active session. We do not sell, rent, or trade your personal contact information with external marketers.
            </p>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">5. Your Rights &amp; Contact</h2>
            <p className="mt-1.5">
              You may request updates or removal of your account data or contact inquiries at any time by calling{' '}
              <a href="tel:03467467950" className="font-medium text-blue-700 hover:underline">
                03467467950
              </a>{' '}
              or messaging us via the{' '}
              <button type="button" onClick={() => onNavigate('contact')} className="font-medium text-blue-700 hover:underline cursor-pointer">
                Contact Us
              </button>{' '}
              form.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
          <button
            type="button"
            onClick={() => onNavigate('terms')}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            Read Terms &amp; Conditions
          </button>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            Explore Designs
          </button>
        </div>
      </div>
    </section>
  );
}
