import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function read(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

function runPhase3ArchitectureTests() {
  const appSrc = read('src/App.tsx');
  const inspectorSrc = read('src/components/PropertyInspector.tsx');
  const libraryWrapperSrc = read('src/components/LibraryCatalogPanel.tsx');
  const quickAddSrc = read('src/components/QuickAddPopover.tsx');
  const bottomSheetSrc = read('src/components/BottomSheetDrawer.tsx');
  const catalogBrowserSrc = read('src/components/SceneryCatalogBrowser.tsx');
  const objectPanelSrc = read('src/components/inspector/ObjectInspectorPanel.tsx');
  const viteConfigSrc = read('vite.config.ts');

  // 1. Unified SceneryCatalogBrowser replaces duplicate catalog UIs
  assert.ok(
    !fs.existsSync(path.resolve(process.cwd(), 'src/components/InventorySidebar.tsx')),
    'InventorySidebar.tsx must be deleted'
  );
  assert.ok(libraryWrapperSrc.includes('SceneryCatalogBrowser'));
  assert.ok(quickAddSrc.includes('SceneryCatalogBrowser'));
  assert.ok(bottomSheetSrc.includes('SceneryCatalogBrowser'));
  assert.ok(inspectorSrc.includes('SceneryCatalogBrowser'));
  assert.ok(
    !quickAddSrc.includes('onOpenFullCatalog'),
    'Quick Add must not hand off to a competing inspector catalog route'
  );
  assert.ok(
    catalogBrowserSrc.includes('className="grid grid-cols-4 gap-0.5'),
    'Collection navigation must be available consistently in compact and full catalog views'
  );
  assert.ok(
    !catalogBrowserSrc.includes("VIEW_TABS.filter((tab) => tab.id !== 'all')"),
    'Compact catalog must not use a separate collection-navigation implementation'
  );

  // SceneryCatalogBrowser covers required views, 5 categories, silhouettes, and bottom rare actions
  for (const label of ['Усі', 'Обрані', 'Нещодавні', 'Власні']) {
    assert.ok(catalogBrowserSrc.includes(label), `Missing catalog view tab: ${label}`);
  }
  for (const cat of ['Меблі', 'Сценічні конструкції', 'Текстиль', 'Декорації', 'Світло']) {
    assert.ok(catalogBrowserSrc.includes(cat), `Missing catalog category: ${cat}`);
  }
  assert.ok(catalogBrowserSrc.includes('ScenerySilhouette'));
  assert.ok(catalogBrowserSrc.includes('useCatalogPreferences'));
  assert.ok(catalogBrowserSrc.includes('onCreateCustomScenery'));
  assert.ok(catalogBrowserSrc.includes('onOpenImportPlan'));
  assert.ok(catalogBrowserSrc.includes('onOpenAiGenerator'));

  // Duplicate mobile create scenery state/modal removed from App.tsx
  assert.ok(
    !appSrc.includes('isMobileCreateSceneryOpen'),
    'App.tsx must not retain duplicate isMobileCreateSceneryOpen state'
  );

  // 2. Decomposed PropertyInspector & modular sub-panels
  const inspectorLines = inspectorSrc.split('\n').length;
  assert.ok(
    inspectorLines <= 400,
    `PropertyInspector.tsx should be slim shell (<= 400 lines), got ${inspectorLines}`
  );

  const subPanels = [
    'src/components/inspector/SectionAccordion.tsx',
    'src/components/inspector/SceneInspectorPanel.tsx',
    'src/components/inspector/ObjectInspectorPanel.tsx',
    'src/components/inspector/GroupInspectorPanel.tsx',
    'src/components/inspector/LayersInspectorPanel.tsx',
    'src/components/inspector/HistoryInspectorPanel.tsx',
  ];
  for (const file of subPanels) {
    assert.ok(fs.existsSync(path.resolve(process.cwd(), file)), `Missing inspector sub-panel: ${file}`);
  }

  // Specialized lighting vs physical filtering in ObjectInspectorPanel
  assert.ok(objectPanelSrc.includes('isLightingItem'));
  assert.ok(objectPanelSrc.includes('isNonPhysical'));
  assert.ok(objectPanelSrc.includes('!isNonPhysical'), 'Physical safety section must be skipped for non-physical/light objects');
  assert.ok(objectPanelSrc.includes('useInspectorSections') || inspectorSrc.includes('useInspectorSections'));
  const sectionAccordionSrc = read('src/components/inspector/SectionAccordion.tsx');
  assert.ok(sectionAccordionSrc.includes('min-h-11'), 'Inspector section headers must meet the 44px touch target');
  assert.ok(sectionAccordionSrc.includes('aria-controls'), 'Inspector section triggers must identify their controlled content');
  assert.ok(sectionAccordionSrc.includes('aria-labelledby'), 'Inspector section content must be labelled by its trigger');
  assert.ok(objectPanelSrc.includes("aria-pressed={isLocked}"), 'Object lock state must be exposed as a pressed toggle');
  assert.ok(objectPanelSrc.includes('applySingleUpdate({ visible:'), 'Visibility changes must respect object lock and master edit scope');

  // Single LayerManagementPanel mount through LayersInspectorPanel
  const layersMatches = inspectorSrc.match(/<LayersInspectorPanel/g) || [];
  assert.equal(layersMatches.length, 1, 'LayersInspectorPanel should mount once in PropertyInspector');

  // 3. Lazy-loaded modals/overlays & Vite manualChunks code splitting
  const lazyTargets = [
    'QuickAddPopover',
    'BottomSheetDrawer',
    'TechnicalRiderModal',
    'ProductionWizardModal',
    'QuickShiftModal',
    'ScenePassportModal',
    'ChangeoverScheduleModal',
    'KeyboardShortcutsModal',
    'AiSceneryPromptModal',
    'StageResizeModal',
    'RecoveryPromptModal',
    'ImportPlanWizardModal',
    'CommandPalette',
  ];
  for (const name of lazyTargets) {
    assert.ok(
      appSrc.includes(`const ${name} = React.lazy`),
      `${name} in App.tsx must use React.lazy`
    );
  }
  assert.ok(appSrc.includes('React.Suspense'), 'App.tsx must wrap lazy overlays with React.Suspense');
  assert.ok(viteConfigSrc.includes('manualChunks'), 'vite.config.ts must configure manualChunks');

  // The product ships a single light architectural theme; dark mode is not an available UI state.
  const appHeaderSrc = read('src/components/AppHeader.tsx');
  const leftToolbarSrc = read('src/components/LeftToolbar.tsx');
  const showcaseSrc = read('src/components/DesignSystemShowcase.tsx');
  const themeCssSrc = read('src/index.css');
  assert.ok(appSrc.includes("const theme = 'light' as const"), 'Application theme must remain light');
  assert.ok(!appSrc.includes('stagecraft_theme'), 'Legacy persisted dark theme preference must not be restored');
  assert.ok(!appHeaderSrc.includes('onToggleTheme'), 'Header must not expose a theme switch');
  assert.ok(!leftToolbarSrc.includes('onToggleTheme'), 'Left toolbar must not expose a theme switch');
  assert.ok(!showcaseSrc.includes('Перемикач теми стенду'), 'Design-system showcase must not expose a dark theme selector');
  assert.ok(!themeCssSrc.includes('.dark {'), 'Dark theme token override must not be available');
  const quickAddPopoverSrc = read('src/components/QuickAddPopover.tsx');
  const stageCanvasSrc = read('src/components/StageCanvas.tsx');
  const blueprintSrc = read('src/components/canvas/StageBlueprintSvg.tsx');
  assert.ok(themeCssSrc.includes('.sc-drafting-canvas'), 'Workspace canvas must use the architectural drafting grid');
  assert.ok(themeCssSrc.includes('#356DE6'), 'Primary selection and focus accent must use drafting blue');
  assert.ok(quickAddPopoverSrc.includes('lg:w-[244px]'), 'Desktop catalog must remain a compact left-side palette');
  assert.ok(catalogBrowserSrc.includes('aspect-square max-h-[88px]'), 'Catalog items must use square visual previews');
  assert.ok(stageCanvasSrc.includes('sc-drafting-canvas'), 'Stage canvas must apply the drafting-grid surface');
  assert.ok(blueprintSrc.includes("fill={isLight ? '#FFFFFF' : '#221F1C'}"), 'Stage plan floor must use a clean white drafting surface');
  assert.ok(stageCanvasSrc.includes('absolute top-14 right-3 z-20 flex items-center gap-1 p-1.5'), 'Zoom controls must remain visible on phone, tablet and desktop');
  assert.ok(stageCanvasSrc.includes('setScale(42)'), 'Zoom reset must return to the documented 100% scale');
  assert.ok(stageCanvasSrc.includes('min-[1024px]:w-9 min-[1024px]:h-9'), 'Zoom controls must use larger touch targets below desktop breakpoint');
  assert.ok(leftToolbarSrc.includes('w-[60px] relative flex flex-col'), 'Tool rail must use the compact 60px desktop width');
  assert.ok(read('src/components/AppHeader.tsx').includes('h-11 sm:h-9 px-2 sm:px-4'), 'Workspace mode tabs must remain 44px on touch layouts');
  assert.ok(leftToolbarSrc.includes('w-full h-11 px-1'), 'Primary tool buttons must provide 44px touch targets');
  assert.ok(catalogBrowserSrc.includes('h-11 min-[1024px]:h-8'), 'Catalog collection controls must use 44px touch targets on touch layouts');
  const objectInspectorSrc = read('src/components/inspector/ObjectInspectorPanel.tsx');
  assert.ok(objectInspectorSrc.includes('w-11 h-11 min-[1024px]:w-6 min-[1024px]:h-6'), 'Inspector icon actions must use 44px touch targets below desktop breakpoint');
  assert.ok(objectInspectorSrc.includes('h-11 min-[1024px]:h-8'), 'Inspector controls must use consistent touch sizing on tablet');
  const propertyInspectorSrc = read('src/components/PropertyInspector.tsx');
  assert.ok(propertyInspectorSrc.includes('h-11 min-[1024px]:h-7'), 'Mobile inspector tabs must use 44px touch targets');
  assert.ok(propertyInspectorSrc.includes('w-11 h-11 min-[1024px]:w-8'), 'Mobile inspector collapse control must use 44px touch target');
  assert.ok(catalogBrowserSrc.includes('w-11 h-11 min-[1024px]:w-8'), 'Catalog layout toggles must use 44px touch targets');
  assert.ok(leftToolbarSrc.includes('  Sun,'), 'Drop-shadow layer icon must remain imported after theme cleanup');

  console.log('✓ phase3Architecture verification tests passed');
}

runPhase3ArchitectureTests();
