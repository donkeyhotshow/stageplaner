import { StageCraftSettings } from './types/settings';
import { PlanUnderlayConfig } from './types/importPlan';

export type UserProfile = 'director' | 'technician';

export type ElementCategory = 
  | 'furniture'   // Меблі (стіл, стілець, крісло, диван, трон, шафа...)
  | 'structure'   // Сценічні конструкції (куб, станок 40см, станок 80см, поміст...)
  | 'textile'     // Текстиль (куліси, задник, падуга, завіса)
  | 'scenery'     // Інше / бутафорія (дзеркало, скриня, ліхтар, колона...)
  | 'lighting';   // Зони світлових приладів (прожектори, світлові плями)

export interface SceneryItem {
  id: string;
  name: string;
  category: ElementCategory;
  width: number;       // meters
  depth: number;       // meters
  height: number;      // meters (Z-height of the object itself)
  isPlatform?: boolean;// Can actors stand on it?
  platformHeight?: number; // e.g. 0.4m or 0.8m
  zElevation?: number; // default initial elevation above stage floor (e.g. 0.8m when placed on a riser)
  material?: string;   // e.g. 'дерево', 'сталь', 'оксамит', 'камінь'
  weight: number;      // kg
  color: string;       // Hex
  shape?: 'rectangle' | 'circle' | 'line';
  notes?: string;
  customSvgPath?: string; // Custom SVG silhouette path string
  generatedByAI?: boolean;
  sourcePrompt?: string;
  isLoadBearing?: boolean; // Станок / несучий поміст
  maxLoadKg?: number;      // Максимально допустиме навантаження (кг)
  isImported?: boolean;    // Позначка імпортованого об'єкта
  defaultLightRadius?: number; // Типовий радіус світлової плями (м)
  defaultBeamOffset?: number;  // Типовий винос променя вздовж напрямку повороту (м)
}

export interface ActorProfile {
  id: string;
  name: string;
  performerName?: string;
  initials: string;   // e.g. "М", "Я", "Г"
  color: string;      // Token color
  roleDescription?: string;
  iconType?: 'initials' | 'user' | 'star' | 'crowd';
  isCrowd?: boolean;  // Масовка / Хор / Варта
}

export interface Point {
  x: number;
  y: number;
}

export interface ActorPlacement {
  actorId: string;
  instanceId: string;
  x: number;          // meters (0 is Center Line)
  y: number;          // meters (0 is Plaster Line)
  rotation: number;   // 0 - 360 degrees (gaze orientation)
  z: number;          // meters (0 on stage floor, 0.4 on platform, etc.)
  visible: boolean;
  waypoints?: Point[];// Intermediate movement path: [pt1, pt2, ...]
  actionNote?: string;// e.g. "Вхід з лівої куліси", "Сідає на поміст"
  label?: string;     // Додатковий підпис (наприклад, "Варта 1")
}

export interface StagePlacement {
  instanceId: string;
  elementId: string;
  name?: string;
  x: number;          // meters
  y: number;          // meters
  rotation: number;   // degrees 0 - 360
  scaleX: number;
  scaleY: number;
  z: number;          // elevation in meters
  opacity: number;
  lock?: boolean;     // Lock element against accidental modification
  locked?: boolean;   // Alias for lock state
  isLocked?: boolean; // Primary lock flag (Apple HIG & StageCraft Pro standard)
  visible: boolean;
  visuallyHidden?: boolean; // Visual eye-hide in Layers panel (keeps item in active scene & safety checks)
  zOrder: number;
  dropShadow?: boolean; // Toggle 2D depth drop shadow for this item (default true)
  customNotes?: string;
  customColor?: string;
  colorLabel?: string; // Organizational color label hex for visual grouping on stage plan
  tag?: string;        // Organizational tag name for grouping scenery items
  customWidth?: number;
  customDepth?: number;
  generatedByAI?: boolean;
  sourcePrompt?: string;
  isMaster?: boolean; // Стаціонарна базова декорація (Master Layer) - постійна на всі картини
  layer?: 'master' | 'scene'; // Master (стаціонарний) vs Scene (динамічний реквізит картини)
  sceneOverrides?: Record<string, Partial<StagePlacement>>; // Overrides for specific scenes if detached or tweaked locally
  ignoredSafetyFlags?: {
    overload?: boolean;
    boundary?: boolean;
  };
  isImported?: boolean;
  lightRadius?: number;     // Індивідуальний радіус освітлення прожектора (м)
  lightBeamOffset?: number; // Винос променя прожектора за кутом повороту (м)
}

