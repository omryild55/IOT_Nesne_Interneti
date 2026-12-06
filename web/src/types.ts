export type SceneId = 'flood' | 'earthquake' | 'wildfire';

export interface AssemblyStep {
  step: number;
  title: string;
  where: string;
  description: string;
  focusX: number; // normalized 0..1 on 16:9 image
  focusY: number; // normalized 0..1 on 16:9 image
  zoom: number;   // 1.0..2.3
}

export interface PinHotspot {
  step: number;
  label: string;
  x: number; // normalized 0..1 on 16:9 image
  y: number; // normalized 0..1 on 16:9 image
  align?: 'center' | 'left' | 'right' | 'top' | 'bottom';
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

export interface PhotorealScene {
  id: SceneId;
  badge: string;
  accentHex: string;
  title: string;
  paperRef: string;
  imageUrl: string;
  init(onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void): void;
  update(dt: number, elapsed: number): void;
  drawVfx(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    elapsed: number,
    activeStep: number
  ): void;
  getShakeOffset(): { x: number; y: number };
  getImageFilter(): string;
  getSteps(): AssemblyStep[];
  getHotspots(): PinHotspot[];
  renderControls(container: HTMLElement): void;
  getTelemetry(): TelemetrySnapshot;
}
