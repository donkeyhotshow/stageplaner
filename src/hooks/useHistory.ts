import { useState, useCallback, useRef } from 'react';

export interface UseHistoryOptions {
  maxHistory?: number;
}

export interface UseHistoryReturn<T> {
  /** The current present state */
  state: T;
  /** Set state directly. If commit is true, pushes to past; if false, updates present only */
  set: (newVal: T | ((prev: T) => T), commit?: boolean) => void;
  /** Explicitly push a new state onto history (clearing redo future) */
  push: (newVal: T) => void;
  /** Start a continuous user action (e.g. mouse drag, rotation gesture) */
  beginAction: () => void;
  /** Commit a continuous user action if state changed since beginAction */
  commitAction: (finalVal?: T) => boolean;
  /** Cancel any pending action snapshot without committing */
  cancelAction: () => void;
  /** Undo the last action (returns restored state or null) */
  undo: () => T | null;
  /** Redo the previously undone action (returns restored state or null) */
  redo: () => T | null;
  /** Whether an undo action is available */
  canUndo: boolean;
  /** Whether a redo action is available */
  canRedo: boolean;
  /** Reset history with a new present state and clear past/future stacks */
  reset: (newInitial: T, clearAllContexts?: boolean) => void;
  /** Switch between named history contexts (e.g. scenes) while preserving each context's undo/redo stacks */
  switchContext: (contextKey: string, initialVal: T) => void;
  /** Number of past actions available to undo (0 to maxHistory) */
  pastCount: number;
  /** Number of future actions available to redo */
  futureCount: number;
}

function cloneValue<T>(val: T): T {
  if (val === undefined || val === null) return val;
  return JSON.parse(JSON.stringify(val));
}

/**
 * Custom hook providing an Undo/Redo history stack with a fixed capacity (default 10).
 * Specifically optimized for smooth direct manipulation (canvas drag/rotate)
 * and discrete actions (add, delete, duplicate, property changes).
 */
