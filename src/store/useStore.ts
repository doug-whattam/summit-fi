import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Expense {
  id: string;
  name: string;
  amount: number;
  frequency: 'daily' | 'weekly' | 'fortnightly' | 'monthly' | 'quarterly' | 'annually';
  category: string;
}

export interface IncomeDetails {
  salary: number;
  payFrequency: 'weekly' | 'fortnightly' | 'monthly' | 'annually';
  includesSuper: boolean;
  superRate: number;
  hasHecs: boolean;
  hecsDebt: number;
  salarySacrifice: number;
  bonusPay: number;
  otherIncome: number;
  afterTaxMonthly: number;
  beforeTaxMonthly: number;
}

export interface SpouseIncomeDetails {
  enabled: boolean;
  salary: number;
  payFrequency: 'weekly' | 'fortnightly' | 'monthly' | 'annually';
  includesSuper: boolean;
  superRate: number;
  hasHecs: boolean;
  salarySacrifice: number;
  bonusPay: number;
  otherIncome: number;
  afterTaxMonthly: number;
  beforeTaxMonthly: number;
}

export interface Holding {
  id: string;
  ticker: string;
  name: string;
  transactions: Transaction[];
  currentPrice: number;
  annualDividendYield: number;
  broker: string;
  owner: 'self' | 'spouse' | 'joint';
}

export interface Transaction {
  id: string;
  type: 'buy' | 'sell';
  date: string;
  units: number;
  price: number;
  brokerage: number;
  broker: string;
}

export interface MortgageDetails {
  id: string;
  label: string;
  loanType: 'owner-occupied' | 'investment';
  loanAmount: number;
  propertyValue: number;
  annualPropertyGrowth: number;
  interestRate: number;
  loanTermYears: number;
  repaymentFrequency: 'weekly' | 'fortnightly' | 'monthly';
  isInterestOnly: boolean;
  isFixed: boolean;
  startDate: string;
  // Offset account
  hasOffset: boolean;
  offsetBalance: number;
  endLoanWhenFullyOffset: boolean;
  drawRepaymentsFromOffset: boolean;
  includeOffsetAsEquity: boolean;
  // Extra transactions
  extraTransactions: ExtraTransaction[];
  // Rate changes
  rateChanges: RateChange[];
}

export interface ExtraTransaction {
  id: string;
  type: 'deposit' | 'withdrawal';
  target: 'loan' | 'offset';
  amount: number;
  frequency: 'once' | 'daily' | 'weekly' | 'fortnightly' | 'four-weekly' | 'monthly' | 'quarterly' | 'twice-yearly' | 'annually';
  timing: 'every-period' | 'between-dates' | 'starting-from' | 'ending-on';
  startDate: string;
  endDate: string;
}

export interface RateChange {
  id: string;
  newRate: number;
  direction: 'rising' | 'dropping';
  yearsFromStart: number;
  keepRepaymentsSame: boolean;
  recalculatePayments: boolean;
  setMinimumRepayment: boolean;
  minimumRepayment: number;
  surplusToOffset: boolean;
}

export interface ExtraRepayment {
  id: string;
  amount: number;
  frequency: 'weekly' | 'fortnightly' | 'monthly' | 'one-off';
  startDate: string;
  endDate: string;
}

export interface ScenarioNode {
  id: string;
  title: string;
  date: string;
  description: string;
  impactType: 'expense' | 'income' | 'investment' | 'windfall' | 'property';
  impactAmount: number;
  impactFrequency: 'one-off' | 'monthly' | 'annually';
  parentId: string | null;
}

export interface Article {
  id: string;
  title: string;
  url: string;
  description: string;
  category: string;
  dateAdded: string;
}

export interface Settings {
  currency: string;
  locale: string;
  expectedReturn: number;
  expectedInflation: number;
  safeWithdrawalRate: number;
  fiTargetMultiplier: number;
}

interface AppState {
  // Expenses
  expenses: Expense[];
  addExpense: (expense: Expense) => void;
  removeExpense: (id: string) => void;
  updateExpense: (id: string, expense: Partial<Expense>) => void;

  // Income
  income: IncomeDetails;
  setIncome: (income: Partial<IncomeDetails>) => void;

  // Spouse Income
  spouseIncome: SpouseIncomeDetails;
  setSpouseIncome: (income: Partial<SpouseIncomeDetails>) => void;

  // Savings
  savings: number;
  setSavings: (amount: number) => void;

  // Investments
  holdings: Holding[];
  addHolding: (holding: Holding) => void;
  removeHolding: (id: string) => void;
  updateHolding: (id: string, holding: Partial<Holding>) => void;

