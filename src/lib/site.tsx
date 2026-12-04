import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import type { Collection, SiteConfig } from './types';

interface SiteState { config: SiteConfig | null; collections: Collection[] | null; error: string | null; reload: () => void }
const SiteCtx = createContext<SiteState>({ config: null, collections: null, error: null, reload: () => {} });

export function SiteProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [collections, setCollections] = useState<Collection[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const ac = new AbortController();
    Promise.all([api<SiteConfig>('/api/config', { signal: ac.signal }), api<{ collections: Collection[] }>('/api/collections', { signal: ac.signal })])
      .then(([c, cols]) => { setConfig(c); setCollections(cols.collections); setError(null); })
      .catch(e => { if (e?.name !== 'AbortError') setError(e.message); });
    return () => ac.abort();
  }, [n]);
  return <SiteCtx.Provider value={{ config, collections, error, reload: () => setN(x => x + 1) }}>{children}</SiteCtx.Provider>;
}
export const useSite = () => useContext(SiteCtx);
/** This month's envelope colour (set per collection in Admin). Neutral paper while loading. */
export function useFeaturedColour() {
  return useFeatured()?.colourHex ?? '#E8DFD6';
}

export function useFeatured() {
  const { config, collections } = useSite();
  if (!config || !collections) return null;
  return collections.find(c => c.number === config.featuredCollection) ?? collections[0] ?? null;
}

const BASE_TITLE = 'Deen Corner Mail';
export function useMeta(title: string, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${BASE_TITLE}` : 'Deen Corner Mail | Monthly Islamic Happy Mail for Sisters in Abuja';
    if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  }, [title, description]);
}