export type PlacementChangeAction =
  | 'create'
  | 'move'
  | 'rotate'
  | 'scale'
  | 'z-order'
  | 'elevation'
  | 'property'
  | 'lock'
  | 'revert';

export type TrackablePlacementSnapshot = Pick<
  StagePlacement,
  | 'x'
  | 'y'
  | 'z'
  | 'rotation'
  | 'scaleX'
  | 'scaleY'
  | 'zOrder'
  | 'visible'
  | 'isLocked'
  | 'customColor'
  | 'customNotes'
  | 'colorLabel'
  | 'tag'
>;

export interface PlacementChangeLogEntry {
  id: string;
  timestamp: number;
  userId?: string;
  action: PlacementChangeAction;
  summary: string;
  prevState: Partial<TrackablePlacementSnapshot>;
  newState: Partial<TrackablePlacementSnapshot>;
}

export type TransitionType = 
  | 'blackout'   // Затемнення (Blackout)
  | 'open'       // Відкрита переміна на очах глядача
  | 'curtain'    // Під завісою (Антракт)
  | 'interlude'; // Музична інтермедія / Пауза

export type TransitionPerformer = 
  | 'crew'       // Монтувальна служба
  | 'actors'     // Ігрова (переставляють самі актори)
  | 'combined';  // Спільно (монтувальники + актори)

export type EasingType = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'Linear' | 'Ease-in' | 'Ease-out' | 'Ease-in-out';

export interface StageScene {
  id: string;
  pictureId: string;  // Parent Picture (Картина)
  number: string;     // e.g. "Сцена 1"
  title: string;
  description: string;
  durationSec: number;
  easing?: EasingType;
  sceneryProps: StagePlacement[];
  actors: ActorPlacement[];
  suggestedActorIds?: string[]; // Дійові особи, визначені за репліками під час імпорту п’єси.
  changeoverDurationSec?: number; // Тривалість переміни з попередньої сцени.
  transitionType?: TransitionType;
  transitionPerformer?: TransitionPerformer;
  directorNotes?: string;
  lightingNotes?: string;
  actorNotes?: string;
  crewNotes?: string;
  locked?: boolean;
  isMasterScene?: boolean; // Якщо ця сцена є базовим планом / Master layout
  objectChangeLogs?: Record<string, PlacementChangeLogEntry[]>; // Останні зміни по instanceId (не роздуває StagePlacement)
}

export interface PictureGroup {
  id: string;
  number: string;     // e.g. "Картина 1"
  title: string;
  sceneIds: string[]; // Ordered list of scene IDs
}

