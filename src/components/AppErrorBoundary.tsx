import React from 'react';

interface State {
  error: Error | null;
}

const RELOAD_GUARD_KEY = 'stagecraft_chunk_reload_at';

/** Після нового деплою старі файли-чанки зникають: один раз тихо перезавантажуємо сторінку. */
export function reloadOnceForStaleChunk(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
    if (Date.now() - last < 15000) return false;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

function isChunkError(error: Error): boolean {
  return /dynamically imported module|Importing a module script failed|ChunkLoadError|Failed to fetch dynamically/i.test(
    `${error.name} ${error.message}`
  );
}

/**
 * Останній рубіж: замість білого екрана показуємо зрозуміле повідомлення.
 * Проєкт зберігається в пам'яті браузера автоматично, тому перезавантаження його не втрачає.
 */
export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('StageCraft crashed', error);
    if (isChunkError(error)) reloadOnceForStaleChunk();
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        className="min-h-[100dvh] flex items-center justify-center p-6 bg-[var(--sc-bg,#f4f1ec)] text-[var(--sc-text,#1f1a14)]"
      >
        <div className="w-full max-w-sm space-y-4 text-center">
          <h1 className="text-lg font-semibold">Щось пішло не так</h1>
          <p className="text-sm text-[var(--sc-text-muted,#6b6257)]">
            Ваш проєкт збережено автоматично, його можна відновити після перезавантаження.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              className="min-h-11 rounded-lg bg-[var(--sc-accent-solid,#0f766e)] px-4 text-sm font-semibold text-white"
              onClick={() => window.location.reload()}
            >
              Перезавантажити
            </button>
            <button
              type="button"
              className="min-h-11 rounded-lg border border-[var(--sc-border,#d6d0c6)] px-4 text-sm font-medium"
              onClick={() => this.setState({ error: null })}
            >
              Спробувати ще раз
            </button>
          </div>
        </div>
      </div>
    );
  }
}
