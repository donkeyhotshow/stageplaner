import { useState } from 'react';
import { Armchair, ArrowLeftRight, FileText, Focus, Plus, Users } from 'lucide-react';
import type { ActorProfile, StageScene, TransitionPerformer, TransitionType } from '../types';
import './play-workspace.css';

export type PlayStep = 'play' | 'set' | 'change' | 'blocking';
const steps = [
  ['play', 'П’єса', FileText], ['set', 'Декорації', Armchair],
  ['change', 'Переміни', ArrowLeftRight], ['blocking', 'Мізансцени', Users],
] as const;

export function PlayWorkspaceBar(p: {
  step: PlayStep; setStep: (step: PlayStep) => void;
  advanced: boolean; toggleAdvanced: () => void;
  scenes: StageScene[]; scene?: StageScene; nextScene?: StageScene | null;
  selectScene: (id: string) => void; openImport: () => void; addScene: () => void;
  startWithoutPlay: () => void; startWithBlocking: () => void;
  renameScene: (title: string) => void; openCatalog: () => void; fit: () => void;
  canUseKit: boolean; applyKit: (kit: 'table' | 'platforms') => void;
  adoptPrevious: () => void; canAdoptPrevious: boolean;
  playTransition: () => void; playing: boolean;
  previewChanges: boolean; toggleChanges: () => void;
  updateTransition: (patch: Partial<StageScene>) => void;
  roster: ActorProfile[]; actorId: string; selectActor: (id: string) => void;
  setPerformer: (name: string) => void;
  addRole: (name: string) => void; removeRolePlacement: () => void;
  actorPlaced: boolean;
}) {
  const [newRole, setNewRole] = useState('');
  const activeRole = p.roster.find(actor => actor.id === p.actorId);
  const sortedRoster = [...p.roster].sort((a, b) =>
    Number(Boolean(p.scene?.suggestedActorIds?.includes(b.id))) -
    Number(Boolean(p.scene?.suggestedActorIds?.includes(a.id))));
  return <section className="sc-playbar no-print" aria-label="Робочий процес вистави">
    <div className="sc-play-steps">
      <nav aria-label="Етапи постановки">
        {steps.map(([step, label, Icon], i) => <button type="button" key={step}
          aria-pressed={!p.advanced && p.step === step} onClick={() => p.setStep(step)}>
          <Icon size={16} aria-hidden="true" /><span>{label}</span><small aria-hidden="true">{i + 1}</small>
        </button>)}
      </nav>
      <button type="button" aria-pressed={p.advanced} onClick={p.toggleAdvanced}>
        {p.advanced ? 'Простий режим' : 'Усі інструменти'}
      </button>
    </div>
    {!p.advanced && <div className="sc-play-actions">
      <label className="sc-play-scene"><span>Сцена</span>
        <select aria-label="Сцена вистави" value={p.scene?.id ?? ''} onChange={e => p.selectScene(e.target.value)}>
          {p.scenes.map(scene => <option key={scene.id} value={scene.id}>{scene.number} · {scene.title}</option>)}
        </select>
      </label>
      {p.step === 'play' && <>
        <button type="button" onClick={p.openImport}>Завантажити п’єсу</button>
        <button type="button" onClick={p.startWithoutPlay}>Почати без п’єси</button>
        <button type="button" onClick={p.startWithBlocking}>Новий проєкт: лише мізансцени</button>
        <button type="button" onClick={p.addScene}>+ Сцена</button>
        {p.scene && <input key={p.scene.id + ':' + p.scene.title} aria-label="Назва поточної сцени"
          placeholder="Назва сцени" defaultValue={p.scene.title} maxLength={140}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          onBlur={e => { const title = e.target.value.trim(); if (title && title !== p.scene?.title) p.renameScene(title); else if (!title) e.target.value = p.scene!.title; }} />}
      </>}
      {p.step === 'set' && <>
        <button type="button" className="sc-play-primary" onClick={p.openCatalog}><Plus size={16} /> Каталог декорацій</button>
        <button type="button" onClick={p.fit} aria-label="Вписати сцену в екран"><Focus size={16} /></button>
        <button type="button" onClick={() => p.setStep('blocking')}>Без декорацій → мізансцени</button>
        {p.canUseKit && !p.canAdoptPrevious && <>
          <button type="button" onClick={() => p.applyKit('table')}>Стіл і стільці</button>
          <button type="button" onClick={() => p.applyKit('platforms')}>Два станки</button>
        </>}
        {p.canAdoptPrevious && <button type="button" onClick={p.adoptPrevious}>Взяти план попередньої сцени</button>}
        <span className="sc-play-hint">У першій сцені зберіть базовий план. У наступних змінюйте лише потрібне.</span>
      </>}
      {p.step === 'change' && <>
        {p.nextScene && p.scene ? <>
          <button type="button" className="sc-play-primary" onClick={p.playTransition}>{p.playing ? 'Пауза' : 'Програти переміну'}</button>
          <button type="button" aria-pressed={p.previewChanges} onClick={p.toggleChanges}>Зміни від попередньої</button>
          <span className="sc-play-hint">До: {p.nextScene.title}</span>
          <div className="sc-play-secondary">
            <label>Тип <select aria-label="Тип переміни" value={p.nextScene.transitionType ?? 'blackout'}
              onChange={e => p.updateTransition({ transitionType: e.target.value as TransitionType })}>
              <option value="open">Відкрита</option><option value="blackout">Затемнення</option>
              <option value="curtain">Під завісою</option><option value="interlude">Інтермедія</option>
            </select></label>
            <label>Хто <select aria-label="Хто робить переміну" value={p.nextScene.transitionPerformer ?? 'crew'}
              onChange={e => p.updateTransition({ transitionPerformer: e.target.value as TransitionPerformer })}>
              <option value="crew">Монтувальники</option><option value="actors">Актори</option><option value="combined">Разом</option>
            </select></label>
            <label>Секунди <input key={p.nextScene.id + ':' + (p.nextScene.changeoverDurationSec ?? p.scene.durationSec)} aria-label="Тривалість переміни"
              type="number" min={1} max={600} defaultValue={p.nextScene.changeoverDurationSec ?? p.scene.durationSec}
              onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              onBlur={e => { const durationSec = e.currentTarget.valueAsNumber; if (Number.isFinite(durationSec) && durationSec >= 1 && durationSec <= 600) p.updateTransition({ changeoverDurationSec: durationSec }); else e.currentTarget.value = String(p.nextScene?.changeoverDurationSec ?? p.scene!.durationSec); }} /></label>
            <label>Нотатка <input key={p.nextScene.id + ':' + (p.nextScene.crewNotes ?? '')} aria-label="Нотатка для переміни"
              defaultValue={p.nextScene.crewNotes ?? ''} maxLength={1000} placeholder="Що і куди переносимо?"
              onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              onBlur={e => p.updateTransition({ crewNotes: e.currentTarget.value.trim() })} /></label>
          </div>
        </> : <span className="sc-play-hint">Це остання сцена. Попередню переміну можна програти з попередньої сцени.</span>}
      </>}
      {p.step === 'blocking' && <>
        <label>Роль <select aria-label="Роль для мізансцени" value={p.actorId} onChange={e => p.selectActor(e.target.value)}>
          <option value="">Оберіть роль</option>
          {sortedRoster.map(actor => <option key={actor.id} value={actor.id}>{actor.name}
            {p.scene?.suggestedActorIds?.includes(actor.id) ? ' · у репліках' : ''}
          </option>)}
        </select></label>
        <button type="button" onClick={p.fit} aria-label="Вписати сцену в екран"><Focus size={16} /></button>
        {activeRole && <input key={activeRole.id + ':' + (activeRole.performerName || '')} aria-label="Виконавець ролі"
          defaultValue={activeRole.performerName || ''} placeholder="Виконавець ролі" maxLength={100}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          onBlur={e => { if (e.currentTarget.value.trim() !== (activeRole.performerName ?? '')) p.setPerformer(e.currentTarget.value); }} />}
        {p.actorPlaced && <button type="button" onClick={p.removeRolePlacement}>Прибрати зі сцени</button>}
        <form className="sc-play-role" onSubmit={e => { e.preventDefault(); if (newRole.trim()) { p.addRole(newRole); setNewRole(''); } }}>
          <input aria-label="Ім’я нової ролі" value={newRole} maxLength={65} placeholder="Нова роль" onChange={e => setNewRole(e.target.value)} />
          <button type="submit" disabled={!newRole.trim()}>+ Роль</button>
        </form>
        <span className="sc-play-hint">Оберіть роль і торкніться планшета. Маркер можна перетягнути або пересунути стрілками.</span>
      </>}
    </div>}
  </section>;
}
