export type SafetySeverity = 'info' | 'warning' | 'blocking';

export interface PlatformLoadReport {
  platformInstanceId: string;
  platformName: string;
  maxLoadKg: number;
  currentLoadKg: number;
  utilizationRatio: number;
  isOverloaded: boolean;
  supportedInstanceIds: string[];
  isIgnored: boolean;
}

export type StageBoundaryZone =
  | 'proscenium'
  | 'wings-left'
  | 'wings-right'
  | 'upstage-rear'
  | 'apron';

export interface BoundaryViolation {
  instanceId: string;
  itemName: string;
  violatedZones: StageBoundaryZone[];
  overflowMeters: number;
}

export interface ClearanceCorridor {
  id: string;
  axis: 'center-line' | 'plaster-line' | 'wing-left' | 'wing-right';
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  requiredWidthMeters: number;
  actualMinWidthMeters: number;
  isBlocked: boolean;
  blockingInstanceIds: string[];
}

export interface StageSafetyReport {
  cacheKey: string;
  computedAt: number;
  totalStageWeightKg: number;
  maxTotalWeightKg: number | null;
  maxStageElevationZ: number;
  maxHeightZ: number | null;
  weightLimitExceeded: boolean;
  heightLimitExceeded: boolean;
  overloadedPlatforms: PlatformLoadReport[];
  platformLoadsById: Record<string, PlatformLoadReport>;
  boundaryViolations: BoundaryViolation[];
  clearanceCorridors: ClearanceCorridor[];
  hasBlockingViolation: boolean;
}

export interface PlacementActionGuardResult {
  allowed: boolean;
  reason?: string;
  severity: SafetySeverity;
  code?:
    | 'ok'
    | 'stage-weight-exceeded'
    | 'stage-height-exceeded'
    | 'platform-overloaded'
    | 'boundary-overflow'
    | 'clearance-blocked';
}
