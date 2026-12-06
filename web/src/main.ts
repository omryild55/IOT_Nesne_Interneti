import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { IoTScene, SceneId } from './types';
import { FloodScene } from './scenes/FloodScene';
import { EarthquakeScene } from './scenes/EarthquakeScene';
import { WildfireScene } from './scenes/WildfireScene';

class IoTSimulatorApp {
  private container = document.getElementById('canvas-container')!;
  private pinLayer = document.getElementById('pin-layer')!;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;

  private activeScene: IoTScene | null = null;
  private currentStep = 5;
  private autoplayTimer: number | null = null;

  // Smooth camera transition targets
  private desiredCamPos: THREE.Vector3 | null = null;
  private desiredTarget: THREE.Vector3 | null = null;

  // DOM elements
  private paperBadgeEl = document.getElementById('paper-badge')!;
  private sceneTitleEl = document.getElementById('scene-title')!;
  private paperRefEl = document.getElementById('paper-ref')!;
  private stepsListEl = document.getElementById('steps-list')!;
  private stepChipEl = document.getElementById('step-chip')!;
  private stepCardTitleEl = document.getElementById('step-card-title')!;
  private stepCardWhereEl = document.getElementById('step-card-where')!;
  private stepCardDescEl = document.getElementById('step-card-desc')!;
  private controlsBoxEl = document.getElementById('controls-box')!;
  private metricsGridEl = document.getElementById('metrics-grid')!;
  private statusPillEl = document.getElementById('status-pill')!;
  private alertBannerEl = document.getElementById('alert-banner')!;
  private alertTitleEl = document.getElementById('alert-title')!;
  private alertMsgEl = document.getElementById('alert-msg')!;
  private eventLogEl = document.getElementById('event-log')!;
  private chartCanvas = document.getElementById('telemetry-chart') as HTMLCanvasElement;
  private chartLabelEl = document.getElementById('chart-label')!;
  private chartUnitEl = document.getElementById('chart-unit')!;

  private pinElements: { el: HTMLButtonElement; step: number; pos: THREE.Vector3 }[] = [];
  private clock = new THREE.Clock();
  private hudTimer = 0;

  constructor() {
    this.initThree();
    this.bindUI();
    this.switchScene('flood');
    this.animate();
  }

