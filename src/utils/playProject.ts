import { DEFAULT_DIMENSIONS, STANDARD_CATALOG } from '../data/defaultCatalog';
import type { ActorProfile, ProductionProject } from '../types';
import type { PlayScene } from './playSceneAnalysis';

const COLORS = ['#365dbe', '#a12d7a', '#007267', '#a73c28', '#6242aa', '#6e5500'];
const nameKey = (name: string) => name.trim().toLocaleLowerCase('uk-UA');
export const makeActor = (name: string, i: number): ActorProfile => ({
  id: crypto.randomUUID(),
  name: name.trim(),
  initials: name.trim().split(/\s+/u).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase(),
  color: COLORS[i % COLORS.length],
});

export function createPlayProject(title: string, input: PlayScene[], castingNames: string[]): ProductionProject {
  const roster = [...new Map(
    castingNames.map(name => name.trim().slice(0, 65)).filter(Boolean).slice(0, 300).map(name => [nameKey(name), name])
  ).values()].map(makeActor);
  const byName = new Map(roster.map(actor => [nameKey(actor.name), actor.id]));
  const now = new Date().toISOString();
  const scenes = input.map((scene, i) => ({
    id: crypto.randomUUID(),
    pictureId: 'play',
    number: `Сцена ${i + 1}`,
    title: scene.title.trim() || `Сцена ${i + 1}`,
    description: '',
    durationSec: 10,
    sceneryProps: [],
    actors: [],
    suggestedActorIds: scene.characters.flatMap(name => byName.get(nameKey(name)) ?? []),
  }));
  return {
    id: `play-${crypto.randomUUID()}`, title: title.trim().slice(0, 140) || 'Нова вистава',
    author: '', director: '', version: '2.0.0',
    dimensions: { ...DEFAULT_DIMENSIONS },
    catalog: STANDARD_CATALOG, actorsRoster: roster,
    scenes, pictures: [{ id: 'play', number: '1', title: 'П’єса', sceneIds: scenes.map(s => s.id) }],
    masterScenery: [], createdAt: now, updatedAt: now,
  };
}
