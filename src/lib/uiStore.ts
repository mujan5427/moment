import { create } from "zustand";
import type { IsoDate } from "./calendar";

// Lightweight UI-only store. Server state stays in React Query.
interface UiState {
  selectedDate: IsoDate | null;
  openDate: (date: IsoDate) => void;
  closeDate: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  selectedDate: null,
  openDate: (date) => set({ selectedDate: date }),
  closeDate: () => set({ selectedDate: null }),
}));
