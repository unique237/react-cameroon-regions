import { createContext, useContext, type ReactNode } from 'react';
import type { Lang } from 'cameroon-regions';

const LangContext = createContext<Lang>('en');

export interface CameroonRegionsProviderProps {
  /** Default language for every component and hook below. */
  lang: Lang;
  children?: ReactNode;
}

/** Sets the default language (EN/FR) for all components and hooks inside it. */
export function CameroonRegionsProvider({ lang, children }: CameroonRegionsProviderProps) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

/** The language from the nearest provider, or `override` when given. */
export function useLang(override?: Lang): Lang {
  const ctx = useContext(LangContext);
  return override ?? ctx;
}
