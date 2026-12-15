import React from 'react';
import { SceneryItem, StagePlacement } from '../types';

export type SilhouetteType =
  | 'table'
  | 'table-oak'
  | 'table-round'
  | 'chair'
  | 'chair-vienna'
  | 'armchair'
  | 'throne'
  | 'carpet'
  | 'dais'
  | 'plant'
  | 'sofa'
  | 'platform'
  | 'stairs'
  | 'column'
  | 'arch'
  | 'screen'
  | 'curtain'
  | 'fireplace'
  | 'chest'
  | 'mirror'
  | 'tree'
  | 'spotlight'
  | 'generic';

/**
 * Determines the silhouette type based on elementId, category, shape, and name
 */
export function getSilhouetteType(item: SceneryItem): SilhouetteType {
  const id = (item.id || '').toLowerCase();
  const name = (item.name || '').toLowerCase();
  const cat = item.category;

  if (cat === 'lighting' || id.startsWith('light-')) {
    return 'spotlight';
  }

  if (id.includes('carpet') || name.includes('ковёр') || name.includes('ковер') || name.includes('килим')) {
    return 'carpet';
  }
  if (id.includes('throne') || name.includes('трон')) {
    return 'throne';
  }
  if (id.includes('dais') || name.includes('ступен')) {
    return 'dais';
  }
  if (id.includes('plant') || name.includes('растени') || name.includes('рослин')) {
    return 'plant';
  }
  if (id.includes('oak') || name.includes('дубов')) {
    return 'table-oak';
  }
  if (id.includes('stairs') || name.includes('лестниц') || name.includes('сход') || id.includes('ramp') || name.includes('пандус')) {
    return 'stairs';
  }
  if (id.includes('column') || name.includes('колон')) {
    return 'column';
  }
  if (id.includes('arch') || name.includes('арка') || id.includes('portal') || name.includes('портал')) {
    return 'arch';
  }
  if (id.includes('screen') || name.includes('ширма')) {
    return 'screen';
  }
  if (id.includes('sofa') || name.includes('диван') || id.includes('bench') || name.includes('скам') || id.includes('banquette') || name.includes('банкет')) {
    return 'sofa';
  }
  if (id.includes('armchair') || name.includes('кресло') || name.includes('крісло') || id.includes('throne') || name.includes('трон')) {
    return 'armchair';
  }
  if (id.includes('chair-vienna') || name.includes('віденськ')) {
    return 'chair-vienna';
  }
  if (id.includes('chair') || name.includes('стул') || name.includes('стілець') || id.includes('stool') || name.includes('табурет')) {
    return 'chair';
  }
  if (item.shape === 'circle' && (id.includes('table') || name.includes('стол') || name.includes('стіл'))) {
    return 'table-round';
  }
  if (id.includes('table') || id.includes('desk') || name.includes('стол') || name.includes('стіл') || id.includes('counter') || id.includes('bar')) {
    return 'table';
  }
  if (item.isPlatform || id.includes('platform') || id.includes('podium') || id.includes('cube') || name.includes('поміст') || name.includes('помост') || name.includes('станок') || name.includes('куб')) {
    return 'platform';
  }
  if (cat === 'textile' || id.includes('curtain') || id.includes('leg') || id.includes('backdrop') || id.includes('drapery') || name.includes('кулис') || name.includes('куліс') || name.includes('занавес') || name.includes('задник') || name.includes('падуга')) {
    return 'curtain';
  }
  if (id.includes('fireplace') || name.includes('камін') || name.includes('камин')) {
    return 'fireplace';
  }
  if (id.includes('chest') || name.includes('сундук') || name.includes('скрин')) {
    return 'chest';
  }
  if (id.includes('mirror') || name.includes('зеркало') || name.includes('дзеркал')) {
    return 'mirror';
  }
  if (id.includes('tree') || name.includes('дерев')) {
    return 'tree';
  }

  if (item.shape === 'circle') return 'column';
  return 'generic';
}

/**
 * SVG Definitions containing reusable silhouette symbol geometry.
 * Enables instance rendering for identical scenery types without geometry duplication.
 */
