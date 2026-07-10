import { BookOpen } from 'lucide-react';

export default function Articles() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Articles</h1>
        <p className="text-slate-400 mt-1">Tips, strategies, and guides for your FI journey</p>
      </div>

      <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-12 text-center">
        <BookOpen className="w-16 h-16 text-slate-600 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-white mb-2">Articles Coming Soon</h2>
        <p className="text-slate-400 max-w-md mx-auto">
          We're working on in-depth articles covering debt recycling, tax-effective investing,
          superannuation strategies, and more Australian-specific FI topics.
        </p>
        <p className="text-sm text-slate-500 mt-4">Check back soon.</p>
      </div>
    </div>
  );
}
