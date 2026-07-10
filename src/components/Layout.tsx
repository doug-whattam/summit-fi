import { NavLink, Outlet } from 'react-router-dom';
import { useState } from 'react';
import {
  LayoutDashboard,
  Receipt,
  DollarSign,
  TrendingUp,
  Home,
  GitBranch,
  BookOpen,
  Info,
  Settings,
  Mountain,
  LogIn,
  LogOut,
  User,
} from 'lucide-react';
import { useAuth } from '../store/useAuth';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/expenses', icon: Receipt, label: 'Expenses' },
  { to: '/income', icon: DollarSign, label: 'Income' },
  { to: '/investments', icon: TrendingUp, label: 'Investments' },
  { to: '/property', icon: Home, label: 'Property' },
  { to: '/scenarios', icon: GitBranch, label: 'Scenarios' },
  { to: '/articles', icon: BookOpen, label: 'Articles' },
  { to: '/about', icon: Info, label: 'About' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export default function Layout() {
  const { isLoggedIn, user, login, logout } = useAuth();
  const [showLogin, setShowLogin] = useState(false);
  const [loginForm, setLoginForm] = useState({ name: '', email: '' });

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginForm.name && loginForm.email) {
      login(loginForm.name, loginForm.email);
      setShowLogin(false);
      setLoginForm({ name: '', email: '' });
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar - hidden on mobile */}
      <aside className="hidden md:flex w-64 bg-slate-900 border-r border-slate-700 flex-col">
        <div className="p-6 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <Mountain className="w-8 h-8 text-emerald-400" />
            <div>
              <h1 className="text-xl font-bold text-white">Summit FI</h1>
              <p className="text-xs text-slate-400">Financial Independence</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-4">
          <ul className="space-y-1">
            {navItems.map(({ to, icon: Icon, label }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`
                  }
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-sm font-medium">{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="p-4 border-t border-slate-700 space-y-3">
          {isLoggedIn && user ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-emerald-400" />
                <span className="text-xs text-slate-300 truncate">{user.name}</span>
              </div>
              <button onClick={logout} className="text-xs text-slate-400 hover:text-red-400 transition-colors" title="Log out">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              {showLogin ? (
                <form onSubmit={handleLogin} className="space-y-2">
                  <input type="text" value={loginForm.name} onChange={(e) => setLoginForm({ ...loginForm, name: e.target.value })} placeholder="Name" className="w-full bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-white" required />
                  <input type="email" value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} placeholder="Email" className="w-full bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-white" required />
                  <div className="flex gap-1">
                    <button type="submit" className="flex-1 bg-emerald-500 text-white text-xs py-1 rounded">Log in</button>
                    <button type="button" onClick={() => setShowLogin(false)} className="flex-1 bg-slate-600 text-white text-xs py-1 rounded">Cancel</button>
                  </div>
                </form>
              ) : (
                <button onClick={() => setShowLogin(true)} className="w-full flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs py-2 rounded-lg transition-colors">
                  <LogIn className="w-3.5 h-3.5" /> Log in
                </button>
              )}
            </>
          )}
          <p className="text-xs text-slate-500 text-center">Summit FI v1.0</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto pb-20 md:pb-0">
        <div className="p-4 md:p-8">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-700 z-50">
        <div className="flex items-center justify-around py-2">
          {navItems.slice(0, 5).map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg transition-colors ${
                  isActive ? 'text-emerald-400' : 'text-slate-400'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px]">{label}</span>
            </NavLink>
          ))}
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg transition-colors ${
                isActive ? 'text-emerald-400' : 'text-slate-400'
              }`
            }
          >
            <Settings className="w-5 h-5" />
            <span className="text-[10px]">More</span>
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
