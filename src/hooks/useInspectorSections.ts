import { useState, useCallback } from 'react';

export type InspectorSectionId =
  | 'lighting'
  | 'physics'
  | 'appearance'
  | 'layersAndTags'
  | 'advanced'
  | 'multiTransform'
  | 'multiTags'
  | 'multiAppearance'
  | 'multiLayers'
  | 'sceneTiming'
  | 'sceneNotes'
  | 'sceneTags';

const STORAGE_KEY = 'stagecraft_inspector_sections_v1';

const DEFAULT_SECTION_STATE: Record<InspectorSectionId, boolean> = {
  lighting: true,
  physics: false,
  appearance: false,
  layersAndTags: false,
  advanced: false,
  multiTransform: true,
  multiTags: false,
  multiAppearance: false,
  multiLayers: false,
  sceneTiming: true,
  sceneNotes: true,
  sceneTags: false,
};

function readPersistedSections(): Record<InspectorSectionId, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SECTION_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SECTION_STATE };
    return { ...DEFAULT_SECTION_STATE, ...parsed };
  } catch {
    return { ...DEFAULT_SECTION_STATE };
  }
}

/**
 * Persists accordion expand/collapse states in localStorage independently from
 * project/scene data so UI disclosure preferences never dirty Undo/Redo or project saves.
 */
export function useInspectorSections() {
  const [openSections, setOpenSections] = useState<Record<InspectorSectionId, boolean>>(
    readPersistedSections
  );

  const toggleSection = useCallback((id: InspectorSectionId) => {
    setOpenSections((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const setSectionOpen = useCallback((id: InspectorSectionId, open: boolean) => {
    setOpenSections((prev) => {
      if (prev[id] === open) return prev;
      const next = { ...prev, [id]: open };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return {
    openSections,
    toggleSection,
    setSectionOpen,
  };
}
