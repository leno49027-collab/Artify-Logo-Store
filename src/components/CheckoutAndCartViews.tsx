import { useState, type FormEvent } from 'react';
import { Trash2, ShieldCheck, Sparkles } from 'lucide-react';
import type { AuthUser, CartItem, Order, PageRoute } from '../types';

interface CartViewProps {
  items: CartItem[];
  onUpdateQty: (productId: number, qty: number) => void;
  onRemoveItem: (productId: number) => void;
  onNavigate: (route: PageRoute) => void;
}

export function CartView({ items, onUpdateQty, onRemoveItem, onNavigate }: CartViewProps) {
  const total = items.reduce((sum, item) => sum + (item.product.isFree ? 0 : item.product.price) * item.quantity, 0);

  return (
    <section className="mx-auto max-w-5xl px-6 py-12">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900">Shopping Cart</h1>
          <p className="mt-1 text-sm text-slate-600">Review your selected digital products before checkout.</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('explore')}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Continue Browsing
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <h2 className="text-lg font-semibold text-slate-900">Your cart is empty</h2>
          <p className="mt-1 text-sm text-slate-600">Explore 3 Free designs in every category or purchase Premium branding kits and templates.</p>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="mt-5 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            Explore Designs
          </button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3">Design</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Unit Price</th>
                  <th className="px-4 py-3">Quantity</th>
                  <th className="px-4 py-3">Subtotal</th>
                  <th className="px-4 py-3">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const unitPrice = item.product.isFree ? 0 : item.product.price;
                  return (
                    <tr key={item.product.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{item.product.name}</td>
                      <td className="px-4 py-3 text-slate-600">{item.product.categoryName}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">${unitPrice.toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={item.quantity}
                          onChange={(e) => onUpdateQty(item.product.id, Math.max(1, Number(e.target.value) || 1))}
                          className="w-16 rounded-md border border-slate-200 px-2.5 py-1 text-sm font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums font-semibold">
                        ${(unitPrice * item.quantity).toFixed(2)}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.product.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <div className="text-xs font-medium text-slate-500">Order Total</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-slate-900">${total.toFixed(2)}</div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('checkout')}
              className="rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              Proceed to Verified Checkout
            </button>
          </div>
        </>
      )}
    </section>
  );
}

interface CheckoutViewProps {
  items: CartItem[];
  creditPackCount: number | null;
  creditPackType?: 'ai_credits' | 'template_edits';
  aiLogoPrice: number;
  templateEditPrice?: number;
  user: AuthUser | null;
  token: string | null;
  stripeConfigured: boolean;
  jazzCashConfigured: boolean;
  onClearCreditPack: () => void;
  onOrderComplete: (order: Order, updatedUser?: AuthUser | null) => void;
  onNavigate: (route: PageRoute) => void;
}

