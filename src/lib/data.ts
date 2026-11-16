/**
 * Typed read helpers over Firestore, and the two hooks every page uses.
 * Reads are one-shot (no realtime listeners). Writes go through callAction.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection, doc, getCountFromServer, getDoc, getDocs, limit, query, startAfter,
  type DocumentData, type QueryConstraint, type QueryDocumentSnapshot,
} from 'firebase/firestore';
import type { ActionInput, ActionName, ActionOutput } from '@shared/actions';
import { useToast } from '@/ui/toast-context';
import { callAction } from './api';
import { db } from './firebase';

export type Cursor = QueryDocumentSnapshot<DocumentData>;
export interface Page<T> {
  items: T[];
  /** Pass back as `cursor` for the next page; null on the last page. */
  nextCursor: Cursor | null;
}

/** Documents are stored in the shapes of shared/models.ts; this is the one place they are typed. */
export async function getDocById<T>(collectionName: string, id: string): Promise<T | null> {
  const snapshot = await getDoc(doc(db, collectionName, id));
  return snapshot.exists() ? (snapshot.data() as T) : null;
}

export async function listDocs<T>(
  collectionName: string,
  constraints: QueryConstraint[] = [],
  { pageSize = 25, cursor = null }: { pageSize?: number; cursor?: Cursor | null } = {},
): Promise<Page<T>> {
  const paging = cursor ? [startAfter(cursor), limit(pageSize + 1)] : [limit(pageSize + 1)];
  const snapshot = await getDocs(query(collection(db, collectionName), ...constraints, ...paging));
  const docs = snapshot.docs.slice(0, pageSize);
  return {
    items: docs.map((d) => d.data() as T),
    nextCursor: snapshot.docs.length > pageSize ? docs[docs.length - 1] : null,
  };
}

export async function countDocs(collectionName: string, constraints: QueryConstraint[] = []): Promise<number> {
  const snapshot = await getCountFromServer(query(collection(db, collectionName), ...constraints));
  return snapshot.data().count;
}

export interface AsyncState<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
  reload: () => void;
}

const toError = (value: unknown) => (value instanceof Error ? value : new Error('Something went wrong.'));

/**
 * Runs `fn` when `key` changes (and on reload). A null key means "not ready":
 * nothing runs and loading is false. Put everything the query depends on in the key.
 */
export function useAsync<T>(key: string | null, fn: () => Promise<T>): AsyncState<T> {
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<{ key: string; tick: number; data: T | undefined; error: Error | null } | null>(null);

  useEffect(() => {
    if (key === null) return;
    let live = true;
    fnRef.current().then(
      (data) => live && setResult({ key, tick, data, error: null }),
      (error: unknown) => live && setResult({ key, tick, data: undefined, error: toError(error) }),
    );
    return () => {
      live = false;
    };
  }, [key, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  // A result for another key is ignored; on reload the previous data stays visible while loading.
  const current = result && result.key === key ? result : null;
  return { data: current?.data, error: current?.error ?? null, loading: key !== null && current?.tick !== tick, reload };
}

export interface ActionState<N extends ActionName> {
  /** Never throws: on failure it shows an error toast and resolves null. */
  run: (input: ActionInput<N>) => Promise<ActionOutput<N> | null>;
  /** Throws ApiError and shows no toast: for ConfirmDialog and forms that show the error inline. */
  call: (input: ActionInput<N>) => Promise<ActionOutput<N>>;
  pending: boolean;
}

export function useAction<N extends ActionName>(action: N, options: { successMessage?: string } = {}): ActionState<N> {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const { successMessage } = options;

  const call = useCallback(
    async (input: ActionInput<N>) => {
      setPending(true);
      try {
        const data = await callAction(action, input);
        if (successMessage) toast.success(successMessage);
        return data;
      } finally {
        setPending(false);
      }
    },
    [action, successMessage, toast],
  );

  const run = useCallback(
    (input: ActionInput<N>) =>
      call(input).catch((error: unknown) => {
        toast.error(toError(error).message);
        return null;
      }),
    [call, toast],
  );

  return { run, call, pending };
}
