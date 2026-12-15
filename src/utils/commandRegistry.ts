import type { LucideIcon } from 'lucide-react';
import {
  MousePointer,
  BoxSelect,
  Hand,
  Plus,
  Ruler,
  Magnet,
  SlidersHorizontal,
  Undo2,
  Redo2,
  Copy,
  Trash2,
  RotateCw,
  Lock,
  Shield,
  AlertTriangle,
  Sliders,
  AlignCenterHorizontal,
  AlignLeft,
  AlignRight,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignVerticalDistributeCenter,
  ArrowUp,
  ArrowDown,
  ChevronsUp,
  ChevronsDown,
  Palette,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Scan,
  Grid,
  Armchair,
  Landmark,
  Lightbulb,
  CircleDot,
  Clapperboard,
  Wrench,
  Maximize2,
  PanelRight,
  PanelBottom,
  Keyboard,
  Download,
  Layers,
  ArrowRightLeft,
  Play,
  FilePlus2,
  Command,
  Compass,
  MoveDiagonal,
  Sun,
} from 'lucide-react';

/**
 * Unified Command Registry for StageCraft Pro
 * Single source of truth for command IDs, Ukrainian titles, Lucide icons,
 * descriptions, keyboard shortcuts, visibility & availability rules,
 * Undo/Redo semantics, and execution handlers across all toolbars, menus,
 * context menus, Command Palette (Ctrl+K), and keyboard shortcuts.
 */

export type CommandId =
  | 'tool.select'
  | 'tool.marquee'
  | 'tool.pan'
  | 'tool.add'
  | 'tool.ruler'
  | 'tool.snap'
  | 'tool.view'
  | 'edit.undo'
  | 'edit.redo'
  | 'edit.duplicate'
  | 'edit.delete'
  | 'edit.rotate90'
  | 'edit.toggleLock'
  | 'edit.toggleMaster'
  | 'edit.zOrderUp'
  | 'edit.zOrderDown'
  | 'edit.zOrderFront'
  | 'edit.zOrderBack'
  | 'edit.separateCollision'
  | 'edit.openProperties'
  | 'edit.batchColor'
  | 'edit.alignGroup'
  | 'edit.alignLeft'
  | 'edit.alignCenterH'
  | 'edit.alignRight'
  | 'edit.alignTop'
  | 'edit.alignCenterV'
  | 'edit.alignBottom'
  | 'edit.distributeH'
  | 'edit.distributeV'
  | 'lighting.widenBeam'
  | 'lighting.narrowBeam'
  | 'lighting.extendThrow'
  | 'lighting.shortenThrow'
  | 'lighting.focusCenter'
  | 'lighting.resetPreset'
  | 'view.zoomIn'
  | 'view.zoomOut'
  | 'view.zoomReset'
  | 'view.fitScreen'
  | 'view.toggleGrid'
  | 'view.toggleSnapGrid'
  | 'view.toggleSmartGuides'
  | 'view.toggleFurniture'
  | 'view.toggleScenery'
  | 'view.toggleLighting'
  | 'view.toggleLightingRadius'
  | 'view.profileDirector'
  | 'view.profileTechnician'
  | 'workspace.commandPalette'
  | 'workspace.toggleMaximize'
  | 'workspace.toggleInspector'
  | 'workspace.toggleTimeline'
  | 'workspace.openShortcuts'
  | 'workspace.openPassport'
  | 'mode.stage'
  | 'mode.changeover'
  | 'scene.playPause'
  | 'scene.add';

export type CommandCategory =
  | 'tools'
  | 'edit'
  | 'align'
  | 'lighting'
  | 'view'
  | 'workspace'
  | 'scene';

export interface CommandUndoRule {
  recordsHistory: boolean;
  mode: 'history-step' | 'batch-history' | 'non-undoable' | 'ui-state';
  description: string;
}

export interface CommandAvailabilityContext {
  selectedCount: number;
  isAllLocked?: boolean;
  hasAnyUnlocked?: boolean;
  hasCollision?: boolean;
  isSelectedColliding?: boolean;
  isLightingSelected?: boolean;
  allSelectedAreLighting?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  canZOrderUp?: boolean;
  canZOrderDown?: boolean;
  canSeparateCollision?: boolean;
  isPlaying?: boolean;
  isFocusMode?: boolean;
  isInspectorOpen?: boolean;
  isTimelineCollapsed?: boolean;
  workspaceMode?: 'stage' | 'changeover';
  profile?: 'director' | 'technician';
  snapToGrid?: boolean;
  smartGuides?: boolean;
}

