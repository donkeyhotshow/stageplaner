import { computeSmartSnap, computeGroupSmartSnap, getPlacementBounds } from '../components/StageCanvas';
import { StagePlacement, SceneryItem, StageDimensions } from '../types';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`  ✅ PASS: ${message}`);
}

console.log('======================================================');
console.log('🧪 RUNNING SMART ALIGNMENT & GUIDES TEST SUITE');
console.log('======================================================');

const mockDimensions: StageDimensions = {
  width: 12,
  depth: 8,
  apronDepth: 1.5,
  wingsWidth: 3,
  rearDepth: 2,
  prosceniumWidth: 10,
  gridStep: 0.5,
  snapToGrid: true,
};

const mockCatalog: SceneryItem[] = [
  {
    id: 'table-rect',
    name: 'Стіл дубовий',
    category: 'furniture',
    width: 2.0,
    depth: 1.0,
    height: 0.75,
    color: '#854d0e',
    shape: 'rectangle',
    weight: 45,
  },
  {
    id: 'chair-oak',
    name: 'Стілець',
    category: 'furniture',
    width: 0.6,
    depth: 0.6,
    height: 0.9,
    color: '#a16207',
    shape: 'rectangle',
    weight: 12,
  },
  {
    id: 'portal-frame',
    name: 'Куліса портальна',
    category: 'structure',
    width: 1.2,
    depth: 0.4,
    height: 4.0,
    color: '#334155',
    shape: 'rectangle',
    weight: 60,
  },
];

const catalogMap = new Map<string, SceneryItem>(mockCatalog.map((c) => [c.id, c]));

function createPlacement(data: Partial<StagePlacement> & { instanceId: string; elementId: string }): StagePlacement {
  return {
    name: data.name || 'Обʼєкт',
    x: 0,
    y: 0,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    z: 0,
    opacity: 1,
    visible: true,
    zOrder: 1,
    layer: 'scene',
    isMaster: false,
    ...data,
  };
}

// --- GROUP 1: Stage Axes Snapping (CL & PL) ---
console.log('\n--- GROUP 1: Stage Axes Snapping (CL & PL) ---');

{
  const placements: StagePlacement[] = [
    createPlacement({
      instanceId: 'drag-item-1',
      elementId: 'table-rect',
      name: 'Стіл',
      x: 0.08,
      y: 2.5,
    }),
  ];

  // Dragging near Center Line (X = 0)
  const result = computeSmartSnap(0.08, 2.5, 'drag-item-1', placements, catalogMap, mockDimensions, 0.16);
  assert(Math.abs(result.snappedX - 0.0) < 0.001, 'Snaps to Center Line (X = 0.00m) within threshold');
  assert(result.guides.some((g) => g.type === 'x' && g.category === 'axis-cl'), 'Generates axis-cl SmartGuide');
  assert(result.guides.find((g) => g.category === 'axis-cl')?.label.includes('CL 0.00м') === true, 'CL guide label mentions CL 0.00м');
}

{
  const placements: StagePlacement[] = [
    createPlacement({
      instanceId: 'drag-item-1',
      elementId: 'table-rect',
      name: 'Стіл',
      x: 3.0,
      y: -0.07,
    }),
  ];

  // Dragging near Plaster Line (Y = 0)
  const result = computeSmartSnap(3.0, -0.07, 'drag-item-1', placements, catalogMap, mockDimensions, 0.16);
  assert(Math.abs(result.snappedY - 0.0) < 0.001, 'Snaps to Plaster Line (Y = 0.00m) within threshold');
  assert(result.guides.some((g) => g.type === 'y' && g.category === 'axis-pl'), 'Generates axis-pl SmartGuide');
  assert(result.guides.find((g) => g.category === 'axis-pl')?.label.includes('PL 0.00м') === true, 'PL guide label mentions PL 0.00м');
}

