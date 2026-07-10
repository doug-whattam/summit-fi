import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// Migrate old localStorage data to new format
try {
  const raw = localStorage.getItem('summit-fi-storage');
  if (raw) {
    const data = JSON.parse(raw);
    if (data.state && data.state.holdings) {
      // Check if any holding has old format (has 'units' but no 'transactions')
      const needsMigration = data.state.holdings.some((h: any) => h.units !== undefined && !h.transactions);
      if (needsMigration) {
        data.state.holdings = data.state.holdings.map((h: any) => {
          if (h.transactions) return h; // Already new format
          return {
            id: h.id,
            ticker: h.ticker,
            name: h.name,
            broker: h.broker || '',
            currentPrice: h.currentPrice || 0,
            annualDividendYield: h.annualDividendYield || 0,
            transactions: h.units > 0 ? [{
              id: crypto.randomUUID(),
              type: 'buy',
              date: h.datePurchased || new Date().toISOString().split('T')[0],
              units: h.units,
              price: h.avgPrice || 0,
              brokerage: h.brokerage || 0,
            }] : [],
          };
        });
        localStorage.setItem('summit-fi-storage', JSON.stringify(data));
        console.log('Migrated holdings to transaction-based format');
      }
    }
    // Also migrate old single mortgage to array if needed
    if (data.state && data.state.mortgage && !data.state.mortgages) {
      const m = data.state.mortgage;
      if (m.loanAmount > 0) {
        data.state.mortgages = [{
          id: crypto.randomUUID(),
          label: 'Home Loan',
          loanType: 'owner-occupied',
          ...m,
          annualPropertyGrowth: 3,
          hasOffset: m.offsetBalance > 0,
          endLoanWhenFullyOffset: false,
          drawRepaymentsFromOffset: false,
          includeOffsetAsEquity: true,
          extraTransactions: [],
          rateChanges: [],
        }];
      } else {
        data.state.mortgages = [];
      }
      delete data.state.mortgage;
      localStorage.setItem('summit-fi-storage', JSON.stringify(data));
      console.log('Migrated mortgage to array format');
    }
  }
} catch (e) {
  console.warn('Data migration failed, clearing storage:', e);
  localStorage.removeItem('summit-fi-storage');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
