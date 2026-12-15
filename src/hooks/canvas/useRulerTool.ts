import { useState, useCallback, useEffect } from 'react';
import { Point } from '../../types';

interface UseRulerToolOptions {
  activeToolMode?: 'select' | 'marquee' | 'pan' | 'ruler';
  onToolModeChange?: (mode: 'select' | 'marquee' | 'pan' | 'ruler') => void;
  clientToMeters: (clientX: number, clientY: number) => Point;
}

export function useRulerTool({
  activeToolMode,
  onToolModeChange,
  clientToMeters,
}: UseRulerToolOptions) {
  const [internalRulerActive, setInternalRulerActive] = useState<boolean>(false);
  const isRulerActive =
    activeToolMode !== undefined ? activeToolMode === 'ruler' : internalRulerActive;

  const setIsRulerActive = useCallback(
    (next: boolean) => {
      setInternalRulerActive(next);
      onToolModeChange?.(next ? 'ruler' : 'select');
    },
    [onToolModeChange]
  );

  const [rulerPoints, setRulerPoints] = useState<{ start: Point | null; current: Point | null }>({
    start: null,
    current: null,
  });

  useEffect(() => {
    if (!isRulerActive) {
      setRulerPoints({ start: null, current: null });
    }
  }, [isRulerActive]);

  const handleRulerCanvasClick = useCallback(
    (clientX: number, clientY: number) => {
      if (!isRulerActive) return;
      const pt = clientToMeters(clientX, clientY);
      setRulerPoints((prev) =>
        !prev.start ? { start: pt, current: pt } : { ...prev, current: pt }
      );
    },
    [isRulerActive, clientToMeters]
  );

  const updateRulerHover = useCallback(
    (clientX: number, clientY: number) => {
      if (!isRulerActive || !rulerPoints.start) return;
      const pos = clientToMeters(clientX, clientY);
      setRulerPoints((prev) => ({ ...prev, current: pos }));
    },
    [isRulerActive, rulerPoints.start, clientToMeters]
  );

  const distanceMeters =
    rulerPoints.start && rulerPoints.current
      ? Math.hypot(
          rulerPoints.current.x - rulerPoints.start.x,
          rulerPoints.current.y - rulerPoints.start.y
        )
      : 0;

  return {
    isRulerActive,
    setIsRulerActive,
    rulerPoints,
    setRulerPoints,
    handleRulerCanvasClick,
    updateRulerHover,
    distanceMeters,
  };
}
