import type { PageRoute } from '../types';

interface FooterProps {
  onNavigate: (route: PageRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 md:grid-cols-4">
        <div>
          <div className="font-display text-lg font-bold text-slate-900">Artify</div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Curated digital art, logos, illustrations, social media kits, and brand suites crafted for creators and growing businesses.
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-slate-900">Marketplace</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li><button type="button" onClick={() => onNavigate('explore')} className="hover:text-slate-900 cursor-pointer">Explore Designs</button></li>
            <li><button type="button" onClick={() => onNavigate('categories')} className="hover:text-slate-900 cursor-pointer">Categories</button></li>
            <li><button type="button" onClick={() => onNavigate('ai-studio')} className="hover:text-slate-900 cursor-pointer">Logo Creator Studio</button></li>
            <li><button type="button" onClick={() => onNavigate('cart')} className="hover:text-slate-900 cursor-pointer">Shopping Cart</button></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-slate-900">Company &amp; Legal</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li><button type="button" onClick={() => onNavigate('about')} className="hover:text-slate-900 cursor-pointer">About Us</button></li>
            <li><button type="button" onClick={() => onNavigate('contact')} className="hover:text-slate-900 cursor-pointer">Contact Us</button></li>
            <li><button type="button" onClick={() => onNavigate('terms')} className="hover:text-slate-900 cursor-pointer">Terms &amp; Conditions</button></li>
            <li><button type="button" onClick={() => onNavigate('privacy')} className="hover:text-slate-900 cursor-pointer">Privacy Policy</button></li>
            <li><button type="button" onClick={() => onNavigate('admin-login')} className="hover:text-slate-900 cursor-pointer">Admin Portal</button></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-slate-900">Direct Contact</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li className="font-medium text-slate-900">Aleena Zainab</li>
            <li>Phone: <a href="tel:03467467950" className="text-blue-700 hover:underline">03467467950</a></li>
            <li>
              <a
                href="https://wa.me/923467467950"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 hover:underline"
              >
                WhatsApp Support
              </a>
            </li>
            <li><button type="button" onClick={() => onNavigate('orders')} className="hover:text-slate-900 cursor-pointer">Order History</button></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-slate-500">
          <span>&copy; {new Date().getFullYear()} Artify &mdash; Digital Art &amp; Logo Marketplace.</span>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => onNavigate('terms')} className="hover:text-slate-800 cursor-pointer">Terms &amp; Conditions</button>
            <span aria-hidden="true">&middot;</span>
            <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-slate-800 cursor-pointer">Privacy Policy</button>
            <span aria-hidden="true">&middot;</span>
            <button type="button" onClick={() => onNavigate('login')} className="hover:text-slate-800 cursor-pointer">Customer Login</button>
            <span aria-hidden="true">&middot;</span>
            <button type="button" onClick={() => onNavigate('register')} className="hover:text-slate-800 cursor-pointer">Register</button>
          </div>
        </div>
      </div>
    </footer>
  );
}
