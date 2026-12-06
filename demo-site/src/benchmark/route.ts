import { useCallback, useEffect, useState } from 'react';

export type BenchTab = 'overview' | 'findings' | 'questions' | 'papers' | 'logs' | 'method';

export const TABS: { id: BenchTab; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: '◎' },
  { id: 'findings', label: 'Findings', icon: '★' },
  { id: 'questions', label: 'Questions', icon: '?' },
  { id: 'papers', label: 'Papers & Answers', icon: '▤' },
  { id: 'logs', label: 'LLM Logs', icon: '›_' },
  { id: 'method', label: 'Methodology', icon: '∑' },
];

export interface BenchRoute {
  tab: BenchTab;
  params: Record<string, string>;
}

export function parseBenchHash(hash: string): BenchRoute | null {
  const m = hash.match(/^#benchmark(?:\/([a-z]+))?(?:\?(.*))?$/);
  if (!m) return null;
  const tab = (TABS.some((t) => t.id === m[1]) ? m[1] : 'overview') as BenchTab;
  const params = Object.fromEntries(new URLSearchParams(m[2] ?? ''));
  return { tab, params };
}

export function benchHref(tab: BenchTab, params: Record<string, string | undefined> = {}) {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v)) as Record<string, string>;
  const qs = new URLSearchParams(clean).toString();
  return `#benchmark${tab === 'overview' && !qs ? '' : `/${tab}`}${qs ? `?${qs}` : ''}`;
}

export function useBenchRoute() {
  const [route, setRoute] = useState<BenchRoute>(
    () => parseBenchHash(window.location.hash) ?? { tab: 'overview', params: {} },
  );

  useEffect(() => {
    const onHash = () => {
      const r = parseBenchHash(window.location.hash);
      if (r) setRoute(r);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((tab: BenchTab, params: Record<string, string | undefined> = {}, replace = false) => {
    const href = benchHref(tab, params);
    if (replace) {
      history.replaceState(null, '', href);
      setRoute(parseBenchHash(href)!);
    } else {
      window.location.hash = href;
    }
  }, []);

  return { route, navigate };
}
