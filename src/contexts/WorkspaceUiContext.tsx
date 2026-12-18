import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { ActiveToolType } from '../components/LeftToolbar';
import type { SheetSnapPoint } from '../components/BottomSheetDrawer';
import { triggerHaptic } from '../utils/CollisionEngine';

export type UnifiedActiveTool = 'select' | 'marquee' | 'pan' | 'ruler';

export function toLeftToolbarTool(tool: UnifiedActiveTool): ActiveToolType {
  return tool === 'pan' ? 'move' : tool;
}

export function fromLeftToolbarTool(tool: ActiveToolType): UnifiedActiveTool | null {
  if (tool === 'select') return 'select';
  if (tool === 'marquee') return 'marquee';
  if (tool === 'move') return 'pan';
  if (tool === 'ruler') return 'ruler';
  return null;
}

export interface WorkspaceUiContextValue {
  // Single source of truth for active tool across LeftToolbar, StageCanvas, and Keyboard Router
  activeTool: UnifiedActiveTool;
  leftToolbarTool: ActiveToolType;
  setActiveTool: React.Dispatch<React.SetStateAction<UnifiedActiveTool>>;
  selectToolbarTool: (tool: ActiveToolType) => void;

  // Quick Add catalog popover
  isQuickAddOpen: boolean;
  setIsQuickAddOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggleQuickAdd: () => void;

  // Mobile / tablet bottom sheet drawer
  isBottomSheetOpen: boolean;
  bottomSheetTab: 'catalog' | 'inspector';
  bottomSheetSnap: SheetSnapPoint;
  setIsBottomSheetOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setBottomSheetTab: React.Dispatch<React.SetStateAction<'catalog' | 'inspector'>>;
  setBottomSheetSnap: React.Dispatch<React.SetStateAction<SheetSnapPoint>>;
  openCatalogSheet: () => void;
  openInspectorSheet: () => void;

  // Modals & Dialogs state (decoupled from ProductionProject domain state)
  isWizardOpen: boolean;
  setIsWizardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTechnicalRiderOpen: boolean;
  setIsTechnicalRiderOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isQuickShiftOpen: boolean;
  setIsQuickShiftOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isScenePassportOpen: boolean;
  setIsScenePassportOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isChangeoverScheduleOpen: boolean;
  setIsChangeoverScheduleOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isShortcutsOpen: boolean;
  setIsShortcutsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isResetConfirmOpen: boolean;
  setIsResetConfirmOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isAiGeneratorOpen: boolean;
  setIsAiGeneratorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isResizeModalOpen: boolean;
  setIsResizeModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isImportPlanOpen: boolean;
  setIsImportPlanOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  pendingDeleteIds: string[] | null;
  setPendingDeleteIds: React.Dispatch<React.SetStateAction<string[] | null>>;
  isUiKitOpen: boolean;
  setIsUiKitOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isAnyModalOpen: boolean;

  // Transient save / status toast
  saveToast: string | null;
  showSaveToast: (msg: string) => void;
  clearSaveToast: () => void;
}

const WorkspaceUiContext = createContext<WorkspaceUiContextValue | null>(null);

