import React, { useEffect, useMemo, useState } from 'react';
import { StagePlacement, SceneryItem } from '../types';
import { 
  RotateCw, 
  Copy, 
  Shield, 
  Lock, 
  Unlock, 
  Trash2, 
  Sliders, 
  X,
  Palette,
  AlertTriangle,
  ArrowUpRight,
  Layers,
  Sparkles
} from 'lucide-react';
import { triggerHaptic } from '../utils/CollisionEngine';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../utils/editorShortcutRouter';
import { doPolygonsIntersect } from '../utils/geometry';
import { isEditableKeyboardTarget } from '../utils/commandRegistry';

export interface QuickRadialMenuProps {
  isOpen: boolean;
  screenX: number;
  screenY: number;
  placement: StagePlacement;
  catalogItem?: SceneryItem;
  theme?: 'light' | 'dark';
  isColliding?: boolean;
  selectedPlacements?: StagePlacement[];
  onClose: () => void;
  onRotate?: (degrees?: number) => void;
  onDuplicate?: () => void;
  onToggleMaster?: () => void;
  onToggleLock?: () => void;
  onDelete?: () => void;
  onOpenInspector?: () => void;
  onColorChange?: (hex: string) => void;
  onSeparateCollision?: () => void;
}

const QUICK_COLORS = [
  { hex: '#f59e0b', name: 'Золото' },
  { hex: '#38bdf8', name: 'Небо' },
  { hex: '#10b981', name: 'Смарагд' },
  { hex: '#ef4444', name: 'Корал' },
  { hex: '#a855f7', name: 'Пурпур' },
  { hex: '#94a3b8', name: 'Срібло' },
];

/**
 * Calculates a collision-free screen position for the radial menu.
 * Uses polygon intersection testing (SAT) to detect overlap with viewport boundaries,
 * top navigation bar, and bottom toolbars, adjusting coordinates so all action buttons
 * remain comfortably within view and accessible.
 */
export function getCollisionFreeRadialPosition(
  targetX: number,
  targetY: number,
  winW: number,
  winH: number,
  menuRadius: number = 82
): { x: number; y: number } {
  const menuHalfSize = menuRadius + 36; // 118px envelope around center
  let resolvedX = targetX;
  let resolvedY = targetY;

  // Viewport and HUD obstacle polygons
  const topBarPoly = [
    { x: 0, y: 0 },
    { x: winW, y: 0 },
    { x: winW, y: 64 },
    { x: 0, y: 64 },
  ];
  const bottomBarPoly = [
    { x: 0, y: winH - 80 },
    { x: winW, y: winH - 80 },
    { x: winW, y: winH },
    { x: 0, y: winH },
  ];
  const leftEdgePoly = [
    { x: -50, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: winH },
    { x: -50, y: winH },
  ];
  const rightEdgePoly = [
    { x: winW - 10, y: 0 },
    { x: winW + 50, y: 0 },
    { x: winW + 50, y: winH },
    { x: winW - 10, y: winH },
  ];

  const getMenuPoly = (cx: number, cy: number) => [
    { x: cx - menuHalfSize, y: cy - menuHalfSize },
    { x: cx + menuHalfSize, y: cy - menuHalfSize },
    { x: cx + menuHalfSize, y: cy + menuHalfSize },
    { x: cx - menuHalfSize, y: cy + menuHalfSize },
  ];

  if (doPolygonsIntersect(getMenuPoly(resolvedX, resolvedY), topBarPoly)) {
    resolvedY = 64 + menuHalfSize;
  }
  if (doPolygonsIntersect(getMenuPoly(resolvedX, resolvedY), bottomBarPoly)) {
    resolvedY = winH - 80 - menuHalfSize;
  }
  if (doPolygonsIntersect(getMenuPoly(resolvedX, resolvedY), leftEdgePoly)) {
    resolvedX = 10 + menuHalfSize;
  }
  if (doPolygonsIntersect(getMenuPoly(resolvedX, resolvedY), rightEdgePoly)) {
    resolvedX = winW - 10 - menuHalfSize;
  }

  // Final safety clamp within screen boundaries
  resolvedX = Math.max(menuHalfSize, Math.min(winW - menuHalfSize, resolvedX));
  resolvedY = Math.max(menuHalfSize, Math.min(winH - menuHalfSize, resolvedY));

  return { x: Math.round(resolvedX), y: Math.round(resolvedY) };
}

