import { useState, useEffect, useRef } from 'react';

const BROKERS = [
  'NABtrade',
  'ANZ Share Investing',
  'Amscot',
  'Argonaut',
  'Bell Potter',
  'Bell Direct',
  'Burrell Stockbroking',
  'CMC Markets',
  'CommSec',
  'Desktop Broker',
  'Interactive Brokers',
  'Interactive Brokers Australia',
  'Macquarie Equities',
  'Webull',
  'OpenMarkets',
  'Sequoia Direct',
  'Stake',
  'Pearler',
  'eToro',
  'IG',
  'BetaShares Direct',
  'Vanguard Personal Investor',
  'Moomoo',
  'Tiger Brokers',
  'Superhero',
  'SelfWealth',
  'Spaceship',
  'Totality',
  'Marketech',
  'Westpac Online Investing',
  'Bank of Melbourne',
  'Easy Equities',
  'Phillip Capital',
  'Sharesies',
  'Bendigo Invest Direct',
  'Trade for Good',
  'St George',
  'Halo Technologies',
  'ThinkMarkets',
  'HSBC',
  'Revolut',
];

interface BrokerSearchProps {
  value: string;
  onChange: (broker: string) => void;
  className?: string;
}

export default function BrokerSearch({ value, onChange, className = '' }: BrokerSearchProps) {
  const [query, setQuery] = useState(value);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);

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
    onChange(val);

    if (val.length > 0) {
      const filtered = BROKERS.filter(b =>
        b.toLowerCase().includes(val.toLowerCase())
      ).slice(0, 8);
      setSuggestions(filtered);
      setIsOpen(filtered.length > 0);
      setHighlightedIndex(-1);
    } else {
      // Show all on empty (first 8)
      setSuggestions(BROKERS.slice(0, 8));
      setIsOpen(true);
      setHighlightedIndex(-1);
    }
  };

  const selectBroker = (broker: string) => {
    setQuery(broker);
    onChange(broker);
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
      selectBroker(suggestions[highlightedIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <input
        type="text"
        value={query}
        onChange={(e) => handleInputChange(e.target.value)}
        onFocus={() => handleInputChange(query)}
        onKeyDown={handleKeyDown}
        className={`w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white ${className}`}
        placeholder="Search broker..."
        autoComplete="off"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls="broker-suggestions"
      />

      {isOpen && suggestions.length > 0 && (
        <ul
          id="broker-suggestions"
          role="listbox"
          className="absolute z-50 w-full mt-1 bg-slate-800 border border-slate-600 rounded-lg shadow-xl max-h-52 overflow-y-auto"
        >
          {suggestions.map((broker, idx) => (
            <li
              key={broker}
              role="option"
              aria-selected={idx === highlightedIndex}
              onClick={() => selectBroker(broker)}
              className={`px-4 py-2.5 cursor-pointer text-sm transition-colors ${
                idx === highlightedIndex ? 'bg-emerald-500/20 text-white' : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              {broker}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
