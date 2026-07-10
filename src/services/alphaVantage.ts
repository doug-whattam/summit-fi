const CACHE_KEY = 'summit-fi-price-cache';
const CACHE_EXPIRY_HOURS = 24;

interface PricePoint {
  date: string;
  close: number;
}

interface CachedData {
  ticker: string;
  fetchedAt: number;
  monthly: PricePoint[];
  currentPrice: number;
}

function getCache(): Record<string, CachedData> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function setCache(cache: Record<string, CachedData>) {
  localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
}

function isCacheValid(cached: CachedData): boolean {
  const hoursSince = (Date.now() - cached.fetchedAt) / (1000 * 60 * 60);
  return hoursSince < CACHE_EXPIRY_HOURS;
}

// Format ticker for Yahoo Finance
function formatTicker(ticker: string): string {
  const upper = ticker.toUpperCase();
  const US_TICKERS = ['AAPL', 'MSFT', 'GOOG', 'GOOGL', 'AMZN', 'NVDA', 'TSLA', 'META', 'QQQ', 'SPY', 'VOO', 'VTI', 'SCHD', 'IBM'];
  if (US_TICKERS.includes(upper) || upper.includes('.')) return upper;
  // ASX tickers get .AX suffix
  return `${upper}.AX`;
}

export async function fetchMonthlyPrices(ticker: string): Promise<{ monthly: PricePoint[]; currentPrice: number } | null> {
  const cache = getCache();
  const cacheKey = ticker.toUpperCase();

  if (cache[cacheKey] && isCacheValid(cache[cacheKey])) {
    return { monthly: cache[cacheKey].monthly, currentPrice: cache[cacheKey].currentPrice };
  }

  const formatted = formatTicker(ticker);

  try {
    // Use Yahoo Finance via Vite proxy (dev) or direct with CORS proxy (prod)
    const period1 = Math.floor(new Date('2000-01-01').getTime() / 1000);
    const period2 = Math.floor(Date.now() / 1000);
    const baseUrl = import.meta.env.DEV
      ? `/api/yahoo/v8/finance/chart/${formatted}?interval=1mo&period1=${period1}&period2=${period2}`
      : `https://corsproxy.io/?https://query1.finance.yahoo.com/v8/finance/chart/${formatted}?interval=1mo&period1=${period1}&period2=${period2}`;

    const response = await fetch(baseUrl);
    const data = await response.json();

    if (!data.chart?.result?.[0]) {
      console.warn('No data for ticker:', formatted, data);
      if (cache[cacheKey]) return { monthly: cache[cacheKey].monthly, currentPrice: cache[cacheKey].currentPrice };
      return null;
    }

    const result = data.chart.result[0];
    const timestamps = result.timestamp || [];
    const closes = result.indicators?.quote?.[0]?.close || [];
    const currentPrice = result.meta?.regularMarketPrice || closes[closes.length - 1] || 0;

    const monthly: PricePoint[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      if (closes[i] != null) {
        const date = new Date(timestamps[i] * 1000).toISOString().split('T')[0];
        monthly.push({ date, close: closes[i] });
      }
    }

    // Save to cache
    cache[cacheKey] = { ticker: cacheKey, fetchedAt: Date.now(), monthly, currentPrice };
    setCache(cache);

    return { monthly, currentPrice };
  } catch (err) {
    console.error('Failed to fetch prices for', ticker, err);
    if (cache[cacheKey]) return { monthly: cache[cacheKey].monthly, currentPrice: cache[cacheKey].currentPrice };
    return null;
  }
}

export function getCachedPrice(ticker: string): number | null {
  const cache = getCache();
  const cacheKey = ticker.toUpperCase();
  if (cache[cacheKey]) return cache[cacheKey].currentPrice;
  return null;
}

export function getCachedMonthly(ticker: string): PricePoint[] | null {
  const cache = getCache();
  const cacheKey = ticker.toUpperCase();
  if (cache[cacheKey]) return cache[cacheKey].monthly;
  return null;
}

export function getRemainingRequests(): string {
  return '';
}