{
  // Snapping item's left edge to CL: table width is 2.0m, half-width is 1.0m.
  // Left edge = candidateX - 1.0. If candidateX = 1.06, left edge = 0.06 (near CL).
  const placements: StagePlacement[] = [
    createPlacement({
      instanceId: 'drag-item-1',
      elementId: 'table-rect',
      name: 'Стіл',
      x: 1.06,
      y: 2.0,
    }),
  ];

  const result = computeSmartSnap(1.06, 2.0, 'drag-item-1', placements, catalogMap, mockDimensions, 0.16);
  assert(Math.abs(result.snappedX - 1.0) < 0.001, 'Snaps left edge of table to CL (snappedX = 1.00m)');
  const clGuide = result.guides.find((g) => g.category === 'axis-cl');
  assert(clGuide !== undefined && clGuide.label.includes('Лівий край'), 'CL guide label indicates left edge alignment');
}

// --- GROUP 2: Object-to-Object Relative Alignment ---
console.log('\n--- GROUP 2: Object-to-Object Relative Alignment ---');

{
  const targetChair = createPlacement({
    instanceId: 'target-chair',
    elementId: 'chair-oak',
    name: 'Стілець режисера',
    x: 2.5,
    y: 3.0,
  });

  const draggingChair = createPlacement({
    instanceId: 'drag-chair',
    elementId: 'chair-oak',
    name: 'Стілець актора',
    x: 2.45,
    y: 1.5,
  });

  const placements = [targetChair, draggingChair];

  // Center-to-center X alignment with other object
  const result = computeSmartSnap(2.45, 1.5, 'drag-chair', placements, catalogMap, mockDimensions, 0.16);
  assert(Math.abs(result.snappedX - 2.5) < 0.001, 'Snaps X center to target object X center (2.50m)');
  const objGuide = result.guides.find((g) => g.category === 'object' && g.type === 'x');
  assert(objGuide !== undefined, 'Generates object alignment SmartGuide on X axis');
  assert(objGuide?.targetId === 'target-chair', 'SmartGuide references target object instanceId');
  assert(objGuide?.label.includes('Стілець режисера') === true, 'SmartGuide label includes target object name');
  assert(objGuide?.contactPoints !== undefined && objGuide.contactPoints.length === 2, 'SmartGuide includes contact points for visual indicator dots');
}

{
  // Edge-to-edge flush alignment (abutting side-by-side)
  // Target table at x = 0, width = 2.0m (hw = 1.0, right edge = +1.0m)
  const targetTable = createPlacement({
    instanceId: 'target-table',
    elementId: 'table-rect',
    name: 'Стіл 1',
    x: 0.0,
    y: 4.0,
  });

  // Dragging table width = 2.0m (hw = 1.0m). If left edge touches right edge of table 1, candidateX should snap to 2.0m
  const draggingTable = createPlacement({
    instanceId: 'drag-table',
    elementId: 'table-rect',
    name: 'Стіл 2',
    x: 2.08,
    y: 4.05,
  });

  const placements = [targetTable, draggingTable];
  const result = computeSmartSnap(2.08, 4.05, 'drag-table', placements, catalogMap, mockDimensions, 0.16);
  assert(Math.abs(result.snappedX - 2.0) < 0.001, 'Snaps flush side-by-side (left edge to right edge at X = 2.00m)');
  assert(Math.abs(result.snappedY - 4.0) < 0.001, 'Simultaneously snaps Y center-in-center to 4.00m');
  assert(result.guides.length >= 2, 'Provides 2 simultaneous guides for X and Y alignment');
}

// --- GROUP 3: Rotated Bounding Box Accuracy ---
console.log('\n--- GROUP 3: Rotated Bounding Box Accuracy ---');

