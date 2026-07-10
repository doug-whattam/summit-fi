import { useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { Plus, Trash2, TrendingUp, DollarSign, PieChart, RefreshCw, ChevronRight, Upload, Download } from 'lucide-react';
import { PieChart as RechartsPie, Pie, Cell, ResponsiveContainer, Tooltip, AreaChart, Area, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import TickerSearch from '../components/TickerSearch';
import BrokerSearch from '../components/BrokerSearch';
import { fetchMonthlyPrices, getCachedMonthly } from '../services/alphaVantage';

export default function Investments() {
  const { holdings, addHolding, removeHolding, updateHolding, getTotalPortfolioValue } = useStore();
  const [showAddHolding, setShowAddHolding] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [ownerFilter, setOwnerFilter] = useState<string | null>(null);
  const [marketFilter, setMarketFilter] = useState<string | null>(null);
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newHolding, setNewHolding] = useState({ ticker: '', name: '', broker: '', owner: 'self' as 'self' | 'spouse' | 'joint' });

  // Parse date from various formats (dd/MM/yyyy, d/MM/yyyy, yyyy-MM-dd, MM/dd/yyyy)
  const parseDate = (raw: string): string => {
    if (!raw) return new Date().toISOString().split('T')[0];
    // Already ISO format
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    // Australian format: d/MM/yyyy or dd/MM/yyyy
    const slashParts = raw.split('/');
    if (slashParts.length === 3) {
      const day = slashParts[0].padStart(2, '0');
      const month = slashParts[1].padStart(2, '0');
      const year = slashParts[2];
      if (year.length === 4) return `${year}-${month}-${day}`;
    }
    // Try native Date parsing as fallback
    const d = new Date(raw);
    if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
    return new Date().toISOString().split('T')[0];
  };

  // CSV template download
  const downloadTemplate = () => {
    const header = 'Ticker,Type,Date,Units,Price,Brokerage,Broker,Owner';
    const examples = [
      'AFI,buy,2018-07-13,800,6.26,19.95,CommSec,self',
      'VGS,buy,2022-03-15,50,110.00,9.50,Stake,self',
      'AFI,buy,2023-01-20,200,6.80,9.50,CommSec,spouse',
    ];
    const csv = [header, ...examples].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'summit-fi-holdings-template.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  // CSV import
  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\n').filter(l => l.trim());
      if (lines.length < 2) return;

      // Group transactions by ticker
      const grouped: Record<string, { name: string; broker: string; owner: string; transactions: Array<{ type: string; date: string; units: number; price: number; brokerage: number; broker: string }> }> = {};

      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map(c => c.trim().replace(/"/g, ''));
        if (cols.length < 4) continue;
        const ticker = cols[0].toUpperCase();
        if (!ticker || ticker === 'TICKER') continue; // Skip empty or header rows
        const type = (cols[1] || 'buy').toLowerCase();
        const rawDate = cols[2] || '';
        const date = parseDate(rawDate);
        const units = parseFloat(cols[3]) || 0;
        const price = parseFloat(cols[4]) || 0;
        const brokerage = parseFloat(cols[5]) || 0;
        const broker = cols[6] || '';
        const owner = cols[7] || 'self';

        if (!grouped[ticker]) grouped[ticker] = { name: ticker, broker, owner, transactions: [] };
        grouped[ticker].transactions.push({ type, date, units, price, brokerage, broker });
      }

      // Known ticker names lookup
      const TICKER_NAMES: Record<string, string> = {
        'VAS': 'Vanguard Australian Shares Index ETF', 'VGS': 'Vanguard MSCI Index International Shares ETF',
        'VDHG': 'Vanguard Diversified High Growth Index ETF', 'DHHF': 'BetaShares Diversified All Growth ETF',
        'A200': 'BetaShares Australia 200 ETF', 'NDQ': 'BetaShares NASDAQ 100 ETF',
        'AFI': 'Australian Foundation Investment Company', 'ARG': 'Argo Investments Limited',
        'IVV': 'iShares S&P 500 ETF', 'IOZ': 'iShares Core S&P/ASX 200 ETF',
        'VHY': 'Vanguard Australian Shares High Yield ETF', 'VTS': 'Vanguard US Total Market Shares Index ETF',
        'VEU': 'Vanguard All-World ex-US Shares Index ETF', 'VGAD': 'Vanguard MSCI Index International Shares (Hedged) ETF',
        'BHP': 'BHP Group Limited', 'CBA': 'Commonwealth Bank of Australia', 'CSL': 'CSL Limited',
        'NAB': 'National Australia Bank', 'WBC': 'Westpac Banking Corporation', 'ANZ': 'ANZ Group Holdings',
        'WES': 'Wesfarmers Limited', 'WOW': 'Woolworths Group', 'TLS': 'Telstra Group',
        'FMG': 'Fortescue Metals Group', 'RIO': 'Rio Tinto Limited', 'MQG': 'Macquarie Group',
        'STW': 'SPDR S&P/ASX 200 Fund', 'MLT': 'Milton Corporation Limited', 'WAM': 'WAM Capital Limited',
        'QUAL': 'VanEck MSCI International Quality ETF', 'MVW': 'VanEck Australian Equal Weight ETF',
        'HACK': 'BetaShares Global Cybersecurity ETF', 'ETHI': 'BetaShares Global Sustainability Leaders ETF',
      };

      // Create or update holdings
      for (const [ticker, data] of Object.entries(grouped)) {
        const existing = holdings.find(h => h.ticker === ticker);
        if (existing) {
          // Add transactions to existing holding
          const newTxs = data.transactions.map(t => ({
            id: crypto.randomUUID(), type: t.type as 'buy' | 'sell', date: t.date, units: t.units, price: t.price, brokerage: t.brokerage, broker: t.broker,
          }));
          updateHolding(existing.id, { transactions: [...existing.transactions, ...newTxs] });
        } else {
          // Create new holding
          const id = crypto.randomUUID();
          addHolding({
            id, ticker, name: TICKER_NAMES[ticker] || ticker, broker: data.broker, owner: data.owner as any,
            transactions: data.transactions.map(t => ({ id: crypto.randomUUID(), type: t.type as 'buy' | 'sell', date: t.date, units: t.units, price: t.price, brokerage: t.brokerage, broker: t.broker })),
            currentPrice: 0, annualDividendYield: 0,
          });
          // Fetch price for new holding
          fetchMonthlyPrices(ticker).then(r => { if (r) updateHolding(id, { currentPrice: r.currentPrice }); });
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Derived data
  const totalValue = getTotalPortfolioValue();

  const holdingsData = useMemo(() => holdings.map(h => {
    const units = h.transactions.reduce((s, t) => s + (t.type === 'buy' ? t.units : -t.units), 0);
    const totalCost = h.transactions.filter(t => t.type === 'buy').reduce((s, t) => s + t.units * t.price + t.brokerage, 0);
    const totalSold = h.transactions.filter(t => t.type === 'sell').reduce((s, t) => s + t.units * t.price - t.brokerage, 0);
    const costBasis = totalCost - totalSold;
    const avgPrice = units > 0 ? costBasis / units : 0;
    const marketValue = units * h.currentPrice;
    const capitalGain = marketValue - costBasis;
    const capitalGainPct = costBasis > 0 ? (capitalGain / costBasis) * 100 : 0;

    // Dividend estimate: based on yield and holding period
    const earliestBuy = h.transactions.filter(t => t.type === 'buy').sort((a, b) => a.date.localeCompare(b.date))[0];
    const years = earliestBuy ? Math.max(0.01, (Date.now() - new Date(earliestBuy.date).getTime()) / (365.25 * 24 * 60 * 60 * 1000)) : 1;

    // Estimate total dividends received (yield × avg value × years held)
    const avgValue = (costBasis + marketValue) / 2;
    const estDividends = avgValue * (h.annualDividendYield / 100) * years;
    const dividendsPa = costBasis > 0 ? (estDividends / costBasis / years) * 100 : 0;

    // Annualised capital gain (CAGR)
    const capitalGainPa = costBasis > 0 ? (Math.pow(marketValue / costBasis, 1 / years) - 1) * 100 : 0;

    // Total return = capital gain + dividends
    const totalReturn = capitalGain + estDividends;
    const totalReturnPct = costBasis > 0 ? (totalReturn / costBasis) * 100 : 0;
    const totalReturnPa = capitalGainPa + dividendsPa;

    return { ...h, units, totalCost, costBasis, avgPrice, marketValue, capitalGain, capitalGainPct, capitalGainPa, estDividends, dividendsPa, totalReturn, totalReturnPct, totalReturnPa, years };
  }), [holdings]);

  const totalCost = holdingsData.reduce((s, h) => s + h.costBasis, 0);
  const totalCapitalGain = holdingsData.reduce((s, h) => s + h.capitalGain, 0);
  const totalDividends = holdingsData.reduce((s, h) => s + h.estDividends, 0);
  const totalReturn = totalCapitalGain + totalDividends;

  // Annualised portfolio return
  const annualisedReturn = useMemo(() => {
    if (holdings.length === 0 || totalCost === 0) return { capitalPa: 0, dividendPa: 0, totalPa: 0 };
    const allTx = holdings.flatMap(h => h.transactions.filter(t => t.type === 'buy'));
    if (allTx.length === 0) return { capitalPa: 0, dividendPa: 0, totalPa: 0 };
    const earliest = allTx.sort((a, b) => a.date.localeCompare(b.date))[0];
    const years = Math.max(0.01, (Date.now() - new Date(earliest.date).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
    const capitalPa = (Math.pow(totalValue / totalCost, 1 / years) - 1) * 100;
    const dividendPa = totalCost > 0 ? (totalDividends / totalCost / years) * 100 : 0;
    return { capitalPa, dividendPa, totalPa: capitalPa + dividendPa };
  }, [holdings, totalValue, totalCost, totalDividends]);

  // Allocation by market (filtered by owner if set)
  const ASX_TICKERS = ['VAS', 'A200', 'IOZ', 'STW', 'VHY', 'VAP', 'MVW', 'AFI', 'ARG', 'MLT', 'WHF', 'BKI', 'WAM', 'MFF', 'WLE', 'BHP', 'CBA', 'CSL', 'NAB', 'WBC', 'ANZ', 'WES', 'WOW', 'TLS', 'FMG', 'RIO', 'MQG', 'ALL', 'REA', 'XRO', 'SHL', 'TCL', 'GMG'];
  const allocation = useMemo(() => {
    let au = 0, intl = 0;
    const filtered = ownerFilter ? holdingsData.filter(h => (h.owner || 'self') === ownerFilter) : holdingsData;
    for (const h of filtered) { if (ASX_TICKERS.includes(h.ticker.toUpperCase())) au += h.marketValue; else intl += h.marketValue; }
    return [{ name: 'Australian', value: au, color: '#10b981' }, { name: 'International', value: intl, color: '#3b82f6' }];
  }, [holdingsData, ownerFilter]);

  // Allocation by owner (filtered by market if set)
  const ownershipAllocation = useMemo(() => {
    let self = 0, spouse = 0, joint = 0;
    const filtered = marketFilter
      ? holdingsData.filter(h => marketFilter === 'Australian' ? ASX_TICKERS.includes(h.ticker.toUpperCase()) : !ASX_TICKERS.includes(h.ticker.toUpperCase()))
      : holdingsData;
    for (const h of filtered) {
      const owner = h.owner || 'self';
      if (owner === 'self') self += h.marketValue;
      else if (owner === 'spouse') spouse += h.marketValue;
      else joint += h.marketValue;
    }
    return [
      { name: 'You', value: self, color: '#10b981' },
      { name: 'Spouse', value: spouse, color: '#f59e0b' },
      { name: 'Joint', value: joint, color: '#8b5cf6' },
    ];
  }, [holdingsData, marketFilter]);

  // Historical chart from cached monthly data - shows total portfolio value over time
  const historicalChart = useMemo(() => {
    const allMonths: Record<string, { total: number; au: number; intl: number }> = {};
    for (const h of holdings) {
      const monthly = getCachedMonthly(h.ticker);
      if (!monthly || monthly.length === 0) continue;
      const firstBuy = h.transactions.filter(t => t.type === 'buy').sort((a, b) => a.date.localeCompare(b.date))[0];
      if (!firstBuy) continue;
      const isAu = ASX_TICKERS.includes(h.ticker.toUpperCase());
      for (const pt of monthly) {
        if (pt.date < firstBuy.date) continue;
        let unitsAtDate = 0;
        for (const tx of h.transactions) {
          if (tx.date <= pt.date) unitsAtDate += tx.type === 'buy' ? tx.units : -tx.units;
        }
        if (unitsAtDate <= 0) continue;
        const val = unitsAtDate * pt.close;
        if (!allMonths[pt.date]) allMonths[pt.date] = { total: 0, au: 0, intl: 0 };
        allMonths[pt.date].total += val;
        if (isAu) allMonths[pt.date].au += val;
        else allMonths[pt.date].intl += val;
      }
    }
    return Object.entries(allMonths).sort(([a], [b]) => a.localeCompare(b)).map(([date, vals]) => ({
      label: new Date(date).toLocaleDateString('en-AU', { month: 'short', year: '2-digit' }),
      total: Math.round(vals.total),
      australian: Math.round(vals.au),
      international: Math.round(vals.intl),
    }));
  }, [holdings]);

  // Fetch prices for a holding
  const fetchPrices = async (ticker: string, holdingId: string) => {
    setFetching(true);
    const result = await fetchMonthlyPrices(ticker);
    if (result) { updateHolding(holdingId, { currentPrice: result.currentPrice }); }
    setFetching(false);
  };

  // Add new holding and navigate to its detail page
  const handleAddHolding = () => {
    if (!newHolding.ticker) return;
    const id = crypto.randomUUID();
    addHolding({ id, ticker: newHolding.ticker.toUpperCase(), name: newHolding.name || newHolding.ticker.toUpperCase(), transactions: [], currentPrice: 0, annualDividendYield: 0, broker: newHolding.broker, owner: newHolding.owner });
    fetchPrices(newHolding.ticker, id);
    setNewHolding({ ticker: '', name: '', broker: '', owner: 'self' });
    setShowAddHolding(false);
    navigate(`/investments/${id}`);
  };

  // Refresh all prices
  const refreshAll = async () => {
    setFetching(true);
    for (const h of holdings) {
      const result = await fetchMonthlyPrices(h.ticker);
      if (result) updateHolding(h.id, { currentPrice: result.currentPrice });
      await new Promise(r => setTimeout(r, 500));
    }
    setFetching(false);
  };

  const fc = (v: number) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 2 }).format(v);
  const fc0 = (v: number) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(v);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Investment Tracker</h1>
          <p className="text-slate-400 mt-1">Track buy/sell transactions with real market data</p>
        </div>
        <div className="flex gap-2">
          <button onClick={downloadTemplate} className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-slate-300 px-3 py-2 rounded-lg text-sm">
            <Download className="w-4 h-4" /> Template CSV
          </button>
          <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-slate-300 px-3 py-2 rounded-lg text-sm">
            <Upload className="w-4 h-4" /> Import CSV
          </button>
          <input ref={fileInputRef} type="file" accept=".csv" onChange={handleCSVUpload} className="hidden" aria-label="Upload CSV" />
          <button onClick={refreshAll} disabled={fetching} className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-300 px-3 py-2 rounded-lg text-sm">
            <RefreshCw className={`w-4 h-4 ${fetching ? 'animate-spin' : ''}`} /> Refresh Prices
          </button>
          <button onClick={() => setShowAddHolding(true)} className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg">
            <Plus className="w-4 h-4" /> Add Holding
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
          <div className="flex items-center gap-2 mb-2"><PieChart className="w-4 h-4 text-blue-400" /><p className="text-sm text-slate-400">Portfolio Value</p></div>
          <p className="text-2xl font-bold text-white">{fc0(totalValue)}</p>
        </div>
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
          <div className="flex items-center gap-2 mb-2"><TrendingUp className="w-4 h-4 text-emerald-400" /><p className="text-sm text-slate-400">Capital Gain</p></div>
          <p className={`text-xl font-bold ${totalCapitalGain >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fc0(totalCapitalGain)}</p>
          <p className={`text-xs mt-0.5 ${annualisedReturn.capitalPa >= 0 ? 'text-emerald-400/70' : 'text-red-400/70'}`}>{annualisedReturn.capitalPa.toFixed(1)}% p.a.</p>
        </div>
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
          <div className="flex items-center gap-2 mb-2"><DollarSign className="w-4 h-4 text-amber-400" /><p className="text-sm text-slate-400">Dividends (est.)</p></div>
          <p className="text-xl font-bold text-amber-400">{fc0(totalDividends)}</p>
          <p className="text-xs mt-0.5 text-amber-400/70">{annualisedReturn.dividendPa.toFixed(1)}% p.a.</p>
        </div>
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
          <div className="flex items-center gap-2 mb-2"><TrendingUp className="w-4 h-4 text-purple-400" /><p className="text-sm text-slate-400">Total Return</p></div>
          <p className={`text-xl font-bold ${totalReturn >= 0 ? 'text-purple-400' : 'text-red-400'}`}>{fc0(totalReturn)}</p>
          <p className={`text-xs mt-0.5 text-purple-400/70`}>{annualisedReturn.totalPa.toFixed(1)}% p.a.</p>
        </div>
      </div>

      {/* Charts */}
      {holdings.length > 0 && totalValue > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Market allocation pie */}
          <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-slate-400">Market Allocation</h3>
              {marketFilter && <button onClick={() => setMarketFilter(null)} className="text-xs text-emerald-400 hover:text-emerald-300">Clear filter</button>}
            </div>
            <div className="flex items-center gap-4">
              <div className="w-36 h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPie><Pie data={allocation.filter(a => a.value > 0)} cx="50%" cy="50%" innerRadius={30} outerRadius={55} dataKey="value" strokeWidth={2} stroke="#1e293b" onClick={(_, idx) => { const item = allocation.filter(a => a.value > 0)[idx]; setMarketFilter(marketFilter === item.name ? null : item.name); }}>{allocation.filter(a => a.value > 0).map((e, i) => <Cell key={i} fill={e.color} opacity={marketFilter && marketFilter !== e.name ? 0.3 : 1} className="cursor-pointer" />)}</Pie><Tooltip formatter={(v) => fc0(v as number)} contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569', borderRadius: '8px' }} /></RechartsPie>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">{allocation.filter(a => a.value > 0).map(a => { const filteredTotal = allocation.filter(x => x.value > 0).reduce((s, x) => s + x.value, 0); return (<div key={a.name} onClick={() => setMarketFilter(marketFilter === a.name ? null : a.name)} className={`flex items-center gap-2 cursor-pointer rounded px-2 py-1 transition-colors ${marketFilter === a.name ? 'bg-slate-700' : 'hover:bg-slate-700/50'}`}><div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: a.color, opacity: marketFilter && marketFilter !== a.name ? 0.3 : 1 }} /><div><p className="text-xs text-white">{a.name}</p><p className="text-[10px] text-slate-400">{fc0(a.value)} ({filteredTotal > 0 ? ((a.value / filteredTotal) * 100).toFixed(1) : 0}%)</p></div></div>); })}</div>
            </div>
          </div>

          {/* Ownership allocation pie */}
          <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-slate-400">Ownership</h3>
              {ownerFilter && <button onClick={() => setOwnerFilter(null)} className="text-xs text-emerald-400 hover:text-emerald-300">Clear filter</button>}
            </div>
            <div className="flex items-center gap-4">
              <div className="w-36 h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPie><Pie data={ownershipAllocation.filter(a => a.value > 0)} cx="50%" cy="50%" innerRadius={30} outerRadius={55} dataKey="value" strokeWidth={2} stroke="#1e293b" onClick={(_, idx) => { const items = ownershipAllocation.filter(a => a.value > 0); const item = items[idx]; const key = item.name === 'You' ? 'self' : item.name === 'Spouse' ? 'spouse' : 'joint'; setOwnerFilter(ownerFilter === key ? null : key); }}>{ownershipAllocation.filter(a => a.value > 0).map((e, i) => { const key = e.name === 'You' ? 'self' : e.name === 'Spouse' ? 'spouse' : 'joint'; return <Cell key={i} fill={e.color} opacity={ownerFilter && ownerFilter !== key ? 0.3 : 1} className="cursor-pointer" />; })}</Pie><Tooltip formatter={(v) => fc0(v as number)} contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569', borderRadius: '8px' }} /></RechartsPie>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">{ownershipAllocation.filter(a => a.value > 0).map(a => { const key = a.name === 'You' ? 'self' : a.name === 'Spouse' ? 'spouse' : 'joint'; const filteredTotal = ownershipAllocation.filter(x => x.value > 0).reduce((s, x) => s + x.value, 0); return (<div key={a.name} onClick={() => setOwnerFilter(ownerFilter === key ? null : key)} className={`flex items-center gap-2 cursor-pointer rounded px-2 py-1 transition-colors ${ownerFilter === key ? 'bg-slate-700' : 'hover:bg-slate-700/50'}`}><div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: a.color, opacity: ownerFilter && ownerFilter !== key ? 0.3 : 1 }} /><div><p className="text-xs text-white">{a.name}</p><p className="text-[10px] text-slate-400">{fc0(a.value)} ({filteredTotal > 0 ? ((a.value / filteredTotal) * 100).toFixed(1) : 0}%)</p></div></div>); })}</div>
            </div>
          </div>

          {/* Historical chart */}
          {historicalChart.length > 2 && (
            <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
              <h3 className="text-sm font-medium text-slate-400 mb-3">Portfolio Value (Historical)</h3>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={historicalChart} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                    <XAxis dataKey="label" stroke="#94a3b8" fontSize={9} />
                    <YAxis stroke="#94a3b8" fontSize={9} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569', borderRadius: '8px' }} formatter={(v) => fc0(v as number)} />
                    <Legend wrapperStyle={{ fontSize: '10px' }} />
                    <Area type="monotone" dataKey="australian" stackId="1" stroke="#10b981" fill="#10b981" fillOpacity={0.7} name="ASX" />
                    {historicalChart.some(d => d.international > 0) && <Area type="monotone" dataKey="international" stackId="1" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.7} name="International" />}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Holding Form */}
      {showAddHolding && (
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
          <h3 className="text-sm font-medium text-white mb-3">Add New Holding</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div><label className="block text-xs text-slate-400 mb-1">Ticker</label><TickerSearch value={newHolding.ticker} onChange={(t, n) => setNewHolding({ ...newHolding, ticker: t, name: n || newHolding.name })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Broker</label><BrokerSearch value={newHolding.broker} onChange={(b) => setNewHolding({ ...newHolding, broker: b })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Owner</label><select value={newHolding.owner} onChange={(e) => setNewHolding({ ...newHolding, owner: e.target.value as any })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm"><option value="self">You</option><option value="spouse">Spouse</option><option value="joint">Joint</option></select></div>
            <div className="flex items-end gap-2">
              <button onClick={handleAddHolding} className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm">Add & Fetch Price</button>
              <button onClick={() => setShowAddHolding(false)} className="bg-slate-600 text-white px-4 py-2 rounded-lg text-sm">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Holdings list - click to manage */}
      {holdingsData.length > 0 && (
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-700">
                <th className="text-left px-4 py-3 text-slate-400">Holding</th>
                <th className="text-left px-3 py-3 text-slate-400">Owner</th>
                <th className="text-right px-3 py-3 text-slate-400">Units</th>
                <th className="text-right px-3 py-3 text-slate-400">Current</th>
                <th className="text-right px-3 py-3 text-slate-400">Value</th>
                <th className="text-right px-3 py-3 text-slate-400">Capital Gain</th>
                <th className="text-right px-3 py-3 text-slate-400">Dividends</th>
                <th className="text-right px-3 py-3 text-slate-400">Total Return</th>
                <th className="text-center px-3 py-3 text-slate-400"></th>
              </tr></thead>
              <tbody>
                {holdingsData.map(h => (
                  <tr key={h.id} onClick={() => navigate(`/investments/${h.id}`)} className="border-b border-slate-700/50 hover:bg-slate-700/30 cursor-pointer">
                    <td className="px-4 py-3"><span className="font-mono font-bold text-white">{h.ticker}</span><span className="text-slate-400 ml-2 text-xs">{h.name}</span></td>
                    <td className="px-3 py-3"><span className={`text-xs px-2 py-0.5 rounded ${h.owner === 'spouse' ? 'bg-amber-500/20 text-amber-400' : h.owner === 'joint' ? 'bg-purple-500/20 text-purple-400' : 'bg-emerald-500/20 text-emerald-400'}`}>{h.owner === 'spouse' ? 'Spouse' : h.owner === 'joint' ? 'Joint' : 'You'}</span></td>
                    <td className="px-3 py-3 text-right text-white">{h.units.toLocaleString()}</td>
                    <td className="px-3 py-3 text-right text-emerald-400">{fc(h.currentPrice)}</td>
                    <td className="px-3 py-3 text-right text-white font-medium">{fc0(h.marketValue)}</td>
                    <td className={`px-3 py-3 text-right ${h.capitalGain >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fc0(h.capitalGain)} <span className="text-xs opacity-70">{h.capitalGainPa.toFixed(1)}%</span></td>
                    <td className="px-3 py-3 text-right text-amber-400">{fc0(h.estDividends)} <span className="text-xs opacity-70">{h.dividendsPa.toFixed(1)}%</span></td>
                    <td className="px-3 py-3 text-right text-purple-400 font-medium">{fc0(h.totalReturn)} <span className="text-xs opacity-70">{h.totalReturnPa.toFixed(1)}%</span></td>
                    <td className="px-3 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={(e) => { e.stopPropagation(); removeHolding(h.id); }} className="text-slate-400 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                        <ChevronRight className="w-4 h-4 text-slate-500" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {holdings.length === 0 && !showAddHolding && (
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-12 text-center">
          <p className="text-slate-400">No holdings. Add a ticker to start tracking with real market data.</p>
        </div>
      )}
    </div>
  );
}
