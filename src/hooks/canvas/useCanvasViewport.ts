import React, { useState, useEffect, useRef, useCallback } from 'react';
import { StageDimensions, StagePlacement } from '../../types';

export interface StageCanvasZoomController {
  zoomIn: () => void;
  zoomOut: () => void;
  zoomReset: () => void;
  fitToScreen: () => void;
}

export function computeAutoCenteredViewport(
  containerWidth: number,
  containerHeight: number,
  dimensions: StageDimensions,
  compact = false
): { scale: number; pan: { x: number; y: number } } {
  const cw = Math.max(240, containerWidth);
  const ch = Math.max(240, containerHeight);
  const wings = dimensions.wingsWidth || 3;
  const apron = dimensions.apronDepth || 1.5;

  // На телефоні вписуємо саму сцену (без кулісів), щоб вона займала ширину екрана
  const totalW = compact ? dimensions.width + 0.8 : dimensions.width + wings * 2 + 1.5;
  const totalD = compact ? dimensions.depth + apron + 1.5 : dimensions.depth + apron + 2.5;
  const fitScale = compact
    ? Math.min((cw - 16) / totalW, (ch - 40) / totalD)
    : Math.min((cw - 60) / totalW, (ch - 60) / totalD);
  const scale = Math.round(Math.max(16, Math.min(compact ? 70 : 42, fitScale)));
  // На телефоні піднімаємо сцену вгору (під ряд кнопок), а місце внизу лишаємо для панелей
  const lift = compact ? Math.max(0, Math.round((ch - totalD * scale) / 2 - 64)) : 0;
  const panY = Math.round(((dimensions.depth - apron) / 2) * scale) - lift;

  return {
    scale,
    pan: { x: 0, y: panY },
  };
}

interface UseCanvasViewportOptions {
  dimensions: StageDimensions;
  isMobile: boolean;
  isInspectorOpen: boolean;
  singleSelectedPlacement: StagePlacement | null;
  zoomControllerRef?: React.MutableRefObject<StageCanvasZoomController | null>;
  onZoomChange?: (zoomPercent: number) => void;
}