{
  const unrotated = createPlacement({
    instanceId: 'p-0',
    elementId: 'table-rect', // 2.0m wide, 1.0m deep
    name: 'Стіл 0°',
    rotation: 0,
  });
  const bounds0 = getPlacementBounds(unrotated, catalogMap);
  assert(Math.abs(bounds0.w - 2.0) < 0.01 && Math.abs(bounds0.d - 1.0) < 0.01, 'Unrotated 0° table has exact 2.0m width and 1.0m depth');

  const rotated90 = createPlacement({
    instanceId: 'p-90',
    elementId: 'table-rect',
    name: 'Стіл 90°',
    rotation: 90,
  });
  const bounds90 = getPlacementBounds(rotated90, catalogMap);
  assert(Math.abs(bounds90.w - 1.0) < 0.01 && Math.abs(bounds90.d - 2.0) < 0.01, '90° rotated table flips width to 1.0m and depth to 2.0m');

  const rotated45 = createPlacement({
    instanceId: 'p-45',
    elementId: 'table-rect',
    name: 'Стіл 45°',
    rotation: 45,
  });
  const bounds45 = getPlacementBounds(rotated45, catalogMap);
  const expected45 = 3.0 * Math.SQRT1_2;
  assert(Math.abs(bounds45.w - expected45) < 0.02, '45° rotated table accurately projects bounding envelope (~2.12m)');
}

// --- GROUP 4: Equidistant Spacing Distribution ---
console.log('\n--- GROUP 4: Equidistant Spacing Distribution ---');

{
  // Three chairs in a row:
  // Chair A at x = -2.0, w = 0.6 (edges: -2.3 to -1.7)
  // Chair B at x = +2.0, w = 0.6 (edges: +1.7 to +2.3)
  // Dragging Chair C (w = 0.6, hw = 0.3) near x = 0.05
  // If centered at 0.00:
  // gap left = (-0.3) - (-1.7) = 1.40m
  // gap right = (1.7) - (+0.3) = 1.40m
  // Perfect equidistant spacing!
  const chairA = createPlacement({
    instanceId: 'chair-a',
    elementId: 'chair-oak',
    name: 'Стілець A',
    x: -2.0,
    y: 3.0,
  });

  const chairB = createPlacement({
    instanceId: 'chair-b',
    elementId: 'chair-oak',
    name: 'Стілець B',
    x: 2.0,
    y: 3.0,
  });

  const chairC = createPlacement({
    instanceId: 'chair-c',
    elementId: 'chair-oak',
    name: 'Стілець C',
    x: 0.06,
    y: 3.0,
  });

  const placements = [chairA, chairB, chairC];
  const result = computeSmartSnap(0.06, 3.0, 'chair-c', placements, catalogMap, mockDimensions, 0.16);
  assert(Math.abs(result.snappedX - 0.0) < 0.001, 'Snaps to equidistant center (X = 0.00m) between two neighbor objects');
  assert(result.guides.some((g) => g.category === 'spacing' || g.category === 'axis-cl'), 'Identifies alignment guides at equidistant point');
}

// --- GROUP 5: Multi-Selection Group Snapping ---
console.log('\n--- GROUP 5: Multi-Selection Group Snapping ---');

{
  const item1 = createPlacement({
    instanceId: 'grp-1',
    elementId: 'chair-oak',
    name: 'Стілець 1',
    x: -1.0,
    y: 2.0,
  });

  const item2 = createPlacement({
    instanceId: 'grp-2',
    elementId: 'chair-oak',
    name: 'Стілець 2',
    x: 1.0,
    y: 2.0,
  });

  const groupStart = {
    'grp-1': { x: -1.0, y: 2.0 },
    'grp-2': { x: 1.0, y: 2.0 },
  };

  // Group collective center is X = 0.00m.
  // Move group by dx = 0.07m near Center Line
  const groupResult = computeGroupSmartSnap(
    0.07,
    0.0,
    ['grp-1', 'grp-2'],
    groupStart,
    [item1, item2],
    catalogMap,
    mockDimensions,
    0.16
  );

  assert(Math.abs(groupResult.effectiveDx - 0.0) < 0.001, 'Snaps multi-item collective center of symmetry to Center Line (effectiveDx = 0.00)');
  assert(groupResult.guides.some((g) => g.type === 'x'), 'Group alignment produces visual X centerline guide');
}

console.log('\n======================================================');
console.log('📊 SMART ALIGNMENT AUDIT: ALL TESTS PASSED!');
console.log('======================================================');
