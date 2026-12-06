import { useEffect, useState, type FormEvent } from 'react';
import { Download } from 'lucide-react';
import type { AuthUser, Order, PageRoute } from '../types';
import { downloadProtectedAsset, type ExportFormat } from '../utils/exportImage';

interface LoginViewProps {
  onSuccess: (token: string, user: AuthUser) => void;
  onNavigate: (route: PageRoute) => void;
}

export function CustomerLoginView({ onSuccess, onNavigate }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.message || 'Sign in failed.');
      } else {
        onSuccess(json.token, json.user);
      }
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-md px-6 py-14">
      <div className="rounded-xl border border-slate-200 bg-white p-7">
        <p className="text-xs font-semibold text-blue-700">Customer Account</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">Sign In to Artify</h1>
        <p className="mt-1 text-sm text-slate-600">
          Access your purchased designs, order history, and AI Logo quota.
        </p>

        {error && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-600">
          New to Artify?{' '}
          <button type="button" onClick={() => onNavigate('register')} className="font-semibold text-blue-700 hover:underline cursor-pointer">
            Create an account (includes 1 Free Custom Logo)
          </button>
        </p>
      </div>
    </section>
  );
}

export function CustomerRegisterView({ onSuccess, onNavigate }: LoginViewProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, phone, password }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.message || 'Registration failed.');
      } else {
        onSuccess(json.token, json.user);
      }
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-md px-6 py-14">
      <div className="rounded-xl border border-slate-200 bg-white p-7">
        <p className="text-xs font-semibold text-blue-700">New Customer</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">Create Your Account</h1>
        <p className="mt-1 text-sm text-slate-600">
          Register to get 1 Free custom logo unlock and track your digital downloads.
        </p>

        {error && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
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
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Phone (Optional)</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Password (min 6 characters)</label>
            <input
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            {loading ? 'Creating Account...' : 'Register'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-600">
          Already have an account?{' '}
          <button type="button" onClick={() => onNavigate('login')} className="font-semibold text-blue-700 hover:underline cursor-pointer">
            Sign in
          </button>
        </p>
      </div>
    </section>
  );
}

interface AdminLoginProps {
  hasAdmin: boolean;
  primaryAdminEmail: string;
  envAdminConfigured: boolean;
  onSuccess: (token: string, user: AuthUser) => void;
  onClaimed: () => void;
}

