import { useCallback, useEffect, useRef } from 'react';
import { triggerHaptic } from '../utils/CollisionEngine';

/**
 * Touch / Pencil drag-and-drop from the scenery catalog onto the stage canvas.
 *
 * HTML5 `draggable` does not work with touch on iOS, so on touch and pen pointers we
 * implement a pointer-based drag: press and hold a card (HOLD_MS), a ghost follows the
 * finger, and on release a `stagecraft:catalog-drop` window event is dispatched.
 * `StageCanvas` listens to it and performs the same placement as a mouse drop.
 *
 * Quick vertical swipes still scroll the list, and a plain tap still adds the item.
 */
export const CATALOG_DROP_EVENT = 'stagecraft:catalog-drop';
export const CATALOG_DRAG_CLASS = 'sc-catalog-dragging';

export interface CatalogDropDetail {
  id: string;
  clientX: number;
  clientY: number;
}

const HOLD_MS = 220;
const CANCEL_MOVE_PX = 10;

interface DragSession {
  pointerId: number;
  id: string;
  startX: number;
  startY: number;
  active: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  ghost: HTMLDivElement | null;
}

function createGhost(source: HTMLElement): HTMLDivElement {
  const ghost = document.createElement('div');
  const rect = source.getBoundingClientRect();
  ghost.style.cssText = [
    'position:fixed',
    'z-index:2147483000',
    'pointer-events:none',
    `width:${Math.min(rect.width, 160)}px`,
    'padding:8px 10px',
    'border-radius:12px',
    'background:var(--sc-surface, #fff)',
    'color:var(--sc-text, #111)',
    'border:2px solid var(--sc-accent-solid, #0f766e)',
    'box-shadow:0 12px 32px rgba(0,0,0,.35)',
    'font:600 12px system-ui, sans-serif',
    'transform:translate(-50%,-130%) scale(1.04)',
    'opacity:.96',
    'white-space:nowrap',
    'overflow:hidden',
    'text-overflow:ellipsis',
  ].join(';');
  ghost.textContent = source.getAttribute('data-drag-label') || '';
  document.body.appendChild(ghost);
  return ghost;
}

export function useCatalogTouchDrag() {
  const sessionRef = useRef<DragSession | null>(null);
  const suppressClickUntilRef = useRef(0);
  const cleanupRef = useRef<(() => void) | null>(null);

  const finish = useCallback((drop: { x: number; y: number } | null) => {
    const session = sessionRef.current;
    if (!session) return;
    if (session.timer) clearTimeout(session.timer);
    session.ghost?.remove();
    if (session.active) {
      suppressClickUntilRef.current = Date.now() + 350;
      if (drop) {
        // Dispatch while the sheet is still click-through so the canvas can hit-test the point.
        window.dispatchEvent(
          new CustomEvent<CatalogDropDetail>(CATALOG_DROP_EVENT, {
            detail: { id: session.id, clientX: drop.x, clientY: drop.y },
          })
        );
      }
    }
    document.body.classList.remove(CATALOG_DRAG_CLASS);
    sessionRef.current = null;
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  useEffect(() => () => finish(null), [finish]);

  /** True right after a drag finished, so the synthetic click must not add the item twice. */
  const shouldSuppressClick = useCallback(() => Date.now() < suppressClickUntilRef.current, []);

  const getDragProps = useCallback(
    (id: string) => ({
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        if (e.pointerType === 'mouse' || sessionRef.current) return;
        const source = e.currentTarget;
        const session: DragSession = {
          pointerId: e.pointerId,
          id,
          startX: e.clientX,
          startY: e.clientY,
          active: false,
          timer: null,
          ghost: null,
        };
        sessionRef.current = session;

        const onMove = (ev: PointerEvent) => {
          if (ev.pointerId !== session.pointerId) return;
          if (!session.active) {
            if (Math.hypot(ev.clientX - session.startX, ev.clientY - session.startY) > CANCEL_MOVE_PX) {
              // user is scrolling the list – give up
              finish(null);
            }
            return;
          }
          if (session.ghost) {
            session.ghost.style.left = `${ev.clientX}px`;
            session.ghost.style.top = `${ev.clientY}px`;
          }
        };
        const onUp = (ev: PointerEvent) => {
          if (ev.pointerId !== session.pointerId) return;
          finish({ x: ev.clientX, y: ev.clientY });
        };
        const onCancel = (ev: PointerEvent) => {
          if (ev.pointerId !== session.pointerId) return;
          finish(null);
        };
        // iOS needs a non-passive touchmove handler to stop the list from scrolling mid-drag.
        const onTouchMove = (ev: TouchEvent) => {
          if (session.active && ev.cancelable) ev.preventDefault();
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);
        window.addEventListener('touchmove', onTouchMove, { passive: false });
        cleanupRef.current = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          window.removeEventListener('touchmove', onTouchMove);
        };

        session.timer = setTimeout(() => {
          session.active = true;
          session.ghost = createGhost(source);
          session.ghost.style.left = `${session.startX}px`;
          session.ghost.style.top = `${session.startY}px`;
          document.body.classList.add(CATALOG_DRAG_CLASS);
          triggerHaptic(15);
        }, HOLD_MS);
      },
    }),
    [finish]
  );

  return { getDragProps, shouldSuppressClick };
}
