'use client';

import { useEffect, useState } from 'react';

import type { Arrival, LatLng, PublicPosition, PublicRouteDetail } from '@/lib/api-contract/public';

import { publicApi } from './client';

// Matches the API's five-second cache on positions; polling faster only re-reads the cache.
const POSITIONS_INTERVAL_MS = 5000;

export type Load<T> = { status: 'loading' } | { status: 'ok'; data: T } | { status: 'error' };

/** Live truck positions, polled while the tab is visible. */
export function usePositions(): Load<PublicPosition[]> {
  const [state, setState] = useState<Load<PublicPosition[]>>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let polling = false;

    async function poll() {
      // A tab shown again mid-request must not start a second polling loop.
      if (polling) {
        return;
      }
      polling = true;
      clearTimeout(timer);
      if (document.visibilityState === 'visible') {
        try {
          setState({ status: 'ok', data: await publicApi.positions(controller.signal) });
        } catch {
          if (controller.signal.aborted) {
            return;
          }
          // Keep the last trucks on screen through one failed poll.
          setState((previous) => (previous.status === 'ok' ? previous : { status: 'error' }));
        }
      }
      polling = false;
      timer = setTimeout(poll, POSITIONS_INTERVAL_MS);
    }

    poll();
    document.addEventListener('visibilitychange', poll);
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, []);

  return state;
}

/** The current time, refreshed on an interval, so relative times stay true without a reload. */
export function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}

interface Keyed<K, T> {
  key: K;
  load: Load<T>;
}

/** Loads `key` whenever it changes; a result for an older key never shows. */
function useLoad<K, T>(key: K | null, load: (key: K, signal: AbortSignal) => Promise<T>): Load<T> | null {
  const [result, setResult] = useState<Keyed<K, T> | null>(null);

  useEffect(() => {
    if (key === null) {
      return;
    }
    const controller = new AbortController();
    load(key, controller.signal).then(
      (data) => setResult({ key, load: { status: 'ok', data } }),
      () => {
        if (!controller.signal.aborted) {
          setResult({ key, load: { status: 'error' } });
        }
      },
    );
    return () => controller.abort();
  }, [key, load]);

  if (key === null) {
    return null;
  }
  return result?.key === key ? result.load : { status: 'loading' };
}

export function useRouteDetail(routeId: string | null): Load<PublicRouteDetail> | null {
  return useLoad(routeId, publicApi.route);
}

/** `point` must keep its identity between renders, as a value held in state does. */
export function useArrivals(point: LatLng | null): Load<Arrival[]> | null {
  return useLoad(point, publicApi.arrivals);
}
