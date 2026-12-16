import { useCallback, useMemo, useState, type ReactNode } from "react";
import { MenuDraftContext, type MenuDraftEntry } from "./menu-draft-context";

export function MenuDraftProvider({ children }: { children: ReactNode }) {
  const [drafts, setDrafts] = useState<Record<string, MenuDraftEntry>>({});

  const saveDraft = useCallback((date: string, entry: MenuDraftEntry) => {
    setDrafts((current) => ({ ...current, [date]: entry }));
  }, []);

  const clearDraft = useCallback((date: string) => {
    setDrafts((current) => {
      if (!current[date]) return current;
      const next = { ...current };
      delete next[date];
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ drafts, saveDraft, clearDraft }),
    [drafts, saveDraft, clearDraft],
  );

  return <MenuDraftContext.Provider value={value}>{children}</MenuDraftContext.Provider>;
}
