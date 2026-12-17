import { Plus, Minus, Route } from 'lucide-react';
import type { ActorPlacement, ActorProfile } from '../types';
import { Button, Dialog } from '../design-system';

interface ActorsDialogProps {
  roster: ActorProfile[];
  sceneActors: ActorPlacement[];
  sceneLabel: string;
  hasPrevScene: boolean;
  selectedActorId: string | null;
  onToggleActor: (actorId: string) => void;
  onSelectActor: (actorId: string) => void;
  onClearPath: (actorId: string) => void;
  onClose: () => void;
}

export function ActorsDialog({
  roster, sceneActors, sceneLabel, hasPrevScene, selectedActorId, onToggleActor, onSelectActor, onClearPath, onClose,
}: ActorsDialogProps) {
  const onStage = new Map(sceneActors.filter((a) => a.visible).map((a) => [a.actorId, a]));
  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      icon={<Route />}
      title="Актори та шляхи"
      description={`${sceneLabel}: додайте акторів на сцену. Шлях іде з місця в попередній сцені до місця в цій.`}
    >
      <ul className="space-y-1.5">
        {roster.map((actor) => {
          const placement = onStage.get(actor.id);
          const hasPath = (placement?.waypoints?.length ?? 0) > 0;
          return (
            <li key={actor.id} className="flex items-center gap-2 min-h-11">
              <span
                className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-[11px] font-extrabold text-white"
                style={{ background: actor.color }}
                aria-hidden="true"
              >
                {actor.initials}
              </span>
              <button
                type="button"
                className="flex-1 min-w-0 text-left min-h-11 cursor-pointer"
                disabled={!placement}
                onClick={() => { onSelectActor(actor.id); onClose(); }}
                aria-label={`Показати шлях: ${actor.name}`}
              >
                <span className="block text-[13px] font-medium truncate">
                  {actor.name}{selectedActorId === actor.id ? ' · вибрано' : ''}
                </span>
                <span className="block text-[11px] text-[var(--sc-text-muted)] truncate">
                  {placement
                    ? hasPath ? `${placement.waypoints!.length} точок шляху` : hasPrevScene ? 'Торкніться, щоб редагувати шлях' : 'На сцені'
                    : actor.roleDescription ?? 'Не на сцені'}
                </span>
              </button>
              {hasPath && (
                <Button variant="outline" size="sm" onClick={() => onClearPath(actor.id)}>Скинути шлях</Button>
              )}
              <Button
                variant={placement ? 'outline' : 'primary'}
                size="sm"
                leftIcon={placement ? <Minus /> : <Plus />}
                onClick={() => onToggleActor(actor.id)}
                aria-label={placement ? `Прибрати: ${actor.name}` : `Додати: ${actor.name}`}
              >
                {placement ? 'Прибрати' : 'Додати'}
              </Button>
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}
