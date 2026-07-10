import { useState } from 'react';
import { useStore } from '../store/useStore';
import type { Expense } from '../store/useStore';
import { Plus, Trash2, Edit2, Save, X } from 'lucide-react';

const CATEGORIES = [
  'Housing',
  'Utilities',
  'Groceries',
  'Transport',
  'Insurance',
  'Subscriptions',
  'Entertainment',
  'Dining Out',
  'Health & Fitness',
  'Clothing',
  'Education',
  'Childcare',
  'Pets',
  'Personal Care',
  'Gifts & Donations',
  'Other',
];

const FREQUENCIES = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'fortnightly', label: 'Fortnightly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'annually', label: 'Annually' },
] as const;

export default function Expenses() {
  const { expenses, addExpense, removeExpense, updateExpense, getMonthlyExpenses } = useStore();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    amount: '',
    frequency: 'monthly' as Expense['frequency'],
    category: 'Other',
  });

  const monthlyTotal = getMonthlyExpenses();
  const annualTotal = monthlyTotal * 12;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.amount) return;

    if (editingId) {
      updateExpense(editingId, {
        name: form.name,
        amount: parseFloat(form.amount),
        frequency: form.frequency,
        category: form.category,
      });
      setEditingId(null);
    } else {
      const expense: Expense = {
        id: crypto.randomUUID(),
        name: form.name,
        amount: parseFloat(form.amount),
        frequency: form.frequency,
        category: form.category,
      };
      addExpense(expense);
    }

    setForm({ name: '', amount: '', frequency: 'monthly', category: 'Other' });
    setShowForm(false);
  };

  const startEdit = (expense: Expense) => {
    setForm({
      name: expense.name,
      amount: expense.amount.toString(),
      frequency: expense.frequency,
      category: expense.category,
    });
    setEditingId(expense.id);
    setShowForm(true);
  };

  const cancelEdit = () => {
    setForm({ name: '', amount: '', frequency: 'monthly', category: 'Other' });
    setEditingId(null);
    setShowForm(false);
  };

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

  const groupedExpenses = expenses.reduce((groups, expense) => {
    const cat = expense.category;
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(expense);
    return groups;
  }, {} as Record<string, Expense[]>);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(value);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Expense Tracker</h1>
          <p className="text-slate-400 mt-1">Track your regular expenses to calculate your FI number</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Expense
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
          <p className="text-sm text-slate-400">Monthly Total</p>
          <p className="text-2xl font-bold text-white mt-1">{formatCurrency(monthlyTotal)}</p>
        </div>
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
          <p className="text-sm text-slate-400">Annual Total</p>
          <p className="text-2xl font-bold text-white mt-1">{formatCurrency(annualTotal)}</p>
        </div>
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
          <p className="text-sm text-slate-400">FI Number (25x Annual)</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{formatCurrency(annualTotal * 25)}</p>
        </div>
      </div>

      {/* Add/Edit Form */}
      {showForm && (
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6">
          <h3 className="text-lg font-semibold text-white mb-4">
            {editingId ? 'Edit Expense' : 'Add New Expense'}
          </h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
                placeholder="e.g. Netflix"
                required
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Amount ($)</label>
              <input
                type="number"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
                placeholder="0.00"
                required
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Frequency</label>
              <select
                value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value as Expense['frequency'] })}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
              >
                {FREQUENCIES.map(f => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white"
              >
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <button
                type="submit"
                className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg transition-colors"
              >
                <Save className="w-4 h-4" />
                {editingId ? 'Update' : 'Save'}
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="flex items-center gap-2 bg-slate-600 hover:bg-slate-500 text-white px-4 py-2 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Expenses by Category */}
      {Object.keys(groupedExpenses).length === 0 ? (
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-12 text-center">
          <p className="text-slate-400">No expenses added yet. Click "Add Expense" to get started.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(groupedExpenses).map(([category, items]) => {
            const categoryMonthly = items.reduce((sum, e) => sum + frequencyToMonthly(e.amount, e.frequency), 0);
            return (
              <div key={category} className="bg-slate-800/50 rounded-xl border border-slate-700 p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold text-white">{category}</h3>
                  <span className="text-sm text-slate-400">{formatCurrency(categoryMonthly)}/mo</span>
                </div>
                <div className="space-y-2">
                  {items.map(expense => (
                    <div key={expense.id} className="flex items-center justify-between bg-slate-700/50 rounded-lg px-4 py-3">
                      <div>
                        <span className="text-white font-medium">{expense.name}</span>
                        <span className="text-slate-400 text-sm ml-3">
                          {formatCurrency(expense.amount)} / {expense.frequency}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-emerald-400">
                          {formatCurrency(frequencyToMonthly(expense.amount, expense.frequency))}/mo
                        </span>
                        <button
                          onClick={() => startEdit(expense)}
                          className="text-slate-400 hover:text-white transition-colors"
                          aria-label={`Edit ${expense.name}`}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => removeExpense(expense.id)}
                          className="text-slate-400 hover:text-red-400 transition-colors"
                          aria-label={`Delete ${expense.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