export function ScenerySymbolsDefs() {
  return (
    <defs id="stagecraft-symbols-defs">
      {/* Oak Table symbol with realistic rich wood grain and corner bevels */}
      <symbol id="inst-sym-table-oak" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" rx="4" fill="#854d0e" stroke="#ca8a04" strokeWidth="1.2" />
        {/* Wood grain plank lines */}
        <line x1="-48" y1="-25" x2="48" y2="-25" stroke="#713f12" strokeWidth="1" strokeDasharray="18 4 28 6" />
        <line x1="-48" y1="0" x2="48" y2="0" stroke="#713f12" strokeWidth="1" strokeDasharray="12 6 20 4" />
        <line x1="-48" y1="25" x2="48" y2="25" stroke="#713f12" strokeWidth="1" strokeDasharray="24 6 14 5" />
        {/* Subtle inner highlight bevel */}
        <rect x="-47" y="-47" width="94" height="94" rx="3" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
        {/* 4 Corner Legs */}
        <rect x="-46" y="-46" width="14" height="14" rx="2" fill="#582d07" stroke="#3b1d04" strokeWidth="0.8" />
        <rect x="32" y="-46" width="14" height="14" rx="2" fill="#582d07" stroke="#3b1d04" strokeWidth="0.8" />
        <rect x="-46" y="32" width="14" height="14" rx="2" fill="#582d07" stroke="#3b1d04" strokeWidth="0.8" />
        <rect x="32" y="32" width="14" height="14" rx="2" fill="#582d07" stroke="#3b1d04" strokeWidth="0.8" />
      </symbol>

      {/* Royal Throne symbol with gold filigree and crimson cushion */}
      <symbol id="inst-sym-throne" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        {/* Throne Base Dais */}
        <rect x="-48" y="-48" width="96" height="96" rx="4" fill="#581c87" stroke="#eab308" strokeWidth="1.5" />
        {/* Gold carved backrest */}
        <path d="M -36 -46 Q 0 -54 36 -46 L 30 -20 Q 0 -24 -30 -20 Z" fill="#ca8a04" stroke="#facc15" strokeWidth="1.2" />
        <circle cx="0" cy="-44" r="5" fill="#facc15" stroke="#713f12" strokeWidth="0.8" />
        {/* Ornate armrests */}
        <rect x="-44" y="-20" width="14" height="60" rx="3" fill="#ca8a04" stroke="#facc15" strokeWidth="1" />
        <rect x="30" y="-20" width="14" height="60" rx="3" fill="#ca8a04" stroke="#facc15" strokeWidth="1" />
        {/* Velvet seat cushion */}
        <rect x="-26" y="-16" width="52" height="56" rx="4" fill="#3b0764" stroke="#eab308" strokeWidth="0.8" />
        {/* Cushion tufting dots */}
        <circle cx="-12" cy="0" r="2" fill="#ca8a04" opacity="0.8" />
        <circle cx="12" cy="0" r="2" fill="#ca8a04" opacity="0.8" />
        <circle cx="0" cy="20" r="2" fill="#ca8a04" opacity="0.8" />
      </symbol>

      {/* Red Carpet Runner symbol with gold border */}
      <symbol id="inst-sym-carpet" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" fill="#991b1b" stroke="#eab308" strokeWidth="1.2" />
        <rect x="-44" y="-46" width="88" height="92" fill="none" stroke="#facc15" strokeWidth="0.8" strokeDasharray="4 2" />
        <circle cx="0" cy="0" r="14" fill="#b91c1c" stroke="#eab308" strokeWidth="0.8" />
      </symbol>

      {/* Stepped Dais / Platform symbol */}
      <symbol id="inst-sym-dais" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        {/* Outer step (Tier 1) */}
        <rect x="-50" y="-50" width="100" height="100" rx="4" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
        {/* Middle step (Tier 2) */}
        <rect x="-40" y="-40" width="80" height="80" rx="3" fill="#0f172a" stroke="#64748b" strokeWidth="1.2" />
        {/* Top platform (Tier 3) */}
        <rect x="-30" y="-30" width="60" height="60" rx="2" fill="#1e2230" stroke="#94a3b8" strokeWidth="1" />
      </symbol>

      {/* Decorative Potted Plant symbol */}
      <symbol id="inst-sym-plant" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        {/* Urn Base */}
        <circle cx="0" cy="0" r="44" fill="#15803d" stroke="#166534" strokeWidth="1.5" />
        <circle cx="-16" cy="-14" r="22" fill="#16a34a" opacity="0.9" />
        <circle cx="16" cy="-14" r="22" fill="#16a34a" opacity="0.9" />
        <circle cx="0" cy="16" r="24" fill="#22c55e" opacity="0.9" />
        <circle cx="0" cy="0" r="14" fill="#713f12" stroke="#ca8a04" strokeWidth="1" />
      </symbol>

      {/* Table symbol */}
      <symbol id="inst-sym-table" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" rx="4" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <rect x="-46" y="-46" width="16" height="16" rx="2" fill="rgba(0,0,0,0.3)" />
        <rect x="30" y="-46" width="16" height="16" rx="2" fill="rgba(0,0,0,0.3)" />
        <rect x="-46" y="30" width="16" height="16" rx="2" fill="rgba(0,0,0,0.3)" />
        <rect x="30" y="30" width="16" height="16" rx="2" fill="rgba(0,0,0,0.3)" />
        <rect x="-44" y="-44" width="88" height="88" rx="3" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </symbol>

      {/* Round Table symbol */}
      <symbol id="inst-sym-table-round" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <circle cx="0" cy="0" r="48" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <circle cx="0" cy="0" r="42" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <line x1="-20" y1="0" x2="20" y2="0" stroke="rgba(0,0,0,0.35)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <line x1="0" y1="-20" x2="0" y2="20" stroke="rgba(0,0,0,0.35)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </symbol>

      {/* Chair symbol */}
      <symbol id="inst-sym-chair" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-30" width="100" height="78" rx="4" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <rect x="-50" y="-50" width="100" height="24" rx="3" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <circle cx="-40" cy="38" r="4" fill="rgba(0,0,0,0.4)" />
        <circle cx="40" cy="38" r="4" fill="rgba(0,0,0,0.4)" />
      </symbol>

      {/* Chair Vienna symbol */}
      <symbol id="inst-sym-chair-vienna" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <circle cx="0" cy="4" r="44" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <path d="M -44 -38 Q 0 -52 44 -38" fill="none" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </symbol>

      {/* Armchair symbol */}
      <symbol id="inst-sym-armchair" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" rx="6" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <rect x="-50" y="-45" width="24" height="92" rx="3" fill="rgba(0,0,0,0.22)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <rect x="26" y="-45" width="24" height="92" rx="3" fill="rgba(0,0,0,0.22)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <rect x="-26" y="-50" width="52" height="26" rx="3" fill="rgba(0,0,0,0.28)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <rect x="-23" y="-22" width="46" height="66" rx="3" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </symbol>

      {/* Sofa symbol */}
      <symbol id="inst-sym-sofa" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" rx="6" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <rect x="-36" y="-50" width="72" height="28" rx="3" fill="rgba(0,0,0,0.25)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <rect x="-50" y="-46" width="14" height="94" rx="4" fill="rgba(0,0,0,0.2)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <rect x="36" y="-46" width="14" height="94" rx="4" fill="rgba(0,0,0,0.2)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <line x1="0" y1="-22" x2="0" y2="48" stroke="rgba(0,0,0,0.3)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </symbol>

      {/* Platform / Rostrum symbol */}
      <symbol id="inst-sym-platform" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" rx="2" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <rect x="-44" y="-44" width="88" height="88" rx="1" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" strokeDasharray="6 3" vectorEffect="non-scaling-stroke" />
        <line x1="-42" y1="-42" x2="42" y2="42" stroke="rgba(0,0,0,0.22)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <line x1="42" y1="-42" x2="-42" y2="42" stroke="rgba(0,0,0,0.22)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <rect x="-50" y="-50" width="14" height="14" fill="rgba(0,0,0,0.4)" rx="1" />
        <rect x="36" y="-50" width="14" height="14" fill="rgba(0,0,0,0.4)" rx="1" />
        <rect x="-50" y="36" width="14" height="14" fill="rgba(0,0,0,0.4)" rx="1" />
        <rect x="36" y="36" width="14" height="14" fill="rgba(0,0,0,0.4)" rx="1" />
      </symbol>

      {/* Stairs symbol */}
      <symbol id="inst-sym-stairs" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" rx="2" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <line x1="-50" y1="-25" x2="50" y2="-25" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <line x1="-50" y1="0" x2="50" y2="0" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <line x1="-50" y1="25" x2="50" y2="25" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path d="M 0 35 L 0 -35 M -8 -22 L 0 -35 L 8 -22" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </symbol>

      {/* Column symbol */}
      <symbol id="inst-sym-column" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <circle cx="0" cy="0" r="48" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <circle cx="0" cy="0" r="38" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <circle cx="0" cy="0" r="24" fill="rgba(0,0,0,0.25)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <circle cx="0" cy="0" r="6" fill="var(--sym-stroke, #94a3b8)" />
      </symbol>

      {/* Arch symbol */}
      <symbol id="inst-sym-arch" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" rx="3" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <rect x="-50" y="-50" width="22" height="100" fill="rgba(0,0,0,0.3)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <rect x="28" y="-50" width="22" height="100" fill="rgba(0,0,0,0.3)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path d="M -28 50 C -28 -15 28 -15 28 50" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 2" vectorEffect="non-scaling-stroke" />
      </symbol>

      {/* Screen symbol */}
      <symbol id="inst-sym-screen" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <path d="M -48 -35 L -16 35 L 16 -35 L 48 35" fill="none" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <circle cx="-48" cy="-35" r="4" fill="#f59e0b" />
        <circle cx="-16" cy="35" r="4" fill="#f59e0b" />
        <circle cx="16" cy="-35" r="4" fill="#f59e0b" />
        <circle cx="48" cy="35" r="4" fill="#f59e0b" />
      </symbol>

      {/* Curtain symbol */}
      <symbol id="inst-sym-curtain" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" rx="2" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <path d="M -48 -25 Q -36 20 -24 -25 Q -12 20 0 -25 Q 12 20 24 -25 Q 36 20 48 -25" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </symbol>

      {/* Fireplace symbol */}
      <symbol id="inst-sym-fireplace" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" rx="3" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <rect x="-30" y="-20" width="60" height="65" rx="2" fill="#0f172a" stroke="#ef4444" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <circle cx="0" cy="22" r="6" fill="#f97316" />
      </symbol>

      {/* Chest symbol */}
      <symbol id="inst-sym-chest" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" rx="3" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <line x1="-50" y1="0" x2="50" y2="0" stroke="rgba(0,0,0,0.4)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <rect x="-48" y="-48" width="14" height="14" fill="#eab308" opacity="0.8" rx="1" />
        <rect x="34" y="-48" width="14" height="14" fill="#eab308" opacity="0.8" rx="1" />
        <rect x="-48" y="34" width="14" height="14" fill="#eab308" opacity="0.8" rx="1" />
        <rect x="34" y="34" width="14" height="14" fill="#eab308" opacity="0.8" rx="1" />
        <rect x="-8" y="-6" width="16" height="12" rx="2" fill="#eab308" />
      </symbol>

      {/* Mirror symbol */}
      <symbol id="inst-sym-mirror" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <ellipse cx="0" cy="0" rx="48" ry="46" fill="#cbd5e1" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <ellipse cx="0" cy="0" rx="42" ry="38" fill="none" stroke="#38bdf8" strokeWidth="1" strokeDasharray="6 3" vectorEffect="non-scaling-stroke" />
      </symbol>

      {/* Tree symbol */}
      <symbol id="inst-sym-tree" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <circle cx="0" cy="0" r="48" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <circle cx="-18" cy="-14" r="22" fill="var(--sym-fill, currentColor)" opacity="0.85" />
        <circle cx="18" cy="-14" r="22" fill="var(--sym-fill, currentColor)" opacity="0.85" />
        <circle cx="0" cy="18" r="22" fill="var(--sym-fill, currentColor)" opacity="0.85" />
        <circle cx="0" cy="0" r="10" fill="#78350f" stroke="rgba(255,255,255,0.2)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </symbol>

      {/* Spotlight / Lighting Zone symbol */}
      <symbol id="inst-sym-spotlight" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <circle cx="0" cy="0" r="46" fill="var(--sym-fill, #FACC15)" fillOpacity="0.28" stroke="var(--sym-stroke, #EAB308)" strokeWidth="2" strokeDasharray="8 5" vectorEffect="non-scaling-stroke" />
        <circle cx="0" cy="0" r="24" fill="var(--sym-fill, #FACC15)" fillOpacity="0.35" />
        <circle cx="0" cy="0" r="10" fill="var(--sym-fill, #FACC15)" stroke="#1E1C1A" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <line x1="-18" y1="0" x2="-12" y2="0" stroke="var(--sym-stroke, #EAB308)" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
        <line x1="12" y1="0" x2="18" y2="0" stroke="var(--sym-stroke, #EAB308)" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
        <line x1="0" y1="-18" x2="0" y2="-12" stroke="var(--sym-stroke, #EAB308)" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
        <line x1="0" y1="12" x2="0" y2="18" stroke="var(--sym-stroke, #EAB308)" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
      </symbol>

      {/* Generic symbol */}
      <symbol id="inst-sym-generic" viewBox="-50 -50 100 100" preserveAspectRatio="none">
        <rect x="-50" y="-50" width="100" height="100" rx="3" fill="var(--sym-fill, currentColor)" stroke="var(--sym-stroke, #94a3b8)" strokeWidth="var(--sym-sw, 1.2)" vectorEffect="non-scaling-stroke" />
        <line x1="-42" y1="-42" x2="42" y2="42" stroke="rgba(255,255,255,0.12)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </symbol>
    </defs>
  );
}

interface SilhouetteProps {
  item: SceneryItem;
  placement?: StagePlacement;
  w: number; // width in pixels
  d: number; // depth in pixels
  scale?: number;
  isSelected?: boolean;
  isHovered?: boolean;
  isColliding?: boolean;
  isDiffHighlighted?: boolean;
  diffType?: 'added' | 'removed' | 'moved';
  theme?: 'light' | 'dark';
}

/**
 * Renders recognizable top-down architectural silhouettes for stage scenery.
 * Uses SVG instancing via <use href="#inst-sym-..."> for high performance.
 */
export function ScenerySilhouette({
  item,
  placement,
  w,
  d,
  isSelected,
  isHovered,
  isColliding,
  isDiffHighlighted,
  diffType,
  theme = 'light',
}: SilhouetteProps) {
  const type = getSilhouetteType(item);
  const isLight = theme === 'light';

  const strokeColor = isColliding
    ? '#ef4444'
    : isSelected
    ? (isLight ? '#d97706' : '#f59e0b')
    : isDiffHighlighted
    ? diffType === 'added'
      ? '#10b981'
      : '#f59e0b'
    : isHovered
    ? (isLight ? '#0f172a' : '#f8fafc')
    : (isLight ? 'rgba(15, 23, 42, 0.55)' : 'rgba(255, 255, 255, 0.35)');

  const strokeWidth = isColliding 
    ? 2.5 
    : isSelected || isDiffHighlighted 
    ? 2.0 
    : isHovered 
    ? 1.5 
    : (isLight ? 1.1 : 0.9);

  const defaultItemColor = isLight
    ? (item.category === 'furniture' ? '#92400e' : item.isPlatform ? '#64748b' : '#475569')
    : '#475569';

  const fillColor = placement?.customColor || item.color || defaultItemColor;
  const halfW = w / 2;
  const halfD = d / 2;

  // Custom user-loaded SVG silhouette path
  if (item.customSvgPath) {
    return (
      <path
        d={item.customSvgPath}
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        transform={`scale(${w / 100}, ${d / 100}) translate(-50, -50)`}
      />
    );
  }

  return (
    <g>
      <use
        href={`#inst-sym-${type}`}
        x={-halfW}
        y={-halfD}
        width={w}
        height={d}
        style={{
          ['--sym-fill' as any]: fillColor,
          ['--sym-stroke' as any]: strokeColor,
          ['--sym-sw' as any]: `${strokeWidth}px`,
          color: fillColor,
        }}
      />
      {/* Precision Selection Halo (Subtle architectural neon offset) */}
      {isSelected && !isColliding && (
        <rect
          x={-halfW - 2.5}
          y={-halfD - 2.5}
          width={w + 5}
          height={d + 5}
          rx={4}
          fill="none"
          stroke={isLight ? "rgba(217, 119, 6, 0.35)" : "rgba(245, 158, 11, 0.45)"}
          strokeWidth="1.2"
          className="pointer-events-none"
        />
      )}
      {isColliding && (
        <rect
          x={-halfW - 3}
          y={-halfD - 3}
          width={w + 6}
          height={d + 6}
          rx={4}
          fill="rgba(239, 68, 68, 0.18)"
          stroke="#ef4444"
          strokeWidth="2"
          strokeDasharray="4 3"
          className="pointer-events-none animate-pulse"
        />
      )}
    </g>
  );
}
