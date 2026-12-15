import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Check,
  Copy,
  Download,
  Eye,
  Hand,
  Layers,
  Lock,
  Moon,
  MousePointer,
  Plus,
  RotateCw,
  Ruler,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  Accordion,
  AccordionItem,
  Badge,
  BottomSheet,
  BottomSheetSnap,
  Button,
  Checkbox,
  ContextMenu,
  DARK_TOKENS,
  Dialog,
  Drawer,
  Dropdown,
  EmptyState,
  IconButton,
  LIGHT_TOKENS,
  NumericInput,
  Popover,
  SAFE_OBJECT_PALETTE,
  Select,
  Separator,
  Slider,
  Tabs,
  Tooltip,
  getContrastRatio,
} from '../design-system';

export interface DesignSystemShowcaseProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onExit: () => void;
}

export function DesignSystemShowcase({
  theme,
  onToggleTheme,
  onExit,
}: DesignSystemShowcaseProps) {
  const tokens = theme === 'dark' ? DARK_TOKENS : LIGHT_TOKENS;

  const [selectedTool, setSelectedTool] = useState<'select' | 'pan' | 'ruler'>('select');
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetSnap, setSheetSnap] = useState<BottomSheetSnap>('medium');
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);

  const [tabValue, setTabValue] = useState<'object' | 'lighting' | 'layers'>('object');
  const [segTabValue, setSegTabValue] = useState<'director' | 'technician'>('director');

  const [coordX, setCoordX] = useState(1.5);
  const [rotationDeg, setRotationDeg] = useState(45);
  const [selectCategory, setSelectCategory] = useState('structure');
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [gridVisible, setGridVisible] = useState(false);
  const [opacityPct, setOpacityPct] = useState(85);
  const [lastAction, setLastAction] = useState<string>('Очікування дії');

  const contrastAudit = useMemo(() => {
    const active = theme === 'dark' ? DARK_TOKENS : LIGHT_TOKENS;
    return [
      {
        label: 'Основний текст / Surface',
        ratio: getContrastRatio(active.text, active.surface),
        fg: active.text,
        bg: active.surface,
      },
      {
        label: 'Допоміжний текст / Surface',
        ratio: getContrastRatio(active.textMuted, active.surface),
        fg: active.textMuted,
        bg: active.surface,
      },
      {
        label: 'Акцентний текст / Elevated',
        ratio: getContrastRatio(active.accentText, active.elevated),
        fg: active.accentText,
        bg: active.elevated,
      },
      {
        label: 'Primary Button Contrast',
        ratio: getContrastRatio(active.accentContrast, active.accentSolid),
        fg: active.accentContrast,
        bg: active.accentSolid,
      },
      {
        label: 'Warning Text / Surface',
        ratio: getContrastRatio(active.warningText, active.surface),
        fg: active.warningText,
        bg: active.surface,
      },
      {
        label: 'Danger Text / Surface',
        ratio: getContrastRatio(active.dangerText, active.surface),
        fg: active.dangerText,
        bg: active.surface,
      },
    ];
  }, [theme]);

  return (
    <div
      id="design-system-workbench"
      className="w-screen h-[100dvh] flex flex-col overflow-hidden bg-[var(--sc-bg)] text-[var(--sc-text)]"
    >
      {/* Top 48px Architectural Header */}
      <header className="h-12 px-4 border-b border-[var(--sc-border)] bg-[var(--sc-surface)] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft />}
            onClick={onExit}
          >
            До редактора
          </Button>
          <Separator orientation="vertical" className="h-5" />
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-[14px] font-semibold truncate">
              StageCraft Pro — Дизайн-система UI Kit
            </h1>
            <Badge variant="accent" size="sm" mono>
              v1.0
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden md:inline text-[12px] font-mono text-[var(--sc-text-muted)]">
            {lastAction}
          </span>
          <Tabs
            aria-label="Перемикач теми стенду"
            variant="segmented"
            size="sm"
            value={theme}
            onChange={(next) => {
              if (next !== theme) onToggleTheme();
            }}
            items={[
              { id: 'light', label: 'Світла', icon: <Sun /> },
              { id: 'dark', label: 'Темна', icon: <Moon /> },
            ]}
          />
        </div>
      </header>

      {/* Main Scrollable Workbench */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* 1. Design Tokens & Contrast Matrix */}
          <section className="border border-[var(--sc-border)] rounded-[8px] bg-[var(--sc-surface)] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-semibold">1. Кольорові токени та WCAG-контрастність</h2>
                <p className="text-[12px] text-[var(--sc-text-muted)]">
                  Компактна палітра для темного та світлого режимів з кроком сітки 4 px та радіусами 4–8 px.
                </p>
              </div>
              <Badge variant="neutral" size="md" mono>
                Тема: {theme === 'dark' ? 'Dark (#16191E)' : 'Light (#F4F5F7)'}
              </Badge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {[
                { name: 'background', hex: tokens.background },
                { name: 'surface', hex: tokens.surface },
                { name: 'elevated', hex: tokens.elevated },
                { name: 'border', hex: tokens.border },
                { name: 'accent', hex: tokens.accent },
                { name: 'warning', hex: tokens.warning },
                { name: 'danger', hex: tokens.danger },
              ].map((sw) => (
                <div
                  key={sw.name}
                  className="border border-[var(--sc-border)] rounded-[6px] p-2 bg-[var(--sc-bg)] space-y-1.5"
                >
                  <div
                    className="h-8 rounded-[4px] border border-[var(--sc-border)]"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <div className="text-[11px] font-semibold">{sw.name}</div>
                  <div className="text-[11px] font-mono text-[var(--sc-text-muted)]">{sw.hex}</div>
                </div>
              ))}
            </div>

            <Separator />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {contrastAudit.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-[6px] border border-[var(--sc-border-subtle)] bg-[var(--sc-bg)]"
                >
                  <span className="text-[12px] font-medium truncate">{row.label}</span>
                  <Badge variant={row.ratio >= 4.5 ? 'accent' : 'warning'} size="sm" mono>
                    {row.ratio.toFixed(2)}:1 {row.ratio >= 4.5 ? 'AA' : 'Check'}
                  </Badge>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Side-by-Side Theme Preview + Conflict-Free Object Palette */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border border-[var(--sc-border)] rounded-[8px] bg-[var(--sc-surface)] p-4 space-y-3">
              <h2 className="text-[14px] font-semibold">2. Безконфліктна палітра об’єктів vs Помилки</h2>
              <p className="text-[12px] text-[var(--sc-text-muted)]">
                Кольори маркування декорацій не перетинаються з системними індикаторами помилок та попереджень.
              </p>
              <div className="grid grid-cols-4 gap-2">
                {SAFE_OBJECT_PALETTE.map((sw) => (
                  <div
                    key={sw.id}
                    className="flex items-center gap-2 p-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-bg)]"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-[4px] shrink-0"
                      style={{ backgroundColor: sw.hex }}
                    />
                    <span className="text-[12px] truncate">{sw.name}</span>
                  </div>
                ))}
              </div>
              <Separator />
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="danger" size="md" icon={<AlertTriangle />}>
                  Колізія / Критична помилка
                </Badge>
                <Badge variant="warning" size="md" icon={<AlertTriangle />}>
                  Попередження навантаження
                </Badge>
                <Badge variant="accent" size="md" icon={<Check />}>
                  Синхронізовано
                </Badge>
              </div>
            </div>

            <div className="border border-[var(--sc-border)] rounded-[8px] bg-[var(--sc-surface)] p-4 space-y-3">
              <h2 className="text-[14px] font-semibold">3. Типографіка та іконографіка</h2>
              <div className="space-y-2 text-[13px]">
                <div className="flex items-baseline justify-between border-b border-[var(--sc-border-subtle)] pb-1.5">
                  <span className="text-[14px] font-semibold">Основний заголовок панелі</span>
                  <span className="font-mono text-[11px] text-[var(--sc-text-muted)]">14px · SemiBold</span>
                </div>
                <div className="flex items-baseline justify-between border-b border-[var(--sc-border-subtle)] pb-1.5">
                  <span className="text-[13px]">Основний текст інтерфейсу та команд</span>
                  <span className="font-mono text-[11px] text-[var(--sc-text-muted)]">13px · Regular</span>
                </div>
                <div className="flex items-baseline justify-between border-b border-[var(--sc-border-subtle)] pb-1.5">
                  <span className="text-[12px] text-[var(--sc-text-muted)]">Допоміжний підпис та опис</span>
                  <span className="font-mono text-[11px] text-[var(--sc-text-muted)]">11–12px · Muted</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-[13px] tabular-nums">
                    X: +02.45 м · Y: -01.80 м · Z: 0.40 м · 90°
                  </span>
                  <span className="font-mono text-[11px] text-[var(--sc-text-muted)]">IBM Plex Mono</span>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Buttons & IconButtons State Matrix */}
          <section className="border border-[var(--sc-border)] rounded-[8px] bg-[var(--sc-surface)] p-4 space-y-4">
            <h2 className="text-[14px] font-semibold">4. Button та IconButton (усі стани та розміри)</h2>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" size="md" leftIcon={<Plus />} onClick={() => setLastAction('Primary click')}>
                Додати сцену
              </Button>
              <Button variant="secondary" size="md" leftIcon={<Download />} onClick={() => setLastAction('Secondary click')}>
                Експорт PDF
              </Button>
              <Button variant="outline" size="md" selected onClick={() => setLastAction('Selected state')}>
                Вибрано
              </Button>
              <Button variant="ghost" size="md" onClick={() => setLastAction('Ghost click')}>
                Скасувати
              </Button>
              <Button variant="danger" size="md" leftIcon={<Trash2 />} onClick={() => setLastAction('Danger click')}>
                Видалити
              </Button>
              <Button variant="primary" size="md" loading>
                Збереження...
              </Button>
              <Button variant="secondary" size="md" disabled>
                Неактивна
              </Button>
            </div>

            <Separator label="Шкала розмірів: Desktop (28 / 32 / 36 px) та Touch (44 px)" />

            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="outline">Compact 28px</Button>
              <Button size="md" variant="outline">Default 32px</Button>
              <Button size="lg" variant="outline">Comfortable 36px</Button>
              <Button size="touch" variant="primary">Touch Target 44px</Button>

              <Separator orientation="vertical" className="h-7" />

              <Tooltip content="Вибір і перетягування" shortcut="V">
                <IconButton
                  label="Вибір"
                  icon={<MousePointer />}
                  size="lg"
                  selected={selectedTool === 'select'}
                  onClick={() => setSelectedTool('select')}
                />
              </Tooltip>
              <Tooltip content="Панорамування" shortcut="H">
                <IconButton
                  label="Рука"
                  icon={<Hand />}
                  size="lg"
                  selected={selectedTool === 'pan'}
                  onClick={() => setSelectedTool('pan')}
                />
              </Tooltip>
              <Tooltip content="Лінійка" shortcut="U">
                <IconButton
                  label="Лінійка"
                  icon={<Ruler />}
                  size="lg"
                  selected={selectedTool === 'ruler'}
                  onClick={() => setSelectedTool('ruler')}
                />
              </Tooltip>
              <IconButton label="Заблокувати" icon={<Lock />} size="md" variant="outline" disabled />
              <IconButton label="Синхронізація" icon={<Sparkles />} size="md" variant="outline" loading />
              <IconButton label="Touch дія" icon={<Plus />} size="touch" variant="secondary" />
            </div>
          </section>

          {/* 5. Form Controls & Technical Inputs */}
          <section className="border border-[var(--sc-border)] rounded-[8px] bg-[var(--sc-surface)] p-4 space-y-4">
            <h2 className="text-[14px] font-semibold">5. Технічні контролери: NumericInput, Select, Checkbox, Slider</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <NumericInput
                label="Позиція X (Center Line)"
                value={coordX}
                onChange={setCoordX}
                min={-12}
                max={12}
                step={0.25}
                unit="м"
              />
              <NumericInput
                label="Поворот об’єкта"
                value={rotationDeg}
                onChange={setRotationDeg}
                min={0}
                max={360}
                step={15}
                unit="°"
                error={rotationDeg > 300 ? 'Перевірте кут розвороту' : undefined}
              />
              <Select
                label="Категорія елемента"
                value={selectCategory}
                onChange={setSelectCategory}
                options={[
                  { value: 'structure', label: 'Конструкції та станки' },
                  { value: 'furniture', label: 'Меблі' },
                  { value: 'textile', label: 'Текстиль і куліси' },
                  { value: 'lighting', label: 'Світлові прилади' },
                ]}
              />
              <Slider
                label="Прозорість технічного шару"
                value={opacityPct}
                onChange={setOpacityPct}
                min={10}
                max={100}
                step={5}
                unit="%"
              />
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <Checkbox
                checked={snapEnabled}
                onChange={setSnapEnabled}
                label="Прив’язка до сітки (0.5 м)"
                description="Магнітне вирівнювання при перетягуванні"
              />
              <Checkbox
                checked={gridVisible}
                onChange={setGridVisible}
                indeterminate={!gridVisible}
                label="Координатна сітка"
              />
              <Checkbox
                checked={true}
                disabled
                onChange={() => {}}
                label="Фіксований базовий шар (Disabled)"
              />
            </div>
          </section>

          {/* 6. Tabs, Accordion, Menus, Popovers, Dialog, Drawer, BottomSheet & EmptyState */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border border-[var(--sc-border)] rounded-[8px] bg-[var(--sc-surface)] p-4 space-y-4">
              <h2 className="text-[14px] font-semibold">6. Навігація: Tabs та Accordion</h2>
              <Tabs
                value={tabValue}
                onChange={setTabValue}
                items={[
                  { id: 'object', label: 'Об’єкт', icon: <Box /> },
                  { id: 'lighting', label: 'Світло', badge: 4 },
                  { id: 'layers', label: 'Шари', icon: <Layers /> },
                ]}
              />
              <Tabs
                variant="segmented"
                value={segTabValue}
                onChange={setSegTabValue}
                fullWidth
                items={[
                  { id: 'director', label: 'Режим «Режисер»' },
                  { id: 'technician', label: 'Режим «Технік»' },
                ]}
              />
              <Accordion>
                <AccordionItem title="Параметри трансформації" subtitle="X / Y / Z" icon={<SlidersHorizontal />} defaultOpen>
                  <p className="text-[12px] text-[var(--sc-text-muted)]">
                    Вміст секції інспектора відображається з компактним відступом без вкладених карток.
                  </p>
                </AccordionItem>
                <AccordionItem title="Світловий радіус та плями" subtitle="R = 2.5 м" icon={<Eye />}>
                  <p className="text-[12px] text-[var(--sc-text-muted)]">
                    Параметри виносу променя та діаметра світлової плями.
                  </p>
                </AccordionItem>
              </Accordion>
            </div>

            <div className="border border-[var(--sc-border)] rounded-[8px] bg-[var(--sc-surface)] p-4 space-y-4">
              <h2 className="text-[14px] font-semibold">7. Оверлеї, меню та EmptyState</h2>
              <div className="flex flex-wrap items-center gap-2">
                <Dropdown
                  label="Дії сцени"
                  items={[
                    { id: 'dup', label: 'Дублювати об’єкт', icon: <Copy />, shortcut: 'Ctrl+D', onSelect: () => setLastAction('Дублювання') },
                    { id: 'rot', label: 'Повернути +90°', icon: <RotateCw />, shortcut: 'R', onSelect: () => setLastAction('Поворот +90°') },
                    { id: 'del', label: 'Видалити зі сцени', icon: <Trash2 />, shortcut: 'Del', danger: true, dividerBefore: true, onSelect: () => setLastAction('Видалення') },
                  ]}
                />

                <Popover
                  open={popoverOpen}
                  onOpenChange={setPopoverOpen}
                  trigger={
                    <Button
                      variant="outline"
                      size="md"
                      selected={popoverOpen}
                      onClick={() => setPopoverOpen((v) => !v)}
                    >
                      Popover
                    </Button>
                  }
                  content={
                    <div className="w-56 space-y-2 text-[12px]">
                      <div className="font-semibold">Швидкі параметри сітки</div>
                      <Checkbox checked={snapEnabled} onChange={setSnapEnabled} label="Прив’язка 0.5 м" />
                      <div className="flex justify-end pt-1">
                        <Button size="sm" variant="primary" onClick={() => setPopoverOpen(false)}>
                          Готово
                        </Button>
                      </div>
                    </div>
                  }
                />

                <Button variant="outline" size="md" onClick={() => setDialogOpen(true)}>
                  Dialog
                </Button>
                <Button variant="outline" size="md" onClick={() => setDrawerOpen(true)}>
                  Drawer
                </Button>
                <Button variant="outline" size="md" onClick={() => setSheetOpen(true)}>
                  BottomSheet
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setCtxMenu({ x: rect.left, y: rect.bottom + 6 });
                  }}
                >
                  ContextMenu
                </Button>
              </div>

              <EmptyState
                compact
                icon={<Layers />}
                title="Об’єкт не вибрано"
                description="Клікніть елемент на планшеті сцени, щоб редагувати координати та світлові параметри."
                action={
                  <Button size="sm" variant="primary" leftIcon={<Plus />} onClick={() => setLastAction('Відкриття каталогу')}>
                    Додати декорацію
                  </Button>
                }
              />
            </div>
          </section>
        </div>
      </main>

      {/* Live Overlay Previews */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Налаштування сцени"
        description="Уніфіковане модальне вікно з підтримкою обох тем та Esc-закриттям."
        footer={
          <>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Скасувати
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setLastAction('Dialog підтверджено');
                setDialogOpen(false);
              }}
            >
              Застосувати
            </Button>
          </>
        }
      >
        <p className="text-[var(--sc-text-muted)]">
          Модальні діалоги використовують суцільну поверхню <code className="font-mono">--sc-surface</code>, чітку межу <code className="font-mono">1px</code> та скруглення <code className="font-mono">8px</code>.
        </p>
      </Dialog>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Бічна панель інспектора"
        subtitle="Ширина 340 px · Адаптується до теми"
      >
        <div className="space-y-4">
          <NumericInput label="Ширина планшета" value={12} onChange={() => {}} unit="м" />
          <NumericInput label="Глибина планшета" value={8} onChange={() => {}} unit="м" />
        </div>
      </Drawer>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Мобільний інспектор (Touch 44 px)"
        snapPoint={sheetSnap}
        onSnapPointChange={setSheetSnap}
      >
        <div className="space-y-3">
          <p className="text-[12px] text-[var(--sc-text-muted)]">
            Поточний режим висоти: <span className="font-mono">{sheetSnap}</span>
          </p>
          <Button size="touch" variant="primary" fullWidth onClick={() => setSheetOpen(false)}>
            Готово
          </Button>
        </div>
      </BottomSheet>

      <ContextMenu
        open={Boolean(ctxMenu)}
        position={ctxMenu}
        onClose={() => setCtxMenu(null)}
        header="Контекстне меню об’єкта"
        items={[
          { id: 'c-dup', label: 'Дублювати', icon: <Copy />, shortcut: 'Ctrl+D', onSelect: () => setLastAction('Context: Дублювати') },
          { id: 'c-rot', label: 'Повернути +90°', icon: <RotateCw />, shortcut: 'R', onSelect: () => setLastAction('Context: +90°') },
          { id: 'c-lock', label: 'Заблокувати', icon: <Lock />, shortcut: 'L', onSelect: () => setLastAction('Context: Lock') },
          { id: 'c-del', label: 'Видалити', icon: <Trash2 />, shortcut: 'Del', danger: true, dividerBefore: true, onSelect: () => setLastAction('Context: Del') },
        ]}
      />
    </div>
  );
}