export function QuickRadialMenu({
  isOpen,
  screenX,
  screenY,
  placement,
  catalogItem,
  theme = 'light',
  isColliding = false,
  selectedPlacements = [],
  onClose,
  onRotate,
  onDuplicate,
  onToggleMaster,
  onToggleLock,
  onDelete,
  onOpenInspector,
  onColorChange,
  onSeparateCollision,
}: QuickRadialMenuProps) {
  const isLight = theme === 'light';
  const [showColorPalette, setShowColorPalette] = useState(false);

  // Check multi-selection state
  const isMulti = selectedPlacements.length > 1;
  const targetCount = isMulti ? selectedPlacements.length : 1;

  // Determine locked state
  const isLocked = useMemo(() => {
    if (isMulti) {
      return selectedPlacements.every((p) => Boolean(p.isLocked || p.lock || p.locked));
    }
    return Boolean(placement.isLocked || placement.lock || placement.locked);
  }, [isMulti, selectedPlacements, placement]);

  const isMaster = Boolean(placement.isMaster);

  useEscapeLayer(isOpen, ESCAPE_PRIORITY.POPOVER, onClose, 'quick-radial-menu');

  // Keyboard navigation shortcuts (guarded against editable inputs and shortcut conflicts)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableKeyboardTarget(e.target)) return;

      if (e.key.toLowerCase() === 'l' && onToggleLock) {
        e.preventDefault();
        triggerHaptic(12);
        onToggleLock();
        onClose();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && onDuplicate) {
        e.preventDefault();
        triggerHaptic(15);
        onDuplicate();
        onClose();
      } else if (e.key.toLowerCase() === 'r' && onRotate && !isLocked) {
        e.preventDefault();
        triggerHaptic(10);
        onRotate(90);
        onClose();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && onDelete && !isLocked) {
        e.preventDefault();
        triggerHaptic(15);
        onDelete();
        onClose();
      } else if ((e.key.toLowerCase() === 'i' || e.key === 'Enter') && onOpenInspector) {
        e.preventDefault();
        triggerHaptic(10);
        onOpenInspector();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLocked, onClose, onToggleLock, onDuplicate, onRotate, onDelete, onOpenInspector]);

  // Radius: 82px provides generous clearance for 48px touch targets
  const radius = 82;

  // Uses existing SAT polygon intersection collision logic to position the radial menu collision-free
  const clampedPos = useMemo(() => {
    if (typeof window === 'undefined') return { x: screenX, y: screenY };
    return getCollisionFreeRadialPosition(screenX, screenY, window.innerWidth, window.innerHeight, radius);
  }, [screenX, screenY, radius]);

  if (!isOpen) return null;

  // Build radial items based on context
  interface RadialItem {
    id: string;
    angle: number; // in degrees
    label: string;
    sublabel?: string;
    icon: React.ReactNode;
    action: () => void;
    tooltip: string;
    colorClass?: string;
    highlight?: boolean;
    badge?: string;
  }

  const radialItems: RadialItem[] = [];

  // 1. Lock / Unlock (Top: -90°)
  if (onToggleLock) {
    radialItems.push({
      id: 'lock',
      angle: -90,
      label: isLocked ? 'Розблокувати' : 'Заблокувати',
      sublabel: 'L',
      icon: isLocked ? (
        <Unlock className="w-5 h-5 text-emerald-400 stroke-[2.2]" />
      ) : (
        <Lock className="w-5 h-5 text-amber-500 stroke-[2.2]" />
      ),
      action: onToggleLock,
      tooltip: isLocked
        ? isMulti
          ? `Розблокувати виділені (${targetCount}) (L)`
          : 'Розблокувати обʼєкт (L)'
        : isMulti
        ? `Заблокувати виділені (${targetCount}) (L)`
        : 'Заблокувати від переміщення (L)',
      highlight: isLocked,
    });
  }

  // 2. Duplicate (Top-Right: -35°)
  if (onDuplicate) {
    radialItems.push({
      id: 'duplicate',
      angle: -35,
      label: isMulti ? `Дублювати (${targetCount})` : 'Дублювати',
      sublabel: '+0.4м',
      icon: <Copy className="w-5 h-5 text-sky-400 stroke-[2.2]" />,
      action: onDuplicate,
      tooltip: isMulti
        ? `Дублювати всю групу (${targetCount}) зі зсувом (+0.4м) (⌘D)`
        : 'Швидке дублювання зі зсувом (+0.4м) (⌘D)',
    });
  }

  // 3. Layer Management: Master vs Scene (Right-Bottom: 25°)
  if (onToggleMaster) {
    radialItems.push({
      id: 'layer',
      angle: 25,
      label: isMaster ? 'Шар: Master' : 'Шар: Scene',
      sublabel: isMaster ? 'Стаціонар' : 'Реквізит',
      icon: (
        <Shield
          className={`w-5 h-5 stroke-[2.2] ${
            isMaster
              ? 'text-amber-500 fill-amber-500/20'
              : isLight
              ? 'text-indigo-600'
              : 'text-indigo-400'
          }`}
        />
      ),
      action: onToggleMaster,
      tooltip: isMaster
        ? 'Перемкнути в динамічний реквізит картини (Scene)'
        : 'Зробити стаціонарною декорацією (Master Scenery) на всі сцени',
      badge: isMaster ? 'MST' : undefined,
    });
  }

  // 4. Color Palette / Tint (Bottom-Right: 80°)
  if (onColorChange) {
    radialItems.push({
      id: 'color',
      angle: 80,
      label: 'Колір',
      sublabel: 'Палітра',
      icon: (
        <div className="relative flex items-center justify-center">
          <Palette className="w-5 h-5 text-purple-400 stroke-[2.2]" />
          <span
            className="absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full border border-white/40 shadow-xs"
            style={{ backgroundColor: placement.customColor || catalogItem?.color || '#f59e0b' }}
          />
        </div>
      ),
      action: () => {
        setShowColorPalette((prev) => !prev);
      },
      tooltip: 'Швидкий колір маркування декорації',
    });
  }

  // 5. Collision Separation (if colliding, overrides or inserts at 135°)
  if (isColliding && onSeparateCollision) {
    radialItems.push({
      id: 'collision',
      angle: 135,
      label: '⚡ Розвести',
      sublabel: 'Колізія',
      icon: <AlertTriangle className="w-5 h-5 text-rose-400 animate-pulse stroke-[2.2]" />,
      action: onSeparateCollision,
      tooltip: 'Автоматично розвести колізію з сусідніми обʼєктами',
      highlight: true,
    });
  } else if (onRotate && !isLocked) {
    // 5b. Rotate 90° (Bottom-Left: 140°)
    radialItems.push({
      id: 'rotate',
      angle: 140,
      label: '+90°',
      sublabel: 'Поворот',
      icon: <RotateCw className="w-5 h-5 text-amber-400 stroke-[2.2]" />,
      action: () => onRotate(90),
      tooltip: 'Повернути за годинниковою стрілкою на +90° (R)',
    });
  }

  // 6. Delete (Top-Left: 205°)
  if (onDelete) {
    radialItems.push({
      id: 'delete',
      angle: 205,
      label: isMulti ? `Видалити (${targetCount})` : 'Видалити',
      sublabel: 'Del',
      icon: <Trash2 className="w-5 h-5 text-rose-500 stroke-[2.2]" />,
      action: onDelete,
      tooltip: isMulti
        ? `Видалити всі виділені обʼєкти (${targetCount}) (Delete)`
        : 'Видалити зі сцени (Delete / Backspace)',
    });
  }

  const displayName = isMulti
    ? `Група: ${targetCount} обʼєктів`
    : placement.name || catalogItem?.name || 'Декорація';

  return (
    <div
      id="quick-radial-floating-menu"
      className="fixed inset-0 z-50 pointer-events-auto select-none animate-in fade-in duration-150"
      aria-label="Контекстне радіальне меню"
      role="dialog"
    >
      {/* 1. Backdrop overlay with soft blur & 1-tap outside dismissal */}
      <div 
        id="radial-menu-backdrop"
        className="fixed inset-0 bg-black/35 backdrop-blur-[2px] cursor-pointer" 
        onClick={onClose}
        aria-hidden="true"
      />

      {/* 2. Radial Menu Anchor Pod (Centered on placement object) */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto"
        style={{ left: clampedPos.x, top: clampedPos.y }}
      >
        {/* Decorative Radial Orbit & SVG Connectors */}
        <svg
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none overflow-visible"
          style={{ width: radius * 2 + 80, height: radius * 2 + 80 }}
          viewBox={`-${radius + 40} -${radius + 40} ${(radius + 40) * 2} ${(radius + 40) * 2}`}
        >
          {/* Subtle Outer Orbit Ring */}
          <circle
            cx="0"
            cy="0"
            r={radius}
            fill="none"
            stroke={isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.12)'}
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />

          {/* Connectors from center to each radial button */}
          {radialItems.map((item) => {
            const rad = (item.angle * Math.PI) / 180;
            const x = Math.round(radius * Math.cos(rad));
            const y = Math.round(radius * Math.sin(rad));
            return (
              <line
                key={`line-${item.id}`}
                x1="0"
                y1="0"
                x2={x}
                y2={y}
                stroke={
                  item.highlight
                    ? '#f59e0b'
                    : isLight
                    ? 'rgba(0, 0, 0, 0.07)'
                    : 'rgba(255, 255, 255, 0.1)'
                }
                strokeWidth={item.highlight ? '1.8' : '1'}
                strokeDasharray={item.highlight ? 'none' : '2 2'}
              />
            );
          })}
        </svg>

        {/* Central Hub: Interactive Info Card & Inspector Trigger */}
        <div className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          <button
            type="button"
            id="radial-center-hub-btn"
            onClick={() => {
              triggerHaptic(10);
              if (onOpenInspector) {
                onOpenInspector();
              }
              onClose();
            }}
            className={`min-w-[56px] min-h-[56px] p-2 rounded-2xl border shadow-2xl flex flex-col items-center justify-center cursor-pointer transition-all active:scale-90 backdrop-blur-2xl group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              isLight
                ? 'bg-white/95 border-slate-200/90 text-slate-800 hover:bg-amber-50/50 shadow-slate-300/60 ring-1 ring-black/5'
                : 'bg-[#1E1C1A]/95 border-white/15 text-slate-100 hover:bg-[#2A2724] shadow-2xl ring-1 ring-white/10'
            }`}
            title="Клік: відкрити повні параметри в інспекторі"
            aria-label="Відкрити інспектор"
          >
            <Sliders className="w-5 h-5 text-amber-500 group-hover:rotate-45 transition-transform" />
            <span className="text-[8px] font-mono font-bold tracking-wider mt-0.5 opacity-70">
              ІНСПЕКТОР
            </span>
          </button>

          {/* Floating Context Pill below central hub */}
          <div
            className={`mt-2 px-2.5 py-1 rounded-xl border shadow-lg flex items-center gap-1.5 backdrop-blur-xl whitespace-nowrap pointer-events-none animate-in fade-in slide-in-from-top-1 duration-200 ${
              isLight
                ? 'bg-white/95 border-slate-200 text-slate-800'
                : 'bg-[#161412]/95 border-white/15 text-slate-200'
            }`}
          >
            {isLocked && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
            {isMaster && <Shield className="w-3 h-3 text-amber-400 shrink-0" />}
            <span className="text-[11px] font-bold truncate max-w-[140px]">
              {displayName}
            </span>
            {!isMulti && (
              <span className="text-[10px] font-mono opacity-60">
                ({placement.x > 0 ? `+${placement.x.toFixed(1)}` : placement.x.toFixed(1)}м, {placement.y.toFixed(1)}м)
              </span>
            )}
          </div>
        </div>

        {/* Orbit Action Buttons (Radius: 82px, touch targets >= 44pt) */}
        {radialItems.map((item) => {
          const rad = (item.angle * Math.PI) / 180;
          const x = Math.round(radius * Math.cos(rad));
          const y = Math.round(radius * Math.sin(rad));

          return (
            <div
              key={item.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center animate-in zoom-in-75 duration-200"
              style={{ left: x, top: y }}
            >
              <button
                type="button"
                id={`radial-btn-${item.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic(15);
                  item.action();
                  if (item.id !== 'color') {
                    onClose();
                  }
                }}
                className={`min-w-[48px] min-h-[48px] w-12 h-12 rounded-2xl border flex items-center justify-center cursor-pointer transition-all active:scale-90 backdrop-blur-2xl shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 relative ${
                  item.highlight
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold shadow-amber-500/30 scale-105'
                    : isLight
                    ? 'bg-white/95 hover:bg-slate-100 border-slate-200/90 text-slate-800 shadow-slate-300/50 hover:border-amber-400/80 hover:scale-110'
                    : 'bg-[#221F1C]/95 hover:bg-[#2D2A26] border-white/15 text-slate-100 shadow-black/60 hover:border-amber-400/50 hover:scale-110'
                }`}
                title={item.tooltip}
                aria-label={item.tooltip}
              >
                {item.icon}

                {/* Optional mini badge (e.g. MST) */}
                {item.badge && (
                  <span className="absolute -top-1 -right-1 text-[7px] font-mono font-bold px-1 rounded bg-amber-500 text-slate-950 border border-amber-300">
                    {item.badge}
                  </span>
                )}
              </button>

              {/* Action Description Pill */}
              <div
                className={`mt-1.5 flex flex-col items-center text-center pointer-events-none select-none px-2 py-0.5 rounded-lg border shadow-xs transition-colors backdrop-blur-md ${
                  isLight
                    ? 'bg-white/90 border-slate-200/70 text-slate-800'
                    : 'bg-[#181614]/90 border-white/10 text-slate-200'
                }`}
              >
                <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
                {item.sublabel && (
                  <span className="text-[8px] font-mono opacity-60">
                    {item.sublabel}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {/* Quick Color Palette Sub-Orbital Ring (Appears when Color is clicked) */}
        {showColorPalette && onColorChange && (
          <div
            id="radial-color-subring"
            className={`absolute -translate-x-1/2 -translate-y-1/2 p-2 rounded-2xl border shadow-2xl flex items-center gap-2 backdrop-blur-2xl animate-in zoom-in-90 fade-in duration-150 z-30 ${
              isLight
                ? 'bg-white/95 border-slate-200 text-slate-800 shadow-slate-300/60'
                : 'bg-[#1E1C1A]/95 border-white/20 text-slate-100 shadow-2xl'
            }`}
            style={{ left: 0, top: radius + 65 }}
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-[10px] font-bold px-1 text-slate-400">Колір:</span>
            {QUICK_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                id={`radial-color-${c.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic(12);
                  onColorChange(c.hex);
                  onClose();
                }}
                className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer transition-transform active:scale-90 hover:scale-105"
                title={`Обрати колір: ${c.name}`}
                aria-label={c.name}
              >
                <span
                  className={`w-7 h-7 rounded-full border-2 transition-transform shadow-xs ${
                    (placement.customColor || catalogItem?.color) === c.hex
                      ? 'scale-110 border-white ring-2 ring-amber-400'
                      : 'border-white/40'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowColorPalette(false)}
              className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer text-slate-400 hover:text-slate-100"
              title="Сховати палітру"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
