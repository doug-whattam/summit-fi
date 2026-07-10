import { useState, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { Calculator, Save, Users, ChevronDown, ChevronUp } from 'lucide-react';

// Dollar input component with $ prefix and comma formatting
function DollarInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [display, setDisplay] = useState(value ? Number(value).toLocaleString('en-AU') : '');

  useEffect(() => {
    if (value && !document.activeElement?.getAttribute('data-dollar-input')) {
      setDisplay(Number(value).toLocaleString('en-AU'));
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9.]/g, '');
    setDisplay(e.target.value);
    onChange(raw);
  };

  const handleBlur = () => {
    const num = parseFloat(value) || 0;
    setDisplay(num ? num.toLocaleString('en-AU') : '');
  };

  const handleFocus = () => { setDisplay(value || ''); };

  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
      <input
        data-dollar-input="true"
        type="text"
        value={display}
        onChange={handleChange}
        onBlur={handleBlur}
        onFocus={handleFocus}
        className="w-full bg-slate-700 border border-slate-600 rounded-lg pl-7 pr-3 py-2 text-white"
        placeholder={placeholder || '0'}
      />
    </div>
  );
}

// Australian tax brackets 2025-26
const TAX_BRACKETS = [
  { min: 0, max: 18200, rate: 0 },
  { min: 18201, max: 45000, rate: 0.16 },
  { min: 45001, max: 135000, rate: 0.30 },
  { min: 135001, max: 190000, rate: 0.37 },
  { min: 190001, max: Infinity, rate: 0.45 },
];

const HECS_RATES = [
  { min: 0, max: 54435, rate: 0 },
  { min: 54436, max: 62850, rate: 0.01 },
  { min: 62851, max: 66620, rate: 0.02 },
  { min: 66621, max: 70618, rate: 0.025 },
  { min: 70619, max: 74855, rate: 0.03 },
  { min: 74856, max: 79346, rate: 0.035 },
  { min: 79347, max: 84107, rate: 0.04 },
  { min: 84108, max: 89154, rate: 0.045 },
  { min: 89155, max: 94503, rate: 0.05 },
  { min: 94504, max: 100174, rate: 0.055 },
  { min: 100175, max: 106185, rate: 0.06 },
  { min: 106186, max: 112556, rate: 0.065 },
  { min: 112557, max: 119309, rate: 0.07 },
  { min: 119310, max: 126467, rate: 0.075 },
  { min: 126468, max: 134056, rate: 0.08 },
  { min: 134057, max: 142100, rate: 0.085 },
  { min: 142101, max: 150626, rate: 0.09 },
  { min: 150627, max: 159663, rate: 0.095 },
  { min: 159664, max: Infinity, rate: 0.10 },
];

const MEDICARE_LEVY = 0.02;
const SUPER_TAX_RATE = 0.15;
const CONCESSIONAL_CAP = 30000;

interface IncomeFormState {
  salary: string;
  payFrequency: string;
  includesSuper: boolean;
  superRate: string;
  hasHecs: boolean;
  salarySacrifice: string;
  salarySacrificeFreq: string;
  bonusPay: string;
  otherIncome: string;
  // Extra settings
  proRataHours: string;
  proRataEnabled: boolean;
  purchasedLeave: string;
  purchasedLeaveEnabled: boolean;
  overtime: string;
  overtimeFreq: string;
  overtimeEnabled: boolean;
  // Superannuation
  maxContribBase: boolean;
  noSuperGuarantee: boolean;
  voluntarySuper: string;
  carryForwardSuper: boolean;
  spouseSuper: string;
  // Medicare
  privateHealthcare: boolean;
  medicareExemption: boolean;
  dependantChildren: string;
  hasSpouseMedicare: boolean;
  seniorOffset: boolean;
  // Novated lease
  novatedLeaseValue: string;
  novatedLeaseElectric: boolean;
  // Fringe benefits
  fringeBenefits: string;
  fringeBenefitsFreq: string;
  salaryPackaged: boolean;
  reportableFBT: string;
  // Tax category
  nonResident: boolean;
  workingHolidayMaker: boolean;
  noTaxFreeThreshold: boolean;
  // Deductions & other income
  taxDeductions: string;
  capitalGains: string;
  businessIncome: string;
  businessLoss: string;
  dividends: string;
  frankingCredits: string;
  otherTaxOffsets: string;
  allowances: string;
  allowancesFreq: string;
  allowanceTaxable: boolean;
  // Family
  ftbChildren: string;
  ftbSingleParent: boolean;
  ftbSpouseIncome: string;
  childSupport: string;
}