export interface LayerVisibility {
  scenery: boolean;   // Декорації та станки
  furniture: boolean; // Меблі та бутафорія
  coordinates: boolean;// Координати на об'єктах (X, Y)
  grid: boolean;      // Сітка планшета сцени
  showChanges: boolean;// Режим "Показати зміни" (ghosts & diffs)
  showOnlyChanges?: boolean; // Приховує об'єкти, які не змінювались
  snapToGrid: boolean;// Прив'язка до сітки (крок 0.5 м)
  masterLayer?: boolean; // Показувати стаціонарні (Master) декорації
  sceneLayer?: boolean;  // Показувати динамічний реквізит картини
  actors?: boolean;      // Показувати фігурки акторів на планшеті
  blockingArrows?: boolean; // Показувати стрілки траєкторій мізансцен
  technicalOpacity?: number; // 0.1 to 1.0 (default 0.85) - global technical layers opacity
  autoDimTechnical?: boolean; // Auto-dim technical layers (grid, sightlines, datum) to <= 20% during drag
  sightlines?: boolean; // Показувати лінії видимості (Sightlines)
  smartGuides?: boolean; // Розумні магнітні напрямні (CL, PL, краї об'єктів та рівні інтервали)
  sceneryLabels?: boolean; // Плаваючі підписи назв реквізиту над кожним об'єктом (профіль «Технік»)
  dropShadows?: boolean; // Глобальне відображення тіней декорацій для глибини у 2D-вигляді (default true)
  categoryOutlines?: boolean; // Автоматичні кольорові контури об'єктів за їх категорією (default true)
  categoryOutlineColors?: Partial<Record<ElementCategory, string>>; // Кастомні кольори контурів за категорією
  categoryVisibility?: Partial<Record<ElementCategory, boolean>>; // Індивідуальна видимість шару по категорії
  lighting?: boolean; // Показувати спеціальний шар світлових приладів (прожекторів) та плям
  lightingRadius?: boolean; // Показувати радіус освітлення прожекторів як напівпрозорі кола та зони перекриття
}

export interface StagePreset {
  id: string;
  name: string;
  categoryName: string;
  description: string;
  width: number;
  depth: number;
  apronDepth: number;
  wingsWidth: number;
  rearDepth?: number;
  prosceniumWidth: number;
  suitableFor: string;
}

export interface StageDimensions {
  width: number;          // Main acting width in meters (e.g. 12m)
  depth: number;          // Main acting depth in meters (e.g. 8m)
  apronDepth: number;     // Авансцена (e.g. 2.2m)
  wingsWidth: number;     // Кишені сценічні (e.g. 3.5m)
  rearDepth: number;      // Задній план (e.g. 1.8m)
  prosceniumWidth: number;// Дзеркало сцени (e.g. 10.4m)
  gridStep: number;       // 0.25, 0.5, 1.0 m
  snapToGrid: boolean;
  presetId?: string;      // ID типового розміру (small, medium, large, opera, custom)
  maxTotalWeightKg?: number; // Граничне сумарне навантаження на планшет сцени (кг)
  maxHeightZ?: number;       // Гранична габаритна висота (м)
}

export interface SceneDifference {
  sceneryAdded: StagePlacement[];
  sceneryRemoved: StagePlacement[];
  sceneryMoved: { from: StagePlacement; to: StagePlacement; distance: number; rotDelta: number }[];
  sceneryStatic: StagePlacement[];
  actorsAdded: ActorPlacement[];
  actorsRemoved: ActorPlacement[];
  actorsMoved: { from: ActorPlacement; to: ActorPlacement; distance: number }[];
  actorsStatic: ActorPlacement[];
}

export interface GroupedDiffItem {
  elementId: string;
  name: string;
  count: number;
  instances: StagePlacement[];
  category?: ElementCategory;
  details?: string;
}

export interface GroupedSceneDiff {
  added: GroupedDiffItem[];
  removed: GroupedDiffItem[];
  moved: {
    item: StagePlacement;
    name: string;
    distance: number;
    rotDelta: number;
    from: StagePlacement;
    to: StagePlacement;
  }[];
  summaryText: string;
}

export interface SizePreset {
  id: string;
  label: string;
  category: ElementCategory;
  width: number;
  depth: number;
  height?: number;
  isPlatform?: boolean;
}

export interface ProductionProject {
  version: string;
  id: string;
  title: string;
  author: string;
  director: string;
  scenographer?: string;
  dimensions: StageDimensions;
  catalog: SceneryItem[];
  actorsRoster: ActorProfile[];
  pictures: PictureGroup[];
  scenes: StageScene[];
  masterScenery?: StagePlacement[]; // Стаціонарні базові декорації вистави (Master Layer)
  schemaVersion?: number;
  readOnly?: boolean;
  settings?: StageCraftSettings;
  objectChangeLogs?: Record<string, PlacementChangeLogEntry[]>;
  planUnderlay?: PlanUnderlayConfig;
  createdAt: string;
  updatedAt: string;
}
