import { createContext, useContext } from "react";

export interface MenuFormState {
  items: string[];
  totalProduced: string;
  calories: string;
  protein: string;
  carbohydrates: string;
  fat: string;
  fiber: string;
  safeUntil: string;
}

export interface MenuDraftEntry {
  form: MenuFormState;
  file: File | null;
}

export interface MenuDraftContextValue {
  drafts: Record<string, MenuDraftEntry | undefined>;
  saveDraft: (date: string, entry: MenuDraftEntry) => void;
  clearDraft: (date: string) => void;
}

export const MenuDraftContext = createContext<MenuDraftContextValue | null>(null);

export function useMenuDraft() {
  const context = useContext(MenuDraftContext);
  if (!context) throw new Error("useMenuDraft must be used inside MenuDraftProvider");
  return context;
}