export function useCanvasViewport({
  dimensions,
  isMobile,
  isInspectorOpen,
  singleSelectedPlacement,
  zoomControllerRef,
  onZoomChange,
}: UseCanvasViewportOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 960,
    height: 640,
  });

  const initialViewport = computeAutoCenteredViewport(960, 640, dimensions);
  const [scale, setScale] = useState<number>(initialViewport.scale);
  const [pan, setPan] = useState<{ x: number; y: number }>(initialViewport.pan);
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [panStart, setPanStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const hasUserAdjustedViewportRef = useRef<boolean>(false);

  const markUserAdjusted = useCallback(() => {
    hasUserAdjustedViewportRef.current = true;
  }, []);

  // Measure canvas container & guard native browser touch gestures
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const nextW = el.clientWidth || 960;
      const nextH = el.clientHeight || 640;
      setContainerSize({ width: nextW, height: nextH });
      if (!hasUserAdjustedViewportRef.current && el.clientWidth > 0 && el.clientHeight > 0) {
        const centered = computeAutoCenteredViewport(nextW, nextH, dimensions, nextW < 768);
        setScale(centered.scale);
        setPan(centered.pan);
      }
    };
    updateSize();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateSize);
      ro.observe(el);
    }

    const handleNativeTouchMove = (e: TouchEvent) => {
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    el.addEventListener('touchmove', handleNativeTouchMove, { passive: false });
    return () => {
      el.removeEventListener('touchmove', handleNativeTouchMove);
      ro?.disconnect();
    };
  }, [dimensions]);

  // SVG coordinate projection helpers (center of stage Plaster Line is origin 0,0)
  const toSvgX = useCallback((meterX: number) => meterX * scale, [scale]);
  // Theatrical Y: +Y is Upstage (toward back wall), -Y is Apron (toward audience).
  const toSvgY = useCallback((meterY: number) => -meterY * scale, [scale]);
  const toMeterX = useCallback((svgX: number) => svgX / scale, [scale]);
  const toMeterY = useCallback((svgY: number) => -svgY / scale, [scale]);

  const clientToMeters = useCallback(
    (clientX: number, clientY: number) => {
      if (!containerRef.current) return { x: 0, y: 0 };
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.width / 2 + pan.x;
      const centerY = rect.height / 2 + pan.y;
      const svgX = clientX - rect.left - centerX;
      const svgY = clientY - rect.top - centerY;
      return {
        x: toMeterX(svgX),
        y: toMeterY(svgY),
      };
    },
    [pan, toMeterX, toMeterY]
  );

  // Mobile Inspector Obstruction Fix: pan upwards when bottom inspector opens over selection
  useEffect(() => {
    const isSmallScreen = isMobile || (typeof window !== 'undefined' && window.innerWidth < 768);
    if (isInspectorOpen && singleSelectedPlacement && isSmallScreen) {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const objSvgY = toSvgY(singleSelectedPlacement.y);
      const currentScreenY = rect.height / 2 + pan.y + objSvgY;

      if (currentScreenY > rect.height * 0.38) {
        const targetScreenY = rect.height * 0.28;
        const neededPanY = Math.round(targetScreenY - rect.height / 2 - objSvgY);
        hasUserAdjustedViewportRef.current = true;
        setPan((prev) => ({ ...prev, y: neededPanY }));
      }
    }
  }, [isInspectorOpen, singleSelectedPlacement?.instanceId, isMobile, toSvgY]);

  const handleFitToScreen = useCallback(() => {
    const cw = containerRef.current?.clientWidth || containerSize.width || 800;
    const ch = containerRef.current?.clientHeight || containerSize.height || 600;
    const compact = cw < 768;
    const totalW = compact ? dimensions.width + 0.8 : dimensions.width + (dimensions.wingsWidth || 3) * 2 + 1.5;
    const totalD = compact ? dimensions.depth + (dimensions.apronDepth || 1.5) + 1.5 : dimensions.depth + (dimensions.apronDepth || 1.5) + 2.5;
    const margin = compact ? 16 : 60;
    const newScale = Math.max(16, Math.min(80, Math.min((cw - margin) / totalW, (ch - (compact ? 40 : 60)) / totalD)));
    hasUserAdjustedViewportRef.current = true;
    setScale(Math.round(newScale));
    const targetPanY = ((dimensions.depth - (dimensions.apronDepth || 1.5)) / 2) * newScale;
    const lift = compact ? Math.max(0, Math.round((ch - totalD * newScale) / 2 - 64)) : 0;
    setPan({ x: 0, y: Math.round(targetPanY) - lift });
  }, [dimensions, containerSize.width, containerSize.height]);

  useEffect(() => {
    onZoomChange?.(Math.round((scale / 42) * 100));
  }, [scale, onZoomChange]);

  useEffect(() => {
    if (!zoomControllerRef) return;
    zoomControllerRef.current = {
      zoomIn: () => {
        hasUserAdjustedViewportRef.current = true;
        setScale((prev) => Math.min(90, Number((prev * 1.15).toFixed(1))));
      },
      zoomOut: () => {
        hasUserAdjustedViewportRef.current = true;
        setScale((prev) => Math.max(16, Number((prev / 1.15).toFixed(1))));
      },
      zoomReset: () => {
        hasUserAdjustedViewportRef.current = true;
        setScale((prev) => (Math.abs(prev - 42) < 1 ? 28 : 42));
      },
      fitToScreen: () => handleFitToScreen(),
    };
    return () => {
      if (zoomControllerRef) zoomControllerRef.current = null;
    };
  }, [zoomControllerRef, handleFitToScreen]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    hasUserAdjustedViewportRef.current = true;
    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    setScale((prev) => Math.min(90, Math.max(16, prev * zoomFactor)));
  }, []);

  const beginPan = useCallback(
    (clientX: number, clientY: number) => {
      hasUserAdjustedViewportRef.current = true;
      setIsPanning(true);
      setPanStart({ x: clientX - pan.x, y: clientY - pan.y });
    },
    [pan.x, pan.y]
  );

  const updatePan = useCallback(
    (clientX: number, clientY: number) => {
      setPan({
        x: clientX - panStart.x,
        y: clientY - panStart.y,
      });
    },
    [panStart.x, panStart.y]
  );

  return {
    containerRef,
    containerSize,
    scale,
    setScale: (updater: number | ((prev: number) => number)) => {
      hasUserAdjustedViewportRef.current = true;
      setScale(updater);
    },
    pan,
    setPan: (updater: { x: number; y: number } | ((prev: { x: number; y: number }) => { x: number; y: number })) => {
      hasUserAdjustedViewportRef.current = true;
      setPan(updater);
    },
    isPanning,
    setIsPanning,
    panStart,
    setPanStart,
    markUserAdjusted,
    beginPan,
    updatePan,
    toSvgX,
    toSvgY,
    toMeterX,
    toMeterY,
    clientToMeters,
    handleFitToScreen,
    handleWheel,
  };
}
