import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarRange,
  UsersRound,
  UserRound,
  Store,
  Drumstick,
  Menu,
  X,
} from 'lucide-react';
import MonthSwitcher from './MonthSwitcher';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/closing', label: 'Daily Closing', icon: CalendarRange },
  { to: '/staff', label: 'Staff & Payroll', icon: UsersRound },
  { to: '/customers', label: 'Customers', icon: UserRound },
  { to: '/vendors', label: 'Vendors', icon: Store },
];

const TITLES: Record<string, { title: string; sub: string }> = {
  '/': { title: 'Executive Closing Dashboard', sub: 'Fried-Chicks Kot Momin · closing position by period' },
  '/closing': { title: 'Daily Closing & Note Count', sub: 'Cash reconciliation, collections and payouts' },
  '/staff': { title: 'Staff Attendance & Payroll', sub: 'Attendance matrix feeding daily closing' },
  '/customers': { title: 'Customer Accounts', sub: 'Credit ledger, balances and statements' },
  '/vendors': { title: 'Vendor Accounts', sub: 'Purchases, payments and payables' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const key = Object.keys(TITLES).find((k) => (k === '/' ? pathname === '/' : pathname.startsWith(k))) || '/';
  const meta = TITLES[key];

  const navItems = (
    <nav className="flex flex-col gap-1">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
              isActive
                ? 'bg-gradient-to-r from-fried-500/15 to-transparent text-fried-300 shadow-[inset_2px_0_0_0_var(--color-fried-400)]'
                : 'text-bone-400 hover:bg-coal-850 hover:text-bone-100'
            }`
          }
        >
          <item.icon size={16} className="shrink-0" />
          <span className="font-medium">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-coal-950 text-bone-100">
      <div className="grain pointer-events-none fixed inset-0 opacity-70" />

      {/* Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-coal-850 bg-coal-900/70 px-4 py-6 backdrop-blur-xl lg:flex">
        <div className="mb-8 flex items-center gap-3 px-1">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-fried-400 to-ember-500 text-coal-950 shadow-[0_10px_24px_-12px_rgba(249,169,60,0.9)]">
            <Drumstick size={20} />
          </div>
          <div>
            <p className="font-display text-sm font-bold uppercase tracking-[0.2em] text-bone-50">
              Fried Chicks
            </p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-bone-500">KotMomin</p>
          </div>
        </div>
        {navItems}
        <div className="mt-auto rounded-xl border border-coal-800 bg-coal-850/60 p-3">
          <p className="text-[10px] uppercase tracking-[0.16em] text-bone-600">Fast-Food &amp; Family Restaurant</p>
          <p className="mt-1 text-xs text-bone-400">Live ledger</p>
        </div>
      </aside>

      {/* Mobile drawer */}
      {open ? (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-64 border-r border-coal-800 bg-coal-900 px-4 py-6">
            <div className="mb-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-fried-400 to-ember-500 text-coal-950">
                  <Drumstick size={18} />
                </div>
                <p className="font-display text-sm font-bold uppercase tracking-[0.18em]">Fried Chicks</p>
              </div>
              <button onClick={() => setOpen(false)} className="text-bone-400">
                <X size={18} />
              </button>
            </div>
            {navItems}
          </div>
        </div>
      ) : null}

      <div className="relative lg:pl-60">
        {/* Top bar */}
        <header className="no-print sticky top-0 z-30 border-b border-coal-850/80 bg-coal-950/80 backdrop-blur-xl">
          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <button
              className="rounded-lg border border-coal-800 bg-coal-900 p-2 text-bone-300 lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-base font-semibold text-bone-50 sm:text-lg">
                {meta.title}
              </h1>
              <p className="truncate text-[11px] text-bone-500">{meta.sub}</p>
            </div>
            <MonthSwitcher />
          </div>
        </header>

        <main className="relative px-4 py-5 sm:px-6 sm:py-7 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
