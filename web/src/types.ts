import * as THREE from 'three';

export type SceneId = 'flood' | 'earthquake' | 'wildfire';

export interface AssemblyStep {
  step: number;
  title: string;
  where: string;
  description: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export interface PinHotspot {
  step: number;
  label: string;
  position: THREE.Vector3;
}

export interface TelemetryMetric {
  label: string;
  value: string;
  sub?: string;
}

export interface TelemetrySnapshot {
  status: 'normal' | 'warn' | 'critical';
  statusText: string;
  alertTitle?: string;
  alertMessage?: string;
  metrics: TelemetryMetric[];
  chartLabel: string;
  chartUnit: string;
  chartSeries: { color: string; values: number[] }[];
  chartMin: number;
  chartMax: number;
}

export interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
}

export interface IoTScene {
  id: SceneId;
  badge: string;
  accentHex: string;
  title: string;
  paperRef: string;
  group: THREE.Group;
  init(scene: THREE.Scene, onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void): void;
  update(dt: number, elapsed: number): void;
  dispose(): void;
  setAssemblyStep(step: number): void;
  getSteps(): AssemblyStep[];
  getHotspots(): PinHotspot[];
  getCameraPreset(name: 'overview' | 'closeup' | 'network'): CameraPreset;
  renderControls(container: HTMLElement): void;
  getTelemetry(): TelemetrySnapshot;
}
