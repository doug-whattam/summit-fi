import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Snapshot {
  date: string; // yyyy-MM-dd
  netWorth: number;
  fiPercentage: number;
  yearsToFi: number;
  savingsRate: number;
  portfolioValue: number;
}

interface SnapshotState {
  snapshots: Snapshot[];
  addSnapshot: (snapshot: Snapshot) => void;
  getStartYear: () => number;
}

export const useSnapshots = create<SnapshotState>()(
  persist(
    (set, get) => ({
      snapshots: [],
      addSnapshot: (snapshot) => set((state) => {
        // Only one snapshot per day - overwrite if same date
        const existing = state.snapshots.filter(s => s.date !== snapshot.date);
        return { snapshots: [...existing, snapshot].sort((a, b) => a.date.localeCompare(b.date)) };
      }),
      getStartYear: () => {
        const { snapshots } = get();
        if (snapshots.length === 0) return new Date().getFullYear();
        return new Date(snapshots[0].date).getFullYear();
      },
    }),
    { name: 'summit-fi-snapshots' }
  )
);
