import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { useStore } from '../store/useStore';
import type { ScenarioNode } from '../store/useStore';
import { Plus, Trash2, ZoomIn, ZoomOut, AlertTriangle, Edit2 } from 'lucide-react';
import { format, addMonths, differenceInMonths } from 'date-fns';

export default function Scenarios() {
  const { scenarios, addScenario, removeScenario, getNetWorth, getMonthlyExpenses, income, spouseIncome, settings } = useStore();
  const [showForm, setShowForm] = useState(false);
  const [editingNode, setEditingNode] = useState<ScenarioNode | null>(null);
  const [selectedNode, setSelectedNode] = useState<ScenarioNode | null>(null);
  const [timelineYears, setTimelineYears] = useState(20);

  // Arrow positions calculated from DOM
  const [drawingFrom, setDrawingFrom] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [arrowPaths, setArrowPaths] = useState<Array<{ id: string; d: string }>>([]);

  // Recalculate arrow positions whenever scenarios change or grid resizes
  useEffect(() => {
    const updateArrows = () => {
      if (!gridRef.current) return;
      const gridRect = gridRef.current.getBoundingClientRect();
      const paths: Array<{ id: string; d: string }> = [];

      for (const node of scenarios.filter(s => s.parentId)) {
        // Find source dot (right edge of parent)
        const parentId = node.parentId;
        const sourceEl = gridRef.current.querySelector(`[data-scenario-id="${parentId}"]`);
        const targetEl = gridRef.current.querySelector(`[data-scenario-id="${node.id}"]`);

        if (!sourceEl || !targetEl) continue;

        const sourceRect = sourceEl.getBoundingClientRect();
        const targetRect = targetEl.getBoundingClientRect();

        // Source: right edge, vertically centered
        const x1 = sourceRect.right - gridRect.left;
        const y1 = sourceRect.top + sourceRect.height / 2 - gridRect.top;

        // Target: left edge, vertically centered
        const x2 = targetRect.left - gridRect.left;
        const y2 = targetRect.top + targetRect.height / 2 - gridRect.top;

        // Cubic bezier for smooth S-curve
        const midX = (x1 + x2) / 2;
        paths.push({ id: node.id, d: `M ${x1} ${y1} C ${midX} ${y1} ${midX} ${y2} ${x2} ${y2}` });
      }
      setArrowPaths(paths);
    };

    updateArrows();
    // Recalc on resize
    const observer = new ResizeObserver(updateArrows);
    if (gridRef.current) observer.observe(gridRef.current);
    return () => observer.disconnect();
  }, [scenarios, timelineYears]);

  const [form, setForm] = useState({
    title: '',
    yearFromNow: 1,
    description: '',
    impactType: 'expense' as ScenarioNode['impactType'],
    impactAmount: '',
    impactFrequency: 'monthly' as ScenarioNode['impactFrequency'],
    parentId: null as string | null,
  });

  const netWorth = getNetWorth();
  const monthlyExpenses = getMonthlyExpenses();
  const monthlyIncome = income.afterTaxMonthly + (spouseIncome.enabled ? spouseIncome.afterTaxMonthly : 0);
  const monthlySavings = monthlyIncome - monthlyExpenses;
  const growthRate = settings.expectedReturn / 100 / 12;
  const baseCurrentFiYears = useStore.getState().getYearsToFi();

  const years = useMemo(() => {
    const result = [];
    const now = new Date();
    for (let i = 0; i <= timelineYears; i++) {
      result.push({ year: now.getFullYear() + i, label: i === 0 ? 'Now' : `${now.getFullYear() + i}`, monthsFromNow: i * 12 });
    }
    return result;
  }, [timelineYears]);

  const unconnectedNodes = scenarios.filter(s => s.parentId === null);
  const hasWarning = unconnectedNodes.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const date = format(addMonths(new Date(), form.yearFromNow * 12), 'yyyy-MM-dd');
    if (editingNode) {
      removeScenario(editingNode.id);
      addScenario({ id: editingNode.id, title: form.title, date, description: form.description, impactType: form.impactType, impactAmount: parseFloat(form.impactAmount) || 0, impactFrequency: form.impactFrequency, parentId: editingNode.parentId });
      setEditingNode(null);
    } else {
      addScenario({ id: crypto.randomUUID(), title: form.title, date, description: form.description, impactType: form.impactType, impactAmount: parseFloat(form.impactAmount) || 0, impactFrequency: form.impactFrequency, parentId: form.parentId });
    }
    resetForm();
  };

  const resetForm = () => {
    setForm({ title: '', yearFromNow: 1, description: '', impactType: 'expense', impactAmount: '', impactFrequency: 'monthly', parentId: null });
    setShowForm(false); setEditingNode(null);
  };

  const startEdit = (node: ScenarioNode) => {
    const monthsFromNow = differenceInMonths(new Date(node.date), new Date());
    setForm({ title: node.title, yearFromNow: Math.round(monthsFromNow / 12), description: node.description, impactType: node.impactType, impactAmount: node.impactAmount.toString(), impactFrequency: node.impactFrequency, parentId: node.parentId });
    setEditingNode(node); setShowForm(true); setSelectedNode(null);
  };

  const handleCellClick = (monthsFromNow: number) => {
    if (drawingFrom) return; // Don't open form while drawing
    setForm({ ...form, yearFromNow: Math.round(monthsFromNow / 12), title: '', description: '', impactAmount: '', impactFrequency: 'monthly', impactType: 'expense', parentId: null });
    setShowForm(true); setEditingNode(null);
  };

  // Drag event between columns
  const handleDragStart = (e: React.DragEvent, nodeId: string) => {
    e.dataTransfer.setData('text/plain', nodeId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnColumn = (e: React.DragEvent, monthsFromNow: number) => {
    e.preventDefault();
    const nodeId = e.dataTransfer.getData('text/plain');
    if (nodeId) {
      const node = scenarios.find(s => s.id === nodeId);
      if (node) {
        const newDate = format(addMonths(new Date(), monthsFromNow), 'yyyy-MM-dd');
        removeScenario(nodeId);
        addScenario({ ...node, date: newDate });
      }
    }
  };

  // Arrow drawing - mousedown on snap point starts drawing
  const handleSnapMouseDown = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation(); e.preventDefault();
    setDrawingFrom(nodeId);
  };

  const handleGridMouseMove = (e: React.MouseEvent) => {
    if (!drawingFrom || !gridRef.current) return;
    const rect = gridRef.current.getBoundingClientRect();
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const handleGridMouseUp = (e: React.MouseEvent) => {
    if (!drawingFrom) return;
    setMousePos(null);
    // Check if we dropped on a box - look for the closest node element
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const nodeEl = target?.closest('[data-scenario-id]');
    if (nodeEl) {
      const targetId = nodeEl.getAttribute('data-scenario-id');
      if (targetId && targetId !== drawingFrom) {
        const node = scenarios.find(s => s.id === targetId);
        if (node) {
          removeScenario(targetId);
          addScenario({ ...node, parentId: drawingFrom });
        }
      }
    }
    setDrawingFrom(null);
  };

  // FI calculation
  const getProjectedValues = useCallback((node: ScenarioNode) => {
    const monthsFromNow = differenceInMonths(new Date(node.date), new Date());
    if (monthsFromNow < 0) return { projectedNetWorth: netWorth, totalYearsToFiFromToday: baseCurrentFiYears };

    let additionalMonthlyCost = 0, additionalMonthlyIncome = 0, oneOffImpact = 0;
    const getAncestors = (nodeId: string | null): ScenarioNode[] => {
      const ancestors: ScenarioNode[] = [];
      let currentId = nodeId;
      while (currentId && currentId !== '__now__') {
        const parent = scenarios.find(s => s.id === currentId);
        if (parent) { ancestors.push(parent); currentId = parent.parentId; } else break;
      }
      return ancestors;
    };
    const all = [...getAncestors(node.parentId), node];
    for (const a of all) {
      const mi = a.impactFrequency === 'annually' ? a.impactAmount / 12 : a.impactFrequency === 'one-off' ? 0 : a.impactAmount;
      switch (a.impactType) {
        case 'expense': additionalMonthlyCost += mi; break;
        case 'income': additionalMonthlyIncome += mi; break;
        case 'windfall': oneOffImpact += a.impactAmount; break;
        case 'investment': additionalMonthlyIncome += mi; break;
        case 'property': if (a.impactFrequency === 'one-off') oneOffImpact -= a.impactAmount; else additionalMonthlyCost += mi; break;
      }
    }

    // If no actual financial impact, return baseline exactly (avoids floating point drift)
    if (additionalMonthlyCost === 0 && additionalMonthlyIncome === 0 && oneOffImpact === 0) {
      // Just project NW forward to that date for the display
      let projNW = netWorth;
      for (let m = 0; m < monthsFromNow; m++) projNW = projNW * (1 + growthRate) + monthlySavings;
      return { projectedNetWorth: projNW, totalYearsToFiFromToday: baseCurrentFiYears };
    }

    let projectedNW = netWorth;
    for (let m = 0; m < monthsFromNow; m++) projectedNW = projectedNW * (1 + growthRate) + monthlySavings;
    projectedNW += oneOffImpact;
    const adj = monthlySavings + additionalMonthlyIncome - additionalMonthlyCost;
    const annExp = (monthlyExpenses + additionalMonthlyCost) * 12;
    const fiTarget = annExp * settings.fiTargetMultiplier;
    const rem = fiTarget - projectedNW;
    let mFromEvent = 0;
    if (rem <= 0) mFromEvent = 0;
    else if (adj <= 0) mFromEvent = 99 * 12;
    else mFromEvent = growthRate === 0 ? rem / adj : Math.log((rem * growthRate + adj) / adj) / Math.log(1 + growthRate);
    return { projectedNetWorth: projectedNW, totalYearsToFiFromToday: (monthsFromNow + mFromEvent) / 12 };
  }, [scenarios, netWorth, monthlySavings, monthlyExpenses, growthRate, settings.fiTargetMultiplier, baseCurrentFiYears]);

  const getNodeColumn = (node: ScenarioNode): number => Math.max(0, Math.min(timelineYears, Math.round(differenceInMonths(new Date(node.date), new Date()) / 12)));

  const formatCurrency = (v: number) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(v);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Scenario Planner</h1>
          <p className="text-slate-400 mt-1">Drag from the dot on a box's right edge to draw a connection arrow to another box.</p>
        </div>
        <button onClick={() => { resetForm(); setShowForm(true); }} className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg"><Plus className="w-4 h-4" /> Add Event</button>
      </div>

      {hasWarning && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
          <p className="text-sm text-amber-400">{unconnectedNodes.length} event{unconnectedNodes.length > 1 ? 's' : ''} not connected. Drag from the <span className="font-bold">●</span> on a box to connect it.</p>
        </div>
      )}

      {/* Timeline grid */}
      <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <div style={{ minWidth: `${Math.max(800, (timelineYears + 1) * 110)}px` }}>
            {/* Headers */}
            <div className="grid border-b border-slate-700" style={{ gridTemplateColumns: `repeat(${years.length}, 1fr)` }}>
              {years.map(p => (
                <div key={p.label} className="p-3 text-center border-r border-slate-700/30 last:border-r-0">
                  <span className={`text-xs font-medium ${p.label === 'Now' ? 'text-emerald-400' : 'text-slate-400'}`}>{p.label}</span>
                </div>
              ))}
            </div>

            {/* Grid content */}
            <div
              ref={gridRef}
              className="grid relative select-none"
              style={{ gridTemplateColumns: `repeat(${years.length}, 1fr)`, minHeight: '300px' }}
              onMouseMove={handleGridMouseMove}
              onMouseUp={handleGridMouseUp}
              onMouseLeave={() => { setDrawingFrom(null); setMousePos(null); }}
            >
              {years.map((phase, colIdx) => {
                const nodesInCol = scenarios.filter(s => getNodeColumn(s) === colIdx);
                return (
                  <div
                    key={phase.label}
                    className="border-r border-slate-700/20 last:border-r-0 p-2 min-h-[300px] cursor-pointer hover:bg-white/[0.02]"
                    onClick={() => handleCellClick(phase.monthsFromNow)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDropOnColumn(e, phase.monthsFromNow)}
                  >
                    {/* NOW box */}
                    {colIdx === 0 && (
                      <div className="relative rounded-lg border-2 border-emerald-500/50 bg-emerald-500/10 p-3 mb-2" data-scenario-id="__now__" onClick={(e) => e.stopPropagation()}>
                        <span className="text-xs font-bold text-emerald-400 uppercase">Today</span>
                        <div className="mt-1 space-y-0.5">
                          <div className="flex justify-between text-xs"><span className="text-slate-400">Net Worth</span><span className="text-white font-medium">{formatCurrency(netWorth)}</span></div>
                          <div className="flex justify-between text-xs"><span className="text-slate-400">Years to FI</span><span className="text-amber-400 font-medium">{baseCurrentFiYears === 0 ? '✓' : `${baseCurrentFiYears.toFixed(1)}y`}</span></div>
                        </div>
                        {/* Right-edge snap point for drawing arrows */}
                        <div
                          className="absolute top-1/2 -right-2 w-4 h-4 bg-red-500 rounded-full border-2 border-white cursor-crosshair transform -translate-y-1/2 hover:scale-125 transition-transform z-10"
                          onMouseDown={(e) => handleSnapMouseDown('__now__', e)}
                          title="Drag to connect"
                        />
                      </div>
                    )}

                    {/* Event boxes */}
                    {nodesInCol.map(node => {
                      const projected = getProjectedValues(node);
                      const isUnconnected = node.parentId === null;
                      const fiDiff = projected.totalYearsToFiFromToday - baseCurrentFiYears;
                      const fiFromEvent = projected.totalYearsToFiFromToday - (differenceInMonths(new Date(node.date), new Date()) / 12);

                      return (
                        <div
                          key={node.id}
                          data-scenario-id={node.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, node.id)}
                          onClick={(e) => { e.stopPropagation(); if (!drawingFrom) setSelectedNode(node); }}
                          className={`group relative rounded-lg border p-2.5 mb-2 cursor-grab active:cursor-grabbing transition-all hover:scale-[1.02] ${
                            isUnconnected ? 'border-amber-500/50 bg-amber-500/5' : 'border-slate-600 bg-slate-700/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1 mb-1">
                            <span className="text-xs font-medium text-white leading-tight">{node.title}</span>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={(e) => { e.stopPropagation(); startEdit(node); }} className="text-slate-400 hover:text-white"><Edit2 className="w-3 h-3" /></button>
                              <button onClick={(e) => { e.stopPropagation(); removeScenario(node.id); }} className="text-slate-400 hover:text-red-400"><Trash2 className="w-3 h-3" /></button>
                            </div>
                          </div>
                          <p className="text-[10px] text-slate-400 mb-1">{formatCurrency(node.impactAmount)}/{node.impactFrequency}</p>
                          <div className="space-y-0.5">
                            <div className="flex justify-between text-[10px]"><span className="text-slate-500">NW:</span><span className="text-blue-400">{formatCurrency(projected.projectedNetWorth)}</span></div>
                            <div className="flex justify-between text-[10px]">
                              <span className="text-slate-500">FI:</span>
                              <span className={fiDiff > 0 ? 'text-red-400' : 'text-emerald-400'}>
                                {fiFromEvent <= 0 ? '✓' : `${fiFromEvent.toFixed(1)}y`}
                                <span className="text-slate-500 ml-1">({fiDiff > 0 ? '+' : ''}{fiDiff.toFixed(1)})</span>
                              </span>
                            </div>
                          </div>
                          {isUnconnected && <div className="mt-1 flex items-center gap-1 text-[9px] text-amber-400"><AlertTriangle className="w-2.5 h-2.5" />Not connected</div>}
                          {node.parentId && <div className="mt-1 text-[9px] text-slate-500">← {node.parentId === '__now__' ? 'Today' : scenarios.find(s => s.id === node.parentId)?.title || '?'}</div>}

                          {/* Right-edge snap point */}
                          <div
                            className="absolute top-1/2 -right-2 w-3.5 h-3.5 bg-red-500 rounded-full border-2 border-white cursor-crosshair transform -translate-y-1/2 hover:scale-125 transition-transform z-10 opacity-0 group-hover:opacity-100"
                            onMouseDown={(e) => handleSnapMouseDown(node.id, e)}
                            title="Drag to connect"
                          />
                          {/* Left-edge target indicator */}
                          {drawingFrom && drawingFrom !== node.id && (
                            <div className="absolute top-1/2 -left-2 w-3.5 h-3.5 bg-red-500 rounded-full border-2 border-white transform -translate-y-1/2 z-10 animate-pulse" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Drawing line preview */}
              {drawingFrom && mousePos && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none z-20">
                  <line x1="50" y1="50" x2={mousePos.x} y2={mousePos.y} stroke="#ef4444" strokeWidth="2" strokeDasharray="5 3" />
                </svg>
              )}

              {/* Connection arrows SVG overlay - uses measured DOM positions */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" style={{ zIndex: 5 }}>
                <defs>
                  <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                    <path d="M 0 0 L 8 3 L 0 6 Z" fill="#ef4444" />
                  </marker>
                </defs>
                {arrowPaths.map(({ id, d }) => (
                  <path
                    key={`arrow-${id}`}
                    d={d}
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="2"
                    strokeLinecap="round"
                    markerEnd="url(#arrowhead)"
                  />
                ))}
              </svg>
            </div>
          </div>
        </div>

        {/* Slider */}
        <div className="border-t border-slate-700 p-4 flex items-center gap-4">
          <ZoomOut className="w-4 h-4 text-slate-400" />
          <input type="range" min="5" max="40" value={timelineYears} onChange={(e) => setTimelineYears(parseInt(e.target.value))} className="flex-1 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500" />
          <ZoomIn className="w-4 h-4 text-slate-400" />
          <span className="text-sm text-slate-400 min-w-16 text-right">{timelineYears} years</span>
        </div>
      </div>

      {/* Detail panel */}
      {selectedNode && (
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white">{selectedNode.title}</h3>
            <div className="flex items-center gap-3">
              <button onClick={() => startEdit(selectedNode)} className="text-sm text-emerald-400 hover:text-emerald-300 flex items-center gap-1"><Edit2 className="w-3.5 h-3.5" /> Edit</button>
              <button onClick={() => setSelectedNode(null)} className="text-slate-400 hover:text-white text-sm">Close</button>
            </div>
          </div>
          {(() => {
            const projected = getProjectedValues(selectedNode);
            const fiDiff = projected.totalYearsToFiFromToday - baseCurrentFiYears;
            const fiFromEvent = projected.totalYearsToFiFromToday - (differenceInMonths(new Date(selectedNode.date), new Date()) / 12);
            return (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div><p className="text-xs text-slate-400">When</p><p className="text-sm font-bold text-white">{new Date(selectedNode.date).getFullYear()}</p></div>
                <div><p className="text-xs text-slate-400">Impact</p><p className="text-sm font-bold text-white">{formatCurrency(selectedNode.impactAmount)} / {selectedNode.impactFrequency}</p></div>
                <div><p className="text-xs text-slate-400">Projected Net Worth</p><p className="text-sm font-bold text-blue-400">{formatCurrency(projected.projectedNetWorth)}</p></div>
                <div>
                  <p className="text-xs text-slate-400">FI from this point</p>
                  <p className={`text-sm font-bold ${fiDiff > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                    {fiFromEvent <= 0 ? '🎉 Reached!' : `${fiFromEvent.toFixed(1)} years`}
                    <span className="text-sm font-normal ml-2 text-slate-400">({fiDiff > 0 ? '+' : ''}{fiDiff.toFixed(1)}y impact)</span>
                  </p>
                </div>
              </div>
            );
          })()}
          {selectedNode.description && <p className="text-sm text-slate-400 mt-3">{selectedNode.description}</p>}
        </div>
      )}

      {/* Form */}
      {showForm && (
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
          <h3 className="text-lg font-semibold text-white mb-3">{editingNode ? 'Edit Event' : 'Add Life Event'}</h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><label className="block text-sm text-slate-400 mb-1">Title</label><input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white" placeholder="e.g. Have kids" required /></div>
            <div><label className="block text-sm text-slate-400 mb-1">Year (from now)</label><input type="number" min="1" max="40" value={form.yearFromNow} onChange={(e) => setForm({ ...form, yearFromNow: parseInt(e.target.value) || 1 })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white" /></div>
            <div><label className="block text-sm text-slate-400 mb-1">Type</label><select value={form.impactType} onChange={(e) => setForm({ ...form, impactType: e.target.value as any })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"><option value="income">Income (+)</option><option value="expense">Expense (−)</option><option value="investment">Investment</option><option value="property">Property</option><option value="windfall">Windfall</option></select></div>
            <div><label className="block text-sm text-slate-400 mb-1">Amount ($)</label><input type="number" value={form.impactAmount} onChange={(e) => setForm({ ...form, impactAmount: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white" placeholder="2000" required /></div>
            <div><label className="block text-sm text-slate-400 mb-1">Frequency</label><select value={form.impactFrequency} onChange={(e) => setForm({ ...form, impactFrequency: e.target.value as any })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"><option value="monthly">Monthly</option><option value="annually">Annually</option><option value="one-off">One-off</option></select></div>
            <div><label className="block text-sm text-slate-400 mb-1">Description</label><input type="text" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white" /></div>
            <div className="md:col-span-3 flex gap-2">
              <button type="submit" className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg">{editingNode ? 'Save' : 'Add Event'}</button>
              <button type="button" onClick={resetForm} className="bg-slate-600 hover:bg-slate-500 text-white px-4 py-2 rounded-lg">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
