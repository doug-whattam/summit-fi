import { Mountain, Target, TrendingUp, Shield, Heart } from 'lucide-react';

export default function About() {
  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold text-white">About Summit FI</h1>
        <p className="text-slate-400 mt-1">Your companion on the climb to financial independence</p>
      </div>

      {/* Hero */}
      <div className="bg-gradient-to-br from-emerald-500/10 to-blue-500/10 rounded-2xl border border-emerald-500/20 p-8">
        <div className="flex items-center gap-4 mb-4">
          <Mountain className="w-10 h-10 text-emerald-400" />
          <div>
            <h2 className="text-2xl font-bold text-white">Summit FI</h2>
            <p className="text-slate-400">Financial Independence Tracker</p>
          </div>
        </div>
        <p className="text-slate-300 leading-relaxed">
          Summit FI is a comprehensive financial independence planning tool designed for Australians. 
          Like climbing a mountain, reaching FI is a long journey that requires planning, persistence, 
          and the right tools to track your progress. Summit FI brings together all the key pieces — 
          income, expenses, investments, property, and scenario planning — into one clear dashboard 
          so you always know how far you've come and how far you have to go.
        </p>
      </div>

      {/* What it does */}
      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-white">What Summit FI Helps You Do</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FeatureCard
            icon={<Target className="w-5 h-5 text-emerald-400" />}
            title="Track Your FI Number"
            description="See your progress as a percentage, with a clear target based on your annual expenses multiplied by your chosen safe withdrawal rate."
          />
          <FeatureCard
            icon={<TrendingUp className="w-5 h-5 text-blue-400" />}
            title="Australian Tax Calculator"
            description="Accurate take-home pay calculations including tax brackets, Medicare levy, HECS/HELP, superannuation, and salary sacrifice."
          />
          <FeatureCard
            icon={<Shield className="w-5 h-5 text-purple-400" />}
            title="Plan Life Scenarios"
            description="Map out major life decisions on a timeline and see exactly how they impact your path to financial independence."
          />
          <FeatureCard
            icon={<Heart className="w-5 h-5 text-pink-400" />}
            title="All-in-One Dashboard"
            description="Investments, property, savings, expenses, and income all feed into one clear FI progress visualisation."
          />
        </div>
      </div>

      {/* How FI is calculated */}
      <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
        <h3 className="text-xl font-semibold text-white mb-4">How FI is Calculated</h3>
        <div className="space-y-3 text-sm text-slate-300">
          <p><span className="text-emerald-400 font-medium">FI Number</span> = Annual Expenses × FI Multiplier (default 25x, based on the 4% rule)</p>
          <p><span className="text-emerald-400 font-medium">Net Worth</span> = Portfolio Value + Property Equity + Offset + Cash Savings − Liabilities</p>
          <p><span className="text-emerald-400 font-medium">FI Progress</span> = Net Worth ÷ FI Number × 100%</p>
          <p><span className="text-emerald-400 font-medium">Years to FI</span> = Calculated using compound growth on current savings rate and investment returns</p>
        </div>
      </div>

      {/* Privacy */}
      <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
        <h3 className="text-xl font-semibold text-white mb-3">Privacy & Security</h3>
        <p className="text-sm text-slate-300 leading-relaxed">
          All your data is stored locally in your browser. Nothing is sent to any server. 
          Your financial information never leaves your device. Summit FI is a client-side 
          application — there are no accounts, no tracking, and no data collection.
        </p>
      </div>

      {/* Version */}
      <div className="text-center text-sm text-slate-500 pt-4">
        <p>Summit FI v1.0 — Built for the Australian FI community</p>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <h4 className="text-white font-medium">{title}</h4>
      </div>
      <p className="text-sm text-slate-400">{description}</p>
    </div>
  );
}
