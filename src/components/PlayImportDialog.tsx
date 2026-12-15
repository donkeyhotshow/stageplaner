import { useRef, useState } from 'react';
import { Button, Dialog } from '../design-system';
import type { ProductionProject } from '../types';
import { analyzePlayText, type PlayScene } from '../utils/playSceneAnalysis';
import { createPlayProject } from '../utils/playProject';
import { PLAY_TEXT_LIMIT, readPlayFile } from '../utils/playFile';

export function PlayImportDialog({ onClose, onCreate }: {
  onClose: () => void;
  onCreate: (project: ProductionProject) => void;
}) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [scenes, setScenes] = useState<PlayScene[] | null>(null);
  const [characters, setCharacters] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const key = useRef(0);
  const field = 'w-full min-h-11 rounded-lg px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)]';

  async function importFile(file?: File) {
    if (!file) return;
    const request = ++key.current;
    setBusy(true);
    setError('');
    try {
      const draft = await readPlayFile(file);
      if (request !== key.current) return;
      setText(draft);
      setScenes(null);
      setTitle(previous => previous || file.name.replace(/\.[^.]+$/, '').slice(0, 140));
    } catch (err) {
      if (request === key.current) setError(err instanceof Error ? err.message : 'Не вдалося прочитати файл.');
    } finally {
      if (request === key.current) setBusy(false);
    }
  }

  function analyze() {
    if (!text.trim() || text.length > PLAY_TEXT_LIMIT) return;
    const parsed = analyzePlayText(text);
    if (parsed.scenes.length > 250) {
      setError('Знайдено понад 250 сцен. Імпортуйте п’єсу частинами.');
      return;
    }
    setError('');
    setScenes(parsed.scenes);
    setCharacters(parsed.characters.join(', '));
    setMessage(parsed.detectedHeadings
      ? 'Чернетка за заголовками п’єси. Перевірте назви сцен і список дійових осіб.'
      : 'Заголовків не знайдено. П’єса стала однією сценою. Додайте в текст «Ява 1», «Ява 2» і проаналізуйте повторно або додайте сцени у списку.');
  }

  return <Dialog open onClose={onClose} title="Нова вистава з п’єси" size="lg"
    description="Текст аналізується у браузері. Створюється новий проєкт, без заміни поточного."
    bodyClassName="space-y-3 text-sm" footer={<div className="flex w-full flex-wrap items-center justify-end gap-2">
      <Button onClick={onClose} variant="ghost">Скасувати</Button>
      {!scenes ? <Button variant="outline" onClick={() => onCreate(createPlayProject(title, [{title: 'Сцена 1', text: '', characters: []}], []))}>Почати без п’єси</Button> : null}
      <Button variant="primary" disabled={busy || (!scenes && !text.trim())} onClick={() => scenes
        ? onCreate(createPlayProject(title, scenes, characters.split(/[,;\n]/u)))
        : analyze()}>{scenes ? 'Створити виставу' : 'Розбити на сцени'}</Button>
    </div>}>
    <label className="block">Назва вистави<input value={title} maxLength={140} className={field} onChange={e => setTitle(e.target.value)} /></label>
    {!scenes ? <>
      <label className="block">Файл п’єси (TXT, DOCX, PDF з текстом)
        <input aria-label="Файл п’єси" className={field} type="file" accept=".txt,.md,.docx,.pdf" onChange={e => {
          void importFile(e.target.files?.[0]); e.currentTarget.value = '';
        }} />
      </label>
      <label className="block">Або вставте текст
        <textarea value={text} onChange={e => { setText(e.target.value); setError(''); }} rows={8} maxLength={PLAY_TEXT_LIMIT} disabled={busy}
          className={field + ' resize-y'} placeholder={'Ява 1. Корчма\nОдарка: Хто там?\nМарко: Це я.'} />
      </label>
    </> : <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>Знайдені сцени: {scenes.length}</strong>
        <Button variant="ghost" onClick={() => setScenes(null)}>До тексту</Button>
      </div>
      <p role="status" className="text-[var(--sc-text-muted)]">{message}</p>
      {scenes.map((scene, i) => <div key={i} className="flex flex-wrap gap-1 border-b border-[var(--sc-border)] pb-2">
        <input aria-label={`Назва сцени ${i + 1}`} value={scene.title} maxLength={140}
          className={field + ' flex-1 min-w-0'} onChange={e =>
            setScenes(scenes.map((entry, j) => j === i ? { ...entry, title: e.target.value } : entry))} />
        <Button variant="ghost" disabled={scenes.length < 2} aria-label={`Вилучити сцену ${i + 1}`}
          onClick={() => setScenes(scenes.filter((_, j) => j !== i))}>−</Button>
        {scene.text && <details className="w-full text-[var(--sc-text-muted)]">
          <summary>Фрагмент оригіналу</summary><p className="whitespace-pre-wrap">{scene.text.slice(0, 1400)}{scene.text.length > 1400 ? '…' : ''}</p>
        </details>}
      </div>)}
      <Button variant="outline" disabled={scenes.length >= 250} onClick={() =>
        setScenes([...scenes, { title: `Сцена ${scenes.length + 1}`, text: '', characters: [] }])}>+ Додати сцену</Button>
      <label className="block">Дійові особи (через кому)
        <input value={characters} maxLength={20_000} className={field} onChange={e => setCharacters(e.target.value)} />
      </label>
    </>}
    {busy && <p role="status">Читаємо файл…</p>}
    {error && <p role="alert" className="text-[var(--sc-danger-text)]">{error}</p>}
  </Dialog>;
}
