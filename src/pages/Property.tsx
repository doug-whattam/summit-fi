import { useState, useMemo } from 'react';
import { useStore } from '../store/useStore';
import type { MortgageDetails, ExtraTransaction, RateChange } from '../store/useStore';
import { Home, Plus, Trash2, ChevronDown, ChevronUp, TrendingDown, TrendingUp, Edit2 } from 'lucide-react';
import { XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { format, addDays } from 'date-fns';

// Day-by-day simulation engine (like Figura)
interface SimRow {
  day: number;
  date: Date;
  loanBalance: number;
  offsetBalance: number;
  effectiveBalance: number;
  propertyValue: number;
  equity: number;
  payment: number;
  interestAccrued: number;
  principalPaid: number;
  rate: number;
}

function runSimulation(m: MortgageDetails): SimRow[] {
  if (m.loanAmount <= 0 || m.interestRate <= 0) return [];

  const start = new Date(m.startDate);
  const totalDays = m.loanTermYears * 365;
  const ppy = m.repaymentFrequency === 'weekly' ? 52 : m.repaymentFrequency === 'fortnightly' ? 26 : 12;
  const daysBetweenPayments = Math.round(365 / ppy);

  let rate = m.interestRate;
  let dailyRate = rate / 100 / 365;
  let loanBal = m.loanAmount;
  let offsetBal = m.hasOffset ? m.offsetBalance : 0;
  let propVal = m.propertyValue;
  const dailyPropGrowth = Math.pow(1 + (m.annualPropertyGrowth || 0) / 100, 1 / 365) - 1;

  const sortedRateChanges = [...(m.rateChanges || [])].sort((a, b) => a.yearsFromStart - b.yearsFromStart);

  // Calculate standard periodic payment on FULL loan balance
  const calcPayment = (balance: number, periodsLeft: number, annualRate: number) => {
    const pRate = annualRate / 100 / ppy;
    if (pRate === 0) return balance / periodsLeft;
    return balance * (pRate * Math.pow(1 + pRate, periodsLeft)) / (Math.pow(1 + pRate, periodsLeft) - 1);
  };

  const totalPeriods = m.loanTermYears * ppy;
  let stdPayment = m.isInterestOnly ? (loanBal * rate / 100 / ppy) : calcPayment(loanBal, totalPeriods, rate);

  let accruedInterest = 0;
  let periodPayment = 0;
  let periodPrincipal = 0;
  const firedOnceTransactions = new Set<string>();
  let daysSincePayment = 0;
  let periodCount = 0;

  const rows: SimRow[] = [];

  for (let day = 1; day <= totalDays && loanBal > 0.01; day++) {
    const currentDate = addDays(start, day);
    const yearsIn = day / 365;

    // Check for rate changes
    for (const rc of sortedRateChanges) {
      if (Math.abs(yearsIn - rc.yearsFromStart) < (1 / 365)) {
        rate = rc.newRate;
        dailyRate = rate / 100 / 365;
        if (rc.recalculatePayments) {
          const remainingPeriods = Math.max(1, totalPeriods - periodCount);
          stdPayment = m.isInterestOnly ? (loanBal * rate / 100 / ppy) : calcPayment(loanBal, remainingPeriods, rate);
        } else if (rc.setMinimumRepayment) {
          stdPayment = Math.max(rc.minimumRepayment, stdPayment);
        }
      }
    }

    // Daily interest accrual on effective balance
    const effectiveBal = m.hasOffset ? Math.max(0, loanBal - offsetBal) : loanBal;
    const dailyInterest = effectiveBal * dailyRate;
    accruedInterest += dailyInterest;

    // Property growth daily
    propVal *= (1 + dailyPropGrowth);

    // Check if fully offset
    if (m.hasOffset && m.endLoanWhenFullyOffset && offsetBal >= loanBal) break;

    daysSincePayment++;

    // Payment day
    if (daysSincePayment >= daysBetweenPayments) {
      periodCount++;
      const interest = accruedInterest;
      const principal = m.isInterestOnly ? 0 : Math.min(stdPayment - interest, loanBal);
      periodPayment = stdPayment;
      periodPrincipal = principal;

      // Process extra transactions on payment day
      let extraToLoan = 0;
      let extraToOffset = 0;
      for (const tx of (m.extraTransactions || [])) {
        if (!isTransactionActive(tx, currentDate)) continue;
        // Skip once-off transactions that already fired
        if (tx.frequency === 'once') {
          if (firedOnceTransactions.has(tx.id)) continue;
          firedOnceTransactions.add(tx.id);
        }
        const txAmt = tx.frequency === 'once' ? tx.amount : getPaymentDayAmount(tx, ppy);
        if (tx.type === 'deposit') {
          if (tx.target === 'loan') extraToLoan += txAmt;
          else extraToOffset += txAmt;
        } else {
          if (tx.target === 'offset') extraToOffset -= txAmt;
        }
      }

      // Surplus to offset handling
      let surplusToOffset = 0;
      for (const rc of sortedRateChanges) {
        if (yearsIn >= rc.yearsFromStart && rc.surplusToOffset && rc.keepRepaymentsSame) {
          const surplus = stdPayment - interest - principal;
          if (surplus > 0) surplusToOffset = surplus;
        }
      }

      loanBal = Math.max(0, loanBal - principal - extraToLoan);
      offsetBal = Math.max(0, offsetBal + extraToOffset + surplusToOffset);

      if (m.hasOffset && m.drawRepaymentsFromOffset) {
        offsetBal = Math.max(0, offsetBal - stdPayment);
      }

      accruedInterest = 0;
      daysSincePayment = 0;

      // Record a row per payment (not per day - too many points)
      const equity = propVal - loanBal + (m.hasOffset && m.includeOffsetAsEquity ? offsetBal : 0);
      rows.push({
        day,
        date: currentDate,
        loanBalance: loanBal,
        offsetBalance: offsetBal,
        effectiveBalance: Math.max(0, loanBal - offsetBal),
        propertyValue: propVal,
        equity,
        payment: periodPayment,
        interestAccrued: interest,
        principalPaid: periodPrincipal + extraToLoan,
        rate,
      });

      if (loanBal <= 0.01) break;
    }
  }
  return rows;
}

function isTransactionActive(tx: ExtraTransaction, currentDate: Date): boolean {
  const dateStr = format(currentDate, 'yyyy-MM-dd');
  // "once" transactions fire on the first payment day on or after their date
  if (tx.frequency === 'once') {
    return dateStr >= tx.startDate;
  }
  switch (tx.timing) {
    case 'every-period': return true;
    case 'between-dates': return dateStr >= tx.startDate && dateStr <= tx.endDate;
    case 'starting-from': return dateStr >= tx.startDate;
    case 'ending-on': return dateStr <= tx.endDate;
    default: return true;
  }
}

function getPaymentDayAmount(tx: ExtraTransaction, ppy: number): number {
  // Convert transaction frequency to per-payment-period amount
  switch (tx.frequency) {
    case 'once': return tx.amount;
    case 'daily': return tx.amount * Math.round(365 / ppy);
    case 'weekly': return tx.amount * (52 / ppy);
    case 'fortnightly': return tx.amount * (26 / ppy);
    case 'four-weekly': return tx.amount * (13 / ppy);
    case 'monthly': return tx.amount * (12 / ppy);
    case 'quarterly': return tx.amount * (4 / ppy);
    case 'twice-yearly': return tx.amount * (2 / ppy);
    case 'annually': return tx.amount * (1 / ppy);
    default: return tx.amount;
  }
}

export default function Property() {
  const { mortgages, addMortgage, removeMortgage, updateMortgage, addExtraTransaction, removeExtraTransaction, addRateChange, removeRateChange } = useStore();
  const [expandedLoan, setExpandedLoan] = useState<string | null>(mortgages[0]?.id || null);
  const [showAddLoan, setShowAddLoan] = useState(false);
  const [showTxForm, setShowTxForm] = useState<string | null>(null);
  const [showRateForm, setShowRateForm] = useState<string | null>(null);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editingRateId, setEditingRateId] = useState<string | null>(null);
  const [newLoanForm, setNewLoanForm] = useState({ label: '', loanType: 'owner-occupied' as MortgageDetails['loanType'] });

  const [txForm, setTxForm] = useState<Omit<ExtraTransaction, 'id'>>({
    type: 'deposit', target: 'loan', amount: 0, frequency: 'monthly', timing: 'every-period',
    startDate: new Date().toISOString().split('T')[0], endDate: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
  });

  const [rateForm, setRateForm] = useState<Omit<RateChange, 'id'>>({
    newRate: 5.5, direction: 'dropping', yearsFromStart: 5, keepRepaymentsSame: true,
    recalculatePayments: false, setMinimumRepayment: false, minimumRepayment: 0, surplusToOffset: false,
  });

  const handleAddLoan = () => {
    addMortgage({
      id: crypto.randomUUID(), label: newLoanForm.label || 'Home Loan', loanType: newLoanForm.loanType,
      loanAmount: 0, propertyValue: 0, annualPropertyGrowth: 3, interestRate: 6.0, loanTermYears: 30,
      repaymentFrequency: 'monthly', isInterestOnly: false, isFixed: false, startDate: new Date().toISOString().split('T')[0],
      hasOffset: false, offsetBalance: 0, endLoanWhenFullyOffset: false, drawRepaymentsFromOffset: false, includeOffsetAsEquity: true,
      extraTransactions: [], rateChanges: [],
    });
    setNewLoanForm({ label: '', loanType: 'owner-occupied' }); setShowAddLoan(false);
  };

  const handleAddTx = (mortgageId: string) => {
    if (editingTxId) {
      // Update existing transaction
      const mortgage = mortgages.find(m => m.id === mortgageId);
      if (mortgage) {
        const updated = (mortgage.extraTransactions || []).map(t => t.id === editingTxId ? { ...t, ...txForm, id: editingTxId } : t);
        updateMortgage(mortgageId, { extraTransactions: updated });
      }
      setEditingTxId(null);
    } else {
      addExtraTransaction(mortgageId, { id: crypto.randomUUID(), ...txForm });
    }
    setShowTxForm(null);
  };

  const handleAddRate = (mortgageId: string) => {
    if (editingRateId) {
      const mortgage = mortgages.find(m => m.id === mortgageId);
      if (mortgage) {
        const updated = (mortgage.rateChanges || []).map(r => r.id === editingRateId ? { ...r, ...rateForm, id: editingRateId } : r);
        updateMortgage(mortgageId, { rateChanges: updated });
      }
      setEditingRateId(null);
    } else {
      addRateChange(mortgageId, { id: crypto.randomUUID(), ...rateForm });
    }
    setShowRateForm(null);
  };

  const startEditTx = (mortgageId: string, tx: ExtraTransaction) => {
    setTxForm({ type: tx.type, target: tx.target, amount: tx.amount, frequency: tx.frequency, timing: tx.timing, startDate: tx.startDate, endDate: tx.endDate });
    setEditingTxId(tx.id);
    setShowTxForm(mortgageId);
  };

  const startEditRate = (mortgageId: string, rc: RateChange) => {
    setRateForm({ newRate: rc.newRate, direction: rc.direction, yearsFromStart: rc.yearsFromStart, keepRepaymentsSame: rc.keepRepaymentsSame, recalculatePayments: rc.recalculatePayments, setMinimumRepayment: rc.setMinimumRepayment, minimumRepayment: rc.minimumRepayment, surplusToOffset: rc.surplusToOffset });
    setEditingRateId(rc.id);
    setShowRateForm(mortgageId);
  };

  const fc = (v: number) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(v);
  const fc2 = (v: number) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);

  const totalLoan = mortgages.reduce((s, m) => s + m.loanAmount, 0);
  const totalPropValue = mortgages.reduce((s, m) => s + m.propertyValue, 0);
  const totalOffset = mortgages.reduce((s, m) => s + (m.hasOffset ? m.offsetBalance : 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Property & Mortgages</h1>
          <p className="text-slate-400 mt-1">Full loan simulation with offset, rate changes, and equity tracking</p>
        </div>
        <button onClick={() => setShowAddLoan(true)} className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg"><Plus className="w-4 h-4" /> Add Loan</button>
      </div>

      {mortgages.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Total Property</p><p className="text-xl font-bold text-white">{fc(totalPropValue)}</p></div>
          <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Total Outstanding</p><p className="text-xl font-bold text-red-400">{fc(totalLoan)}</p></div>
          <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Total Offset</p><p className="text-xl font-bold text-blue-400">{fc(totalOffset)}</p></div>
          <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4"><p className="text-xs text-slate-400">Total Equity</p><p className="text-xl font-bold text-emerald-400">{fc(totalPropValue - totalLoan + totalOffset)}</p></div>
        </div>
      )}

      {showAddLoan && (
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input type="text" value={newLoanForm.label} onChange={(e) => setNewLoanForm({ ...newLoanForm, label: e.target.value })} className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white" placeholder="Loan label" />
            <select value={newLoanForm.loanType} onChange={(e) => setNewLoanForm({ ...newLoanForm, loanType: e.target.value as any })} className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white">
              <option value="owner-occupied">Owner Occupied</option><option value="investment">Investment</option>
            </select>
            <div className="flex gap-2"><button onClick={handleAddLoan} className="bg-emerald-500 text-white px-4 py-2 rounded-lg">Add</button><button onClick={() => setShowAddLoan(false)} className="bg-slate-600 text-white px-4 py-2 rounded-lg">Cancel</button></div>
          </div>
        </div>
      )}

      {mortgages.length === 0 && !showAddLoan && (
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-12 text-center"><Home className="w-12 h-12 text-slate-600 mx-auto mb-4" /><p className="text-slate-400">No loans. Add a home or investment loan.</p></div>
      )}

      {/* Loan cards */}
      {mortgages.map(mortgage => (
        <LoanCard key={mortgage.id} mortgage={mortgage} expanded={expandedLoan === mortgage.id}
          onToggle={() => setExpandedLoan(expandedLoan === mortgage.id ? null : mortgage.id)}
          onRemove={() => removeMortgage(mortgage.id)} onUpdate={(u) => updateMortgage(mortgage.id, u)}
          showTxForm={showTxForm === mortgage.id} setShowTxForm={(v) => setShowTxForm(v ? mortgage.id : null)}
          showRateForm={showRateForm === mortgage.id} setShowRateForm={(v) => setShowRateForm(v ? mortgage.id : null)}
          txForm={txForm} setTxForm={setTxForm} rateForm={rateForm} setRateForm={setRateForm}
          onAddTx={() => handleAddTx(mortgage.id)} onRemoveTx={(tid) => removeExtraTransaction(mortgage.id, tid)}
          onEditTx={(tx) => startEditTx(mortgage.id, tx)}
          onAddRate={() => handleAddRate(mortgage.id)} onRemoveRate={(rid) => removeRateChange(mortgage.id, rid)}
          onEditRate={(rc) => startEditRate(mortgage.id, rc)}
          editingTxId={editingTxId} editingRateId={editingRateId}
          fc={fc} fc2={fc2}
        />
      ))}
    </div>
  );
}