export interface CommandHandlerMap {
  setTool?: (tool: 'select' | 'marquee' | 'pan' | 'ruler') => void;
  toggleQuickAdd?: () => void;
  toggleSnapMenu?: () => void;
  toggleViewMenu?: () => void;
  undo?: () => void;
  redo?: () => void;
  duplicateSelected?: () => void;
  deleteSelected?: () => void;
  rotateSelected?: (deltaDeg: number) => void;
  toggleLockSelected?: () => void;
  toggleMasterSelected?: () => void;
  stepZOrder?: (direction: 'up' | 'down' | 'front' | 'back') => void;
  separateCollision?: () => void;
  openProperties?: () => void;
  openBatchProperties?: () => void;
  alignSelected?: (alignment: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom') => void;
  distributeSelected?: (distribution: 'horizontal' | 'vertical') => void;
  adjustLightingBeam?: (patch: { radiusDelta?: number; offsetDelta?: number; focusCenter?: boolean; reset?: boolean }) => void;
  zoomIn?: () => void;
  zoomOut?: () => void;
  zoomReset?: () => void;
  fitScreen?: () => void;
  toggleGrid?: () => void;
  toggleSnapGrid?: () => void;
  toggleSmartGuides?: () => void;
  toggleFurniture?: () => void;
  toggleScenery?: () => void;
  toggleLighting?: () => void;
  toggleLightingRadius?: () => void;
  setProfile?: (profile: 'director' | 'technician') => void;
  openCommandPalette?: () => void;
  toggleMaximizeWorkspace?: () => void;
  toggleInspector?: () => void;
  toggleTimeline?: () => void;
  openShortcuts?: () => void;
  openPassport?: () => void;
  setWorkspaceMode?: (mode: 'stage' | 'changeover') => void;
  togglePlay?: () => void;
  addScene?: () => void;
}

export interface CommandDefinition {
  id: CommandId;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  description: string;
  shortcut?: string;
  keys?: string[];
  category: CommandCategory;
  undoRule: CommandUndoRule;
  requiresSelection?: boolean;
  requiresMultiSelection?: boolean;
  requiresThreePlusSelection?: boolean;
  requiresUnlocked?: boolean;
  isVisible: (ctx: CommandAvailabilityContext) => boolean;
  isEnabled: (ctx: CommandAvailabilityContext) => boolean;
  handler: (handlers: CommandHandlerMap, ctx?: CommandAvailabilityContext) => boolean;
}

const RULE_HISTORY_STEP: CommandUndoRule = {
  recordsHistory: true,
  mode: 'history-step',
  description: 'Записується як крок історії сцени (Undo/Redo)',
};

const RULE_BATCH_HISTORY: CommandUndoRule = {
  recordsHistory: true,
  mode: 'batch-history',
  description: 'Атомарний пакетний крок у стеку Undo/Redo',
};

const RULE_UI_STATE: CommandUndoRule = {
  recordsHistory: false,
  mode: 'ui-state',
  description: 'Змінює стан інтерфейсу без запису в історію сцени',
};

const RULE_NON_UNDOABLE: CommandUndoRule = {
  recordsHistory: false,
  mode: 'non-undoable',
  description: 'Керує самим стеком скасування або метаданими проєкту',
};

const ALWAYS_VISIBLE = () => true;
const ALWAYS_ENABLED = () => true;
const VISIBLE_WHEN_SELECTED = (ctx: CommandAvailabilityContext) => ctx.selectedCount >= 1;
const VISIBLE_WHEN_SINGLE = (ctx: CommandAvailabilityContext) => ctx.selectedCount === 1;
const VISIBLE_WHEN_MULTI = (ctx: CommandAvailabilityContext) => ctx.selectedCount >= 2;
const VISIBLE_WHEN_THREE_PLUS = (ctx: CommandAvailabilityContext) => ctx.selectedCount >= 3;
const VISIBLE_WHEN_LIGHTING = (ctx: CommandAvailabilityContext) => Boolean(ctx.isLightingSelected);
const VISIBLE_WHEN_COLLISION = (ctx: CommandAvailabilityContext) =>
  Boolean(ctx.isSelectedColliding || (ctx.selectedCount === 0 && ctx.hasCollision));

const ENABLED_WHEN_SELECTED = (ctx: CommandAvailabilityContext) => ctx.selectedCount >= 1;
const ENABLED_WHEN_UNLOCKED_SELECTION = (ctx: CommandAvailabilityContext) =>
  ctx.selectedCount >= 1 && !ctx.isAllLocked;
const ENABLED_WHEN_MULTI_UNLOCKED = (ctx: CommandAvailabilityContext) =>
  ctx.selectedCount >= 2 && !ctx.isAllLocked;

export const COMMAND_CATEGORY_LABELS: Record<CommandCategory, string> = {
  tools: 'Інструменти планшета',
  edit: 'Операції з обʼєктами',
  align: 'Вирівнювання та розподіл',
  lighting: 'Світлові прилади',
  view: 'Вигляд і привʼязки',
  workspace: 'Робочий простір',
  scene: 'Сцени та переміни',
};

export const COMMAND_REGISTRY: Record<CommandId, CommandDefinition> = {
  'tool.select': {
    id: 'tool.select',
    label: 'Вибір і переміщення',
    shortLabel: 'Вибір',
    icon: MousePointer,
    description: 'Інструмент «Вибір» і перетягування об’єктів',
    shortcut: 'V',
    keys: ['V'],
    category: 'tools',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.setTool?.('select');
      return Boolean(h.setTool);
    },
  },
  'tool.marquee': {
    id: 'tool.marquee',
    label: 'Виділення рамкою',
    shortLabel: 'Рамка',
    icon: BoxSelect,
    description: 'Виділення рамкою: протягніть прямокутник для групового вибору',
    shortcut: 'M',
    keys: ['M'],
    category: 'tools',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.setTool?.('marquee');
      return Boolean(h.setTool);
    },
  },
  'tool.pan': {
    id: 'tool.pan',
    label: 'Рука (панорамування)',
    shortLabel: 'Рука',
    icon: Hand,
    description: 'Інструмент «Рука» для панорамування планшета сцени',
    shortcut: 'H',
    keys: ['H'],
    category: 'tools',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.setTool?.('pan');
      return Boolean(h.setTool);
    },
  },
  'tool.add': {
    id: 'tool.add',
    label: 'Додати декорацію або реквізит',
    shortLabel: 'Додати',
    icon: Plus,
    description: 'Швидке додавання декорації з каталогу на сцену',
    shortcut: '+',
    keys: ['+'],
    category: 'tools',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleQuickAdd?.();
      return Boolean(h.toggleQuickAdd);
    },
  },
  'tool.ruler': {
    id: 'tool.ruler',
    label: 'Лінійка вимірювань',
    shortLabel: 'Лінійка',
    icon: Ruler,
    description: 'Виміряти відстань між точками на планшеті сцени',
    shortcut: 'U',
    keys: ['U'],
    category: 'tools',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.setTool?.('ruler');
      return Boolean(h.setTool);
    },
  },
  'tool.snap': {
    id: 'tool.snap',
    label: 'Прив’язки та крок сітки',
    shortLabel: 'Прив’язки',
    icon: Magnet,
    description: 'Налаштування прив’язки до сітки, кроку та розумних напрямних',
    category: 'tools',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      if (h.toggleSnapMenu) {
        h.toggleSnapMenu();
        return true;
      }
      h.toggleSnapGrid?.();
      return Boolean(h.toggleSnapGrid);
    },
  },
  'tool.view': {
    id: 'tool.view',
    label: 'Вигляд і візуальні шари',
    shortLabel: 'Вигляд',
    icon: SlidersHorizontal,
    description: 'Налаштування сітки, контурів, світлових зон, тіней та теми планшета',
    category: 'tools',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleViewMenu?.();
      return Boolean(h.toggleViewMenu);
    },
  },
  'edit.undo': {
    id: 'edit.undo',
    label: 'Скасувати',
    shortLabel: 'Скасувати',
    icon: Undo2,
    description: 'Скасувати останню дію на сцені (Undo)',
    shortcut: 'Ctrl+Z',
    keys: ['Ctrl', 'Z'],
    category: 'edit',
    undoRule: RULE_NON_UNDOABLE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: (ctx) => Boolean(ctx.canUndo),
    handler: (h) => {
      h.undo?.();
      return Boolean(h.undo);
    },
  },
  'edit.redo': {
    id: 'edit.redo',
    label: 'Повторити',
    shortLabel: 'Повторити',
    icon: Redo2,
    description: 'Повторити скасовану дію (Redo)',
    shortcut: 'Ctrl+Y',
    keys: ['Ctrl', 'Y'],
    category: 'edit',
    undoRule: RULE_NON_UNDOABLE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: (ctx) => Boolean(ctx.canRedo),
    handler: (h) => {
      h.redo?.();
      return Boolean(h.redo);
    },
  },
  'edit.duplicate': {
    id: 'edit.duplicate',
    label: 'Дублювати (+0.4 м)',
    shortLabel: 'Дублювати',
    icon: Copy,
    description: 'Дублювати виділений об’єкт зі зміщенням (+0.4 м)',
    shortcut: 'Ctrl+D',
    keys: ['Ctrl', 'D'],
    category: 'edit',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    isVisible: VISIBLE_WHEN_SELECTED,
    isEnabled: ENABLED_WHEN_SELECTED,
    handler: (h) => {
      h.duplicateSelected?.();
      return Boolean(h.duplicateSelected);
    },
  },
  'edit.delete': {
    id: 'edit.delete',
    label: 'Видалити зі сцени',
    shortLabel: 'Видалити',
    icon: Trash2,
    description: 'Видалити виділений елемент зі сцени (заблоковані захищені)',
    shortcut: 'Del',
    keys: ['Delete'],
    category: 'edit',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_SELECTED,
    isEnabled: ENABLED_WHEN_UNLOCKED_SELECTION,
    handler: (h) => {
      h.deleteSelected?.();
      return Boolean(h.deleteSelected);
    },
  },
  'edit.rotate90': {
    id: 'edit.rotate90',
    label: 'Повернути на +90°',
    shortLabel: '+90°',
    icon: RotateCw,
    description: 'Повернути виділені об’єкти на +90° за годинниковою стрілкою',
    shortcut: 'R',
    keys: ['R'],
    category: 'edit',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_SELECTED,
    isEnabled: ENABLED_WHEN_UNLOCKED_SELECTION,
    handler: (h) => {
      h.rotateSelected?.(90);
      return Boolean(h.rotateSelected);
    },
  },
  'edit.toggleLock': {
    id: 'edit.toggleLock',
    label: 'Зафіксувати / Розблокувати',
    shortLabel: 'Фіксація',
    icon: Lock,
    description: 'Заблокувати або розблокувати переміщення та видалення виділеного',
    shortcut: 'L',
    keys: ['L'],
    category: 'edit',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    isVisible: VISIBLE_WHEN_SELECTED,
    isEnabled: ENABLED_WHEN_SELECTED,
    handler: (h) => {
      h.toggleLockSelected?.();
      return Boolean(h.toggleLockSelected);
    },
  },
  'edit.toggleMaster': {
    id: 'edit.toggleMaster',
    label: 'Базовий шар (Master / Scene)',
    shortLabel: 'Шар',
    icon: Shield,
    description: 'Прикріпити або відʼєднати обʼєкт від усіх сцен вистави',
    category: 'edit',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    isVisible: VISIBLE_WHEN_SINGLE,
    isEnabled: ENABLED_WHEN_SELECTED,
    handler: (h) => {
      h.toggleMasterSelected?.();
      return Boolean(h.toggleMasterSelected);
    },
  },
  'edit.zOrderUp': {
    id: 'edit.zOrderUp',
    label: 'На рівень вище (Z+1)',
    shortLabel: 'Вище',
    icon: ArrowUp,
    description: 'Підняти обʼєкт на один рівень перекриття',
    shortcut: ']',
    keys: [']'],
    category: 'edit',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    isVisible: VISIBLE_WHEN_SINGLE,
    isEnabled: (ctx) => ctx.selectedCount === 1 && (ctx.canZOrderUp ?? true),
    handler: (h) => {
      h.stepZOrder?.('up');
      return Boolean(h.stepZOrder);
    },
  },
  'edit.zOrderDown': {
    id: 'edit.zOrderDown',
    label: 'На рівень нижче (Z-1)',
    shortLabel: 'Нижче',
    icon: ArrowDown,
    description: 'Опустити обʼєкт на один рівень перекриття',
    shortcut: '[',
    keys: ['['],
    category: 'edit',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    isVisible: VISIBLE_WHEN_SINGLE,
    isEnabled: (ctx) => ctx.selectedCount === 1 && (ctx.canZOrderDown ?? true),
    handler: (h) => {
      h.stepZOrder?.('down');
      return Boolean(h.stepZOrder);
    },
  },
  'edit.zOrderFront': {
    id: 'edit.zOrderFront',
    label: 'На передній план (поверх усіх)',
    shortLabel: 'Поверх',
    icon: ChevronsUp,
    description: 'Перемістити обʼєкт поверх усіх інших на планшеті',
    shortcut: 'Shift+]',
    keys: ['Shift', ']'],
    category: 'edit',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    isVisible: VISIBLE_WHEN_SINGLE,
    isEnabled: (ctx) => ctx.selectedCount === 1 && (ctx.canZOrderUp ?? true),
    handler: (h) => {
      h.stepZOrder?.('front');
      return Boolean(h.stepZOrder);
    },
  },
  'edit.zOrderBack': {
    id: 'edit.zOrderBack',
    label: 'На задній план (на самий низ)',
    shortLabel: 'На низ',
    icon: ChevronsDown,
    description: 'Перемістити обʼєкт під усі інші елементи сцени',
    shortcut: 'Shift+[',
    keys: ['Shift', '['],
    category: 'edit',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    isVisible: VISIBLE_WHEN_SINGLE,
    isEnabled: (ctx) => ctx.selectedCount === 1 && (ctx.canZOrderDown ?? true),
    handler: (h) => {
      h.stepZOrder?.('back');
      return Boolean(h.stepZOrder);
    },
  },
  'edit.separateCollision': {
    id: 'edit.separateCollision',
    label: 'Розвести колізію',
    shortLabel: 'Розвести',
    icon: AlertTriangle,
    description: 'Безпечно змістити обʼєкт на найближче вільне місце без порушень меж і навантажень',
    category: 'edit',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_COLLISION,
    isEnabled: (ctx) =>
      Boolean(ctx.isSelectedColliding || ctx.hasCollision) &&
      !ctx.isAllLocked &&
      (ctx.canSeparateCollision ?? true),
    handler: (h) => {
      h.separateCollision?.();
      return Boolean(h.separateCollision);
    },
  },
  'edit.openProperties': {
    id: 'edit.openProperties',
    label: 'Параметри обʼєкта',
    shortLabel: 'Параметри',
    icon: Sliders,
    description: 'Відкрити деталі та точні координати в інспекторі',
    shortcut: 'Enter',
    keys: ['Enter'],
    category: 'edit',
    undoRule: RULE_UI_STATE,
    requiresSelection: true,
    isVisible: VISIBLE_WHEN_SELECTED,
    isEnabled: ENABLED_WHEN_SELECTED,
    handler: (h) => {
      h.openProperties?.();
      return Boolean(h.openProperties);
    },
  },
  'edit.batchColor': {
    id: 'edit.batchColor',
    label: 'Пакетна зміна властивостей',
    shortLabel: 'Пакетно',
    icon: Palette,
    description: 'Пакетно змінити колір, маркування, тег або прозорість для всієї групи',
    category: 'edit',
    undoRule: RULE_BATCH_HISTORY,
    requiresSelection: true,
    requiresMultiSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_MULTI,
    isEnabled: ENABLED_WHEN_MULTI_UNLOCKED,
    handler: (h) => {
      h.openBatchProperties?.();
      return Boolean(h.openBatchProperties);
    },
  },
  'edit.alignGroup': {
    id: 'edit.alignGroup',
    label: 'Вирівняти групу',
    shortLabel: 'Вирівняти',
    icon: AlignCenterHorizontal,
    description: 'Групове вирівнювання та рівномірний розподіл',
    category: 'align',
    undoRule: RULE_BATCH_HISTORY,
    requiresSelection: true,
    requiresMultiSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_MULTI,
    isEnabled: ENABLED_WHEN_MULTI_UNLOCKED,
    handler: (h) => {
      h.alignSelected?.('center-h');
      return Boolean(h.alignSelected);
    },
  },
  'edit.alignLeft': {
    id: 'edit.alignLeft',
    label: 'Вирівняти по лівому краю',
    shortLabel: 'Вліво',
    icon: AlignLeft,
    description: 'Вирівняти виділені обʼєкти по лівому краю',
    category: 'align',
    undoRule: RULE_BATCH_HISTORY,
    requiresSelection: true,
    requiresMultiSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_MULTI,
    isEnabled: ENABLED_WHEN_MULTI_UNLOCKED,
    handler: (h) => {
      h.alignSelected?.('left');
      return Boolean(h.alignSelected);
    },
  },
  'edit.alignCenterH': {
    id: 'edit.alignCenterH',
    label: 'Вирівняти по центру X (CL)',
    shortLabel: 'Центр X',
    icon: AlignCenterHorizontal,
    description: 'Вирівняти групу по центральній осі X',
    category: 'align',
    undoRule: RULE_BATCH_HISTORY,
    requiresSelection: true,
    requiresMultiSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_MULTI,
    isEnabled: ENABLED_WHEN_MULTI_UNLOCKED,
    handler: (h) => {
      h.alignSelected?.('center-h');
      return Boolean(h.alignSelected);
    },
  },
  'edit.alignRight': {
    id: 'edit.alignRight',
    label: 'Вирівняти по правому краю',
    shortLabel: 'Вправо',
    icon: AlignRight,
    description: 'Вирівняти виділені обʼєкти по правому краю',
    category: 'align',
    undoRule: RULE_BATCH_HISTORY,
    requiresSelection: true,
    requiresMultiSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_MULTI,
    isEnabled: ENABLED_WHEN_MULTI_UNLOCKED,
    handler: (h) => {
      h.alignSelected?.('right');
      return Boolean(h.alignSelected);
    },
  },
  'edit.alignTop': {
    id: 'edit.alignTop',
    label: 'Вирівняти по арьєру (Upstage)',
    shortLabel: 'Арьєр ↑',
    icon: AlignStartVertical,
    description: 'Вирівняти групу по задньому плану сцени',
    category: 'align',
    undoRule: RULE_BATCH_HISTORY,
    requiresSelection: true,
    requiresMultiSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_MULTI,
    isEnabled: ENABLED_WHEN_MULTI_UNLOCKED,
    handler: (h) => {
      h.alignSelected?.('top');
      return Boolean(h.alignSelected);
    },
  },
  'edit.alignCenterV': {
    id: 'edit.alignCenterV',
    label: 'Вирівняти по центру глибини (Y)',
    shortLabel: 'Центр Y',
    icon: AlignCenterVertical,
    description: 'Вирівняти групу по середині глибини сцени',
    category: 'align',
    undoRule: RULE_BATCH_HISTORY,
    requiresSelection: true,
    requiresMultiSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_MULTI,
    isEnabled: ENABLED_WHEN_MULTI_UNLOCKED,
    handler: (h) => {
      h.alignSelected?.('center-v');
      return Boolean(h.alignSelected);
    },
  },
  'edit.alignBottom': {
    id: 'edit.alignBottom',
    label: 'Вирівняти по рампі (Downstage)',
    shortLabel: 'Рампа ↓',
    icon: AlignEndVertical,
    description: 'Вирівняти групу по передньому краю сцени',
    category: 'align',
    undoRule: RULE_BATCH_HISTORY,
    requiresSelection: true,
    requiresMultiSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_MULTI,
    isEnabled: ENABLED_WHEN_MULTI_UNLOCKED,
    handler: (h) => {
      h.alignSelected?.('bottom');
      return Boolean(h.alignSelected);
    },
  },
  'edit.distributeH': {
    id: 'edit.distributeH',
    label: 'Розподілити рівномірно по ширині',
    shortLabel: 'По ширині',
    icon: AlignHorizontalDistributeCenter,
    description: 'Рівні інтервали між трьома і більше обʼєктами по осі X',
    category: 'align',
    undoRule: RULE_BATCH_HISTORY,
    requiresSelection: true,
    requiresThreePlusSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_THREE_PLUS,
    isEnabled: (ctx) => ctx.selectedCount >= 3 && !ctx.isAllLocked,
    handler: (h) => {
      h.distributeSelected?.('horizontal');
      return Boolean(h.distributeSelected);
    },
  },
  'edit.distributeV': {
    id: 'edit.distributeV',
    label: 'Розподілити рівномірно по глибині',
    shortLabel: 'По глибині',
    icon: AlignVerticalDistributeCenter,
    description: 'Рівні інтервали між трьома і більше обʼєктами по осі Y',
    category: 'align',
    undoRule: RULE_BATCH_HISTORY,
    requiresSelection: true,
    requiresThreePlusSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_THREE_PLUS,
    isEnabled: (ctx) => ctx.selectedCount >= 3 && !ctx.isAllLocked,
    handler: (h) => {
      h.distributeSelected?.('vertical');
      return Boolean(h.distributeSelected);
    },
  },
  'lighting.widenBeam': {
    id: 'lighting.widenBeam',
    label: 'Збільшити радіус променя (+0.5 м)',
    shortLabel: '+0.5м радіус',
    icon: Sun,
    description: 'Розширити світлову пляму прожектора на 0.5 м',
    shortcut: 'Alt+]',
    keys: ['Alt', ']'],
    category: 'lighting',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_LIGHTING,
    isEnabled: (ctx) => Boolean(ctx.isLightingSelected) && !ctx.isAllLocked,
    handler: (h) => {
      h.adjustLightingBeam?.({ radiusDelta: 0.5 });
      return Boolean(h.adjustLightingBeam);
    },
  },
  'lighting.narrowBeam': {
    id: 'lighting.narrowBeam',
    label: 'Зменшити радіус променя (-0.5 м)',
    shortLabel: '-0.5м радіус',
    icon: CircleDot,
    description: 'Звузити світлову пляму прожектора на 0.5 м',
    shortcut: 'Alt+[',
    keys: ['Alt', '['],
    category: 'lighting',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_LIGHTING,
    isEnabled: (ctx) => Boolean(ctx.isLightingSelected) && !ctx.isAllLocked,
    handler: (h) => {
      h.adjustLightingBeam?.({ radiusDelta: -0.5 });
      return Boolean(h.adjustLightingBeam);
    },
  },
  'lighting.extendThrow': {
    id: 'lighting.extendThrow',
    label: 'Збільшити дальність променя (+0.5 м)',
    shortLabel: 'Далі +0.5м',
    icon: MoveDiagonal,
    description: 'Змістити центр світлової плями вперед за напрямком прожектора',
    category: 'lighting',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_LIGHTING,
    isEnabled: (ctx) => Boolean(ctx.isLightingSelected) && !ctx.isAllLocked,
    handler: (h) => {
      h.adjustLightingBeam?.({ offsetDelta: 0.5 });
      return Boolean(h.adjustLightingBeam);
    },
  },
  'lighting.shortenThrow': {
    id: 'lighting.shortenThrow',
    label: 'Зменшити дальність променя (-0.5 м)',
    shortLabel: 'Ближче -0.5м',
    icon: MoveDiagonal,
    description: 'Наблизити центр світлової плями до приладу',
    category: 'lighting',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_LIGHTING,
    isEnabled: (ctx) => Boolean(ctx.isLightingSelected) && !ctx.isAllLocked,
    handler: (h) => {
      h.adjustLightingBeam?.({ offsetDelta: -0.5 });
      return Boolean(h.adjustLightingBeam);
    },
  },
  'lighting.focusCenter': {
    id: 'lighting.focusCenter',
    label: 'Навести промінь на центр сцени',
    shortLabel: 'На центр',
    icon: Compass,
    description: 'Повернути вибрані прожектори у напрямку геометричного центру сцени',
    category: 'lighting',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_LIGHTING,
    isEnabled: (ctx) => Boolean(ctx.isLightingSelected) && !ctx.isAllLocked,
    handler: (h) => {
      h.adjustLightingBeam?.({ focusCenter: true });
      return Boolean(h.adjustLightingBeam);
    },
  },
  'lighting.resetPreset': {
    id: 'lighting.resetPreset',
    label: 'Скинути налаштування променя',
    shortLabel: 'Скинути промінь',
    icon: RotateCcw,
    description: 'Відновити стандартний радіус та винос променя з каталогу',
    category: 'lighting',
    undoRule: RULE_HISTORY_STEP,
    requiresSelection: true,
    requiresUnlocked: true,
    isVisible: VISIBLE_WHEN_LIGHTING,
    isEnabled: (ctx) => Boolean(ctx.isLightingSelected) && !ctx.isAllLocked,
    handler: (h) => {
      h.adjustLightingBeam?.({ reset: true });
      return Boolean(h.adjustLightingBeam);
    },
  },
  'view.zoomIn': {
    id: 'view.zoomIn',
    label: 'Збільшити масштаб',
    icon: ZoomIn,
    description: 'Наблизити планшет сцени',
    shortcut: 'Ctrl+=',
    keys: ['Ctrl', '='],
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.zoomIn?.();
      return Boolean(h.zoomIn);
    },
  },
  'view.zoomOut': {
    id: 'view.zoomOut',
    label: 'Зменшити масштаб',
    icon: ZoomOut,
    description: 'Віддалити планшет сцени',
    shortcut: 'Ctrl+-',
    keys: ['Ctrl', '-'],
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.zoomOut?.();
      return Boolean(h.zoomOut);
    },
  },
  'view.zoomReset': {
    id: 'view.zoomReset',
    label: 'Масштаб 100%',
    icon: RotateCcw,
    description: 'Перемкнути масштаб планшета на 100%',
    shortcut: 'Shift+0',
    keys: ['Shift', '0'],
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.zoomReset?.();
      return Boolean(h.zoomReset);
    },
  },
  'view.fitScreen': {
    id: 'view.fitScreen',
    label: 'Вписати планшет у вікно',
    icon: Scan,
    description: 'Автоматично масштабувати сцену по центру екрана',
    shortcut: '0',
    keys: ['0'],
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.fitScreen?.();
      return Boolean(h.fitScreen);
    },
  },
  'view.toggleGrid': {
    id: 'view.toggleGrid',
    label: 'Координатна сітка',
    icon: Grid,
    description: 'Швидке перемикання видимості координатної сітки',
    shortcut: '3',
    keys: ['3'],
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleGrid?.();
      return Boolean(h.toggleGrid);
    },
  },
  'view.toggleSnapGrid': {
    id: 'view.toggleSnapGrid',
    label: 'Привʼязка до сітки',
    shortLabel: 'Сітка-магніт',
    icon: Magnet,
    description: 'Увімкнути або вимкнути магнітну привʼязку до кроку сітки',
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleSnapGrid?.();
      return Boolean(h.toggleSnapGrid);
    },
  },
  'view.toggleSmartGuides': {
    id: 'view.toggleSmartGuides',
    label: 'Розумні напрямні (CL / PL)',
    shortLabel: 'Напрямні',
    icon: Compass,
    description: 'Вирівнювання по центральній осі, червоній лінії та краях сусідніх обʼєктів',
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleSmartGuides?.();
      return Boolean(h.toggleSmartGuides);
    },
  },
  'view.toggleFurniture': {
    id: 'view.toggleFurniture',
    label: 'Шар меблів',
    icon: Armchair,
    description: 'Швидке перемикання видимості шару меблів',
    shortcut: '4',
    keys: ['4'],
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleFurniture?.();
      return Boolean(h.toggleFurniture);
    },
  },
  'view.toggleScenery': {
    id: 'view.toggleScenery',
    label: 'Шар декорацій',
    icon: Landmark,
    description: 'Швидке перемикання видимості шару сценічних декорацій',
    shortcut: '5',
    keys: ['5'],
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleScenery?.();
      return Boolean(h.toggleScenery);
    },
  },
  'view.toggleLighting': {
    id: 'view.toggleLighting',
    label: 'Шар світлових зон',
    icon: Lightbulb,
    description: 'Швидке перемикання видимості світлових плям і прожекторів',
    shortcut: '6',
    keys: ['6'],
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleLighting?.();
      return Boolean(h.toggleLighting);
    },
  },
  'view.toggleLightingRadius': {
    id: 'view.toggleLightingRadius',
    label: 'Радіус освітлення прожекторів',
    icon: CircleDot,
    description: 'Перемикання напівпрозорих кіл радіуса освітлення та зон перекриття',
    shortcut: '7',
    keys: ['7'],
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleLightingRadius?.();
      return Boolean(h.toggleLightingRadius);
    },
  },
  'view.profileDirector': {
    id: 'view.profileDirector',
    label: 'Відображення «Режисер»',
    icon: Clapperboard,
    description: 'Мінімалістичний чистий планшет, лише силуети',
    shortcut: '1',
    keys: ['1'],
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.setProfile?.('director');
      return Boolean(h.setProfile);
    },
  },
  'view.profileTechnician': {
    id: 'view.profileTechnician',
    label: 'Відображення «Технік»',
    icon: Wrench,
    description: 'Координатна сітка, мітки X/Y/Z, колізії, габарити',
    shortcut: '2',
    keys: ['2'],
    category: 'view',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.setProfile?.('technician');
      return Boolean(h.setProfile);
    },
  },
  'workspace.commandPalette': {
    id: 'workspace.commandPalette',
    label: 'Палітра команд',
    shortLabel: 'Команди',
    icon: Command,
    description: 'Швидкий пошук та запуск будь-якої команди редактора',
    shortcut: 'Ctrl+K',
    keys: ['Ctrl', 'K'],
    category: 'workspace',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.openCommandPalette?.();
      return Boolean(h.openCommandPalette);
    },
  },
  'workspace.toggleMaximize': {
    id: 'workspace.toggleMaximize',
    label: 'Повний екран',
    shortLabel: 'Фокус',
    icon: Maximize2,
    description: 'Приховати або повернути панелі для максимальної площі сцени',
    shortcut: 'F',
    keys: ['F'],
    category: 'workspace',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleMaximizeWorkspace?.();
      return Boolean(h.toggleMaximizeWorkspace);
    },
  },
  'workspace.toggleInspector': {
    id: 'workspace.toggleInspector',
    label: 'Панель інспектора',
    shortLabel: 'Інспектор',
    icon: PanelRight,
    description: 'Відкрити або згорнути праву панель параметрів',
    shortcut: 'I',
    keys: ['I'],
    category: 'workspace',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleInspector?.();
      return Boolean(h.toggleInspector);
    },
  },
  'workspace.toggleTimeline': {
    id: 'workspace.toggleTimeline',
    label: 'Стрічка сцен',
    shortLabel: 'Сцени',
    icon: PanelBottom,
    description: 'Згорнути або розгорнути нижню стрічку сцен',
    shortcut: 'T',
    keys: ['T'],
    category: 'workspace',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.toggleTimeline?.();
      return Boolean(h.toggleTimeline);
    },
  },
  'workspace.openShortcuts': {
    id: 'workspace.openShortcuts',
    label: 'Довідка (гарячі клавіші)',
    shortLabel: 'Довідка',
    icon: Keyboard,
    description: 'Відкрити довідник клавіатурних скорочень',
    shortcut: '?',
    keys: ['?'],
    category: 'workspace',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.openShortcuts?.();
      return Boolean(h.openShortcuts);
    },
  },
  'workspace.openPassport': {
    id: 'workspace.openPassport',
    label: 'Паспорт сцени та експорт',
    shortLabel: 'Експорт',
    icon: Download,
    description: 'Експорт плану у PDF / SVG / PNG та режисерські нотатки',
    category: 'workspace',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.openPassport?.();
      return Boolean(h.openPassport);
    },
  },
  'mode.stage': {
    id: 'mode.stage',
    label: 'Робочий режим «Планшет»',
    shortLabel: 'Планшет',
    icon: Layers,
    description: 'Редагування сценографії, координат та світла на планшеті',
    category: 'workspace',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.setWorkspaceMode?.('stage');
      return Boolean(h.setWorkspaceMode);
    },
  },
  'mode.changeover': {
    id: 'mode.changeover',
    label: 'Робочий режим «Переміни»',
    shortLabel: 'Переміни',
    icon: ArrowRightLeft,
    description: 'Порівняння перестановок між сценами, монтаж і графік змін',
    category: 'workspace',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.setWorkspaceMode?.('changeover');
      return Boolean(h.setWorkspaceMode);
    },
  },
  'scene.playPause': {
    id: 'scene.playPause',
    label: 'Відтворити перестановку',
    icon: Play,
    description: 'Анімація переходу до наступної сцени',
    shortcut: 'Space',
    keys: ['Space'],
    category: 'scene',
    undoRule: RULE_UI_STATE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.togglePlay?.();
      return Boolean(h.togglePlay);
    },
  },
  'scene.add': {
    id: 'scene.add',
    label: 'Додати нову сцену',
    icon: FilePlus2,
    description: 'Створити наступну сцену вистави з автонумерацією',
    category: 'scene',
    undoRule: RULE_NON_UNDOABLE,
    isVisible: ALWAYS_VISIBLE,
    isEnabled: ALWAYS_ENABLED,
    handler: (h) => {
      h.addScene?.();
      return Boolean(h.addScene);
    },
  },
};

