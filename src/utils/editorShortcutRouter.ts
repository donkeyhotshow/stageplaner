import { useEffect, useRef } from 'react';
import {
  CommandAvailabilityContext,
  CommandHandlerMap,
  CommandId,
  executeRegisteredCommand,
  matchKeyboardCommand,
} from './commandRegistry';

export const ESCAPE_PRIORITY = {
  SELECTION: 10,
  FOCUS_MODE: 20,
  ACTIVE_TOOL: 40,
  POPOVER: 60,
  PALETTE: 80,
  MODAL: 100,
} as const;

export interface EscapeLayerEntry {
  id: string;
  priority: number;
  order: number;
  onDismiss: () => void;
}

let nextLayerOrder = 1;
const escapeLayers = new Map<string, EscapeLayerEntry>();
let activeEscapeListenerAttached = false;

export function getTopEscapeLayer(): EscapeLayerEntry | null {
  let best: EscapeLayerEntry | null = null;
  for (const entry of escapeLayers.values()) {
    if (
      !best ||
      entry.priority > best.priority ||
      (entry.priority === best.priority && entry.order > best.order)
    ) {
      best = entry;
    }
  }
  return best;
}

export function dispatchTopEscapeLayer(): boolean {
  const top = getTopEscapeLayer();
  if (!top) return false;
  top.onDismiss();
  return true;
}

function handleGlobalEscapeKeyDown(e: KeyboardEvent) {
  if (e.key !== 'Escape') return;
  if (escapeLayers.size === 0) return;
  const handled = dispatchTopEscapeLayer();
  if (handled) {
    e.preventDefault();
    e.stopPropagation();
  }
}

function ensureEscapeListener() {
  if (typeof window === 'undefined') return;
  if (escapeLayers.size > 0 && !activeEscapeListenerAttached) {
    window.addEventListener('keydown', handleGlobalEscapeKeyDown, true);
    activeEscapeListenerAttached = true;
  } else if (escapeLayers.size === 0 && activeEscapeListenerAttached) {
    window.removeEventListener('keydown', handleGlobalEscapeKeyDown, true);
    activeEscapeListenerAttached = false;
  }
}

export function registerEscapeLayer(
  id: string,
  priority: number,
  onDismiss: () => void
): () => void {
  escapeLayers.set(id, {
    id,
    priority,
    order: nextLayerOrder++,
    onDismiss,
  });
  ensureEscapeListener();

  return () => {
    escapeLayers.delete(id);
    ensureEscapeListener();
  };
}

export function clearEscapeLayersForTest(): void {
  escapeLayers.clear();
  ensureEscapeListener();
}

export function useEscapeLayer(
  active: boolean,
  priority: number,
  onDismiss: () => void,
  layerId?: string
): void {
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  const fallbackIdRef = useRef(`esc-layer-${Math.random().toString(36).slice(2, 10)}`);
  const stableId = layerId || fallbackIdRef.current;

  useEffect(() => {
    if (!active) return;
    return registerEscapeLayer(stableId, priority, () => dismissRef.current());
  }, [active, priority, stableId]);
}

export interface ShortcutKeyboardRoutingOptions {
  isModalOpen: boolean;
  isPaletteOpen: boolean;
  commandHandlers: CommandHandlerMap;
  availabilityCtx: CommandAvailabilityContext;
  onNudge?: (e: KeyboardEvent) => void;
}

/**
 * Pure keyboard shortcut dispatcher shared by Desktop and Tablet (physical keyboards).
 * Escape is routed exclusively through the priority Escape stack.
 */
export function routeEditorKeyDown(
  e: KeyboardEvent,
  options: ShortcutKeyboardRoutingOptions
): CommandId | 'nudge' | 'escape' | null {
  const cmd = matchKeyboardCommand(e, {
    isModalOpen: options.isModalOpen,
    isPaletteOpen: options.isPaletteOpen,
  });
  if (!cmd) return null;

  if (cmd === 'edit.escape') {
    // Handled by capture-phase priority stack when layers are registered;
    // dispatch here only as safety fallback if called directly in unit tests.
    if (dispatchTopEscapeLayer()) {
      e.preventDefault();
    }
    return 'escape';
  }

  if (cmd === 'nudge') {
    if (options.onNudge) {
      options.onNudge(e);
    }
    return 'nudge';
  }

  e.preventDefault();
  executeRegisteredCommand(cmd, options.commandHandlers, options.availabilityCtx);
  return cmd;
}
