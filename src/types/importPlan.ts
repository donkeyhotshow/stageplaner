import { ElementCategory } from '../types';

export type PlanFileFormat = 'svg' | 'pdf' | 'dxf' | 'image';

export interface PlanUnderlayConfig {
  id: string;
  name: string;
  format: PlanFileFormat;
  dataUrl: string;
  widthMeters: number;
  depthMeters: number;
  offsetX: number;
  offsetY: number;
  opacity: number;
  visible: boolean;
  rotationDeg?: number;
  createdAt: string;
}

export interface ImportedVectorEntity {
  id: string;
  name: string;
  category: ElementCategory;
  shape: 'rectangle' | 'circle' | 'line';
  /** Center X in raw plan units (before meters calibration/centering) or meters after mapping */
  x: number;
  /** Center Y in raw plan units or meters */
  y: number;
  width: number;
  depth: number;
  height: number;
  rotation: number;
  color: string;
  layerName?: string;
  isPlatform?: boolean;
}

export interface ParsedPlanResult {
  format: PlanFileFormat;
  name: string;
  rawWidth: number;
  rawDepth: number;
  detectedUnitMetersPerUnit: number;
  unitLabel: string;
  dataUrl: string;
  entities: ImportedVectorEntity[];
  warnings: string[];
  pageCount?: number;
}