interface CalcResult {
  grossAnnual: number;
  taxableIncome: number;
  superGuarantee: number;
  superTax: number;
  superAfterTax: number;
  concessionalRemaining: number;
  incomeTax: number;
  medicareLevy: number;
  hecsRepayment: number;
  totalTax: number;
  netAnnual: number;
  netMonthly: number;
  netFortnightly: number;
  netWeekly: number;
}

function calculateTax(taxableIncome: number, noThreshold: boolean): number {
  if (noThreshold) return taxableIncome * 0.325; // No tax-free threshold
  let tax = 0;
  for (const b of TAX_BRACKETS) {
    if (taxableIncome > b.min) {
      const upper = Math.min(taxableIncome, b.max);
      const lower = b.min === 0 ? 0 : b.min - 1;
      tax += Math.max(0, upper - lower) * b.rate;
    }
  }
  return tax;
}

function calculateHecs(income: number): number {
  for (const b of HECS_RATES) {
    if (income >= b.min && income <= b.max) return income * b.rate;
  }
  return 0;
}

function calculate(f: IncomeFormState): CalcResult {
  const salary = parseFloat(f.salary) || 0;
  const superRate = parseFloat(f.superRate) || 12;
  const sacFreqMult = f.salarySacrificeFreq === 'monthly' ? 12 : f.salarySacrificeFreq === 'fortnightly' ? 26 : f.salarySacrificeFreq === 'weekly' ? 52 : 1;
  const salarySacrifice = (parseFloat(f.salarySacrifice) || 0) * sacFreqMult;
  const bonus = parseFloat(f.bonusPay) || 0;
  const otherIncome = parseFloat(f.otherIncome) || 0;
  const voluntarySuper = parseFloat(f.voluntarySuper) || 0;
  const dividends = parseFloat(f.dividends) || 0;
  const capitalGains = parseFloat(f.capitalGains) || 0;
  const businessIncome = parseFloat(f.businessIncome) || 0;
  const businessLoss = parseFloat(f.businessLoss) || 0;
  const taxDeductions = parseFloat(f.taxDeductions) || 0;
  const frankingCredits = parseFloat(f.frankingCredits) || 0;
  const otherTaxOffsets = parseFloat(f.otherTaxOffsets) || 0;
  const allowances = (parseFloat(f.allowances) || 0) * (f.allowancesFreq === 'monthly' ? 12 : f.allowancesFreq === 'fortnightly' ? 26 : f.allowancesFreq === 'weekly' ? 52 : 1);
  const overtime = f.overtimeEnabled ? (parseFloat(f.overtime) || 0) * (f.overtimeFreq === 'monthly' ? 12 : f.overtimeFreq === 'fortnightly' ? 26 : f.overtimeFreq === 'weekly' ? 52 : 1) : 0;

  // Convert salary to annual
  let annual = salary;
  switch (f.payFrequency) {
    case 'weekly': annual = salary * 52; break;
    case 'fortnightly': annual = salary * 26; break;
    case 'monthly': annual = salary * 12; break;
  }

  // Pro-rata
  if (f.proRataEnabled && parseFloat(f.proRataHours) > 0) {
    annual = annual * (parseFloat(f.proRataHours) / 38);
  }

  const grossAnnual = annual + bonus + overtime + (f.allowanceTaxable ? allowances : 0);

  // Super
  let superGuarantee: number;
  let baseForTax: number;
  if (f.noSuperGuarantee) {
    superGuarantee = 0;
    baseForTax = grossAnnual;
  } else if (f.includesSuper) {
    baseForTax = grossAnnual / (1 + superRate / 100);
    superGuarantee = grossAnnual - baseForTax;
  } else {
    baseForTax = grossAnnual;
    superGuarantee = grossAnnual * (superRate / 100);
  }

  const totalConcessional = superGuarantee + salarySacrifice + voluntarySuper;
  const concessionalRemaining = Math.max(0, CONCESSIONAL_CAP - totalConcessional);
  const superTax = Math.min(totalConcessional, CONCESSIONAL_CAP) * SUPER_TAX_RATE;
  const superAfterTax = totalConcessional - superTax;

  // Taxable income
  let taxableIncome = baseForTax - salarySacrifice + otherIncome + dividends + (capitalGains * 0.5) + businessIncome - businessLoss - taxDeductions;
  if (!f.allowanceTaxable) taxableIncome += allowances; // Non-OTE allowances still taxable
  taxableIncome = Math.max(0, taxableIncome);

  // Tax
  const incomeTax = Math.max(0, calculateTax(taxableIncome, f.nonResident || f.noTaxFreeThreshold) - frankingCredits - otherTaxOffsets);
  const medicareLevy = f.nonResident || f.medicareExemption ? 0 : taxableIncome * MEDICARE_LEVY;
  const hecsRepayment = f.hasHecs ? calculateHecs(taxableIncome) : 0;
  const totalTax = incomeTax + medicareLevy + hecsRepayment;

  const netAnnual = taxableIncome - totalTax + (f.allowanceTaxable ? 0 : allowances);

  return {
    grossAnnual, taxableIncome, superGuarantee, superTax, superAfterTax, concessionalRemaining,
    incomeTax, medicareLevy, hecsRepayment, totalTax,
    netAnnual, netMonthly: netAnnual / 12, netFortnightly: netAnnual / 26, netWeekly: netAnnual / 52,
  };
}