export function useHistory<T>(
  initialState: T,
  options: UseHistoryOptions = { maxHistory: 10 }
): UseHistoryReturn<T> {
  const maxHistory = options.maxHistory ?? 10;

  const [state, setState] = useState<T>(() => cloneValue(initialState));
  const [past, setPast] = useState<T[]>([]);
  const [future, setFuture] = useState<T[]>([]);

  // Keep references to latest values to avoid stale closures in event listeners
  const stateRef = useRef<T>(state);
  stateRef.current = state;

  const pastRef = useRef<T[]>(past);
  pastRef.current = past;

  const futureRef = useRef<T[]>(future);
  futureRef.current = future;

  // Snapshot taken before a continuous interaction (e.g. drag start)
  const actionSnapshotRef = useRef<T | null>(null);

  // Per-context (scene) preserved stacks so switching scenes never wipes Undo/Redo
  const activeContextKeyRef = useRef<string | null>(null);
  const contextStacksRef = useRef<
    Map<string, { past: T[]; present: T; future: T[] }>
  >(new Map());

  /**
   * Push a new state into history, archiving current state to past (capped at maxHistory)
   */
  const push = useCallback(
    (newVal: T) => {
      const clonedCurrent = cloneValue(stateRef.current);
      const clonedNew = cloneValue(newVal);

      // Check if there is an actual difference to avoid phantom history steps
      if (JSON.stringify(clonedCurrent) === JSON.stringify(clonedNew)) {
        return;
      }

      const nextPast = [...pastRef.current, clonedCurrent];
      const trimmedPast = nextPast.length > maxHistory ? nextPast.slice(nextPast.length - maxHistory) : nextPast;

      pastRef.current = trimmedPast;
      stateRef.current = clonedNew;
      futureRef.current = [];

      setPast(trimmedPast);
      setState(clonedNew);
      setFuture([]); // Clear redo stack on new branch of changes
    },
    [maxHistory]
  );

  /**
   * Set present state with optional history commitment
   */
  const set = useCallback(
    (newVal: T | ((prev: T) => T), commit = false) => {
      const resolved = typeof newVal === 'function' ? (newVal as (prev: T) => T)(stateRef.current) : newVal;

      if (commit) {
        push(resolved);
      } else {
        stateRef.current = resolved;
        setState(resolved);
      }
    },
    [push]
  );

  /**
   * Begin a continuous action: snapshots present state before dragging/rotating begins
   */
  const beginAction = useCallback(() => {
    actionSnapshotRef.current = cloneValue(stateRef.current);
  }, []);

  /**
   * Commit a continuous action when drag/rotation completes.
   * If state changed from snapshot, archives snapshot to past (up to maxHistory).
   */
  const commitAction = useCallback(
    (finalVal?: T): boolean => {
      const snapshot = actionSnapshotRef.current;
      actionSnapshotRef.current = null;

      const currentVal = finalVal !== undefined ? finalVal : stateRef.current;

      if (!snapshot) {
        // If no snapshot was taken, push as standard change
        push(currentVal);
        return true;
      }

      const snapshotJson = JSON.stringify(snapshot);
      const currentJson = JSON.stringify(currentVal);

      // If user merely clicked without moving, do not create a history step
      if (snapshotJson === currentJson) {
        return false;
      }

      const nextPast = [...pastRef.current, snapshot];
      const trimmedPast = nextPast.length > maxHistory ? nextPast.slice(nextPast.length - maxHistory) : nextPast;
      const clonedFinal = cloneValue(currentVal);

      pastRef.current = trimmedPast;
      stateRef.current = clonedFinal;
      futureRef.current = [];

      setPast(trimmedPast);
      setState(clonedFinal);
      setFuture([]);
      return true;
    },
    [maxHistory, push]
  );

  /**
   * Cancel an action snapshot without committing
   */
  const cancelAction = useCallback(() => {
    actionSnapshotRef.current = null;
  }, []);

  /**
   * Undo: pops previous state from past, moves present to future
   */
  const undo = useCallback((): T | null => {
    actionSnapshotRef.current = null;
    const currentPast = pastRef.current;
    if (currentPast.length === 0) return null;

    const previousState = currentPast[currentPast.length - 1];
    const newPast = currentPast.slice(0, currentPast.length - 1);
    const currentPresent = cloneValue(stateRef.current);
    const newFuture = [currentPresent, ...futureRef.current.slice(0, maxHistory - 1)];

    pastRef.current = newPast;
    futureRef.current = newFuture;
    stateRef.current = cloneValue(previousState);

    setPast(newPast);
    setFuture(newFuture);
    setState(stateRef.current);

    return cloneValue(previousState);
  }, [maxHistory]);

  /**
   * Redo: shifts next state from future, moves present to past
   */
  const redo = useCallback((): T | null => {
    actionSnapshotRef.current = null;
    const currentFuture = futureRef.current;
    if (currentFuture.length === 0) return null;

    const nextState = currentFuture[0];
    const newFuture = currentFuture.slice(1);
    const currentPresent = cloneValue(stateRef.current);

    const nextPast = [...pastRef.current, currentPresent];
    const trimmedPast = nextPast.length > maxHistory ? nextPast.slice(nextPast.length - maxHistory) : nextPast;

    pastRef.current = trimmedPast;
    futureRef.current = newFuture;
    stateRef.current = cloneValue(nextState);

    setPast(trimmedPast);
    setFuture(newFuture);
    setState(stateRef.current);

    return cloneValue(nextState);
  }, [maxHistory]);

  /**
   * Reset the history stack (optionally clearing all stored per-scene contexts)
   */
  const reset = useCallback((newInitial: T, clearAllContexts = true) => {
    actionSnapshotRef.current = null;
    if (clearAllContexts) {
      contextStacksRef.current.clear();
      activeContextKeyRef.current = null;
    }
    const cloned = cloneValue(newInitial);
    stateRef.current = cloned;
    pastRef.current = [];
    futureRef.current = [];
    setState(cloned);
    setPast([]);
    setFuture([]);
  }, []);

  /**
   * Switch to another history context (e.g. scene ID), saving the outgoing context's
   * undo/redo stacks and restoring the incoming context's stacks if already visited.
   */
  const switchContext = useCallback((contextKey: string, initialVal: T) => {
    actionSnapshotRef.current = null;

    const prevKey = activeContextKeyRef.current;
    if (prevKey && prevKey !== contextKey) {
      contextStacksRef.current.set(prevKey, {
        past: cloneValue(pastRef.current),
        present: cloneValue(stateRef.current),
        future: cloneValue(futureRef.current),
      });
    }

    activeContextKeyRef.current = contextKey;
    const saved = contextStacksRef.current.get(contextKey);
    const clonedInitial = cloneValue(initialVal);

    if (saved) {
      const nextPast = cloneValue(saved.past);
      const nextFuture = cloneValue(saved.future);
      // If underlying master layer changed externally while away, sync present while preserving history
      const nextPresent =
        JSON.stringify(saved.present) === JSON.stringify(clonedInitial)
          ? cloneValue(saved.present)
          : clonedInitial;

      pastRef.current = nextPast;
      futureRef.current = nextFuture;
      stateRef.current = nextPresent;

      setPast(nextPast);
      setFuture(nextFuture);
      setState(nextPresent);
    } else {
      pastRef.current = [];
      futureRef.current = [];
      stateRef.current = clonedInitial;

      setPast([]);
      setFuture([]);
      setState(clonedInitial);
    }
  }, []);

  return {
    state,
    set,
    push,
    beginAction,
    commitAction,
    cancelAction,
    undo,
    redo,
    canUndo: past.length > 0 || pastRef.current.length > 0,
    canRedo: future.length > 0 || futureRef.current.length > 0,
    reset,
    switchContext,
    pastCount: past.length,
    futureCount: future.length,
  };
}
