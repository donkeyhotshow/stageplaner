import { useRef, useState } from 'react';
import type { ActorPlacement, ActorProfile, Point } from '../../types';

interface StageActorPathsSvgProps {
  actors: ActorPlacement[];
  prevActors?: ActorPlacement[];
  roster: ActorProfile[];
  selectedActorId: string | null;
  interactive: boolean;
  toSvgX: (x: number) => number;
  toSvgY: (y: number) => number;
  toMeters: (clientX: number, clientY: number) => Point;
  onChangePath: (actorId: string, waypoints: Point[]) => void;
}

/**
 * Шлях актора в сцені: від його місця в попередній сцені, через проміжні точки,
 * до місця в поточній. Вибраного актора можна редагувати: тягнути точки,
 * торкнутися «+» на відрізку (нова точка), двічі торкнутися точки (видалити).
 */
export function StageActorPathsSvg({
  actors, prevActors, roster, selectedActorId, interactive, toSvgX, toSvgY, toMeters, onChangePath,
}: StageActorPathsSvgProps) {
  const profiles = new Map(roster.map((r) => [r.id, r]));
  const drag = useRef<{ actorId: string; index: number; pointer: number } | null>(null);
  const lastTap = useRef<{ key: string; at: number } | null>(null);
  const [preview, setPreview] = useState<{ actorId: string; index: number; point: Point } | null>(null);

  return (
    <g aria-label="Шляхи акторів" pointerEvents={interactive ? undefined : 'none'}>
      {actors.filter((a) => a.visible).map((actor) => {
        const role = profiles.get(actor.actorId);
        if (!role) return null;
        const before = prevActors?.find((p) => p.actorId === actor.actorId && p.visible);
        const waypoints = actor.waypoints ?? [];
        if (!before && waypoints.length === 0) return null;
        const start: Point = before ?? waypoints[0];
        const mids = before ? waypoints : waypoints.slice(1);
        const chain: Point[] = [start, ...mids, actor].map((p, i, arr) => {
          const live = preview && preview.actorId === actor.actorId && before
            ? i >= 1 && i <= arr.length - 2 && i - 1 === preview.index ? preview.point : p
            : p;
          return live;
        });
        const pts = chain.map((p) => `${toSvgX(p.x)},${toSvgY(p.y)}`).join(' ');
        const a = chain[chain.length - 2];
        const b = chain[chain.length - 1];
        const ax = toSvgX(a.x), ay = toSvgY(a.y), bx = toSvgX(b.x), by = toSvgY(b.y);
        const ang = Math.atan2(by - ay, bx - ax);
        // стрілка закінчується біля маркера актора, а не під ним
        const tipX = bx - Math.cos(ang) * 16, tipY = by - Math.sin(ang) * 16;
        const head = [0, 1, 2].map((k) => {
          const th = ang + (k === 0 ? 0 : k === 1 ? 2.6 : -2.6);
          const r = k === 0 ? 0 : 10;
          return `${tipX + Math.cos(th) * r},${tipY + Math.sin(th) * r}`;
        }).join(' ');
        const isSel = selectedActorId === actor.actorId;
        const editable = interactive && isSel && !!before;

        const commit = (index: number, point: Point) => {
          const next = mids.map((p, i) => (i === index ? point : p));
          onChangePath(actor.actorId, next);
        };

        return (
          <g key={actor.instanceId} data-path-actor={actor.actorId}>
            <polyline points={pts} fill="none" stroke={role.color} strokeWidth={isSel ? 3.5 : 2.5}
              strokeDasharray="7 5" strokeLinecap="round" strokeLinejoin="round"
              opacity={selectedActorId && !isSel ? 0.35 : 0.9} pointerEvents="none" />
            <polygon points={head} fill={role.color} opacity={selectedActorId && !isSel ? 0.35 : 0.95} pointerEvents="none" />
            {before && (
              <circle cx={toSvgX(before.x)} cy={toSvgY(before.y)} r={5} fill="#fff" stroke={role.color}
                strokeWidth={2} pointerEvents="none" />
            )}
            {editable && chain.slice(0, -1).map((p, i) => {
              const q = chain[i + 1];
              const mx = toSvgX((p.x + q.x) / 2), my = toSvgY((p.y + q.y) / 2);
              return (
                <g key={`add-${i}`} role="button" aria-label="Додати точку шляху" style={{ cursor: 'copy', touchAction: 'none' }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    const point = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
                    const next = [...mids];
                    next.splice(i, 0, point);
                    onChangePath(actor.actorId, next);
                  }}>
                  <circle cx={mx} cy={my} r={22} fill="transparent" />
                  <circle cx={mx} cy={my} r={9} fill="#fff" stroke={role.color} strokeWidth={2} />
                  <path d={`M${mx - 4},${my}h8M${mx},${my - 4}v8`} stroke={role.color} strokeWidth={2} strokeLinecap="round" />
                </g>
              );
            })}
            {editable && mids.map((p, i) => {
              const live = preview && preview.actorId === actor.actorId && preview.index === i ? preview.point : p;
              return (
                <g key={`wp-${i}`} role="button" aria-label={`Точка шляху ${i + 1}`}
                  style={{ cursor: 'grab', touchAction: 'none' }}
                  onPointerDown={(e) => {
                    if (!e.isPrimary || e.button !== 0) return;
                    e.stopPropagation();
                    const key = `${actor.actorId}:${i}`;
                    const now = Date.now();
                    if (lastTap.current && lastTap.current.key === key && now - lastTap.current.at < 350) {
                      lastTap.current = null;
                      onChangePath(actor.actorId, mids.filter((_, j) => j !== i));
                      return;
                    }
                    lastTap.current = { key, at: now };
                    drag.current = { actorId: actor.actorId, index: i, pointer: e.pointerId };
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    const d = drag.current;
                    if (!d || d.pointer !== e.pointerId) return;
                    setPreview({ actorId: d.actorId, index: d.index, point: toMeters(e.clientX, e.clientY) });
                  }}
                  onPointerUp={(e) => {
                    const d = drag.current;
                    if (!d || d.pointer !== e.pointerId) return;
                    e.stopPropagation();
                    drag.current = null;
                    const point = toMeters(e.clientX, e.clientY);
                    setPreview(null);
                    commit(d.index, point);
                  }}
                  onLostPointerCapture={() => { drag.current = null; setPreview(null); }}>
                  <circle cx={toSvgX(live.x)} cy={toSvgY(live.y)} r={22} fill="transparent" />
                  <circle cx={toSvgX(live.x)} cy={toSvgY(live.y)} r={8} fill={role.color} stroke="#fff" strokeWidth={2.5} />
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}
