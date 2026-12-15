import { useRef, useState } from 'react';
import type { ActorPlacement, ActorProfile, Point } from '../../types';

export function StageActorsSvg({ actors, roster, selected, interactive, toSvgX, toSvgY, toMeters, onMove, onSelect }: {
  actors: ActorPlacement[]; roster: ActorProfile[]; selected: string;
  interactive: boolean; toSvgX: (x: number) => number; toSvgY: (y: number) => number;
  toMeters: (x: number, y: number) => Point;
  onMove?: (id: string, point: Point) => void; onSelect?: (id: string) => void;
}) {
  const moving = useRef<{ id: string; pointer: number; clientX: number; clientY: number; start: Point; original: Point } | null>(null);
  const [preview, setPreview] = useState<{ id: string; point: Point } | null>(null);
  const profiles = new Map(roster.map(actor => [actor.id, actor]));
  const destination = (clientX: number, clientY: number, start: Point, original: Point) => {
    const point = toMeters(clientX, clientY);
    return { x: original.x + point.x - start.x, y: original.y + point.y - start.y };
  };
  return <g aria-label="Актори на сцені" pointerEvents={interactive ? undefined : 'none'}>
    {actors.filter(a => a.visible).map(actor => {
      const role = profiles.get(actor.actorId);
      if (!role) return null;
      const point = preview?.id === actor.actorId ? preview.point : actor;
      const isSelected = selected === actor.actorId;
      return <g key={actor.instanceId} data-actor-id={actor.actorId}
        transform={`translate(${toSvgX(point.x)} ${toSvgY(point.y)})`}
        aria-label={`${role.name} на сцені`} role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined} style={{ cursor: interactive ? 'grab' : 'inherit', touchAction:'none' }}
        onClick={e => { if (interactive) e.stopPropagation(); }}
        onDoubleClick={e => { if (interactive) e.stopPropagation(); }}
        onMouseDown={e => { if (interactive) e.stopPropagation(); }}
        onTouchStart={e => { if (interactive && e.touches.length === 1) e.stopPropagation(); }}
        onTouchMove={e => { if (interactive && e.touches.length === 1) e.stopPropagation(); }}
        onTouchEnd={e => { if (interactive && e.touches.length === 0) e.stopPropagation(); }}
        onKeyDown={e => {
          if (!interactive) return;
          const direction = ({ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,1], ArrowDown: [0,-1]} as Record<string, number[]>)[e.key];
          if (!direction && e.key !== 'Enter' && e.key !== ' ') return;
          e.stopPropagation();
          e.preventDefault();
          onSelect?.(actor.actorId);
          if (direction) onMove?.(actor.actorId, { x: actor.x + direction[0] * .25, y: actor.y + direction[1] * .25 });
        }}
        onPointerDown={e => {
          if (!interactive || !e.isPrimary || e.button !== 0) return;
          e.stopPropagation();
          onSelect?.(actor.actorId);
          moving.current = { id: actor.actorId, pointer: e.pointerId, clientX: e.clientX, clientY: e.clientY,
            start: toMeters(e.clientX, e.clientY), original: actor };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          const drag = moving.current;
          if (!drag || drag.pointer !== e.pointerId) return;
          setPreview({ id: drag.id, point: destination(e.clientX, e.clientY, drag.start, drag.original) });
        }}
        onPointerUp={e => {
          const drag = moving.current;
          if (!drag || drag.pointer !== e.pointerId) return;
          e.stopPropagation();
          moving.current = null;
          setPreview(null);
          if (Math.hypot(e.clientX - drag.clientX, e.clientY - drag.clientY) >= 4)
            onMove?.(drag.id, destination(e.clientX, e.clientY, drag.start, drag.original));
        }}
        onLostPointerCapture={() => { moving.current = null; setPreview(null); }}>
        <title>{role.performerName ? `${role.name} · ${role.performerName}` : role.name}</title>
        <circle r={22} fill="transparent" />
        <circle r={13} fill={role.color} stroke={isSelected ? '#fbc349' : '#fff'} strokeWidth={isSelected ? 3 : 2} />
        <text textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={800} fill="#fff" pointerEvents="none">{role.initials}</text>
        <text x={0} y={25} textAnchor="middle" fill="#20252e" stroke="white" strokeWidth={3}
          paintOrder="stroke" fontSize={11} fontWeight={700} pointerEvents="none">{role.name}</text>
      </g>;
    })}
  </g>;
}
