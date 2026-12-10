import { create } from 'zustand';

export type DialogName = 'search' | 'validation' | 'logical' | 'importSql' | 'sql';

type UiState = {
  dialog: DialogName | null;
  open: (dialog: DialogName) => void;
  close: () => void;
  toggle: (dialog: DialogName) => void;
};

export const useUi = create<UiState>((set) => ({
  dialog: null,
  open: (dialog) => set({ dialog }),
  close: () => set({ dialog: null }),
  toggle: (dialog) => set((state) => ({ dialog: state.dialog === dialog ? null : dialog })),
}));
