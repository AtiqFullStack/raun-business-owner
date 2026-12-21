import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  extractFieldErrors,
  extractLoyaltyError,
  type FormFields,
} from '../services/loyaltyService';
import { withLoyaltySession } from '../services/loyaltySession';
import { useToast } from '../store/useToast';

/**
 * Loads one page's data, and again whenever the page comes back on screen.
 * It always ends with data or an error, never in endless loading. `key` names what is
 * being shown: when it changes (a tab, a date range) the old data is dropped first.
 */
export function useLoyaltyData<T>(load: () => Promise<T>, key = '') {
  const [state, setState] = useState<{ key: string; data: T } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadRef = useRef(load);
  loadRef.current = load;
  const keyRef = useRef(key);
  keyRef.current = key;
  const request = useRef(0);

  const run = useCallback(async () => {
    // Only the newest request may update the page.
    const id = ++request.current;
    const forKey = keyRef.current;
    try {
      const data = await withLoyaltySession(() => loadRef.current());
      if (id !== request.current) return;
      setState({ key: forKey, data });
      setError(null);
    } catch (err) {
      if (id === request.current) setError(extractLoyaltyError(err));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setError(null);
      run();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [run, key]),
  );
  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await run();
    setRefreshing(false);
  }, [run]);
  const setData = useCallback((data: T) => {
    request.current += 1; // a slower read must not undo what was just saved
    setState({ key: keyRef.current, data });
    setError(null);
  }, []);

  return {
    data: state?.key === key ? state.data : null,
    error,
    refreshing,
    refresh,
    reload: run,
    setData,
  };
}

/** One write at a time: a double tap must not add two staff members or pay twice. */
export function useLoyaltyAction() {
  const showToast = useToast(s => s.showToast);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async <R extends { message?: string | null }>(
      call: () => Promise<R>,
      onFail?: (fields: FormFields, err: unknown) => void,
    ): Promise<R | null> => {
      if (busyRef.current) return null;
      busyRef.current = true;
      setBusy(true);
      try {
        const result = await withLoyaltySession(call);
        if (result.message) showToast(result.message, 'success');
        return result;
      } catch (err) {
        onFail?.(extractFieldErrors(err), err);
        showToast(extractLoyaltyError(err), 'error');
        return null;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [showToast],
  );
  return { busy, run };
}