const DEFAULT_FORM: IncomeFormState = {
  salary: '', payFrequency: 'annually', includesSuper: false, superRate: '12', hasHecs: false,
  salarySacrifice: '', salarySacrificeFreq: 'annually', bonusPay: '', otherIncome: '',
  proRataHours: '', proRataEnabled: false, purchasedLeave: '', purchasedLeaveEnabled: false,
  overtime: '', overtimeFreq: 'weekly', overtimeEnabled: false,
  maxContribBase: false, noSuperGuarantee: false, voluntarySuper: '', carryForwardSuper: false, spouseSuper: '',
  privateHealthcare: false, medicareExemption: false, dependantChildren: '0', hasSpouseMedicare: false, seniorOffset: false,
  novatedLeaseValue: '', novatedLeaseElectric: false,
  fringeBenefits: '', fringeBenefitsFreq: 'annually', salaryPackaged: false, reportableFBT: '',
  nonResident: false, workingHolidayMaker: false, noTaxFreeThreshold: false,
  taxDeductions: '', capitalGains: '', businessIncome: '', businessLoss: '', dividends: '', frankingCredits: '', otherTaxOffsets: '',
  allowances: '', allowancesFreq: 'annually', allowanceTaxable: false,
  ftbChildren: '0', ftbSingleParent: false, ftbSpouseIncome: '', childSupport: '',
};

