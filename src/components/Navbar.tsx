import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AuthUser, PageRoute } from '../types';

interface NavbarProps {
  currentRoute: PageRoute;
  cartCount: number;
  user: AuthUser | null;
  onNavigate: (route: PageRoute) => void;
  onLogout: () => void;
}

export function Navbar({ currentRoute, cartCount, user, onNavigate, onLogout }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const go = (route: PageRoute) => {
    setMobileOpen(false);
    setAccountOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
        <button
          type="button"
          onClick={() => go('home')}
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Artify
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600" aria-label="Primary">
          <button
            type="button"
            onClick={() => go('explore')}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
              currentRoute === 'explore'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Explore
          </button>
          <button
            type="button"
            onClick={() => go('categories')}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
              currentRoute === 'categories'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Categories
          </button>
          <button
            type="button"
            onClick={() => go('ai-studio')}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
              currentRoute === 'ai-studio'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Logo Studio
          </button>
          <button
            type="button"
            onClick={() => go('about')}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
              currentRoute === 'about'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            About Us
          </button>
          <button
            type="button"
            onClick={() => go('contact')}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
              currentRoute === 'contact'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Contact
          </button>
          <button
            type="button"
            onClick={() => go('cart')}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
              currentRoute === 'cart'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Cart ({cartCount})
          </button>
        </nav>

        <div className="relative flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setAccountOpen((prev) => !prev)}
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? (user.role === 'admin' ? 'Admin Panel' : user.fullName.split(' ')[0]) : 'Account'}
          </button>

          {accountOpen && (
            <div className="absolute right-0 top-12 w-52 rounded-lg border border-slate-200 bg-white py-1.5 shadow-lg">
              {user ? (
                <>
                  <div className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500 truncate">
                    {user.email}
                  </div>
                  {user.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => go('admin-dashboard')}
                      className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Admin Dashboard
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => go('orders')}
                    className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    My Orders
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onLogout();
                    }}
                    className="block w-full px-4 py-2 text-left text-sm text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => go('login')}
                    className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Customer Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => go('register')}
                    className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Create Account
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => go('admin-login')}
                    className="block w-full px-4 py-2 text-left text-sm font-medium text-blue-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Admin Login
                  </button>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-6 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
            <button type="button" onClick={() => go('explore')} className="text-left py-1">Explore Designs</button>
            <button type="button" onClick={() => go('categories')} className="text-left py-1">Categories</button>
            <button type="button" onClick={() => go('ai-studio')} className="text-left py-1">Logo Creator Studio</button>
            <button type="button" onClick={() => go('about')} className="text-left py-1">About Us</button>
            <button type="button" onClick={() => go('contact')} className="text-left py-1">Contact Us</button>
            <button type="button" onClick={() => go('cart')} className="text-left py-1">Shopping Cart ({cartCount})</button>
            <button type="button" onClick={() => go(user?.role === 'admin' ? 'admin-dashboard' : 'admin-login')} className="text-left py-1 text-blue-700">
              Admin Portal
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