export function AdminLoginView({
  hasAdmin,
  primaryAdminEmail,
  envAdminConfigured,
  onSuccess,
  onClaimed,
}: AdminLoginProps) {
  const needsFirstRunSetup = !hasAdmin && !envAdminConfigured;
  const [fullName, setFullName] = useState('Aleena Zainab');
  const [email, setEmail] = useState(primaryAdminEmail || '');
  const [password, setPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (primaryAdminEmail) setEmail(primaryAdminEmail);
  }, [primaryAdminEmail]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsFirstRunSetup) {
      if (password.length < 8) {
        setError('Admin password must be at least 8 characters long.');
        return;
      }
      if (password !== repeatPassword) {
        setError('Passwords do not match. Please enter matching passwords.');
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = needsFirstRunSetup ? '/api/admin/setup' : '/api/admin/login';
      const submittedEmail = (primaryAdminEmail || email).trim();
      const body = needsFirstRunSetup
        ? { fullName, email: submittedEmail, password, repeatPassword }
        : { email: submittedEmail, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.message || 'Incorrect Password');
      } else {
        if (needsFirstRunSetup) onClaimed();
        onSuccess(json.token, json.user);
      }
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-md px-6 py-14">
      <div className="rounded-xl border border-slate-200 bg-white p-7">
        <p className="text-xs font-semibold text-blue-700">
          {needsFirstRunSetup ? 'First-Time Admin Password Setup' : 'Restricted Admin Portal'}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
          {needsFirstRunSetup ? 'Set Up Primary Admin' : 'Admin Login'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {needsFirstRunSetup
            ? 'Create your secure administrator password once. Your password is hashed before saving, and you will use this same password on every future login.'
            : 'Sign in with your administrator email and saved password.'}
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {needsFirstRunSetup && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Admin Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                required
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Authorized Primary Admin Email (Single Admin Only)
            </label>
            <input
              type="email"
              value={email}
              readOnly={Boolean(primaryAdminEmail && needsFirstRunSetup)}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={primaryAdminEmail || 'Enter administrator email'}
              className={`w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm ${
                primaryAdminEmail && needsFirstRunSetup ? 'bg-slate-100 text-slate-700 cursor-not-allowed' : ''
              }`}
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {needsFirstRunSetup ? 'Create Password (min 8 characters)' : 'Admin Password'}
            </label>
            <input
              type="password"
              minLength={needsFirstRunSetup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
              required
            />
          </div>

          {needsFirstRunSetup && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Repeat Password</label>
              <input
                type="password"
                minLength={8}
                value={repeatPassword}
                onChange={(e) => setRepeatPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                required
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            {loading
              ? 'Verifying...'
              : needsFirstRunSetup
              ? 'Save Admin Password & Sign In'
              : 'Sign In to Admin Dashboard'}
          </button>
        </form>
      </div>
    </section>
  );
}

interface OrdersViewProps {
  token: string | null;
  user?: AuthUser | null;
  confirmedOrder: Order | null;
  onNavigate: (route: PageRoute) => void;
}

export function OrdersView({ token, confirmedOrder, onNavigate }: OrdersViewProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [dlError, setDlError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetch('/api/orders/mine', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((json) => {
        if (json.ok) setOrders(json.orders || []);
      })
      .finally(() => setLoading(false));
  }, [token]);

  const handleDownloadItem = async (productId: number, name: string, format: ExportFormat) => {
    setDlError(null);
    try {
      await downloadProtectedAsset(`/api/products/${productId}/download`, name, format, token);
    } catch (err) {
      setDlError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  return (
    <section className="mx-auto max-w-5xl px-6 py-12">
      {confirmedOrder && (
        <div className="mb-8 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <p className="text-xs font-semibold text-emerald-800">Payment Verified &amp; Order Confirmed</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
            Order {confirmedOrder.orderNumber} Confirmed
          </h1>
          <p className="mt-2 text-sm text-slate-700">
            Thank you, <strong>{confirmedOrder.customerName}</strong>. Total{' '}
            <span className="font-mono font-semibold">${confirmedOrder.totalAmount.toFixed(2)}</span> verified via{' '}
            <strong>{confirmedOrder.gateway}</strong> (Ref:{' '}
            <code className="font-mono">{confirmedOrder.transactionRef}</code>).
          </p>

          {confirmedOrder.orderType === 'ai_credits' ? (
            <button
              type="button"
              onClick={() => onNavigate('ai-studio')}
              className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              Return to Logo Creator ({confirmedOrder.aiCreditsGranted} Credit(s) Added)
            </button>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              {confirmedOrder.items
                .filter((it) => it.productId > 0)
                .map((it) => (
                  <div key={it.productId} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs">
                    <span className="font-medium text-slate-800">{it.productName}</span>
                    {(['png', 'jpg', 'pdf'] as ExportFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => handleDownloadItem(it.productId, it.productName, fmt)}
                        className="rounded bg-emerald-700 px-2 py-0.5 text-[10px] font-bold uppercase text-white hover:bg-emerald-800 cursor-pointer"
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                ))}
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                Continue Exploring
              </button>
            </div>
          )}
        </div>
      )}

      {dlError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{dlError}</div>
      )}

      <h2 className="font-display text-2xl font-bold text-slate-900">Orders &amp; Unlocked Downloads</h2>
      <p className="mt-1 text-sm text-slate-600">Review your verified purchases, AI credits, and digital downloads.</p>

      {!token ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <p className="text-sm text-slate-600">Sign in to view your verified order history and unlock Premium downloads.</p>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Customer Sign In
          </button>
        </div>
      ) : loading ? (
        <p className="mt-6 text-sm text-slate-500">Loading order history...</p>
      ) : orders.length === 0 ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <p className="text-sm text-slate-600">You have not placed any orders yet.</p>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Gateway</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((ord) => (
                <tr key={ord.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold">
                    <div>{ord.orderNumber}</div>
                    <div className="text-[11px] font-normal text-slate-400">{ord.createdAt.slice(0, 10)}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {ord.items.map((it, idx) => (
                      <div key={idx}>{it.productName}</div>
                    ))}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{ord.gateway}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold uppercase text-emerald-700">
                      {ord.paymentStatus || 'paid'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums font-semibold">${ord.totalAmount.toFixed(2)}</td>
                  <td className="px-4 py-3">
                    {ord.orderType === 'ai_credits' ? (
                      <span className="text-xs text-blue-700 font-medium">AI Credits Credited</span>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {ord.items
                          .filter((it) => it.productId > 0)
                          .map((it) => (
                            <div key={it.productId} className="flex items-center gap-1">
                              <Download className="h-3 w-3 text-emerald-700" />
                              {(['png', 'jpg', 'pdf'] as ExportFormat[]).map((fmt) => (
                                <button
                                  key={fmt}
                                  type="button"
                                  onClick={() => handleDownloadItem(it.productId, it.productName, fmt)}
                                  className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700 hover:bg-slate-100 cursor-pointer"
                                >
                                  {fmt}
                                </button>
                              ))}
                            </div>
                          ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
