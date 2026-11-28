import { create } from 'zustand';

interface SearchDialogState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

/** Open state of the single place-search dialog, so any button can open it. */
export const useSearchDialog = create<SearchDialogState>()((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));
