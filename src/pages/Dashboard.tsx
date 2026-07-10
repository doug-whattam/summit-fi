import { useEffect } from 'react';
import { useStore } from '../store/useStore';
import { useAuth } from '../store/useAuth';
import { useSnapshots } from '../store/useSnapshots';
import MountainVisualization from '../components/MountainVisualization';
import { addYears, addMonths, format, differenceInDays } from 'date-fns';
import { Target, TrendingUp, Clock, DollarSign, PiggyBank, Home, Wallet } from 'lucide-react';

export default function Dashboard() {
  const {
    getFiPercentage,
    getFiNumber,
    getYearsToFi,
    getMonthlyExpenses,
    getNetWorth,
    getMonthlyInvestmentIncome,
    getTotalPortfolioValue,
    getPropertyEquity,
    getCombinedAfterTaxMonthly,
    savings,
    setSavings,
    holdings,
  } = useStore();

  const fiPercentage = getFiPercentage();
  const fiNumber = getFiNumber();
  const yearsToFi = getYearsToFi();
  const monthlyExpenses = getMonthlyExpenses();
  const netWorth = getNetWorth();
  const investmentIncome = getMonthlyInvestmentIncome();
  const portfolioValue = getTotalPortfolioValue();
  const propertyEquity = getPropertyEquity();
  const combinedIncome = getCombinedAfterTaxMonthly();
  const reachedFi = fiPercentage >= 100;

  // Record daily snapshot
  const { addSnapshot, getStartYear } = useSnapshots();
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const savingsRate = combinedIncome > 0 ? ((combinedIncome - monthlyExpenses) / combinedIncome) * 100 : 0;
    addSnapshot({ date: today, netWorth, fiPercentage, yearsToFi, savingsRate, portfolioValue });
  }, []); // Only on mount

  const startYear = (() => {
    // Use the earliest investment transaction date as the journey start
    const allTxDates = holdings.flatMap(h => (h.transactions || []).map(t => t.date)).filter(Boolean);
    if (allTxDates.length > 0) {
      const earliest = allTxDates.sort()[0];
      return new Date(earliest).getFullYear();
    }
    return getStartYear();
  })();
  const fiTargetYear = reachedFi ? new Date().getFullYear() : new Date().getFullYear() + Math.ceil(yearsToFi);

  const getTimeDisplay = () => {
    if (fiNumber === 0) {
      return { label: 'Set up your expenses to begin', value: '—' };
    }
    if (reachedFi) {
      return { label: 'Days of Freedom', value: '🎉 You made it!' };
    }

    const years = Math.floor(yearsToFi);
    const months = Math.round((yearsToFi - years) * 12);

    if (years === 0 && months === 0) {
      return { label: 'Days Until FI', value: 'Almost there!' };
    }

    const targetDate = addMonths(addYears(new Date(), years), months);
    const daysUntil = differenceInDays(targetDate, new Date());

    return {
      label: 'Until Financial Independence',
      value: `${years}y ${months}m (${daysUntil.toLocaleString()} days)`,
      targetDate: format(targetDate, 'MMMM yyyy'),
    };
  };

  const timeDisplay = getTimeDisplay();

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-AU', {
      style: 'currency',
      currency: 'AUD',
      maximumFractionDigits: 0,
    }).format(value);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">
          {useAuth().isLoggedIn && useAuth().user ? `Welcome back, ${useAuth().user!.name}` : 'Dashboard'}
        </h1>
        <p className="text-slate-400 mt-1">Your financial independence journey at a glance</p>
      </div>

      {/* Main Mountain + Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Mountain Visualization */}
        <div className="lg:col-span-2 bg-slate-800/50 rounded-2xl border border-slate-700 p-6">
          <MountainVisualization percentage={fiPercentage} startYear={startYear} fiTargetYear={fiTargetYear} />
        </div>

        {/* FI Stats */}
        <div className="space-y-4">
          {/* FI Percentage */}
          <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-6">
            <div className="flex items-center gap-3 mb-3">
              <Target className="w-5 h-5 text-emerald-400" />
              <span className="text-sm text-slate-400">FI Progress</span>
            </div>
            <div className="text-4xl font-bold text-emerald-400">
              {fiPercentage.toFixed(1)}%
            </div>
            <div className="mt-3 bg-slate-700 rounded-full h-3">
              <div
                className="bg-gradient-to-r from-emerald-500 to-emerald-300 h-3 rounded-full transition-all duration-1000"
                style={{ width: `${Math.min(100, fiPercentage)}%` }}
              />
            </div>
          </div>

          {/* Time to FI */}
          <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-6">
            <div className="flex items-center gap-3 mb-3">
              <Clock className="w-5 h-5 text-blue-400" />
              <span className="text-sm text-slate-400">{timeDisplay.label}</span>
            </div>
            <div className="text-2xl font-bold text-white">
              {reachedFi ? '🎉 Freedom!' : timeDisplay.value}
            </div>
            {timeDisplay.targetDate && (
              <p className="text-sm text-slate-400 mt-2">Target: {timeDisplay.targetDate}</p>
            )}
          </div>

          {/* FI Number */}
          <div className="bg-slate-800/50 rounded-2xl border border-slate-700 p-6">
            <div className="flex items-center gap-3 mb-3">
              <DollarSign className="w-5 h-5 text-amber-400" />
              <span className="text-sm text-slate-400">FI Target (25x expenses)</span>
            </div>
            <div className="text-2xl font-bold text-white">
              {formatCurrency(fiNumber)}
            </div>
          </div>
        </div>
      </div>

      {/* Net Worth Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          icon={<Wallet className="w-5 h-5 text-emerald-400" />}
          label="Net Worth"
          value={formatCurrency(netWorth)}
          highlight
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5 text-blue-400" />}
          label="Portfolio Value"
          value={formatCurrency(portfolioValue)}
        />
        <StatCard
          icon={<Home className="w-5 h-5 text-purple-400" />}
          label="Property (Equity + Offset − Loan)"
          value={formatCurrency(propertyEquity)}
        />
        <div className="rounded-xl border bg-slate-800/50 border-slate-700 p-5">
          <div className="flex items-center gap-2 mb-2">
            <PiggyBank className="w-5 h-5 text-pink-400" />
            <span className="text-xs text-slate-400">Cash Savings</span>
          </div>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
            <input
              type="text"
              value={savings ? savings.toLocaleString('en-AU') : ''}
              onChange={(e) => setSavings(parseFloat(e.target.value.replace(/[^0-9.]/g, '')) || 0)}
              className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-7 pr-3 py-2 text-white text-lg font-semibold"
              placeholder="0"
            />
          </div>
        </div>
      </div>

      {/* Income/Expense Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          icon={<TrendingUp className="w-5 h-5 text-emerald-400" />}
          label="Combined Income (After Tax)"
          value={formatCurrency(combinedIncome)}
        />
        <StatCard
          icon={<DollarSign className="w-5 h-5 text-red-400" />}
          label="Monthly Expenses"
          value={formatCurrency(monthlyExpenses)}
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5 text-amber-400" />}
          label="Investment Income/mo"
          value={formatCurrency(investmentIncome)}
        />
        <StatCard
          icon={<PiggyBank className="w-5 h-5 text-cyan-400" />}
          label="Savings Rate"
          value={combinedIncome > 0 ? `${Math.round(((combinedIncome - monthlyExpenses) / combinedIncome) * 100)}%` : '—'}
          highlight={combinedIncome > 0 && ((combinedIncome - monthlyExpenses) / combinedIncome) >= 0.5}
        />
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, highlight, negative }: {
  icon: React.ReactNode; label: string; value: string; highlight?: boolean; negative?: boolean;
}) {
  return (
    <div className={`rounded-xl border p-5 ${highlight ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-slate-800/50 border-slate-700'}`}>
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <span className="text-xs text-slate-400">{label}</span>
      </div>
      <div className={`text-lg font-semibold ${negative ? 'text-red-400' : highlight ? 'text-emerald-400' : 'text-white'}`}>
        {negative ? `-${value.replace('-', '')}` : value}
      </div>
    </div>
  );
}
