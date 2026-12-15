import { memo, useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ClipboardList, FileText, Focus, PanelRight, Plus } from 'lucide-react';
import type { SceneDifference, StageScene } from '../types';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../utils/editorShortcutRouter';
import { QuickSceneSwitcher } from './QuickSceneSwitcher';
import './workspace-action-bar.css';

interface WorkspaceActionBarProps {
  scenes: StageScene[];
  sceneId: string;
  sceneDiff: SceneDifference;
  isChangeover: boolean;
  isInspectorOpen: boolean;
  onSelectScene: (id: string) => void;
  onCreateScene: () => void;
  onAdd: () => void;
  onInspector: () => void;
  onFit: () => void;
  onPassport: () => void;
  onRider: () => void;
  onSchedule: () => void;
}

export const WorkspaceActionBar = memo(function WorkspaceActionBar({
  scenes, sceneId, sceneDiff, isChangeover, isInspectorOpen,
  onSelectScene, onCreateScene, onAdd, onInspector, onFit, onPassport, onRider, onSchedule,
}: WorkspaceActionBarProps) {
  const [documentsOpen, setDocumentsOpen] = useState(false);
  const documentsId = useId();
  const documentsRef = useRef<HTMLDivElement>(null);
  const documentsButton = useRef<HTMLButtonElement>(null);
  const firstDocument = useRef<HTMLButtonElement>(null);
  useEscapeLayer(documentsOpen, ESCAPE_PRIORITY.POPOVER, () => {
    setDocumentsOpen(false);
    documentsButton.current?.focus();
  }, 'workspace-documents');

  useEffect(() => {
    if (!documentsOpen) return;
    firstDocument.current?.focus();
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !documentsRef.current?.contains(event.target)) {
        setDocumentsOpen(false);
      }
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [documentsOpen]);

  const openDocument = (action: () => void) => {
    setDocumentsOpen(false);
    documentsButton.current?.focus();
    action();
  };

  return (
    <nav className="sc-workbar no-print" aria-label="Швидкі дії редактора" data-testid="workspace-actions">
      <div className="sc-workbar-context">
        <span className="sc-workbar-eyebrow">{isChangeover ? 'Переміни' : 'План сцени'}</span>
        <QuickSceneSwitcher
          className="sc-workbar-scenes"
          scenes={scenes}
          currentSceneId={sceneId}
          onSelectScene={onSelectScene}
          onCreateScene={onCreateScene}
          sceneDiff={sceneDiff}
        />
      </div>
      <div className="sc-workbar-tools">
        <button type="button" className="sc-workbar-button sc-workbar-primary" onClick={onAdd} aria-label="Додати об’єкт" title="Додати об’єкт">
          <Plus aria-hidden="true" /><span>Додати</span>
        </button>
        <button type="button" className="sc-workbar-button sc-workbar-fit" onClick={onFit} aria-label="Вписати сцену в екран" title="Вписати сцену в екран">
          <Focus aria-hidden="true" /><span>Вписати</span>
        </button>
        <div ref={documentsRef} className="sc-workbar-docs" onBlur={(event) => {
          if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) {
            setDocumentsOpen(false);
          }
        }}>
          <button ref={documentsButton} type="button" className="sc-workbar-button" aria-expanded={documentsOpen} aria-controls={documentsOpen ? documentsId : undefined} onClick={() => setDocumentsOpen(v => !v)} aria-label="Документи вистави" title="Документи вистави">
            <FileText aria-hidden="true" /><span>Документи</span><ChevronDown className="sc-workbar-caret" aria-hidden="true" />
          </button>
          {documentsOpen && (
            <div id={documentsId} className="sc-workbar-popover" role="group" aria-label="Документи вистави">
              <p>Документи вистави</p>
              <button ref={firstDocument} type="button" disabled={!sceneId} onClick={() => openDocument(onPassport)}>
                <FileText aria-hidden="true" /><span>Паспорт сцени<small>Поточна картина й розміщення</small></span>
              </button>
              <button type="button" onClick={() => openDocument(onRider)}>
                <ClipboardList aria-hidden="true" /><span>Технічний райдер<small>Вимоги до майданчика</small></span>
              </button>
              <button type="button" onClick={() => openDocument(onSchedule)}>
                <ClipboardList aria-hidden="true" /><span>Графік перемін<small>Послідовність і час переходів</small></span>
              </button>
            </div>
          )}
        </div>
        <button type="button" className="sc-workbar-button" onClick={onInspector} aria-expanded={isInspectorOpen} aria-label="Інспектор об’єктів" title="Інспектор об’єктів">
          <PanelRight aria-hidden="true" /><span>Інспектор</span>
        </button>
      </div>
    </nav>
  );
});