export function CheckoutView({
  items,
  creditPackCount,
  creditPackType = 'ai_credits',
  aiLogoPrice,
  templateEditPrice = 4.99,
  user,
  token,
  stripeConfigured,
  jazzCashConfigured,
  onClearCreditPack,
  onOrderComplete,
  onNavigate,
}: CheckoutViewProps) {
  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'sandbox_verified' | 'stripe' | 'jazzcash'>('sandbox_verified');
  const [billingNotes, setBillingNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCreditCheckout = Boolean(creditPackCount && creditPackCount > 0);
  const isTemplateEditCheckout = isCreditCheckout && creditPackType === 'template_edits';
  const creditUnitPrice = isTemplateEditCheckout ? templateEditPrice : aiLogoPrice;
  const total = isCreditCheckout
    ? Number((creditUnitPrice * (creditPackCount || 1)).toFixed(2))
    : items.reduce((sum, item) => sum + (item.product.isFree ? 0 : item.product.price) * item.quantity, 0);

  if (!isCreditCheckout && items.length === 0) {
    return (
      <section className="mx-auto max-w-3xl px-6 py-14">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">Checkout</h1>
          <p className="mt-2 text-sm text-slate-600">Your cart is empty. Add Premium designs or edit credits before proceeding to checkout.</p>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="mt-4 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            Browse Designs
          </button>
        </div>
      </section>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isCreditCheckout && !token) {
      setError('Please sign in or register first so your purchased credits are added to your account.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const intentPayload = isCreditCheckout
        ? {
            itemType: creditPackType,
            creditCount: creditPackCount,
            paymentMethod,
          }
        : {
            itemType: 'products',
            items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
            paymentMethod,
          };

      const intentRes = await fetch('/api/payments/create-intent', {
        method: 'POST',
        headers,
        body: JSON.stringify(intentPayload),
      });
      const intentJson = await intentRes.json();
      if (!intentJson.ok) {
        setError(intentJson.message || 'Could not initialize payment intent.');
        setSubmitting(false);
        return;
      }

      const verifyRes = await fetch('/api/payments/verify', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          intentToken: intentJson.intentToken,
          customerName: customerName || user?.fullName || '',
          customerEmail: customerEmail || user?.email || '',
          customerPhone,
          billingNotes,
        }),
      });
      const verifyJson = await verifyRes.json();
      if (!verifyJson.ok) {
        setError(verifyJson.message || 'Payment verification failed.');
      } else {
        if (isCreditCheckout) onClearCreditPack();
        onOrderComplete(verifyJson.order, verifyJson.user || null);
      }
    } catch {
      setError('Network error verifying payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-12">
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="rounded-xl border border-slate-200 bg-white p-6 md:p-8 lg:col-span-7">
          <p className="text-xs font-semibold text-blue-700">Server-Verified Checkout</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
            {isTemplateEditCheckout
              ? 'Unlock Premium Template Edit Credits'
              : isCreditCheckout
              ? 'Unlock Custom Logo Credits'
              : 'Complete Your Order'}
          </h1>

          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 p-4 text-xs leading-relaxed text-blue-950">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
            <div>
              <strong>Backend Verification Active:</strong> Totals are calculated and HMAC-verified on the server before unlocking your Premium downloads or edit credits.
              {!stripeConfigured && !jazzCashConfigured && (
                <span className="block mt-1 text-blue-900">
                  Live Stripe/JazzCash gateway keys are optional in <code>.env</code>; checkout currently verifies via Artify Verified Checkout.
                </span>
              )}
            </div>
          </div>

          {error && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Phone / WhatsApp Number</label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="e.g., 03467467950"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Payment Gateway</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as 'sandbox_verified' | 'stripe' | 'jazzcash')}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="sandbox_verified">Artify Verified Checkout (Instant Unlock)</option>
                <option value="stripe">Stripe Checkout {stripeConfigured ? '(Live Configured)' : '(Test Mode)'}</option>
                <option value="jazzcash">JazzCash Gateway {jazzCashConfigured ? '(Live Configured)' : '(Sandbox Mode)'}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Notes (Optional)</label>
              <textarea
                rows={2}
                value={billingNotes}
                onChange={(e) => setBillingNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
              >
                {submitting ? 'Verifying Payment...' : `Pay & Verify ($${total.toFixed(2)})`}
              </button>
              {isCreditCheckout && (
                <button
                  type="button"
                  onClick={() => {
                    onClearCreditPack();
                    onNavigate('ai-studio');
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-lg font-semibold text-slate-900">Order Summary</h2>
          <div className="mt-4 space-y-3">
            {isCreditCheckout ? (
              <div className="flex justify-between border-b border-slate-100 pb-3 text-sm">
                <div className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 h-4 w-4 text-blue-700" />
                  <div>
                    <div className="font-medium text-slate-900">
                      {isTemplateEditCheckout
                        ? 'Premium Template Brand Edit Credits'
                        : 'Custom Logo Creation Credits'}
                    </div>
                    <div className="text-xs text-slate-500">
                      {creditPackCount} credit(s) &times; ${creditUnitPrice.toFixed(2)}
                    </div>
                  </div>
                </div>
                <div className="font-mono tabular-nums font-medium">${total.toFixed(2)}</div>
              </div>
            ) : (
              items.map((item) => {
                const unitPrice = item.product.isFree ? 0 : item.product.price;
                return (
                  <div key={item.product.id} className="flex justify-between border-b border-slate-100 pb-3 text-sm">
                    <div>
                      <div className="font-medium text-slate-900">{item.product.name}</div>
                      <div className="text-xs text-slate-500">
                        {item.product.isFree ? 'Free Item' : 'Premium'} &middot; Qty: {item.quantity}
                      </div>
                    </div>
                    <div className="font-mono tabular-nums font-medium">
                      ${(unitPrice * item.quantity).toFixed(2)}
                    </div>
                  </div>
                );
              })
            )}
            <div className="flex justify-between pt-2 text-base font-bold text-slate-900">
              <span>Total Due</span>
              <span className="font-mono tabular-nums">${total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
