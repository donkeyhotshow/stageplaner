# StageCraft Pro — iOS Mobile Hybrid (A+B+C) Progress

> Date: 2026-12-15  
> Status: Implemented — mobile chrome components are wired into `App.tsx`

## Concept (approved: all three → hybrid)

| Source | Taken |
|--------|--------|
| **A** Canvas-First Floating Dock | Pill dock, maximum canvas, progressive disclosure |
| **B** Professional Compact Rails | Secondary tools (ruler, snap, layers) via expandable tray |
| **C** Immersive Gesture + Contextual | Always-visible safety orb, scene strip, minimal chrome |

## New files

1. `src/components/MobileFloatingDock.tsx`
2. `src/components/MobileSafetyIndicator.tsx`
3. `src/components/MobileSceneStrip.tsx`
4. `src/components/MobileObjectHUD.tsx`

## Modified files

1. `src/hooks/useWorkspaceLayout.ts` — mobile layout metrics
2. `src/App.tsx` — wire mobile chrome
3. `src/components/StageCanvas.tsx` — 2-finger cancels object drag

## Behaviour preserved

- Desktop layout (`lg+`) unchanged
- CAD, physics, collisions, undo, persistence untouched
- Ukrainian labels
- BottomSheetDrawer remains inspector/catalog on mobile

## Session 2 — Gestures + Object HUD

- Two-finger touch cancels object drag
- MobileObjectHUD for single selection
- Safety orb derives alerts from the existing stage safety report
- Mobile scene strip restores the timeline and provides scene/play controls
- Mobile layout bounds reserve space for the dock and compact scene timeline
