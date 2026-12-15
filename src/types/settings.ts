export interface PhysicsSafetySettings {
  masterEnabled: boolean;
  loadCalculationEnabled: boolean;
  stageLimitsEnabled: boolean;
  boundaryWarningsEnabled: boolean;
  clearanceCheckEnabled: boolean;
  minClearanceMeters: number;
  autoSeparateCollisions: boolean;
}

export interface PerformanceSettings {
  largeSceneWarningThreshold: number;
  simplifiedRender: boolean;
  showDevFpsMeter: boolean;
}

export interface MobileConstraintSettings {
  maxMultiSelectCount: number;
  enableHaptics: boolean;
}

export interface PersistenceSettings {
  autoSnapshotIntervalSec: number;
  storageWriteTimeoutMs: number;
  preferIndexedDb: boolean;
  maxSnapshotsPerProject: number;
}

export interface StageCraftSettings {
  schemaVersion: number;
  settingsVersion: number;
  physicsSafety: PhysicsSafetySettings;
  performance: PerformanceSettings;
  mobile: MobileConstraintSettings;
  persistence: PersistenceSettings;
}

export const DEFAULT_STAGECRAFT_SETTINGS: StageCraftSettings = {
  schemaVersion: 1,
  settingsVersion: 1,
  physicsSafety: {
    masterEnabled: true,
    loadCalculationEnabled: true,
    stageLimitsEnabled: true,
    boundaryWarningsEnabled: true,
    clearanceCheckEnabled: false,
    minClearanceMeters: 0.9,
    autoSeparateCollisions: false,
  },
  performance: {
    largeSceneWarningThreshold: 120,
    simplifiedRender: false,
    showDevFpsMeter: false,
  },
  mobile: {
    maxMultiSelectCount: 10,
    enableHaptics: true,
  },
  persistence: {
    autoSnapshotIntervalSec: 90,
    storageWriteTimeoutMs: 3000,
    preferIndexedDb: true,
    maxSnapshotsPerProject: 8,
  },
};

export function createDefaultSettings(): StageCraftSettings {
  return {
    schemaVersion: DEFAULT_STAGECRAFT_SETTINGS.schemaVersion,
    settingsVersion: DEFAULT_STAGECRAFT_SETTINGS.settingsVersion,
    physicsSafety: { ...DEFAULT_STAGECRAFT_SETTINGS.physicsSafety },
    performance: { ...DEFAULT_STAGECRAFT_SETTINGS.performance },
    mobile: { ...DEFAULT_STAGECRAFT_SETTINGS.mobile },
    persistence: { ...DEFAULT_STAGECRAFT_SETTINGS.persistence },
  };
}

export function mergeSettingsWithDefaults(
  partial?: Partial<StageCraftSettings> | null
): StageCraftSettings {
  const defaults = createDefaultSettings();
  if (!partial) return defaults;

  return {
    schemaVersion: partial.schemaVersion ?? defaults.schemaVersion,
    settingsVersion: partial.settingsVersion ?? defaults.settingsVersion,
    physicsSafety: {
      ...defaults.physicsSafety,
      ...(partial.physicsSafety ?? {}),
      minClearanceMeters: Math.max(
        0.4,
        Math.min(3.0, Number(partial.physicsSafety?.minClearanceMeters ?? defaults.physicsSafety.minClearanceMeters))
      ),
    },
    performance: {
      ...defaults.performance,
      ...(partial.performance ?? {}),
    },
    mobile: {
      ...defaults.mobile,
      ...(partial.mobile ?? {}),
    },
    persistence: {
      ...defaults.persistence,
      ...(partial.persistence ?? {}),
      maxSnapshotsPerProject: Math.max(
        2,
        Math.min(30, Math.round(partial.persistence?.maxSnapshotsPerProject ?? defaults.persistence.maxSnapshotsPerProject))
      ),
    },
  };
}