  // Mortgage
  mortgages: MortgageDetails[];
  addMortgage: (mortgage: MortgageDetails) => void;
  removeMortgage: (id: string) => void;
  updateMortgage: (id: string, mortgage: Partial<MortgageDetails>) => void;
  addExtraTransaction: (mortgageId: string, transaction: ExtraTransaction) => void;
  removeExtraTransaction: (mortgageId: string, transactionId: string) => void;
  addRateChange: (mortgageId: string, rateChange: RateChange) => void;
  removeRateChange: (mortgageId: string, rateChangeId: string) => void;

  // Scenarios
  scenarios: ScenarioNode[];
  addScenario: (node: ScenarioNode) => void;
  removeScenario: (id: string) => void;

  // Articles
  articles: Article[];
  addArticle: (article: Article) => void;
  removeArticle: (id: string) => void;

  // Settings
  settings: Settings;
  setSettings: (settings: Partial<Settings>) => void;

  // Derived calculations
  getMonthlyExpenses: () => number;
  getMonthlyInvestmentIncome: () => number;
  getTotalPortfolioValue: () => number;
  getPropertyEquity: () => number;
  getNetWorth: () => number;
  getFiNumber: () => number;
  getFiPercentage: () => number;
  getYearsToFi: () => number;
  getCombinedAfterTaxMonthly: () => number;
}

