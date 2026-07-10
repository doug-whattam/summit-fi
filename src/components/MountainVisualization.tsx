interface MountainVisualizationProps {
  percentage: number;
  startYear: number;
  fiTargetYear: number;
}

const MOUNTAIN_POINTS = [
  { x: 50, y: 380 }, { x: 100, y: 350 }, { x: 150, y: 310 }, { x: 200, y: 265 },
  { x: 240, y: 220 }, { x: 280, y: 175 }, { x: 310, y: 130 }, { x: 335, y: 95 },
  { x: 350, y: 70 }, { x: 360, y: 52 }, { x: 370, y: 40 }, { x: 375, y: 38 },
];

export default function MountainVisualization({ percentage, startYear, fiTargetYear }: MountainVisualizationProps) {
  // Sisyphus position based on TIME elapsed, using LINEAR year-to-X mapping
  // This ensures he aligns with the "Today" tick on the axis
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const nowDecimal = currentYear + currentMonth / 12;
  const totalSpan = Math.max(1, fiTargetYear - startYear);
  const timeProgress = Math.min(100, Math.max(0, ((nowDecimal - startYear) / totalSpan) * 100));

  // Linear X position (same formula as year ticks)
  const baseX = 50;
  const summitX = 372;
  const linearX = baseX + (timeProgress / 100) * (summitX - baseX);

  // Find Y on mountain slope at this X by interpolating MOUNTAIN_POINTS
  const getYatX = (x: number): number => {
    for (let i = 0; i < MOUNTAIN_POINTS.length - 1; i++) {
      const p1 = MOUNTAIN_POINTS[i];
      const p2 = MOUNTAIN_POINTS[i + 1];
      if (x >= p1.x && x <= p2.x) {
        const t = (x - p1.x) / (p2.x - p1.x);
        return p1.y + (p2.y - p1.y) * t;
      }
    }
    return MOUNTAIN_POINTS[MOUNTAIN_POINTS.length - 1].y;
  };

  const pos = { x: linearX, y: getYatX(linearX) };

  // Trail follows the mountain path up to this point
  const trailPath = (() => {
    let d = `M ${MOUNTAIN_POINTS[0].x} ${MOUNTAIN_POINTS[0].y}`;
    for (let i = 1; i < MOUNTAIN_POINTS.length; i++) {
      if (MOUNTAIN_POINTS[i].x > linearX) {
        // Interpolate final point
        const p1 = MOUNTAIN_POINTS[i - 1];
        const p2 = MOUNTAIN_POINTS[i];
        const t = (linearX - p1.x) / (p2.x - p1.x);
        const y = p1.y + (p2.y - p1.y) * t;
        d += ` L ${linearX} ${y}`;
        break;
      }
      d += ` L ${MOUNTAIN_POINTS[i].x} ${MOUNTAIN_POINTS[i].y}`;
    }
    return d;
  })();

  return (
    <div className="relative w-full">
      <svg viewBox="0 0 600 440" className="w-full h-auto" aria-label="Sisyphus pushing boulder up mountain">
        <defs>
          <linearGradient id="skyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#020617" />
            <stop offset="30%" stopColor="#0f172a" />
            <stop offset="60%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <linearGradient id="mtnFace" x1="0.3" y1="0" x2="0.7" y2="1">
            <stop offset="0%" stopColor="#9ca3af" />
            <stop offset="25%" stopColor="#6b7280" />
            <stop offset="50%" stopColor="#4b5563" />
            <stop offset="75%" stopColor="#374151" />
            <stop offset="100%" stopColor="#1f2937" />
          </linearGradient>
          <linearGradient id="mtnShd" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#374151" />
            <stop offset="50%" stopColor="#1f2937" />
            <stop offset="100%" stopColor="#111827" />
          </linearGradient>
          <linearGradient id="snow" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
          <linearGradient id="trailG" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.8" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* Sky */}
        <rect width="600" height="420" fill="url(#skyGrad)" />

        {/* Stars */}
        {Array.from({ length: 25 }, (_, i) => (
          <circle key={i} cx={30 + (i * 97) % 570} cy={10 + (i * 43) % 170} r={0.5 + (i % 3) * 0.4} fill="white" opacity={0.3 + (i % 4) * 0.12}>
            <animate attributeName="opacity" values={`${0.2 + (i % 3) * 0.15};${0.5 + (i % 2) * 0.15};${0.2 + (i % 3) * 0.15}`} dur={`${3 + i % 4}s`} repeatCount="indefinite" />
          </circle>
        ))}

        {/* Distant mountains */}
        <path d="M 0 400 L 0 320 L 40 300 L 80 310 L 120 280 L 160 290 L 200 260 L 230 270 L 260 250 L 280 260 L 600 350 L 600 400 Z" fill="#1e293b" opacity="0.5" />

        {/* Main mountain */}
        <path d="M 0 400 L 50 380 L 100 350 L 150 310 L 200 265 L 240 220 L 280 175 L 310 130 L 335 95 L 350 70 L 360 52 L 365 45 L 370 40 L 375 38 L 380 42 L 385 50 L 390 58 L 395 68 L 400 80 L 410 100 L 420 125 L 440 165 L 460 210 L 480 255 L 500 295 L 530 340 L 560 370 L 590 390 L 600 400 Z" fill="url(#mtnFace)" />
        <path d="M 375 38 L 380 42 L 385 50 L 390 58 L 395 68 L 400 80 L 410 100 L 420 125 L 440 165 L 460 210 L 480 255 L 500 295 L 530 340 L 560 370 L 590 390 L 600 400 L 500 400 L 450 380 L 420 350 L 400 310 L 390 270 L 385 230 L 382 180 L 380 120 L 378 70 L 375 38 Z" fill="url(#mtnShd)" opacity="0.6" />

        {/* Ridges */}
        <path d="M 150 310 L 200 290 L 250 250 L 280 210" stroke="#4b5563" strokeWidth="0.5" fill="none" opacity="0.5" />
        <path d="M 200 340 L 260 300 L 310 240 L 340 170" stroke="#4b5563" strokeWidth="0.5" fill="none" opacity="0.4" />

        {/* Snow cap */}
        <path d="M 335 95 L 340 88 L 345 82 L 350 70 L 355 60 L 360 52 L 365 45 L 370 40 L 375 38 L 380 42 L 385 50 L 388 55 L 392 62 L 395 68 L 390 72 L 385 68 L 380 65 L 375 62 L 370 65 L 365 70 L 358 75 L 352 80 L 345 88 L 340 92 Z" fill="url(#snow)" opacity="0.95" />

        {/* Flag */}
        <g transform="translate(372, 20)">
          <line x1="0" y1="18" x2="0" y2="0" stroke="#dc2626" strokeWidth="1.5" />
          <polygon points="0,0 12,4 0,8" fill="#dc2626">
            <animate attributeName="points" values="0,0 12,4 0,8;0,0 10,3 0,8;0,0 12,4 0,8" dur="2.5s" repeatCount="indefinite" />
          </polygon>
        </g>

        {/* Progress trail */}
        <path d={trailPath} stroke="url(#trailG)" strokeWidth="3" fill="none" strokeLinecap="round" strokeDasharray="6 4" filter="url(#glow)" />

        {/* Sisyphus - yellow, muscular, animated struggling */}
        <g transform={`translate(${pos.x}, ${pos.y})`}>
          {/* Whole body rocks back and forth - struggling */}
          <animateTransform attributeName="transform" type="translate" values={`${pos.x} ${pos.y};${pos.x + 1} ${pos.y - 1};${pos.x} ${pos.y}`} dur="1.2s" repeatCount="indefinite" />

          {/* Boulder - continuous rotation as it's pushed */}
          <g>
            <circle cx="5" cy="-22" r="13" fill="#292524" stroke="#44403c" strokeWidth="1" />
            <line x1="-2" y1="-28" x2="8" y2="-17" stroke="#44403c" strokeWidth="0.7" opacity="0.5" />
            <line x1="1" y1="-14" x2="11" y2="-26" stroke="#44403c" strokeWidth="0.6" opacity="0.4" />
            <line x1="-5" y1="-20" x2="4" y2="-30" stroke="#57534e" strokeWidth="0.5" opacity="0.35" />
            <line x1="8" y1="-30" x2="2" y2="-14" stroke="#57534e" strokeWidth="0.5" opacity="0.3" />
            <animateTransform attributeName="transform" type="rotate" values="0 5 -22;360 5 -22" dur="4s" repeatCount="indefinite" />
          </g>

          {/* Muscular figure - YELLOW, animated straining */}
          <g fill="#eab308">
            {/* Head - bobs with effort */}
            <circle cx="-5" cy="-4" r="4">
              <animate attributeName="cy" values="-4;-5;-4;-3;-4" dur="1.2s" repeatCount="indefinite" />
            </circle>

            {/* Thick neck */}
            <rect x="-7.5" y="0" width="5" height="3" rx="1.5" />

            {/* Broad torso - pushes forward and back */}
            <path d="M -10 3 L -2 3 L 0 7 L 1 13 L -1 14 L -11 14 L -12 9 Z">
              <animate attributeName="d" dur="1.2s" repeatCount="indefinite" values="
                M -10 3 L -2 3 L 0 7 L 1 13 L -1 14 L -11 14 L -12 9 Z;
                M -10 3 L -2 3 L 1 6 L 2 12 L 0 14 L -11 14 L -12 8 Z;
                M -10 3 L -2 3 L 0 7 L 1 13 L -1 14 L -11 14 L -12 9 Z;
                M -10 3 L -2 3 L -0.5 7.5 L 0.5 13.5 L -1.5 14 L -11 14 L -12 9.5 Z;
                M -10 3 L -2 3 L 0 7 L 1 13 L -1 14 L -11 14 L -12 9 Z
              " />
            </path>

            {/* Left arm - heaves up */}
            <path d="M -3 4 L -1 0 L 1 -4 L 3 -8 L 6 -8 L 4 -4 L 2 -1 L 0 3 Z">
              <animate attributeName="d" dur="1.2s" repeatCount="indefinite" values="
                M -3 4 L -1 0 L 1 -4 L 3 -8 L 6 -8 L 4 -4 L 2 -1 L 0 3 Z;
                M -3 4 L -0.5 -1 L 1.5 -5 L 4 -9 L 7 -9 L 5 -5 L 2.5 -1.5 L 0 3 Z;
                M -3 4 L -1 0 L 1 -4 L 3 -8 L 6 -8 L 4 -4 L 2 -1 L 0 3 Z;
                M -3 4 L -1 0.5 L 1 -3 L 3 -7 L 6 -7 L 4 -3 L 2 0 L 0 3.5 Z;
                M -3 4 L -1 0 L 1 -4 L 3 -8 L 6 -8 L 4 -4 L 2 -1 L 0 3 Z
              " />
            </path>

            {/* Right arm - pushes up */}
            <path d="M -2 5 L 1 1 L 4 -3 L 6 -7 L 9 -6 L 6 -2 L 3 2 L 1 5 Z">
              <animate attributeName="d" dur="1.2s" repeatCount="indefinite" begin="0.2s" values="
                M -2 5 L 1 1 L 4 -3 L 6 -7 L 9 -6 L 6 -2 L 3 2 L 1 5 Z;
                M -2 5 L 1.5 0 L 4.5 -4 L 7 -8 L 10 -7 L 7 -3 L 3.5 1 L 1 5 Z;
                M -2 5 L 1 1 L 4 -3 L 6 -7 L 9 -6 L 6 -2 L 3 2 L 1 5 Z;
                M -2 5 L 1 1.5 L 4 -2 L 6 -6 L 9 -5 L 6 -1 L 3 2.5 L 1 5.5 Z;
                M -2 5 L 1 1 L 4 -3 L 6 -7 L 9 -6 L 6 -2 L 3 2 L 1 5 Z
              " />
            </path>

            {/* Left leg - strains and pushes */}
            <path d="M -9 14 L -7 16 L -9 21 L -12 24 L -14 23 L -12 20 L -10 16 Z">
              <animate attributeName="d" dur="1.2s" repeatCount="indefinite" values="
                M -9 14 L -7 16 L -9 21 L -12 24 L -14 23 L -12 20 L -10 16 Z;
                M -9 14 L -7 17 L -10 21.5 L -13 24.5 L -15 23.5 L -13 20 L -10 16 Z;
                M -9 14 L -7 16 L -9 21 L -12 24 L -14 23 L -12 20 L -10 16 Z;
                M -9 14 L -7 15.5 L -8.5 20.5 L -11.5 23.5 L -13.5 22.5 L -11.5 19.5 L -10 16 Z;
                M -9 14 L -7 16 L -9 21 L -12 24 L -14 23 L -12 20 L -10 16 Z
              " />
            </path>

            {/* Right leg - braces */}
            <path d="M -4 14 L -2 16 L -1 21 L 0 24 L 2 23 L 1 20 L 0 16 Z">
              <animate attributeName="d" dur="1.2s" repeatCount="indefinite" begin="0.3s" values="
                M -4 14 L -2 16 L -1 21 L 0 24 L 2 23 L 1 20 L 0 16 Z;
                M -4 14 L -1.5 16.5 L -0.5 21.5 L 0.5 24.5 L 2.5 23.5 L 1.5 20 L 0 16 Z;
                M -4 14 L -2 16 L -1 21 L 0 24 L 2 23 L 1 20 L 0 16 Z;
                M -4 14 L -2 15.5 L -1 20.5 L 0 23.5 L 2 22.5 L 1 19.5 L 0 16 Z;
                M -4 14 L -2 16 L -1 21 L 0 24 L 2 23 L 1 20 L 0 16 Z
              " />
            </path>
          </g>

          {/* Sweat drops flying off */}
          <circle cx="-16" cy="-2" r="1" fill="#fde047" opacity="0">
            <animate attributeName="opacity" values="0;0.8;0" dur="1.5s" repeatCount="indefinite" />
            <animate attributeName="cx" values="-16;-22" dur="1.5s" repeatCount="indefinite" />
            <animate attributeName="cy" values="-2;-5" dur="1.5s" repeatCount="indefinite" />
          </circle>
          <circle cx="-13" cy="3" r="0.8" fill="#fde047" opacity="0">
            <animate attributeName="opacity" values="0;0.7;0" dur="1.8s" repeatCount="indefinite" begin="0.6s" />
            <animate attributeName="cx" values="-13;-19" dur="1.8s" repeatCount="indefinite" begin="0.6s" />
            <animate attributeName="cy" values="3;1" dur="1.8s" repeatCount="indefinite" begin="0.6s" />
          </circle>
          <circle cx="-10" cy="-6" r="0.7" fill="#fde047" opacity="0">
            <animate attributeName="opacity" values="0;0.6;0" dur="2s" repeatCount="indefinite" begin="1.2s" />
            <animate attributeName="cx" values="-10;-16" dur="2s" repeatCount="indefinite" begin="1.2s" />
            <animate attributeName="cy" values="-6;-9" dur="2s" repeatCount="indefinite" begin="1.2s" />
          </circle>
        </g>

        {/* Percentage badge */}
        <g transform={`translate(${pos.x + 22}, ${pos.y - 28})`}>
          <rect x="-2" y="-8" width="38" height="16" rx="8" fill="#10b981" opacity="0.9" />
          <text x="17" y="3" fontSize="10" fill="white" fontWeight="bold" textAnchor="middle">{Math.round(percentage)}%</text>
        </g>

        {/* Timeline markers and axis */}
        {(() => {
          const totalSpan = Math.max(1, fiTargetYear - startYear);
          
          const baseX = 50;
          const summitX = 372; // Aligned with flag pole
          const range = summitX - baseX;
          
          // All positions based on time
          const yearToX = (y: number) => baseX + ((y - startYear) / totalSpan) * range;
          const fiX = summitX;
          
          // Year ticks
          const ticks = [];
          for (let y = startYear; y <= fiTargetYear; y++) { ticks.push({ year: y, x: yearToX(y) }); }
          const labelInterval = totalSpan <= 5 ? 1 : totalSpan <= 12 ? 2 : totalSpan <= 20 ? 3 : 5;

          return (
            <>
              {/* Horizontal axis line */}
              <line x1={baseX - 5} y1="397" x2={fiX + 5} y2="397" stroke="#475569" strokeWidth="1" />

              {/* Year tick marks */}
              {ticks.map(tick => (
                <line key={tick.year} x1={tick.x} y1="394" x2={tick.x} y2="400" stroke="#64748b" strokeWidth="1" />
              ))}

              {/* Start dashed line */}
              <line x1={baseX} y1="394" x2={baseX} y2="378" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.7" />

              {/* Today dashed line - at Sisyphus X position */}
              <line x1={pos.x} y1="394" x2={pos.x} y2={pos.y + 25} stroke="#ef4444" strokeWidth="2" strokeDasharray="5 4" />
              
              {/* FI target dashed line - aligned with flag at x=372 */}
              <line x1={fiX} y1="394" x2={fiX} y2="25" stroke="#ef4444" strokeWidth="2" strokeDasharray="5 4" />

              {/* Year number labels (grey, small) */}
              {ticks.filter((_, i) => i % labelInterval === 0 || i === ticks.length - 1).map(tick => (
                <text key={tick.year} x={tick.x} y="412" fontSize="8" fill="#64748b" textAnchor="middle">{tick.year}</text>
              ))}
            </>
          );
        })()}

        {/* Ground line */}
        <rect x="0" y="400" width="600" height="1" fill="#334155" />

        {/* Bold labels below - with more vertical space */}
        {(() => {
          const baseX = 50;
          const summitX = 372;

          return (
            <>
              <text x={baseX} y="428" fontSize="9" fill="#ef4444" textAnchor="middle" fontWeight="bold">FI Journey</text>
              <text x={baseX} y="438" fontSize="8" fill="#ef4444" textAnchor="middle">Start</text>
              <text x={pos.x} y="430" fontSize="11" fill="#ef4444" textAnchor="middle" fontWeight="bold">Today</text>
              <text x={summitX} y="428" fontSize="9" fill="#ef4444" textAnchor="middle" fontWeight="bold">Financial</text>
              <text x={summitX} y="438" fontSize="8" fill="#ef4444" textAnchor="middle">Independence</text>
            </>
          );
        })()}
      </svg>
    </div>
  );
}