export function WorkspaceUiProvider({ children }: { children: React.ReactNode }) {
  const [activeTool, setActiveTool] = useState<UnifiedActiveTool>('select');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState<boolean>(false);

  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState<boolean>(false);
  const [bottomSheetTab, setBottomSheetTab] = useState<'catalog' | 'inspector'>('catalog');
  const [bottomSheetSnap, setBottomSheetSnap] = useState<SheetSnapPoint>('medium');

  const [isWizardOpen, setIsWizardOpen] = useState<boolean>(false);
  const [isTechnicalRiderOpen, setIsTechnicalRiderOpen] = useState<boolean>(false);
  const [isQuickShiftOpen, setIsQuickShiftOpen] = useState<boolean>(false);
  const [isScenePassportOpen, setIsScenePassportOpen] = useState<boolean>(false);
  const [isChangeoverScheduleOpen, setIsChangeoverScheduleOpen] = useState<boolean>(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false);
  const [isAiGeneratorOpen, setIsAiGeneratorOpen] = useState<boolean>(false);
  const [isResizeModalOpen, setIsResizeModalOpen] = useState<boolean>(false);
  const [isImportPlanOpen, setIsImportPlanOpen] = useState<boolean>(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[] | null>(null);

  const [isUiKitOpen, setIsUiKitOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('uikit') === '1';
  });

  const [saveToast, setSaveToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showSaveToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setSaveToast(msg);
    toastTimerRef.current = setTimeout(() => {
      setSaveToast((prev) => (prev === msg ? null : prev));
    }, 2000);
  }, []);

  const clearSaveToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setSaveToast(null);
  }, []);

  const selectToolbarTool = useCallback((tool: ActiveToolType) => {
    if (tool === 'add') {
      setIsQuickAddOpen((v) => !v);
      return;
    }
    if (tool === 'ruler') {
      setActiveTool((prev) => (prev === 'ruler' ? 'select' : 'ruler'));
      setIsQuickAddOpen(false);
      return;
    }
    const mapped = fromLeftToolbarTool(tool);
    if (mapped) {
      setActiveTool(mapped);
      setIsQuickAddOpen(false);
    }
  }, []);

  const toggleQuickAdd = useCallback(() => {
    setIsQuickAddOpen((v) => !v);
  }, []);

  const openCatalogSheet = useCallback(() => {
    setBottomSheetTab('catalog');
    setBottomSheetSnap('medium');
    setIsBottomSheetOpen(true);
    triggerHaptic(10);
  }, []);

  const openInspectorSheet = useCallback(() => {
    setBottomSheetTab('inspector');
    setBottomSheetSnap('medium');
    setIsBottomSheetOpen(true);
    triggerHaptic(10);
  }, []);

  const isAnyModalOpen =
    isWizardOpen ||
    isTechnicalRiderOpen ||
    isQuickShiftOpen ||
    isScenePassportOpen ||
    isChangeoverScheduleOpen ||
    isShortcutsOpen ||
    isResetConfirmOpen ||
    isAiGeneratorOpen ||
    isResizeModalOpen ||
    isImportPlanOpen ||
    Boolean(pendingDeleteIds);

  const leftToolbarTool = useMemo(() => toLeftToolbarTool(activeTool), [activeTool]);

  const value = useMemo<WorkspaceUiContextValue>(
    () => ({
      activeTool,
      leftToolbarTool,
      setActiveTool,
      selectToolbarTool,
      isQuickAddOpen,
      setIsQuickAddOpen,
      toggleQuickAdd,
      isBottomSheetOpen,
      bottomSheetTab,
      bottomSheetSnap,
      setIsBottomSheetOpen,
      setBottomSheetTab,
      setBottomSheetSnap,
      openCatalogSheet,
      openInspectorSheet,
      isWizardOpen,
      setIsWizardOpen,
      isTechnicalRiderOpen,
      setIsTechnicalRiderOpen,
      isQuickShiftOpen,
      setIsQuickShiftOpen,
      isScenePassportOpen,
      setIsScenePassportOpen,
      isChangeoverScheduleOpen,
      setIsChangeoverScheduleOpen,
      isShortcutsOpen,
      setIsShortcutsOpen,
      isResetConfirmOpen,
      setIsResetConfirmOpen,
      isAiGeneratorOpen,
      setIsAiGeneratorOpen,
      isResizeModalOpen,
      setIsResizeModalOpen,
      isImportPlanOpen,
      setIsImportPlanOpen,
      isCommandPaletteOpen,
      setIsCommandPaletteOpen,
      pendingDeleteIds,
      setPendingDeleteIds,
      isUiKitOpen,
      setIsUiKitOpen,
      isAnyModalOpen,
      saveToast,
      showSaveToast,
      clearSaveToast,
    }),
    [
      activeTool,
      leftToolbarTool,
      selectToolbarTool,
      isQuickAddOpen,
      toggleQuickAdd,
      isBottomSheetOpen,
      bottomSheetTab,
      bottomSheetSnap,
      openCatalogSheet,
      openInspectorSheet,
      isWizardOpen,
      isTechnicalRiderOpen,
      isQuickShiftOpen,
      isScenePassportOpen,
      isChangeoverScheduleOpen,
      isShortcutsOpen,
      isResetConfirmOpen,
      isAiGeneratorOpen,
      isResizeModalOpen,
      isImportPlanOpen,
      isCommandPaletteOpen,
      pendingDeleteIds,
      isUiKitOpen,
      isAnyModalOpen,
      saveToast,
      showSaveToast,
      clearSaveToast,
    ]
  );

  return <WorkspaceUiContext.Provider value={value}>{children}</WorkspaceUiContext.Provider>;
}

export function useWorkspaceUi(): WorkspaceUiContextValue {
  const ctx = useContext(WorkspaceUiContext);
  if (!ctx) {
    throw new Error('useWorkspaceUi must be used inside WorkspaceUiProvider');
  }
  return ctx;
}
