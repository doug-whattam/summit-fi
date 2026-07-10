import { useState, useEffect, useRef } from 'react';

// Common ASX and global ETF tickers for autocomplete
const COMMON_TICKERS = [
  { ticker: 'VAS', name: 'Vanguard Australian Shares Index ETF', exchange: 'ASX', price: 98.20, yield: 4.1 },
  { ticker: 'VGS', name: 'Vanguard MSCI Index International Shares ETF', exchange: 'ASX', price: 115.80, yield: 2.0 },
  { ticker: 'VDHG', name: 'Vanguard Diversified High Growth Index ETF', exchange: 'ASX', price: 67.50, yield: 2.8 },
  { ticker: 'DHHF', name: 'BetaShares Diversified All Growth ETF', exchange: 'ASX', price: 30.10, yield: 1.5 },
  { ticker: 'A200', name: 'BetaShares Australia 200 ETF', exchange: 'ASX', price: 132.40, yield: 3.9 },
  { ticker: 'NDQ', name: 'BetaShares NASDAQ 100 ETF', exchange: 'ASX', price: 42.80, yield: 0.3 },
  { ticker: 'AFI', name: 'Australian Foundation Investment Company', exchange: 'ASX', price: 7.85, yield: 3.8 },
  { ticker: 'ARG', name: 'Argo Investments Limited', exchange: 'ASX', price: 9.40, yield: 3.6 },
  { ticker: 'MLT', name: 'Milton Corporation Limited', exchange: 'ASX', price: 6.90, yield: 3.9 },
  { ticker: 'WHF', name: 'Whitefield Industrials Limited', exchange: 'ASX', price: 5.80, yield: 3.5 },
  { ticker: 'BKI', name: 'BKI Investment Company', exchange: 'ASX', price: 1.72, yield: 4.5 },
  { ticker: 'WAM', name: 'WAM Capital Limited', exchange: 'ASX', price: 1.85, yield: 6.0 },
  { ticker: 'MFF', name: 'MFF Capital Investments', exchange: 'ASX', price: 4.20, yield: 1.8 },
  { ticker: 'WLE', name: 'WAM Leaders Limited', exchange: 'ASX', price: 2.15, yield: 5.2 },
  { ticker: 'VHY', name: 'Vanguard Australian Shares High Yield ETF', exchange: 'ASX', price: 72.50, yield: 5.5 },
  { ticker: 'VDBA', name: 'Vanguard Diversified Balanced Index ETF', exchange: 'ASX', price: 56.30, yield: 2.5 },
  { ticker: 'VDGR', name: 'Vanguard Diversified Growth Index ETF', exchange: 'ASX', price: 62.80, yield: 2.6 },
  { ticker: 'VDCO', name: 'Vanguard Diversified Conservative Index ETF', exchange: 'ASX', price: 52.10, yield: 2.8 },
  { ticker: 'IVV', name: 'iShares S&P 500 ETF', exchange: 'ASX', price: 56.20, yield: 1.2 },
  { ticker: 'IOZ', name: 'iShares Core S&P/ASX 200 ETF', exchange: 'ASX', price: 33.85, yield: 3.8 },
  { ticker: 'VTS', name: 'Vanguard US Total Market Shares Index ETF', exchange: 'ASX', price: 320.50, yield: 1.1 },
  { ticker: 'VEU', name: 'Vanguard All-World ex-US Shares Index ETF', exchange: 'ASX', price: 82.30, yield: 3.2 },
  { ticker: 'VGAD', name: 'Vanguard MSCI Index International Shares (Hedged) ETF', exchange: 'ASX', price: 88.10, yield: 2.1 },
  { ticker: 'VAP', name: 'Vanguard Australian Property Securities Index ETF', exchange: 'ASX', price: 82.90, yield: 4.5 },
  { ticker: 'VGB', name: 'Vanguard Australian Government Bond Index ETF', exchange: 'ASX', price: 47.20, yield: 3.1 },
  { ticker: 'VAF', name: 'Vanguard Australian Fixed Interest Index ETF', exchange: 'ASX', price: 46.80, yield: 3.4 },
  { ticker: 'HACK', name: 'BetaShares Global Cybersecurity ETF', exchange: 'ASX', price: 12.50, yield: 0.1 },
  { ticker: 'QUAL', name: 'VanEck MSCI International Quality ETF', exchange: 'ASX', price: 48.60, yield: 1.3 },
  { ticker: 'ETHI', name: 'BetaShares Global Sustainability Leaders ETF', exchange: 'ASX', price: 13.20, yield: 0.8 },
  { ticker: 'MVW', name: 'VanEck Australian Equal Weight ETF', exchange: 'ASX', price: 40.90, yield: 3.6 },
  { ticker: 'STW', name: 'SPDR S&P/ASX 200 Fund', exchange: 'ASX', price: 78.10, yield: 3.7 },
  { ticker: 'QQQ', name: 'Invesco QQQ Trust (NASDAQ 100)', exchange: 'NASDAQ', price: 520.30, yield: 0.5 },
  { ticker: 'SPY', name: 'SPDR S&P 500 ETF Trust', exchange: 'NYSE', price: 595.40, yield: 1.2 },
  { ticker: 'VOO', name: 'Vanguard S&P 500 ETF', exchange: 'NYSE', price: 548.20, yield: 1.3 },
  { ticker: 'VTI', name: 'Vanguard Total Stock Market ETF', exchange: 'NYSE', price: 290.80, yield: 1.2 },
  { ticker: 'SCHD', name: 'Schwab U.S. Dividend Equity ETF', exchange: 'NYSE', price: 82.50, yield: 3.4 },
  { ticker: 'BHP', name: 'BHP Group Limited', exchange: 'ASX', price: 42.80, yield: 5.2 },
  { ticker: 'CBA', name: 'Commonwealth Bank of Australia', exchange: 'ASX', price: 152.30, yield: 3.2 },
  { ticker: 'CSL', name: 'CSL Limited', exchange: 'ASX', price: 278.90, yield: 1.1 },
  { ticker: 'NAB', name: 'National Australia Bank', exchange: 'ASX', price: 40.20, yield: 4.8 },
  { ticker: 'WBC', name: 'Westpac Banking Corporation', exchange: 'ASX', price: 33.50, yield: 5.0 },
  { ticker: 'ANZ', name: 'ANZ Group Holdings', exchange: 'ASX', price: 32.10, yield: 5.1 },
  { ticker: 'WES', name: 'Wesfarmers Limited', exchange: 'ASX', price: 76.40, yield: 2.8 },
  { ticker: 'WOW', name: 'Woolworths Group', exchange: 'ASX', price: 30.50, yield: 3.0 },
  { ticker: 'TLS', name: 'Telstra Group', exchange: 'ASX', price: 3.95, yield: 4.2 },
  { ticker: 'FMG', name: 'Fortescue Metals Group', exchange: 'ASX', price: 18.20, yield: 8.5 },
  { ticker: 'RIO', name: 'Rio Tinto Limited', exchange: 'ASX', price: 115.30, yield: 5.8 },
  { ticker: 'MQG', name: 'Macquarie Group', exchange: 'ASX', price: 215.60, yield: 2.9 },
  { ticker: 'ALL', name: 'Aristocrat Leisure', exchange: 'ASX', price: 62.80, yield: 1.5 },
  { ticker: 'REA', name: 'REA Group', exchange: 'ASX', price: 225.40, yield: 0.8 },
  { ticker: 'XRO', name: 'Xero Limited', exchange: 'ASX', price: 165.20, yield: 0.0 },
  { ticker: 'SHL', name: 'Sonic Healthcare', exchange: 'ASX', price: 27.80, yield: 3.5 },
  { ticker: 'TCL', name: 'Transurban Group', exchange: 'ASX', price: 13.20, yield: 4.0 },
  { ticker: 'GMG', name: 'Goodman Group', exchange: 'ASX', price: 36.40, yield: 1.0 },
  { ticker: 'GOOG', name: 'Alphabet Inc.', exchange: 'NASDAQ', price: 182.50, yield: 0.5 },
  { ticker: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', price: 235.80, yield: 0.4 },
  { ticker: 'MSFT', name: 'Microsoft Corporation', exchange: 'NASDAQ', price: 465.20, yield: 0.7 },
  { ticker: 'AMZN', name: 'Amazon.com Inc.', exchange: 'NASDAQ', price: 225.60, yield: 0.0 },
  { ticker: 'NVDA', name: 'NVIDIA Corporation', exchange: 'NASDAQ', price: 142.80, yield: 0.0 },
  { ticker: 'TSLA', name: 'Tesla Inc.', exchange: 'NASDAQ', price: 350.20, yield: 0.0 },
  { ticker: 'META', name: 'Meta Platforms Inc.', exchange: 'NASDAQ', price: 620.40, yield: 0.3 },
];

interface TickerSearchProps {
  value: string;
  onChange: (ticker: string, name: string, price?: number, yield_?: number) => void;
  className?: string;
}

export default function TickerSearch({ value, onChange, className = '' }: TickerSearchProps) {
  const [query, setQuery] = useState(value);
  const [suggestions, setSuggestions] = useState<typeof COMMON_TICKERS>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (val: string) => {
    setQuery(val);
    onChange(val, '');
    
    if (val.length > 0) {
      const filtered = COMMON_TICKERS.filter(
        t => t.ticker.toLowerCase().includes(val.toLowerCase()) ||
             t.name.toLowerCase().includes(val.toLowerCase())
      ).slice(0, 8);
      setSuggestions(filtered);
      setIsOpen(filtered.length > 0);
      setHighlightedIndex(-1);
    } else {
      setSuggestions([]);
      setIsOpen(false);
    }
  };

  const selectTicker = (ticker: string, name: string, price?: number, yield_?: number) => {
    setQuery(ticker);
    onChange(ticker, name, price, yield_);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) return;
    
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && highlightedIndex >= 0) {
      e.preventDefault();
      const selected = suggestions[highlightedIndex];
      selectTicker(selected.ticker, selected.name, selected.price, selected.yield);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => handleInputChange(e.target.value)}
        onFocus={() => { if (suggestions.length > 0) setIsOpen(true); }}
        onKeyDown={handleKeyDown}
        className={`w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white uppercase ${className}`}
        placeholder="Search ticker e.g. VAS, VGS, AAPL..."
        autoComplete="off"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls="ticker-suggestions"
        aria-activedescendant={highlightedIndex >= 0 ? `ticker-option-${highlightedIndex}` : undefined}
      />
      
      {isOpen && suggestions.length > 0 && (
        <ul
          id="ticker-suggestions"
          role="listbox"
          className="absolute z-50 w-full mt-1 bg-slate-800 border border-slate-600 rounded-lg shadow-xl max-h-64 overflow-y-auto"
        >
          {suggestions.map((item, idx) => (
            <li
              key={item.ticker}
              id={`ticker-option-${idx}`}
              role="option"
              aria-selected={idx === highlightedIndex}
              onClick={() => selectTicker(item.ticker, item.name, item.price, item.yield)}
              className={`px-4 py-3 cursor-pointer flex items-center justify-between transition-colors ${
                idx === highlightedIndex ? 'bg-emerald-500/20' : 'hover:bg-slate-700'
              }`}
            >
              <div>
                <span className="font-mono font-bold text-white">{item.ticker}</span>
                <span className="text-sm text-slate-400 ml-3">{item.name}</span>
              </div>
              <span className="text-xs text-slate-500 bg-slate-700 px-2 py-0.5 rounded">{item.exchange}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
