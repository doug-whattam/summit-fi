import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import type { Transaction } from '../store/useStore';
import { ArrowLeft, Plus, Trash2, Edit2, RefreshCw } from 'lucide-react';
import { fetchMonthlyPrices, getCachedMonthly } from '../services/alphaVantage';
import BrokerSearch from '../components/BrokerSearch';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

export default function HoldingDetail() {
  const { holdingId } = useParams();
  const navigate = useNavigate();
  const { holdings, updateHolding } = useStore();
  const holding = holdings.find(h => h.id === holdingId);

  const [showForm, setShowForm] = useState(false);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);
  const [form, setForm] = useState({ type: 'buy' as 'buy' | 'sell', date: new Date().toISOString().split('T')[0], units: '', price: '', brokerage: '', broker: '' });

  if (!holding) return <div className="text-white p-8">Holding not found. <button onClick={() => navigate('/investments')} className="text-emerald-400 underline">Back</button></div>;

  const fc = (v: number) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', minimumFractionDigits: 2 }).format(v);
  const fc0 = (v: number) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(v);

  const units = holding.transactions.reduce((s, t) => s + (t.type === 'buy' ? t.units : -t.units), 0);
  const totalCost = holding.transactions.filter(t => t.type === 'buy').reduce((s, t) => s + t.units * t.price + t.brokerage, 0);
  const totalSold = holding.transactions.filter(t => t.type === 'sell').reduce((s, t) => s + t.units * t.price - t.brokerage, 0);
  const costBasis = totalCost - totalSold;
  const marketValue = units * holding.currentPrice;
  const capitalGain = marketValue - costBasis;
  const earliestBuy = holding.transactions.filter(t => t.type === 'buy').sort((a, b) => a.date.localeCompare(b.date))[0];
  const years = earliestBuy ? Math.max(0.01, (Date.now() - new Date(earliestBuy.date).getTime()) / (365.25 * 24 * 60 * 60 * 1000)) : 1;
  const capitalGainPa = costBasis > 0 ? (Math.pow(marketValue / costBasis, 1 / years) - 1) * 100 : 0;

  // Historical chart
  const monthly = getCachedMonthly(holding.ticker);
  const chartData = monthly ? monthly.filter(pt => earliestBuy && pt.date >= earliestBuy.date).map(pt => {
    let unitsAtDate = 0;
    for (const tx of holding.transactions) { if (tx.date <= pt.date) unitsAtDate += tx.type === 'buy' ? tx.units : -tx.units; }
    return { label: new Date(pt.date).toLocaleDateString('en-AU', { month: 'short', year: '2-digit' }), value: Math.round(unitsAtDate * pt.close), price: pt.close };
  }) : [];

  const handleSubmit = () => {
    if (!form.units || !form.price) return;
    const tx: Transaction = { id: editingTxId || crypto.randomUUID(), type: form.type, date: form.date, units: parseFloat(form.units), price: parseFloat(form.price), brokerage: parseFloat(form.brokerage) || 0, broker: form.broker };
    if (editingTxId) {
      updateHolding(holding.id, { transactions: holding.transactions.map(t => t.id === editingTxId ? tx : t) });
    } else {
      updateHolding(holding.id, { transactions: [...holding.transactions, tx] });
    }
    resetForm();
  };

  const resetForm = () => { setForm({ type: 'buy', date: new Date().toISOString().split('T')[0], units: '', price: '', brokerage: '', broker: '' }); setShowForm(false); setEditingTxId(null); };

  const startEdit = (tx: Transaction) => { setForm({ type: tx.type, date: tx.date, units: tx.units.toString(), price: tx.price.toString(), brokerage: tx.brokerage.toString(), broker: tx.broker || '' }); setEditingTxId(tx.id); setShowForm(true); };

  const deleteTx = (txId: string) => { updateHolding(holding.id, { transactions: holding.transactions.filter(t => t.id !== txId) }); };

  const refresh = async () => { setFetching(true); const r = await fetchMonthlyPrices(holding.ticker); if (r) updateHolding(holding.id, { currentPrice: r.currentPrice }); setFetching(false); };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/investments')} className="text-slate-400 hover:text-white"><ArrowLeft className="w-5 h-5" /></button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-white">{holding.ticker} <span className="text-lg text-slate-400 font-normal">{holding.name}</span></h1>
        </div>
        <button onClick={refresh} disabled={fetching} className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-slate-300 px-3 py-2 rounded-lg text-sm"><RefreshCw className={`w-4 h-4 ${fetching ? 'animate-spin' : ''}`} /> Refresh Price</button>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Units</p><p className="text-lg font-bold text-white">{units.toLocaleString()}</p></div>
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Avg Cost</p><p className="text-lg font-bold text-white">{fc(costBasis / Math.max(1, units))}</p></div>
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Current Price</p><p className="text-lg font-bold text-emerald-400">{fc(holding.currentPrice)}</p></div>
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Market Value</p><p className="text-lg font-bold text-white">{fc0(marketValue)}</p></div>
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Capital Gain</p><p className={`text-lg font-bold ${capitalGain >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fc0(capitalGain)} <span className="text-xs opacity-70">{capitalGainPa.toFixed(1)}% p.a.</span></p></div>
      </div>

      {/* Price chart */}
      {chartData.length > 2 && (
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
          <h3 className="text-sm font-medium text-slate-400 mb-3">Value Over Time</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={10} />
                <YAxis stroke="#94a3b8" fontSize={10} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569', borderRadius: '8px' }} formatter={(v) => fc0(v as number)} />
                <Area type="monotone" dataKey="value" stroke="#10b981" fill="#10b981" fillOpacity={0.3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Transactions */}
      <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">Transactions</h3>
          <button onClick={() => { resetForm(); setShowForm(true); }} className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-sm"><Plus className="w-4 h-4" /> Add Transaction</button>
        </div>

        {/* Add/Edit form */}
        {showForm && (
          <div className="bg-slate-700/30 rounded-lg p-4 mb-4 space-y-3">
            <h4 className="text-sm font-medium text-white">{editingTxId ? 'Edit Transaction' : 'New Transaction'}</h4>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div><label className="block text-xs text-slate-400 mb-1">Type</label><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as any })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm"><option value="buy">Buy</option><option value="sell">Sell</option></select></div>
              <div><label className="block text-xs text-slate-400 mb-1">Date</label><input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm" /></div>
              <div><label className="block text-xs text-slate-400 mb-1">Units</label><input type="number" step="1" value={form.units} onChange={(e) => setForm({ ...form, units: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm" /></div>
              <div><label className="block text-xs text-slate-400 mb-1">Price per unit</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span><input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-6 pr-3 py-2 text-white text-sm" /></div></div>
              <div><label className="block text-xs text-slate-400 mb-1">Brokerage</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span><input type="number" step="0.01" value={form.brokerage} onChange={(e) => setForm({ ...form, brokerage: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-6 pr-3 py-2 text-white text-sm" /></div></div>
              <div><label className="block text-xs text-slate-400 mb-1">Broker</label><BrokerSearch value={form.broker} onChange={(b) => setForm({ ...form, broker: b })} /></div>
            </div>
            <div className="flex gap-2">
              <button onClick={handleSubmit} className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm">{editingTxId ? 'Save Changes' : 'Add Transaction'}</button>
              <button onClick={resetForm} className="bg-slate-600 hover:bg-slate-500 text-white px-4 py-2 rounded-lg text-sm">Cancel</button>
            </div>
          </div>
        )}

        {/* Transaction table */}
        {holding.transactions.length === 0 ? (
          <p className="text-slate-400 text-sm text-center py-6">No transactions yet. Add your first buy.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-700">
                <th className="text-left px-3 py-2 text-slate-400">Type</th>
                <th className="text-left px-3 py-2 text-slate-400">Date</th>
                <th className="text-right px-3 py-2 text-slate-400">Units</th>
                <th className="text-right px-3 py-2 text-slate-400">Price</th>
                <th className="text-right px-3 py-2 text-slate-400">Total</th>
                <th className="text-right px-3 py-2 text-slate-400">Brokerage</th>
                <th className="text-left px-3 py-2 text-slate-400">Broker</th>
                <th className="text-center px-3 py-2 text-slate-400">Actions</th>
              </tr></thead>
              <tbody>
                {holding.transactions.sort((a, b) => b.date.localeCompare(a.date)).map(tx => (
                  <tr key={tx.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                    <td className={`px-3 py-2.5 font-medium ${tx.type === 'buy' ? 'text-emerald-400' : 'text-red-400'}`}>{tx.type.toUpperCase()}</td>
                    <td className="px-3 py-2.5 text-white">{new Date(tx.date).toLocaleDateString('en-AU')}</td>
                    <td className="px-3 py-2.5 text-right text-white">{tx.units.toLocaleString()}</td>
                    <td className="px-3 py-2.5 text-right text-white">{fc(tx.price)}</td>
                    <td className="px-3 py-2.5 text-right text-white">{fc(tx.units * tx.price)}</td>
                    <td className="px-3 py-2.5 text-right text-slate-400">{fc(tx.brokerage)}</td>
                    <td className="px-3 py-2.5 text-slate-400">{tx.broker || '—'}</td>
                    <td className="px-3 py-2.5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={() => startEdit(tx)} className="text-slate-400 hover:text-white"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => deleteTx(tx.id)} className="text-slate-400 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