const frequencyToMonthly = (amount: number, freq: string): number => {
  switch (freq) {
    case 'daily': return amount * 30;
    case 'weekly': return amount * 52 / 12;
    case 'fortnightly': return amount * 26 / 12;
    case 'monthly': return amount;
    case 'quarterly': return amount / 3;
    case 'annually': return amount / 12;
    default: return amount;
  }
};

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Expenses
      expenses: [],
      addExpense: (expense) => set((state) => ({ expenses: [...state.expenses, expense] })),
      removeExpense: (id) => set((state) => ({ expenses: state.expenses.filter(e => e.id !== id) })),
      updateExpense: (id, updates) => set((state) => ({
        expenses: state.expenses.map(e => e.id === id ? { ...e, ...updates } : e)
      })),

      // Income
      income: {
        salary: 0,
        payFrequency: 'annually',
        includesSuper: false,
        superRate: 12,
        hasHecs: false,
        hecsDebt: 0,
        salarySacrifice: 0,
        bonusPay: 0,
        otherIncome: 0,
        afterTaxMonthly: 0,
        beforeTaxMonthly: 0,
      },
      setIncome: (income) => set((state) => ({ income: { ...state.income, ...income } })),

      // Spouse Income
      spouseIncome: {
        enabled: false,
        salary: 0,
        payFrequency: 'annually',
        includesSuper: false,
        superRate: 12,
        hasHecs: false,
        salarySacrifice: 0,
        bonusPay: 0,
        otherIncome: 0,
        afterTaxMonthly: 0,
        beforeTaxMonthly: 0,
      },
      setSpouseIncome: (income) => set((state) => ({ spouseIncome: { ...state.spouseIncome, ...income } })),

      // Savings
      savings: 0,
      setSavings: (amount) => set({ savings: amount }),

      // Investments
      holdings: [],
      addHolding: (holding) => set((state) => ({ holdings: [...state.holdings, holding] })),
      removeHolding: (id) => set((state) => ({ holdings: state.holdings.filter(h => h.id !== id) })),
      updateHolding: (id, updates) => set((state) => ({
        holdings: state.holdings.map(h => h.id === id ? { ...h, ...updates } : h)
      })),

      // Mortgage
      mortgages: [],
      addMortgage: (mortgage) => set((state) => ({ mortgages: [...state.mortgages, mortgage] })),
      removeMortgage: (id) => set((state) => ({ mortgages: state.mortgages.filter(m => m.id !== id) })),
      updateMortgage: (id, updates) => set((state) => ({
        mortgages: state.mortgages.map(m => m.id === id ? { ...m, ...updates } : m)
      })),
      addExtraTransaction: (mortgageId, transaction) => set((state) => ({
        mortgages: state.mortgages.map(m =>
          m.id === mortgageId ? { ...m, extraTransactions: [...(m.extraTransactions || []), transaction] } : m
        )
      })),
      removeExtraTransaction: (mortgageId, transactionId) => set((state) => ({
        mortgages: state.mortgages.map(m =>
          m.id === mortgageId ? { ...m, extraTransactions: (m.extraTransactions || []).filter(t => t.id !== transactionId) } : m
        )
      })),
      addRateChange: (mortgageId, rateChange) => set((state) => ({
        mortgages: state.mortgages.map(m =>
          m.id === mortgageId ? { ...m, rateChanges: [...(m.rateChanges || []), rateChange] } : m
        )
      })),
      removeRateChange: (mortgageId, rateChangeId) => set((state) => ({
        mortgages: state.mortgages.map(m =>
          m.id === mortgageId ? { ...m, rateChanges: (m.rateChanges || []).filter(r => r.id !== rateChangeId) } : m
        )
      })),

      // Scenarios
      scenarios: [],
      addScenario: (node) => set((state) => ({ scenarios: [...state.scenarios, node] })),
      removeScenario: (id) => set((state) => ({ scenarios: state.scenarios.filter(s => s.id !== id) })),

      // Articles
      articles: [],
      addArticle: (article) => set((state) => ({ articles: [...state.articles, article] })),
      removeArticle: (id) => set((state) => ({ articles: state.articles.filter(a => a.id !== id) })),

      // Settings
      settings: {
        currency: 'AUD',
        locale: 'en-AU',
        expectedReturn: 7,
        expectedInflation: 3,
        safeWithdrawalRate: 4,
        fiTargetMultiplier: 25,
      },
      setSettings: (settings) => set((state) => ({ settings: { ...state.settings, ...settings } })),

      // Derived calculations
      getMonthlyExpenses: () => {
        const { expenses } = get();
        return expenses.reduce((total, exp) => total + frequencyToMonthly(exp.amount, exp.frequency), 0);
      },

      getMonthlyInvestmentIncome: () => {
        const { holdings } = get();
        return holdings.reduce((total, h) => {
          const units = h.transactions.reduce((s, t) => s + (t.type === 'buy' ? t.units : -t.units), 0);
          const annualDividend = units * h.currentPrice * (h.annualDividendYield / 100);
          return total + annualDividend / 12;
        }, 0);
      },

      getTotalPortfolioValue: () => {
        const { holdings } = get();
        return holdings.reduce((total, h) => {
          const units = h.transactions.reduce((s, t) => s + (t.type === 'buy' ? t.units : -t.units), 0);
          return total + units * h.currentPrice;
        }, 0);
      },

      getPropertyEquity: () => {
        const { mortgages } = get();
        return mortgages.reduce((total, m) => {
          // Equity = property value - loan amount + offset balance (offset is your accessible cash)
          const baseEquity = m.propertyValue - m.loanAmount;
          const offset = m.hasOffset ? m.offsetBalance : 0;
          return total + baseEquity + offset;
        }, 0);
      },

      getNetWorth: () => {
        const state = get();
        const portfolioValue = state.getTotalPortfolioValue();
        const propertyEquity = state.getPropertyEquity();
        const savings = state.savings;
        return portfolioValue + propertyEquity + savings;
      },

      getFiNumber: () => {
        const state = get();
        const monthlyExpenses = state.getMonthlyExpenses();
        const annualExpenses = monthlyExpenses * 12;
        return annualExpenses * state.settings.fiTargetMultiplier;
      },

      getFiPercentage: () => {
        const state = get();
        const fiNumber = state.getFiNumber();
        if (fiNumber === 0) return 0;
        const netWorth = state.getNetWorth();
        return Math.min(100, Math.max(0, (netWorth / fiNumber) * 100));
      },

      getCombinedAfterTaxMonthly: () => {
        const state = get();
        let total = state.income.afterTaxMonthly;
        if (state.spouseIncome.enabled) {
          total += state.spouseIncome.afterTaxMonthly;
        }
        return total;
      },

      getYearsToFi: () => {
        const state = get();
        const fiNumber = state.getFiNumber();
        const netWorth = state.getNetWorth();
        if (netWorth >= fiNumber) return 0;

        const monthlyIncome = state.getCombinedAfterTaxMonthly();
        const monthlyExpenses = state.getMonthlyExpenses();
        const monthlySavings = monthlyIncome - monthlyExpenses;
        const investmentIncome = state.getMonthlyInvestmentIncome();
        const totalMonthlySavings = monthlySavings + investmentIncome;

        if (totalMonthlySavings <= 0) return 99;

        const monthlyReturn = state.settings.expectedReturn / 100 / 12;
        const gap = fiNumber - netWorth;

        if (monthlyReturn === 0) return gap / totalMonthlySavings / 12;

        const months = Math.log((gap * monthlyReturn + totalMonthlySavings) / totalMonthlySavings) / Math.log(1 + monthlyReturn);
        return months / 12;
      },
    }),
    { name: 'summit-fi-storage' }
  )
);