export default function Income() {
  const { income, setIncome, spouseIncome, setSpouseIncome } = useStore();
  const [form, setForm] = useState<IncomeFormState>({
    ...DEFAULT_FORM,
    salary: income.salary ? income.salary.toString() : '',
    payFrequency: income.payFrequency,
    includesSuper: income.includesSuper,
    superRate: income.superRate.toString(),
    hasHecs: income.hasHecs,
    salarySacrifice: income.salarySacrifice ? income.salarySacrifice.toString() : '',
    salarySacrificeFreq: 'annually',
    bonusPay: income.bonusPay ? income.bonusPay.toString() : '',
    otherIncome: income.otherIncome ? income.otherIncome.toString() : '',
  });
  const [spouseForm, setSpouseForm] = useState<IncomeFormState>({
    ...DEFAULT_FORM,
    salary: spouseIncome.salary ? spouseIncome.salary.toString() : '',
    payFrequency: spouseIncome.payFrequency,
    includesSuper: spouseIncome.includesSuper,
    superRate: spouseIncome.superRate.toString(),
    hasHecs: spouseIncome.hasHecs,
    salarySacrifice: spouseIncome.salarySacrifice ? spouseIncome.salarySacrifice.toString() : '',
    bonusPay: spouseIncome.bonusPay ? spouseIncome.bonusPay.toString() : '',
    otherIncome: spouseIncome.otherIncome ? spouseIncome.otherIncome.toString() : '',
  });
  const [spouseEnabled, setSpouseEnabled] = useState(spouseIncome.enabled);
  const [showSuper, setShowSuper] = useState(false);
  const [showMedicare, setShowMedicare] = useState(false);
  const [showNovated, setShowNovated] = useState(false);
  const [showFringe, setShowFringe] = useState(false);
  const [showTaxCat, setShowTaxCat] = useState(false);
  const [showDeductions, setShowDeductions] = useState(false);
  const [showFamily, setShowFamily] = useState(false);

  const results = calculate(form);
  const spouseResults = spouseEnabled ? calculate(spouseForm) : null;
  const combinedMonthly = results.netMonthly + (spouseResults?.netMonthly || 0);

  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setIncome({ salary: parseFloat(form.salary) || 0, payFrequency: form.payFrequency as any, includesSuper: form.includesSuper, superRate: parseFloat(form.superRate) || 12, hasHecs: form.hasHecs, salarySacrifice: parseFloat(form.salarySacrifice) || 0, bonusPay: parseFloat(form.bonusPay) || 0, otherIncome: parseFloat(form.otherIncome) || 0, afterTaxMonthly: results.netMonthly, beforeTaxMonthly: results.grossAnnual / 12 });
    setSpouseIncome({ enabled: spouseEnabled, salary: parseFloat(spouseForm.salary) || 0, payFrequency: spouseForm.payFrequency as any, includesSuper: spouseForm.includesSuper, superRate: parseFloat(spouseForm.superRate) || 12, hasHecs: spouseForm.hasHecs, salarySacrifice: parseFloat(spouseForm.salarySacrifice) || 0, bonusPay: parseFloat(spouseForm.bonusPay) || 0, otherIncome: parseFloat(spouseForm.otherIncome) || 0, afterTaxMonthly: spouseResults?.netMonthly || 0, beforeTaxMonthly: (spouseResults?.grossAnnual || 0) / 12 });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const fc = (v: number) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);

  const Section = ({ title, open, toggle, children }: { title: string; open: boolean; toggle: () => void; children: React.ReactNode }) => (
    <div className="border border-slate-700 rounded-lg overflow-hidden">
      <button onClick={toggle} className="w-full flex items-center justify-between p-4 bg-slate-800/50 hover:bg-slate-700/50 transition-colors">
        <span className="text-sm font-medium text-emerald-400">{title}</span>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>
      {open && <div className="p-4 bg-slate-800/30 space-y-3">{children}</div>}
    </div>
  );

  const Toggle = ({ label, desc, checked, onChange }: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) => (
    <label className="flex items-start gap-3 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 mt-0.5 rounded" />
      <div><span className="text-sm text-white">{label}</span>{desc && <p className="text-xs text-slate-400">{desc}</p>}</div>
    </label>
  );

  const renderForm = (f: IncomeFormState, setF: (v: IncomeFormState) => void, label: string, formResults: CalcResult) => (
    <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6 space-y-4">
      <h3 className="text-lg font-semibold text-white flex items-center gap-2"><Calculator className="w-5 h-5 text-emerald-400" />{label}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div><label className="block text-sm text-slate-400 mb-1">Salary / Wage</label><DollarInput value={f.salary} onChange={(v) => setF({ ...f, salary: v })} placeholder="82,000" /></div>
        <div><label className="block text-sm text-slate-400 mb-1">Pay Cycle</label><select value={f.payFrequency} onChange={(e) => setF({ ...f, payFrequency: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"><option value="weekly">Weekly</option><option value="fortnightly">Fortnightly</option><option value="monthly">Monthly</option><option value="annually">Annually</option></select></div>
      </div>
      <div className="flex flex-wrap gap-4">
        <Toggle label="Bonus Pay" checked={f.overtimeEnabled} onChange={(v) => setF({ ...f, overtimeEnabled: v })} />
        <Toggle label="Salary includes Superannuation" desc={`Super Guarantee of ${fc(formResults.superGuarantee)} is paid on top of your annual salary`} checked={f.includesSuper} onChange={(v) => setF({ ...f, includesSuper: v })} />
        <Toggle label="Student loan" desc="HELP (HECS), VSL, TSL, SSL, SFSS" checked={f.hasHecs} onChange={(v) => setF({ ...f, hasHecs: v })} />
        <Toggle label="Pro-rata / Part-time" checked={f.proRataEnabled} onChange={(v) => setF({ ...f, proRataEnabled: v })} />
      </div>
      {f.overtimeEnabled && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs text-slate-400 mb-1">Bonus / Overtime Amount</label><DollarInput value={f.bonusPay} onChange={(v) => setF({ ...f, bonusPay: v })} /></div>
          <div><label className="block text-xs text-slate-400 mb-1">Frequency</label><select value={f.overtimeFreq} onChange={(e) => setF({ ...f, overtimeFreq: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm"><option value="annually">Annually</option><option value="monthly">Monthly</option><option value="fortnightly">Fortnightly</option><option value="weekly">Weekly</option></select></div>
        </div>
      )}
      {f.proRataEnabled && (
        <div><label className="block text-xs text-slate-400 mb-1">Hours per week (full-time = 38)</label><input type="number" value={f.proRataHours} onChange={(e) => setF({ ...f, proRataHours: e.target.value })} className="w-full md:w-48 bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm" placeholder="38" /></div>
      )}
    </div>
  );

  const renderSummary = (r: CalcResult, label: string) => (
    <div className="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
      <div className="p-4 border-b border-slate-700"><h3 className="text-lg font-bold text-white">SUMMARY — {label}</h3><p className="text-xs text-slate-400">Tax Year 2025-26</p></div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-700"><th className="text-left px-4 py-2 text-slate-400 w-1/3"></th><th className="text-right px-3 py-2 text-slate-400">Weekly</th><th className="text-right px-3 py-2 text-slate-400">Fortnightly</th><th className="text-right px-3 py-2 text-slate-400">Monthly</th><th className="text-right px-3 py-2 text-slate-400 font-bold">Annually</th></tr></thead>
          <tbody>
            <tr className="bg-emerald-500/10 border-b border-slate-700"><td className="px-4 py-2 font-bold text-emerald-400">Pay</td><td className="px-3 py-2 text-right text-emerald-400 font-bold">{fc(r.netWeekly)}</td><td className="px-3 py-2 text-right text-emerald-400 font-bold">{fc(r.netFortnightly)}</td><td className="px-3 py-2 text-right text-emerald-400 font-bold">{fc(r.netMonthly)}</td><td className="px-3 py-2 text-right text-emerald-400 font-bold">{fc(r.netAnnual)}</td></tr>
            <tr className="border-b border-slate-700/50"><td className="px-4 py-1.5 text-slate-300 pl-8">Gross salary</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.grossAnnual / 52)}</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.grossAnnual / 26)}</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.grossAnnual / 12)}</td><td className="px-3 py-1.5 text-right text-white">{fc(r.grossAnnual)}</td></tr>
            <tr className="border-b border-slate-700/50"><td className="px-4 py-1.5 text-slate-300 pl-8">Income tax</td><td className="px-3 py-1.5 text-right text-red-400">-{fc(r.incomeTax / 52)}</td><td className="px-3 py-1.5 text-right text-red-400">-{fc(r.incomeTax / 26)}</td><td className="px-3 py-1.5 text-right text-red-400">-{fc(r.incomeTax / 12)}</td><td className="px-3 py-1.5 text-right text-red-400">-{fc(r.incomeTax)}</td></tr>
            <tr className="border-b border-slate-700"><td className="px-4 py-1.5 text-slate-400 pl-8 text-xs">Super <span className="italic">in super account</span></td><td className="px-3 py-1.5 text-right text-slate-400">{fc(r.superAfterTax / 52)}</td><td className="px-3 py-1.5 text-right text-slate-400">{fc(r.superAfterTax / 26)}</td><td className="px-3 py-1.5 text-right text-slate-400">{fc(r.superAfterTax / 12)}</td><td className="px-3 py-1.5 text-right text-slate-400">{fc(r.superAfterTax)}</td></tr>
            <tr className="bg-green-500/5 border-b border-slate-700"><td className="px-4 py-2 font-bold text-green-400">Taxable Income</td><td className="px-3 py-2 text-right text-green-400 font-bold">{fc(r.taxableIncome / 52)}</td><td className="px-3 py-2 text-right text-green-400 font-bold">{fc(r.taxableIncome / 26)}</td><td className="px-3 py-2 text-right text-green-400 font-bold">{fc(r.taxableIncome / 12)}</td><td className="px-3 py-2 text-right text-green-400 font-bold">{fc(r.taxableIncome)}</td></tr>
            <tr className="bg-cyan-500/5 border-b border-slate-700"><td className="px-4 py-2 font-bold text-cyan-400">Superannuation</td><td className="px-3 py-2 text-right text-cyan-400 font-bold">{fc(r.superGuarantee / 52)}</td><td className="px-3 py-2 text-right text-cyan-400 font-bold">{fc(r.superGuarantee / 26)}</td><td className="px-3 py-2 text-right text-cyan-400 font-bold">{fc(r.superGuarantee / 12)}</td><td className="px-3 py-2 text-right text-cyan-400 font-bold">{fc(r.superGuarantee)}</td></tr>
            <tr className="border-b border-slate-700/50"><td className="px-4 py-1.5 text-slate-300 pl-8">Super tax (15%)</td><td className="px-3 py-1.5 text-right text-slate-400">[{fc(r.superTax / 52)}]</td><td className="px-3 py-1.5 text-right text-slate-400">[{fc(r.superTax / 26)}]</td><td className="px-3 py-1.5 text-right text-slate-400">[{fc(r.superTax / 12)}]</td><td className="px-3 py-1.5 text-right text-slate-400">[{fc(r.superTax)}]</td></tr>
            <tr className="border-b border-slate-700"><td className="px-4 py-1.5 text-slate-400 pl-8 text-xs">Concessional remaining (${CONCESSIONAL_CAP.toLocaleString()} cap)</td><td colSpan={3}></td><td className="px-3 py-1.5 text-right text-slate-400">{fc(r.concessionalRemaining)}</td></tr>
            <tr className="bg-amber-500/5 border-b border-slate-700"><td className="px-4 py-2 font-bold text-amber-400">Tax</td><td className="px-3 py-2 text-right text-amber-400 font-bold">{fc(r.totalTax / 52)}</td><td className="px-3 py-2 text-right text-amber-400 font-bold">{fc(r.totalTax / 26)}</td><td className="px-3 py-2 text-right text-amber-400 font-bold">{fc(r.totalTax / 12)}</td><td className="px-3 py-2 text-right text-amber-400 font-bold">{fc(r.totalTax)}</td></tr>
            <tr className="border-b border-slate-700/50"><td className="px-4 py-1.5 text-slate-300 pl-8">Income tax</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.incomeTax / 52)}</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.incomeTax / 26)}</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.incomeTax / 12)}</td><td className="px-3 py-1.5 text-right text-white">{fc(r.incomeTax)}</td></tr>
            <tr className="border-b border-slate-700/50"><td className="px-4 py-1.5 text-slate-300 pl-8">Medicare</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.medicareLevy / 52)}</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.medicareLevy / 26)}</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.medicareLevy / 12)}</td><td className="px-3 py-1.5 text-right text-white">{fc(r.medicareLevy)}</td></tr>
            {r.hecsRepayment > 0 && <tr className="border-b border-slate-700"><td className="px-4 py-1.5 text-slate-300 pl-8">HECS/HELP</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.hecsRepayment / 52)}</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.hecsRepayment / 26)}</td><td className="px-3 py-1.5 text-right text-slate-300">{fc(r.hecsRepayment / 12)}</td><td className="px-3 py-1.5 text-right text-white">{fc(r.hecsRepayment)}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-3xl font-bold text-white">Income Calculator</h1><p className="text-slate-400 mt-1">Australian pay calculator — tax, super, HECS & more</p></div>
        <button onClick={handleSave} className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${saved ? 'bg-slate-500 text-slate-200' : 'bg-emerald-500 hover:bg-emerald-600 text-white'}`}><Save className="w-4 h-4" /> {saved ? 'Saved!' : 'Save'}</button>
      </div>

      <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 flex items-center justify-between">
        <p className="text-sm text-emerald-400">Combined household take-home (used for FI calculations)</p>
        <p className="text-xl font-bold text-emerald-400">{fc(combinedMonthly)}/mo</p>
      </div>

      {renderForm(form, setForm, 'Your Income', results)}

      {/* Spouse toggle */}
      <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-4">
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={spouseEnabled} onChange={(e) => setSpouseEnabled(e.target.checked)} className="w-5 h-5 rounded" />
          <Users className="w-5 h-5 text-blue-400" />
          <span className="text-white font-medium">Add Spouse / Partner Income</span>
        </label>
      </div>
      {spouseEnabled && renderForm(spouseForm, setSpouseForm, "Spouse / Partner's Income", spouseResults || results)}

      {/* EXTRA SETTINGS */}
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-emerald-400 uppercase tracking-wide">Extra Settings</h2>
        <p className="text-xs text-slate-400">Customise calculations to your circumstances.</p>
      </div>

      <div className="space-y-3">
        <Section title="Superannuation" open={showSuper} toggle={() => setShowSuper(!showSuper)}>
          <p className="text-xs text-slate-400 mb-3">Superannuation is money set aside by your employer for retirement. You can also make voluntary contributions.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="block text-xs text-slate-400 mb-1">Superannuation Rate</label><div className="flex items-center gap-2"><input type="number" step="0.5" value={form.superRate} onChange={(e) => setForm({ ...form, superRate: e.target.value })} className="w-24 bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm" /><span className="text-slate-400 text-sm">%</span></div></div>
            <div><label className="block text-xs text-slate-400 mb-1">Voluntary Superannuation (annual, after-tax)</label><DollarInput value={form.voluntarySuper} onChange={(v) => setForm({ ...form, voluntarySuper: v })} /></div>
          </div>
          <div className="space-y-2 mt-3">
            <Toggle label="Max Contributions Base" desc="Employer pays Super Guarantee on all your income" checked={form.maxContribBase} onChange={(v) => setForm({ ...form, maxContribBase: v })} />
            <Toggle label="No Superannuation Guarantee" desc="Sole traders aren't obliged to pay Superannuation" checked={form.noSuperGuarantee} onChange={(v) => setForm({ ...form, noSuperGuarantee: v })} />
            <Toggle label="Salary Sacrifice Superannuation" checked={form.salarySacrifice !== '' && parseFloat(form.salarySacrifice) > 0} onChange={() => {}} />
            {(parseFloat(form.salarySacrifice) > 0 || true) && (
              <div className="grid grid-cols-2 gap-3 ml-7">
                <div><label className="block text-xs text-slate-400 mb-1">Salary Sacrifice</label><DollarInput value={form.salarySacrifice} onChange={(v) => setForm({ ...form, salarySacrifice: v })} /></div>
                <div><label className="block text-xs text-slate-400 mb-1">Frequency</label><select value={form.salarySacrificeFreq} onChange={(e) => setForm({ ...form, salarySacrificeFreq: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm"><option value="annually">Annually</option><option value="monthly">Monthly</option><option value="fortnightly">Fortnightly</option></select></div>
              </div>
            )}
            <Toggle label="Carry forward Superannuation" desc="Unused contributions from previous years increase your concessional cap" checked={form.carryForwardSuper} onChange={(v) => setForm({ ...form, carryForwardSuper: v })} />
            <Toggle label="Contributions to Spouse's Super" checked={form.spouseSuper !== '' && parseFloat(form.spouseSuper) > 0} onChange={() => {}} />
          </div>
        </Section>

        <Section title="Medicare & Senior Offset" open={showMedicare} toggle={() => setShowMedicare(!showMedicare)}>
          <p className="text-xs text-slate-400 mb-3">Medicare is a 2% levy. Tax offsets are available for senior Australians.</p>
          <div className="space-y-2">
            <Toggle label="Private healthcare" desc="You are below the Medicare surcharge threshold" checked={form.privateHealthcare} onChange={(v) => setForm({ ...form, privateHealthcare: v })} />
            <Toggle label="Medicare Exemption" desc="Check your eligibility" checked={form.medicareExemption} onChange={(v) => setForm({ ...form, medicareExemption: v })} />
            <Toggle label="Dependant Children" desc="Check the eligibility of dependent children" checked={parseInt(form.dependantChildren) > 0} onChange={() => {}} />
            <Toggle label="Spouse (married or de-facto)" checked={form.hasSpouseMedicare} onChange={(v) => setForm({ ...form, hasSpouseMedicare: v })} />
            <Toggle label="Senior & pensioner offset (SAPTO)" desc="Refer to eligibility criteria" checked={form.seniorOffset} onChange={(v) => setForm({ ...form, seniorOffset: v })} />
          </div>
        </Section>

        <Section title="Novated Lease" open={showNovated} toggle={() => setShowNovated(!showNovated)}>
          <p className="text-xs text-slate-400 mb-3">A novated lease lets you lease a car through your employer, reducing your taxable income.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="block text-xs text-slate-400 mb-1">Car Value (inc GST)</label><DollarInput value={form.novatedLeaseValue} onChange={(v) => setForm({ ...form, novatedLeaseValue: v })} /></div>
          </div>
          <Toggle label="Electric / low emissions vehicle" desc="FBT exempt on eligible EVs below the Luxury Car Tax threshold" checked={form.novatedLeaseElectric} onChange={(v) => setForm({ ...form, novatedLeaseElectric: v })} />
        </Section>

        <Section title="Fringe Benefits" open={showFringe} toggle={() => setShowFringe(!showFringe)}>
          <p className="text-xs text-slate-400 mb-3">Non-cash benefits provided by your employer.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="block text-xs text-slate-400 mb-1">Fringe Benefits</label><DollarInput value={form.fringeBenefits} onChange={(v) => setForm({ ...form, fringeBenefits: v })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Frequency</label><select value={form.fringeBenefitsFreq} onChange={(e) => setForm({ ...form, fringeBenefitsFreq: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm"><option value="annually">Annually</option><option value="monthly">Monthly</option></select></div>
          </div>
          <div className="space-y-2 mt-3">
            <Toggle label="Salary packaged" desc="No salary packaging, fringe benefits are on top of your salary" checked={form.salaryPackaged} onChange={(v) => setForm({ ...form, salaryPackaged: v })} />
          </div>
          <div className="mt-3"><label className="block text-xs text-slate-400 mb-1">Reportable Fringe Benefits Amount</label><DollarInput value={form.reportableFBT} onChange={(v) => setForm({ ...form, reportableFBT: v })} /></div>
        </Section>

        <Section title="Tax Category" open={showTaxCat} toggle={() => setShowTaxCat(!showTaxCat)}>
          <p className="text-xs text-slate-400 mb-3">Non-residents and Working Holiday Makers have different tax rates.</p>
          <div className="space-y-2">
            <Toggle label="Non Resident" desc="Check if you're a non resident for tax purposes" checked={form.nonResident} onChange={(v) => setForm({ ...form, nonResident: v })} />
            <Toggle label="Working Holiday Maker" desc="Visa 417, 462 (Backpacker)" checked={form.workingHolidayMaker} onChange={(v) => setForm({ ...form, workingHolidayMaker: v })} />
            <Toggle label="No tax-free Threshold" desc="Apply for tax on a second job" checked={form.noTaxFreeThreshold} onChange={(v) => setForm({ ...form, noTaxFreeThreshold: v })} />
          </div>
        </Section>

        <Section title="Family Tax Benefit" open={showFamily} toggle={() => setShowFamily(!showFamily)}>
          <p className="text-xs text-slate-400 mb-3">Family Tax Benefits (FTB) are accessible to some families with children.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="block text-xs text-slate-400 mb-1">Number of children</label><input type="number" min="0" value={form.ftbChildren} onChange={(e) => setForm({ ...form, ftbChildren: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm" /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Spouse's Income</label><DollarInput value={form.ftbSpouseIncome} onChange={(v) => setForm({ ...form, ftbSpouseIncome: v })} /></div>
          </div>
          <Toggle label="Single parent" checked={form.ftbSingleParent} onChange={(v) => setForm({ ...form, ftbSingleParent: v })} />
          <div className="mt-3"><label className="block text-xs text-slate-400 mb-1">Child support / maintenance</label><DollarInput value={form.childSupport} onChange={(v) => setForm({ ...form, childSupport: v })} /></div>
        </Section>

        <Section title="Deductions & Other Income" open={showDeductions} toggle={() => setShowDeductions(!showDeductions)}>
          <p className="text-xs text-slate-400 mb-3">Claim deductions to reduce your taxable income. Other sources of income increase tax liabilities.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="block text-xs text-slate-400 mb-1">Annual tax deductions</label><DollarInput value={form.taxDeductions} onChange={(v) => setForm({ ...form, taxDeductions: v })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Salary Sacrifice (other than super)</label><DollarInput value={form.salarySacrifice} onChange={(v) => setForm({ ...form, salarySacrifice: v })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Capital gains</label><DollarInput value={form.capitalGains} onChange={(v) => setForm({ ...form, capitalGains: v })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Dividends & Other income</label><DollarInput value={form.dividends} onChange={(v) => setForm({ ...form, dividends: v })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Franking credits</label><DollarInput value={form.frankingCredits} onChange={(v) => setForm({ ...form, frankingCredits: v })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Other tax offsets/credits</label><DollarInput value={form.otherTaxOffsets} onChange={(v) => setForm({ ...form, otherTaxOffsets: v })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Business income</label><DollarInput value={form.businessIncome} onChange={(v) => setForm({ ...form, businessIncome: v })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Business loss</label><DollarInput value={form.businessLoss} onChange={(v) => setForm({ ...form, businessLoss: v })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Allowances</label><DollarInput value={form.allowances} onChange={(v) => setForm({ ...form, allowances: v })} /></div>
            <div><label className="block text-xs text-slate-400 mb-1">Allowances Frequency</label><select value={form.allowancesFreq} onChange={(e) => setForm({ ...form, allowancesFreq: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm"><option value="annually">Annually</option><option value="monthly">Monthly</option><option value="fortnightly">Fortnightly</option><option value="weekly">Weekly</option></select></div>
          </div>
          <Toggle label="OTE / Taxable" desc="Allowance is a non-taxable fringe benefit on top of income" checked={form.allowanceTaxable} onChange={(v) => setForm({ ...form, allowanceTaxable: v })} />
        </Section>
      </div>

      {/* Summary tables */}
      {results.grossAnnual > 0 && renderSummary(results, 'You')}
      {spouseResults && spouseResults.grossAnnual > 0 && renderSummary(spouseResults, 'Spouse')}
    </div>
  );
}
