import { useEffect, useRef } from 'react';
import { CommandAvailabilityContext, CommandHandlerMap } from '../utils/commandRegistry';
import {
  ESCAPE_PRIORITY,
  routeEditorKeyDown,
  useEscapeLayer,
} from '../utils/editorShortcutRouter';

export interface UseEditorShortcutRouterParams {
  isModalOpen: boolean;
  isPaletteOpen: boolean;
  isQuickAddOpen: boolean;
  activeTool: 'select' | 'marquee' | 'pan' | 'ruler';
  isFocusMode: boolean;
  selectedCount: number;
  commandHandlers: CommandHandlerMap;
  availabilityCtx: CommandAvailabilityContext;
  onClosePalette: () => void;
  onCloseQuickAdd: () => void;
  onResetToolToSelect: () => void;
  onExitFocusMode: () => void;
  onClearSelection: () => void;
  onNudge: (e: KeyboardEvent) => void;
}

/**
 * Single workspace keyboard shortcut router + prioritized Escape stack:
 * Modal (100) -> Command Palette (80) -> Popovers/QuickAdd (60) -> Active Tool != select (40) -> Focus Mode (20) -> Selection (10).
 * Works uniformly across desktop and tablets with hardware keyboards.
 */
export function useEditorShortcutRouter(params: UseEditorShortcutRouterParams): void {
  const {
    isModalOpen,
    isPaletteOpen,
    isQuickAddOpen,
    activeTool,
    isFocusMode,
    selectedCount,
    commandHandlers,
    availabilityCtx,
    onClosePalette,
    onCloseQuickAdd,
    onResetToolToSelect,
    onExitFocusMode,
    onClearSelection,
    onNudge,
  } = params;

  // Prioritized Escape stack layers
  useEscapeLayer(isPaletteOpen, ESCAPE_PRIORITY.PALETTE, onClosePalette, 'workspace-command-palette');
  useEscapeLayer(isQuickAddOpen, ESCAPE_PRIORITY.POPOVER, onCloseQuickAdd, 'workspace-quick-add');
  useEscapeLayer(
    activeTool !== 'select',
    ESCAPE_PRIORITY.ACTIVE_TOOL,
    onResetToolToSelect,
    'workspace-active-tool'
  );
  useEscapeLayer(isFocusMode, ESCAPE_PRIORITY.FOCUS_MODE, onExitFocusMode, 'workspace-focus-mode');
  useEscapeLayer(
    selectedCount > 0,
    ESCAPE_PRIORITY.SELECTION,
    onClearSelection,
    'workspace-selection'
  );

  const latestRef = useRef({
    isModalOpen,
    isPaletteOpen,
    commandHandlers,
    availabilityCtx,
    onNudge,
  });
  latestRef.current = {
    isModalOpen,
    isPaletteOpen,
    commandHandlers,
    availabilityCtx,
    onNudge,
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape is handled exclusively by the capture-phase priority stack in editorShortcutRouter.ts
      if (e.key === 'Escape') return;
      const cur = latestRef.current;
      routeEditorKeyDown(e, {
        isModalOpen: cur.isModalOpen,
        isPaletteOpen: cur.isPaletteOpen,
        commandHandlers: cur.commandHandlers,
        availabilityCtx: cur.availabilityCtx,
        onNudge: cur.onNudge,
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
