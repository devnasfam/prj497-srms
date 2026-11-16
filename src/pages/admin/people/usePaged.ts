import { useEffect, useRef, useState } from 'react';
import type { QueryConstraint } from 'firebase/firestore';
import { listDocs, type Cursor } from '@/lib/data';

interface State<T> {
  id: string;
  items: T[];
  cursor: Cursor | null;
  error: Error | null;
}
const toError = (value: unknown) => (value instanceof Error ? value : new Error('Something went wrong.'));

/** A list that grows with "Load more". Put everything the query depends on in `key`. */
export function usePaged<T>(key: string, collectionName: string, constraints: () => QueryConstraint[], pageSize = 50) {
  const build = useRef(constraints);
  useEffect(() => {
    build.current = constraints;
  });
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<State<T>>({ id: '', items: [], cursor: null, error: null });
  const [moreBusy, setMoreBusy] = useState(false);
  const id = `${collectionName}:${key}#${tick}`;

  useEffect(() => {
    let live = true;
    listDocs<T>(collectionName, build.current(), { pageSize }).then(
      (page) => live && setState({ id, items: page.items, cursor: page.nextCursor, error: null }),
      (error: unknown) => live && setState({ id, items: [], cursor: null, error: toError(error) }),
    );
    return () => {
      live = false;
    };
  }, [id, collectionName, pageSize]);

  const ready = state.id === id;
  const loadMore = async () => {
    if (!ready || !state.cursor) return;
    setMoreBusy(true);
    try {
      const page = await listDocs<T>(collectionName, build.current(), { pageSize, cursor: state.cursor });
      setState((s) => (s.id === id ? { ...s, items: [...s.items, ...page.items], cursor: page.nextCursor } : s));
    } catch (error) {
      setState((s) => ({ ...s, error: toError(error) }));
    } finally {
      setMoreBusy(false);
    }
  };

  return {
    items: ready ? state.items : undefined,
    hasMore: ready && state.cursor !== null,
    loading: !ready,
    error: ready ? state.error : null,
    moreBusy,
    loadMore: () => void loadMore(),
    reload: () => setTick((n) => n + 1),
  };
}