export const ALL_COMMANDS: CommandDefinition[] = Object.values(COMMAND_REGISTRY);

export function getCommandTooltip(id: CommandId, customLabel?: string): string {
  const cmd = COMMAND_REGISTRY[id];
  const base = customLabel || cmd.label;
  return cmd.shortcut ? `${base} (${cmd.shortcut})` : base;
}

export function isCommandVisible(
  id: CommandId,
  ctx: CommandAvailabilityContext
): boolean {
  return COMMAND_REGISTRY[id].isVisible(ctx);
}

export function canExecuteCommand(
  id: CommandId,
  ctx: CommandAvailabilityContext
): boolean {
  return COMMAND_REGISTRY[id].isEnabled(ctx);
}

export function executeRegisteredCommand(
  id: CommandId,
  handlers: CommandHandlerMap,
  ctx: CommandAvailabilityContext
): boolean {
  const cmd = COMMAND_REGISTRY[id];
  if (!cmd.isVisible(ctx) || !cmd.isEnabled(ctx)) {
    return false;
  }
  return cmd.handler(handlers, ctx);
}

/**
 * Checks whether focus currently resides in a text, numeric, or select input element
 * so keyboard editing never collides with global editor hotkeys.
 */
export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  if (el.isContentEditable) return true;
  const role = typeof el.getAttribute === 'function' ? el.getAttribute('role') : null;
  if (role === 'textbox' || role === 'spinbutton' || role === 'combobox' || role === 'searchbox') {
    return true;
  }
  return false;
}

