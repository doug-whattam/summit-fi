import { useState } from 'react';
import { useStore } from '../store/useStore';
import { useAuth } from '../store/useAuth';
import { User, TrendingUp, Save, LogOut, Shield } from 'lucide-react';

export default function Settings() {
  const { settings, setSettings } = useStore();
  const { isLoggedIn, user, login, logout } = useAuth();

  // Local form state for assumptions (so changes are only applied on save)
  const [assumptions, setAssumptions] = useState({
    expectedReturn: settings.expectedReturn.toString(),
    expectedInflation: settings.expectedInflation.toString(),
    safeWithdrawalRate: settings.safeWithdrawalRate.toString(),
    fiTargetMultiplier: settings.fiTargetMultiplier.toString(),
  });
  const [assumptionsSaved, setAssumptionsSaved] = useState(false);

  // Profile form
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
  });
  const [profileSaved, setProfileSaved] = useState(false);

  const handleSaveAssumptions = () => {
    setSettings({
      expectedReturn: parseFloat(assumptions.expectedReturn) || 7,
      expectedInflation: parseFloat(assumptions.expectedInflation) || 3,
      safeWithdrawalRate: parseFloat(assumptions.safeWithdrawalRate) || 4,
      fiTargetMultiplier: parseInt(assumptions.fiTargetMultiplier) || 25,
    });
    setAssumptionsSaved(true);
    setTimeout(() => setAssumptionsSaved(false), 2000);
  };

  const handleSaveProfile = () => {
    if (profileForm.name && profileForm.email) {
      login(profileForm.name, profileForm.email);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2000);
    }
  };

  const handleLogout = () => {
    logout();
    setProfileForm({ name: '', email: '' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Settings</h1>
        <p className="text-slate-400 mt-1">Manage your profile and financial assumptions</p>
      </div>

      {/* Profile & Authentication */}
      <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white flex items-center gap-2">
            <User className="w-5 h-5 text-emerald-400" />
            Profile & Authentication
          </h3>
          {isLoggedIn && (
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 text-sm text-red-400 hover:text-red-300 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Log out
            </button>
          )}
        </div>

        {isLoggedIn ? (
          <div className="space-y-4">
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              <p className="text-sm text-emerald-400">Logged in as <span className="font-medium">{user?.name}</span> ({user?.email})</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Display Name</label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Email</label>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                  className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
                />
              </div>
            </div>
            <button
              onClick={handleSaveProfile}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${profileSaved ? 'bg-slate-500 text-slate-200' : 'bg-emerald-500 hover:bg-emerald-600 text-white'}`}
            >
              <Save className="w-4 h-4" />
              {profileSaved ? 'Saved!' : 'Update Profile'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-400">Sign in to personalise your experience. Your data is stored locally in your browser.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Your Name</label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
                  placeholder="Doug"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Email</label>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                  className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
                  placeholder="you@example.com"
                />
              </div>
            </div>
            <button
              onClick={handleSaveProfile}
              disabled={!profileForm.name || !profileForm.email}
              className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-600 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg transition-colors"
            >
              <Save className="w-4 h-4" />
              Sign In
            </button>
          </div>
        )}
      </div>

      {/* Financial Assumptions */}
      <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-purple-400" />
              Financial Assumptions
            </h3>
            <p className="text-sm text-slate-400 mt-1">
              Used globally across the dashboard, scenarios, and FI calculations.
            </p>
          </div>
          <button
            onClick={handleSaveAssumptions}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${assumptionsSaved ? 'bg-slate-500 text-slate-200' : 'bg-emerald-500 hover:bg-emerald-600 text-white'}`}
          >
            <Save className="w-4 h-4" />
            {assumptionsSaved ? 'Saved!' : 'Save'}
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-slate-400 mb-1">Expected Investment Return (% p.a.)</label>
            <div className="relative">
              <input
                type="text"
                value={assumptions.expectedReturn}
                onChange={(e) => setAssumptions({ ...assumptions, expectedReturn: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-3 pr-7 py-2 text-white"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">%</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Historical average for diversified equity portfolios: 7-10%</p>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Expected Inflation Rate (% p.a.)</label>
            <div className="relative">
              <input
                type="text"
                value={assumptions.expectedInflation}
                onChange={(e) => setAssumptions({ ...assumptions, expectedInflation: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-3 pr-7 py-2 text-white"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">%</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">RBA target range: 2-3%</p>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">Safe Withdrawal Rate (%)</label>
            <div className="relative">
              <input
                type="text"
                value={assumptions.safeWithdrawalRate}
                onChange={(e) => setAssumptions({ ...assumptions, safeWithdrawalRate: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-3 pr-7 py-2 text-white"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">%</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">The "4% rule" — traditional SWR for 30+ year retirement</p>
          </div>
          <div>
            <label className="block text-sm text-slate-400 mb-1">FI Target Multiplier (x annual expenses)</label>
            <input
              type="text"
              value={assumptions.fiTargetMultiplier}
              onChange={(e) => setAssumptions({ ...assumptions, fiTargetMultiplier: e.target.value })}
              className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
            />
            <p className="text-xs text-slate-500 mt-1">25x = 4% SWR, 33x = 3% SWR (more conservative)</p>
          </div>
        </div>
      </div>

      {/* Data Reset */}
      <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
        <h3 className="text-lg font-semibold text-white mb-3">Data Management</h3>
        <p className="text-sm text-slate-400 mb-4">Clear specific sections of your locally stored data.</p>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => { if (confirm('Clear all investment holdings and price cache?')) { const raw = localStorage.getItem('summit-fi-storage'); if (raw) { const data = JSON.parse(raw); if (data.state) { data.state.holdings = []; localStorage.setItem('summit-fi-storage', JSON.stringify(data)); } } localStorage.removeItem('summit-fi-price-cache'); window.location.reload(); } }}
            className="bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 px-4 py-2 rounded-lg text-sm transition-colors"
          >
            Reset Investments
          </button>
          <button
            onClick={() => { if (confirm('Clear ALL Summit FI data? This cannot be undone.')) { localStorage.removeItem('summit-fi-storage'); localStorage.removeItem('summit-fi-price-cache'); localStorage.removeItem('summit-fi-auth'); window.location.reload(); } }}
            className="bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 px-4 py-2 rounded-lg text-sm transition-colors"
          >
            Reset Everything
          </button>
        </div>
      </div>
    </div>
  );
}