  private initThree(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1120);
    this.scene.fog = new THREE.FogExp2(0x0b1120, 0.018);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 120);
    this.camera.position.set(9, 8, 12);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 32;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.55;

    this.controls.addEventListener('start', () => {
      this.desiredCamPos = null;
      this.desiredTarget = null;
    });

    // Studio Lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.95);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 1.35);
    dir.position.set(12, 18, 10);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 1;
    dir.shadow.camera.far = 45;
    const d = 14;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    this.scene.add(dir);

    const fill = new THREE.DirectionalLight(0x38bdf8, 0.4);
    fill.position.set(-10, 6, -10);
    this.scene.add(fill);

    window.addEventListener('resize', () => {
      const nw = this.container.clientWidth || window.innerWidth;
      const nh = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = nw / nh;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(nw, nh);
    });
  }

  private bindUI(): void {
    // Scene switcher tabs
    document.querySelectorAll<HTMLButtonElement>('.tab-btn[data-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.scene as SceneId;
        this.switchScene(id);
      });
    });

    // Autoplay assembly steps
    document.getElementById('btn-autoplay')?.addEventListener('click', () => {
      this.startAutoplay();
    });

    document.getElementById('btn-show-all')?.addEventListener('click', () => {
      this.stopAutoplay();
      this.selectStep(5, false);
      if (this.activeScene) {
        const preset = this.activeScene.getCameraPreset('overview');
        this.moveCamera(preset.pos, preset.target);
      }
    });

    // Camera presets
    document.querySelectorAll<HTMLButtonElement>('.cam-btn[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.activeScene) return;
        document.querySelectorAll('.cam-btn[data-cam]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.dataset.cam as 'overview' | 'closeup' | 'network';
        const preset = this.activeScene.getCameraPreset(mode);
        this.moveCamera(preset.pos, preset.target);
      });
    });

    // Auto-rotate toggle
    const autoRotBtn = document.getElementById('btn-autorotate')!;
    autoRotBtn.addEventListener('click', () => {
      this.controls.autoRotate = !this.controls.autoRotate;
      autoRotBtn.textContent = `Otomatik Dönüş: ${this.controls.autoRotate ? 'Açık' : 'Kapalı'}`;
    });

    // Comparison modal
    const modal = document.getElementById('compare-modal')!;
    document.getElementById('btn-compare')?.addEventListener('click', () => {
      modal.classList.remove('hidden');
    });
    document.getElementById('btn-close-compare')?.addEventListener('click', () => {
      modal.classList.add('hidden');
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  }

  private switchScene(id: SceneId): void {
    this.stopAutoplay();
    if (this.activeScene) {
      this.scene.remove(this.activeScene.group);
      this.activeScene.dispose();
    }

    this.eventLogEl.innerHTML = '';

    const instance: IoTScene =
      id === 'flood'
        ? new FloodScene()
        : id === 'earthquake'
          ? new EarthquakeScene()
          : new WildfireScene();

    this.activeScene = instance;
    document.documentElement.style.setProperty('--accent', instance.accentHex);

    document.querySelectorAll<HTMLButtonElement>('.tab-btn[data-scene]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.scene === id);
    });

    instance.init(this.scene, (msg, level = 'info') => this.addLog(msg, level));
    this.scene.add(instance.group);

    this.paperBadgeEl.textContent = instance.badge;
    this.sceneTitleEl.textContent = instance.title;
    this.paperRefEl.textContent = instance.paperRef;

    this.buildStepsList(instance);
    this.buildPinMarkers(instance);
    instance.renderControls(this.controlsBoxEl);

    this.selectStep(5, false);
    const preset = instance.getCameraPreset('overview');
    this.moveCamera(preset.pos, preset.target);
    this.updateHUD();
  }

  private buildStepsList(instance: IoTScene): void {
    const steps = instance.getSteps();
    this.stepsListEl.innerHTML = '';
    steps.forEach((s) => {
      const btn = document.createElement('button');
      btn.className = 'step-item';
      btn.type = 'button';
      btn.dataset.step = String(s.step);
      btn.innerHTML = `<span class="step-circle">${s.step}</span><span>${s.title}</span>`;
      btn.addEventListener('click', () => {
        this.stopAutoplay();
        this.selectStep(s.step, true);
      });
      this.stepsListEl.appendChild(btn);
    });
  }

  private buildPinMarkers(instance: IoTScene): void {
    this.pinLayer.innerHTML = '';
    this.pinElements = [];
    instance.getHotspots().forEach((h) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pin-marker';
      btn.innerHTML = `<span class="pin-num">${h.step}</span><span>${h.label}</span>`;
      btn.addEventListener('click', () => {
        this.stopAutoplay();
        this.selectStep(h.step, true);
      });
      this.pinLayer.appendChild(btn);
      this.pinElements.push({ el: btn, step: h.step, pos: h.position.clone() });
    });
  }

  private selectStep(step: number, focusCamera: boolean): void {
    if (!this.activeScene) return;
    this.currentStep = step;
    this.activeScene.setAssemblyStep(step);

    const steps = this.activeScene.getSteps();
    const info = steps.find((s) => s.step === step) || steps[steps.length - 1];

    this.stepsListEl.querySelectorAll<HTMLButtonElement>('.step-item').forEach((el) => {
      const st = parseInt(el.dataset.step || '1', 10);
      el.classList.toggle('active', st === step);
      el.classList.toggle('done', st < step);
    });

    this.stepChipEl.textContent = `ADIM ${info.step}/${steps.length}`;
    this.stepCardTitleEl.textContent = info.title;
    this.stepCardWhereEl.textContent = info.where;
    this.stepCardDescEl.textContent = info.description;

    this.pinElements.forEach((p) => {
      p.el.classList.toggle('active', p.step === step);
    });

    if (focusCamera) {
      this.moveCamera(info.cameraPos, info.cameraTarget);
    }
  }

  private startAutoplay(): void {
    this.stopAutoplay();
    let step = 1;
    this.selectStep(step, true);
    this.addLog('Adım adım gerçekçi kurulum animasyonu başlatıldı.', 'info');
    this.autoplayTimer = window.setInterval(() => {
      step++;
      if (step > 5) {
        this.stopAutoplay();
        if (this.activeScene) {
          const preset = this.activeScene.getCameraPreset('overview');
          this.moveCamera(preset.pos, preset.target);
        }
        this.addLog('Kurulum tamamlandı! Canlı sensör simülasyonu hazır.', 'ok');
        return;
      }
      this.selectStep(step, true);
    }, 2600);
  }

  private stopAutoplay(): void {
    if (this.autoplayTimer !== null) {
      window.clearInterval(this.autoplayTimer);
      this.autoplayTimer = null;
    }
  }

  private moveCamera(pos: [number, number, number], target: [number, number, number]): void {
    this.desiredCamPos = new THREE.Vector3(...pos);
    this.desiredTarget = new THREE.Vector3(...target);
  }

  private addLog(msg: string, level: 'info' | 'ok' | 'warn' | 'critical' = 'info'): void {
    const now = new Date();
    const ts = `${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const div = document.createElement('div');
    div.className = `log-entry ${level}`;
    div.textContent = `[${ts}] ${msg}`;
    this.eventLogEl.prepend(div);
    while (this.eventLogEl.children.length > 14) {
      this.eventLogEl.removeChild(this.eventLogEl.lastChild!);
    }
  }

  private updatePins(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const tmp = new THREE.Vector3();

    this.pinElements.forEach((p) => {
      if (p.step > this.currentStep) {
        p.el.style.display = 'none';
        return;
      }
      tmp.copy(p.pos).project(this.camera);
      if (tmp.z > 1) {
        p.el.style.display = 'none';
        return;
      }
      const x = (tmp.x * 0.5 + 0.5) * w;
      const y = (-tmp.y * 0.5 + 0.5) * h;
      p.el.style.display = 'inline-flex';
      p.el.style.left = `${x}px`;
      p.el.style.top = `${y}px`;
    });
  }

  private updateHUD(): void {
    if (!this.activeScene) return;
    const snap = this.activeScene.getTelemetry();

    this.statusPillEl.textContent = snap.statusText;
    this.statusPillEl.className = `status-pill ${snap.status}`;

    if (snap.alertTitle && snap.alertMessage) {
      this.alertBannerEl.classList.remove('hidden');
      this.alertBannerEl.classList.toggle('warn', snap.status === 'warn');
      this.alertTitleEl.textContent = `${snap.alertTitle}: `;
      this.alertMsgEl.textContent = snap.alertMessage;
    } else {
      this.alertBannerEl.classList.add('hidden');
    }

    this.metricsGridEl.innerHTML = snap.metrics
      .map(
        (m) => `
        <div class="metric-card">
          <div class="metric-label">${m.label}</div>
          <div class="metric-val">${m.value}</div>
          ${m.sub ? `<div class="metric-sub">${m.sub}</div>` : ''}
        </div>`
      )
      .join('');

    this.chartLabelEl.textContent = snap.chartLabel;
    this.chartUnitEl.textContent = snap.chartUnit;
    this.drawChart(snap.chartSeries, snap.chartMin, snap.chartMax);
  }

  private drawChart(
    series: { color: string; values: number[] }[],
    minVal: number,
    maxVal: number
  ): void {
    const ctx = this.chartCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.chartCanvas.width;
    const h = this.chartCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const range = Math.max(0.001, maxVal - minVal);
    series.forEach((s) => {
      if (s.values.length < 2) return;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      s.values.forEach((v, idx) => {
        const x = (idx / (s.values.length - 1)) * w;
        const norm = Math.max(0, Math.min(1, (v - minVal) / range));
        const y = h - 6 - norm * (h - 12);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    });
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.desiredCamPos && this.desiredTarget) {
      this.camera.position.lerp(this.desiredCamPos, Math.min(1, dt * 4.5));
      this.controls.target.lerp(this.desiredTarget, Math.min(1, dt * 4.5));
      if (this.camera.position.distanceTo(this.desiredCamPos) < 0.08) {
        this.desiredCamPos = null;
        this.desiredTarget = null;
      }
    }

    this.controls.update();

    if (this.activeScene) {
      this.activeScene.update(dt, elapsed);
      this.updatePins();
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.2) {
      this.hudTimer = 0;
      this.updateHUD();
    }

    this.renderer.render(this.scene, this.camera);
  };
}

new IoTSimulatorApp();