export function isInteractiveControlTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'BUTTON' || tag === 'A') return true;
  const role = typeof el.getAttribute === 'function' ? el.getAttribute('role') : null;
  return role === 'button' || role === 'tab' || role === 'menuitem' || role === 'menuitemcheckbox';
}

export interface KeyboardMatchOptions {
  isModalOpen?: boolean;
  isPaletteOpen?: boolean;
}

/**
 * Matches a KeyboardEvent to a registered shortcut command or editor navigation action.
 * Protects text/numeric inputs, active controls, and open modal dialogs from shortcut conflicts.
 */
export function matchKeyboardCommand(
  e: KeyboardEvent,
  options: KeyboardMatchOptions = {}
): CommandId | 'edit.escape' | 'nudge' | null {
  const key = (e.key || '').toLowerCase();
  const hasModifier = e.ctrlKey || e.metaKey;

  // Global Command Palette toggle (Ctrl+K / Cmd+K)
  if (hasModifier && !e.altKey && !e.shiftKey && key === 'k') {
    return 'workspace.commandPalette';
  }

  // Escape always propagates to close topmost palette/menu/dialog/focus mode
  if (e.key === 'Escape') {
    return 'edit.escape';
  }

  // While Command Palette or a modal dialog is open, suppress canvas/tool shortcuts
  if (options.isPaletteOpen || options.isModalOpen) {
    return null;
  }

  // Strictly preserve native text, numeric, and select input editing (including Ctrl+Z/Y/Delete/Arrows)
  if (isEditableKeyboardTarget(e.target)) {
    return null;
  }

  if (hasModifier && !e.altKey && key === 'z' && !e.shiftKey) return 'edit.undo';
  if ((hasModifier && !e.altKey && key === 'y') || (hasModifier && !e.altKey && key === 'z' && e.shiftKey)) {
    return 'edit.redo';
  }
  if (hasModifier && !e.altKey && key === 'd') return 'edit.duplicate';
  if (hasModifier && !e.altKey && (e.key === '=' || e.key === '+')) return 'view.zoomIn';
  if (hasModifier && !e.altKey && e.key === '-') return 'view.zoomOut';

  // Alt-modified lighting adjustments
  if (!hasModifier && e.altKey && !e.shiftKey) {
    if (e.key === ']') return 'lighting.widenBeam';
    if (e.key === '[') return 'lighting.narrowBeam';
    return null;
  }

  if (hasModifier || e.altKey) return null;

  // Shift-modified commands (note: '?' and '+' are typed with Shift on standard layouts)
  if (e.shiftKey) {
    if (e.key === '?' || e.key === '/') return 'workspace.openShortcuts';
    if (e.key === '+') return 'tool.add';
    if (e.key === '0' || e.key === ')') return 'view.zoomReset';
    if (e.key === ']' || e.key === '}') return 'edit.zOrderFront';
    if (e.key === '[' || e.key === '{') return 'edit.zOrderBack';
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      return 'nudge';
    }
    return null;
  }

  // Avoid hijacking Space / Enter when focus sits on a button/tab/menu item
  if ((e.key === ' ' || e.key === 'Enter') && isInteractiveControlTarget(e.target)) {
    return null;
  }

  if (e.key === 'Enter') return 'edit.openProperties';
  if (key === 'r') return 'edit.rotate90';
  if (key === 'l') return 'edit.toggleLock';
  if (key === 'i') return 'workspace.toggleInspector';
  if (key === 't') return 'workspace.toggleTimeline';
  if (e.key === ']') return 'edit.zOrderUp';
  if (e.key === '[') return 'edit.zOrderDown';
  if (e.key === '0') return 'view.fitScreen';
  if (key === '1') return 'view.profileDirector';
  if (key === '2') return 'view.profileTechnician';
  if (key === '3') return 'view.toggleGrid';
  if (key === '4') return 'view.toggleFurniture';
  if (key === '5') return 'view.toggleScenery';
  if (key === '6') return 'view.toggleLighting';
  if (key === '7') return 'view.toggleLightingRadius';
  if (e.key === '?') return 'workspace.openShortcuts';
  if (key === 'v') return 'tool.select';
  if (key === 'm') return 'tool.marquee';
  if (key === 'h') return 'tool.pan';
  if (key === 'u') return 'tool.ruler';
  if (e.key === '+' || e.key === '=') return 'tool.add';
  if (key === 'f') return 'workspace.toggleMaximize';
  if (e.key === ' ') return 'scene.playPause';
  if (e.key === 'Delete' || e.key === 'Backspace') return 'edit.delete';
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    return 'nudge';
  }

  return null;
}