function LoanCard({ mortgage: m, expanded, onToggle, onRemove, onUpdate, showTxForm, setShowTxForm, showRateForm, setShowRateForm, txForm, setTxForm, rateForm, setRateForm, onAddTx, onRemoveTx, onEditTx, onAddRate, onRemoveRate, onEditRate, editingTxId, editingRateId, fc, fc2 }: {
  mortgage: MortgageDetails; expanded: boolean; onToggle: () => void; onRemove: () => void; onUpdate: (u: Partial<MortgageDetails>) => void;
  showTxForm: boolean; setShowTxForm: (v: boolean) => void; showRateForm: boolean; setShowRateForm: (v: boolean) => void;
  txForm: Omit<ExtraTransaction, 'id'>; setTxForm: (f: any) => void; rateForm: Omit<RateChange, 'id'>; setRateForm: (f: any) => void;
  onAddTx: () => void; onRemoveTx: (id: string) => void; onEditTx: (tx: ExtraTransaction) => void;
  onAddRate: () => void; onRemoveRate: (id: string) => void; onEditRate: (rc: RateChange) => void;
  editingTxId: string | null; editingRateId: string | null;
  fc: (v: number) => string; fc2: (v: number) => string;
}) {
  const sim = useMemo(() => runSimulation(m), [m]);
  const totalInterest = sim.reduce((s, r) => s + r.interestAccrued, 0);
  const payoffYears = sim.length > 0 ? sim[sim.length - 1].day / 365 : m.loanTermYears;
  const payoffDate = sim.length > 0 ? sim[sim.length - 1].date : null;
  const perPeriod = sim.length > 0 ? sim[0].payment : 0;
  const freqLabel = m.repaymentFrequency === 'weekly' ? 'Weekly' : m.repaymentFrequency === 'fortnightly' ? 'Fortnightly' : 'Monthly';

  // Chart: sample every N points for performance
  const chartData = useMemo(() => {
    const step = Math.max(1, Math.floor(sim.length / 200));
    const startYear = new Date(m.startDate).getFullYear();
    return sim.filter((_, i) => i % step === 0 || i === sim.length - 1).map(r => ({
      years: parseFloat((r.day / 365).toFixed(2)),
      yearLabel: startYear + Math.floor(r.day / 365),
      loanBalance: Math.round(r.loanBalance),
      offset: Math.round(r.offsetBalance),
      effectiveBalance: Math.round(r.effectiveBalance),
      equity: Math.round(r.equity),
      propertyValue: Math.round(r.propertyValue),
    }));
  }, [sim, m.startDate]);

  // Comparison (no extras/offset): runs full original term — always extends to end
  const { compData, originalPayoffYears } = useMemo(() => {
    const compM = { ...m, extraTransactions: [], rateChanges: [], hasOffset: false, offsetBalance: 0 };
    const compSim = runSimulation(compM);
    const step = Math.max(1, Math.floor(compSim.length / 200));
    const startYear = new Date(m.startDate).getFullYear();
    const data = compSim.filter((_, i) => i % step === 0 || i === compSim.length - 1).map(r => ({
      years: parseFloat((r.day / 365).toFixed(2)),
      yearLabel: startYear + Math.floor(r.day / 365),
      comparison: Math.round(r.loanBalance),
    }));
    const origYears = compSim.length > 0 ? compSim[compSim.length - 1].day / 365 : m.loanTermYears;
    return { compData: data, originalPayoffYears: origYears };
  }, [m]);

  // Merge chart data — all lines extend to full original term
  const mergedChart = useMemo(() => {
    const merged: Array<{ years: number; yearLabel: number; loanBalance: number; offset: number; effectiveBalance: number; equity: number; propertyValue: number; comparison: number | null }> = [];

    // Use comparison as the base timeline (always full term)
    for (const c of compData) {
      const actual = chartData.find(d => Math.abs(d.years - c.years) < 0.15);
      // After actual loan pays off, balance stays at 0, offset/equity/property continue from last known
      const lastActual = chartData[chartData.length - 1];
      merged.push({
        years: c.years,
        yearLabel: c.yearLabel,
        loanBalance: actual?.loanBalance ?? (lastActual && c.years > lastActual.years ? 0 : 0),
        offset: actual?.offset ?? (lastActual && c.years > lastActual.years ? lastActual.offset : 0),
        effectiveBalance: actual?.effectiveBalance ?? 0,
        equity: actual?.equity ?? (lastActual && c.years > lastActual.years ? lastActual.equity : 0),
        propertyValue: actual?.propertyValue ?? (lastActual && c.years > lastActual.years ? lastActual.propertyValue : 0),
        comparison: c.comparison,
      });
    }

    // Add any early actual data points not covered by comparison
    for (const d of chartData) {
      if (!merged.find(m => Math.abs(m.years - d.years) < 0.15)) {
        const comp = compData.find(c => Math.abs(c.years - d.years) < 0.15);
        merged.push({ ...d, comparison: comp?.comparison ?? null });
      }
    }

    return merged.sort((a, b) => a.years - b.years);
  }, [chartData, compData]);

  return (
    <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
      <div className="flex items-center justify-between p-5 cursor-pointer hover:bg-slate-700/30" onClick={onToggle}>
        <div className="flex items-center gap-3">
          <Home className="w-5 h-5 text-emerald-400" />
          <div>
            <h3 className="text-lg font-semibold text-white">{m.label}</h3>
            <span className={`text-xs px-2 py-0.5 rounded ${m.loanType === 'investment' ? 'bg-purple-500/20 text-purple-400' : 'bg-blue-500/20 text-blue-400'}`}>{m.loanType === 'investment' ? 'Investment' : 'Owner Occupied'}</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {m.loanAmount > 0 && <span className="text-sm text-slate-400">{fc(m.loanAmount)} @ {m.interestRate}%</span>}
          <button onClick={(e) => { e.stopPropagation(); onRemove(); }} className="text-slate-400 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
          {expanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
        </div>
      </div>

      {expanded && (
        <div className="border-t border-slate-700 p-5 space-y-5">
          {/* Loan inputs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div><label className="block text-xs text-slate-400 mb-1">Loan Amount</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span><input type="text" value={m.loanAmount ? m.loanAmount.toLocaleString('en-AU') : ''} onChange={(e) => onUpdate({ loanAmount: parseFloat(e.target.value.replace(/[^0-9.]/g, '')) || 0 })} className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-6 pr-3 py-2 text-white text-sm" /></div></div>
            <div><label className="block text-xs text-slate-400 mb-1">Interest Rate</label><div className="relative"><input type="number" step="0.01" value={m.interestRate || ''} onChange={(e) => onUpdate({ interestRate: parseFloat(e.target.value) || 0 })} className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-3 pr-7 py-2 text-white text-sm" /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">%</span></div></div>
            <div><label className="block text-xs text-slate-400 mb-1">Term (years)</label><input type="number" value={m.loanTermYears || ''} onChange={(e) => onUpdate({ loanTermYears: parseInt(e.target.value) || 30 })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm" /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Frequency</label><select value={m.repaymentFrequency} onChange={(e) => onUpdate({ repaymentFrequency: e.target.value as any })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm"><option value="weekly">Weekly</option><option value="fortnightly">Fortnightly</option><option value="monthly">Monthly</option></select></div>
            <div><label className="block text-xs text-slate-400 mb-1">Property Value</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span><input type="text" value={m.propertyValue ? m.propertyValue.toLocaleString('en-AU') : ''} onChange={(e) => onUpdate({ propertyValue: parseFloat(e.target.value.replace(/[^0-9.]/g, '')) || 0 })} className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-6 pr-3 py-2 text-white text-sm" /></div></div>
            <div><label className="block text-xs text-slate-400 mb-1">Annual Growth</label><div className="relative"><input type="number" step="0.1" value={m.annualPropertyGrowth || ''} onChange={(e) => onUpdate({ annualPropertyGrowth: parseFloat(e.target.value) || 0 })} className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-3 pr-7 py-2 text-white text-sm" /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">%</span></div></div>
            <div><label className="block text-xs text-slate-400 mb-1">Start Date</label><input type="date" value={m.startDate} onChange={(e) => onUpdate({ startDate: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm" /></div>
            <div className="flex flex-col justify-end gap-1">
              <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={m.isInterestOnly} onChange={(e) => onUpdate({ isInterestOnly: e.target.checked })} className="w-3.5 h-3.5" />Interest Only</label>
              <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={m.isFixed} onChange={(e) => onUpdate({ isFixed: e.target.checked })} className="w-3.5 h-3.5" />Fixed Rate</label>
            </div>
          </div>

          {/* Offset Account */}
          <div className="bg-slate-700/30 rounded-lg p-4 space-y-3">
            <label className="flex items-center gap-2 text-sm text-white font-medium"><input type="checkbox" checked={m.hasOffset} onChange={(e) => onUpdate({ hasOffset: e.target.checked })} className="w-4 h-4" />Offset Account</label>
            {m.hasOffset && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div><label className="block text-xs text-slate-400 mb-1">Starting Balance</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span><input type="text" value={m.offsetBalance ? m.offsetBalance.toLocaleString('en-AU') : ''} onChange={(e) => onUpdate({ offsetBalance: parseFloat(e.target.value.replace(/[^0-9.]/g, '')) || 0 })} className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-6 pr-3 py-2 text-white text-sm" /></div></div>
                <label className="flex items-center gap-2 text-xs text-slate-300 self-end"><input type="checkbox" checked={m.endLoanWhenFullyOffset} onChange={(e) => onUpdate({ endLoanWhenFullyOffset: e.target.checked })} className="w-3.5 h-3.5" />End loan when fully offset</label>
                <label className="flex items-center gap-2 text-xs text-slate-300 self-end"><input type="checkbox" checked={m.drawRepaymentsFromOffset} onChange={(e) => onUpdate({ drawRepaymentsFromOffset: e.target.checked })} className="w-3.5 h-3.5" />Draw repayments from offset</label>
                <label className="flex items-center gap-2 text-xs text-slate-300 self-end"><input type="checkbox" checked={m.includeOffsetAsEquity} onChange={(e) => onUpdate({ includeOffsetAsEquity: e.target.checked })} className="w-3.5 h-3.5" />Include offset as equity</label>
              </div>
            )}
          </div>

          {/* Extra Transactions */}
          <div>
            <div className="flex items-center justify-between mb-2"><h4 className="text-sm font-medium text-slate-300">Extra Transactions</h4><button onClick={() => setShowTxForm(true)} className="text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 px-3 py-1 rounded"><Plus className="w-3 h-3 inline mr-1" />Add</button></div>
            {showTxForm && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 bg-slate-700/30 rounded-lg p-3 mb-2">
                <select value={txForm.type} onChange={(e) => setTxForm({ ...txForm, type: e.target.value })} className="bg-slate-700 border border-slate-600 rounded px-2 py-1.5 text-white text-xs"><option value="deposit">Deposit</option><option value="withdrawal">Withdrawal</option></select>
                <select value={txForm.target} onChange={(e) => setTxForm({ ...txForm, target: e.target.value })} className="bg-slate-700 border border-slate-600 rounded px-2 py-1.5 text-white text-xs"><option value="loan">To Loan</option><option value="offset">To Offset</option></select>
                <div className="relative"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span><input type="text" value={txForm.amount ? txForm.amount.toLocaleString('en-AU') : ''} onChange={(e) => setTxForm({ ...txForm, amount: parseFloat(e.target.value.replace(/[^0-9.]/g, '')) || 0 })} className="bg-slate-700 border border-slate-600 rounded pl-5 pr-2 py-1.5 text-white text-xs w-full" placeholder="Amount" /></div>
                <select value={txForm.frequency} onChange={(e) => setTxForm({ ...txForm, frequency: e.target.value })} className="bg-slate-700 border border-slate-600 rounded px-2 py-1.5 text-white text-xs">
                  <option value="once">Once</option><option value="weekly">Weekly</option><option value="fortnightly">Fortnightly</option><option value="four-weekly">4-Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="twice-yearly">Twice Yearly</option><option value="annually">Annually</option>
                </select>
                {txForm.frequency === 'once' ? (
                  <div><label className="block text-[10px] text-slate-400 mb-0.5">Date</label><input type="date" value={txForm.startDate} onChange={(e) => setTxForm({ ...txForm, startDate: e.target.value, endDate: e.target.value })} className="bg-slate-700 border border-slate-600 rounded px-2 py-1.5 text-white text-xs w-full" /></div>
                ) : (
                  <>
                    <select value={txForm.timing} onChange={(e) => setTxForm({ ...txForm, timing: e.target.value })} className="bg-slate-700 border border-slate-600 rounded px-2 py-1.5 text-white text-xs">
                      <option value="every-period">Every period</option><option value="between-dates">Between dates</option><option value="starting-from">Starting from</option><option value="ending-on">Ending on</option>
                    </select>
                    {txForm.timing !== 'every-period' && <input type="date" value={txForm.startDate} onChange={(e) => setTxForm({ ...txForm, startDate: e.target.value })} className="bg-slate-700 border border-slate-600 rounded px-2 py-1.5 text-white text-xs" />}
                    {(txForm.timing === 'between-dates' || txForm.timing === 'ending-on') && <input type="date" value={txForm.endDate} onChange={(e) => setTxForm({ ...txForm, endDate: e.target.value })} className="bg-slate-700 border border-slate-600 rounded px-2 py-1.5 text-white text-xs" />}
                  </>
                )}
                <div className="flex gap-1 items-end"><button onClick={onAddTx} className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-1.5 rounded text-xs">{editingTxId ? 'Save' : 'Add'}</button><button onClick={() => setShowTxForm(false)} className="bg-slate-600 text-white px-3 py-1.5 rounded text-xs">Cancel</button></div>
              </div>
            )}
            {(m.extraTransactions || []).map(tx => (
              <div key={tx.id} className="flex items-center justify-between bg-slate-700/20 rounded px-3 py-1.5 text-xs mb-1">
                <span className="text-white">{tx.type === 'deposit' ? '↑' : '↓'} {fc2(tx.amount)} → {tx.target} / {tx.frequency} ({tx.frequency === 'once' ? tx.startDate : tx.timing})</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => onEditTx(tx)} className="text-slate-400 hover:text-white"><Edit2 className="w-3 h-3" /></button>
                  <button onClick={() => onRemoveTx(tx.id)} className="text-slate-400 hover:text-red-400"><Trash2 className="w-3 h-3" /></button>
                </div>
              </div>
            ))}
          </div>

          {/* Rate Changes */}
          <div>
            <div className="flex items-center justify-between mb-2"><h4 className="text-sm font-medium text-slate-300">Rate Changes</h4><button onClick={() => setShowRateForm(true)} className="text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 px-3 py-1 rounded"><Plus className="w-3 h-3 inline mr-1" />Add</button></div>
            {showRateForm && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 bg-slate-700/30 rounded-lg p-3 mb-2">
                <div className="relative"><input type="number" step="0.01" value={rateForm.newRate || ''} onChange={(e) => setRateForm({ ...rateForm, newRate: parseFloat(e.target.value) || 0 })} className="bg-slate-700 border border-slate-600 rounded pl-2 pr-6 py-1.5 text-white text-xs w-full" placeholder="New rate" /><span className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs">%</span></div>
                <select value={rateForm.direction} onChange={(e) => setRateForm({ ...rateForm, direction: e.target.value })} className="bg-slate-700 border border-slate-600 rounded px-2 py-1.5 text-white text-xs"><option value="dropping">Dropping</option><option value="rising">Rising</option></select>
                <input type="number" step="0.5" value={rateForm.yearsFromStart} onChange={(e) => setRateForm({ ...rateForm, yearsFromStart: parseFloat(e.target.value) || 0 })} className="bg-slate-700 border border-slate-600 rounded px-2 py-1.5 text-white text-xs" placeholder="After X years" />
                <select value={rateForm.keepRepaymentsSame ? 'keep' : rateForm.recalculatePayments ? 'recalc' : 'min'} onChange={(e) => setRateForm({ ...rateForm, keepRepaymentsSame: e.target.value === 'keep', recalculatePayments: e.target.value === 'recalc', setMinimumRepayment: e.target.value === 'min' })} className="bg-slate-700 border border-slate-600 rounded px-2 py-1.5 text-white text-xs">
                  <option value="keep">Keep repayments same</option><option value="recalc">Recalculate payments</option><option value="min">Set minimum</option>
                </select>
                <label className="flex items-center gap-1 text-xs text-slate-300 col-span-2"><input type="checkbox" checked={rateForm.surplusToOffset} onChange={(e) => setRateForm({ ...rateForm, surplusToOffset: e.target.checked })} className="w-3.5 h-3.5" />Surplus to offset</label>
                <div className="flex gap-1 col-span-2"><button onClick={onAddRate} className="bg-emerald-500 text-white px-3 py-1 rounded text-xs">{editingRateId ? 'Save' : 'Add'}</button><button onClick={() => setShowRateForm(false)} className="bg-slate-600 text-white px-3 py-1 rounded text-xs">Cancel</button></div>
              </div>
            )}
            {(m.rateChanges || []).map(rc => (
              <div key={rc.id} className="flex items-center justify-between bg-slate-700/20 rounded px-3 py-1.5 text-xs mb-1">
                <span className="text-white">{rc.direction === 'rising' ? <TrendingUp className="w-3 h-3 inline text-red-400" /> : <TrendingDown className="w-3 h-3 inline text-emerald-400" />} {rc.newRate}% at year {rc.yearsFromStart} ({rc.keepRepaymentsSame ? 'keep payments' : rc.recalculatePayments ? 'recalculate' : 'min repayment'})</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => onEditRate(rc)} className="text-slate-400 hover:text-white"><Edit2 className="w-3 h-3" /></button>
                  <button onClick={() => onRemoveRate(rc.id)} className="text-slate-400 hover:text-red-400"><Trash2 className="w-3 h-3" /></button>
                </div>
              </div>
            ))}
          </div>

          {/* Results */}
          {sim.length > 0 && (
            <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6 space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div><p className="text-xs text-slate-400">{freqLabel} repayments</p><p className="text-lg font-bold text-white">{fc2(perPeriod)}</p></div>
                <div><p className="text-xs text-slate-400">Total interest</p><p className="text-lg font-bold text-white">{fc(totalInterest)}</p></div>
                <div>
                  <p className="text-xs text-slate-400">Paid off</p>
                  <p className="text-lg font-bold text-white">{payoffDate ? format(payoffDate, 'd-M-yyyy') : '—'}</p>
                  <p className="text-xs text-slate-400">{Math.floor(payoffYears)}y {Math.round((payoffYears % 1) * 12)}m</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Original term</p>
                  <p className="text-lg font-bold text-slate-400">{Math.floor(originalPayoffYears)}y {Math.round((originalPayoffYears % 1) * 12)}m</p>
                  {payoffYears < originalPayoffYears - 0.1 && (
                    <p className="text-xs text-emerald-400 font-medium">
                      Saved {Math.floor(originalPayoffYears - payoffYears)}y {Math.round(((originalPayoffYears - payoffYears) % 1) * 12)}m
                    </p>
                  )}
                </div>
                <div><p className="text-xs text-slate-400">Final equity</p><p className="text-lg font-bold text-emerald-400">{fc(sim[sim.length - 1]?.equity || 0)}</p></div>
              </div>

              {/* Multi-line chart */}
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={mergedChart} margin={{ top: 5, right: 20, left: 10, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                    <XAxis dataKey="years" stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `${new Date(m.startDate).getFullYear() + Math.floor(v)}`} domain={[0, Math.ceil(originalPayoffYears)]} type="number" />
                    <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569', borderRadius: '8px' }} formatter={(v) => fc(v as number)} labelFormatter={(v) => `${new Date(m.startDate).getFullYear() + Math.floor(v as number)}`} />
                    <Legend />
                    <Line type="monotone" dataKey="loanBalance" stroke="#3b82f6" strokeWidth={2} dot={false} name="Loan balance" />
                    <Line type="monotone" dataKey="comparison" stroke="#d1d5db" strokeWidth={1.5} dot={false} name="Comparison" strokeDasharray="5 3" />
                    {m.hasOffset && <Line type="monotone" dataKey="offset" stroke="#ef4444" strokeWidth={2} dot={false} name="Offset" />}
                    <Line type="monotone" dataKey="effectiveBalance" stroke="#06b6d4" strokeWidth={1.5} dot={false} name="Effective balance" />
                    <Line type="monotone" dataKey="equity" stroke="#8b5cf6" strokeWidth={2} dot={false} name="Equity" />
                    <Line type="monotone" dataKey="propertyValue" stroke="#f97316" strokeWidth={1.5} dot={false} name="Property value" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
