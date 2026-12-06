import { AssemblyStep, PhotorealScene, PinHotspot, TelemetrySnapshot } from '../types';
import { drawGlowingArc, drawReticle, drawSoftGlow } from '../vfx/vfxUtils';

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  maxAge: number;
  isSteam: boolean;
}

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
}

interface WaterDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  size: number;
}

type DroneState = 'idle' | 'dispatched' | 'extinguishing' | 'returning';

export class WildfireVfxScene implements PhotorealScene {
  id = 'wildfire' as const;
  badge = 'MAKALE 3 • ORMAN YANGINI';
  accentHex = '#ef4444';
  title = 'Altıgen Ultra Düşük Güçlü Orman Ağı';
  paperRef = 'Tareq Khan (MDPI IoT, 2023) • 130 m² Prototip • 0,36 mA • 225 Gün Pil';
  imageUrl = './scenes/wildfire_3d.jpg';

  private onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void = () => {};
  private fireActive = false;
  private fireIntensity = 0; // 0..1 smooth growth & extinguishing
  private fireDuration = 0;
  private fireNodeIdx = 5; // 0..5
  private isDaylight = true;
  private autoRespond = true;
  private autoDelaySec = 5;
  private windSpeed = 16;

  // Firefighting Drone (İtfaiye Söndürme İHA'sı) state machine
  private droneState: DroneState = 'idle';
  private droneX = 0.914;
  private droneY = 0.115;
  private droneProgress = 0;

  private smokePpm = 22;
  private tempC = 24.5;
  private co2Ppm = 415;
  private humidityPct = 52;
  private historyTemp: number[] = Array(42).fill(24.5);
  private sampleTimer = 0;

  private smokePuffs: SmokePuff[] = [];
  private embers: Ember[] = [];
  private waterDrops: WaterDrop[] = [];

  // Exact calibrated coordinates of the 6 hexagonal forest tree nodes in wildfire_3d.jpg
  private readonly hexNodes: [number, number][] = [
    [0.52, 0.585],
    [0.59, 0.675],
    [0.642, 0.485],
    [0.76, 0.49],
    [0.805, 0.675],
    [0.868, 0.59],
  ];

  private readonly gwX = 0.708;
  private readonly gwY = 0.135;
  private readonly towerX = 0.914;
  private readonly towerY = 0.115;

  init(onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void): void {
    this.onLog = onLog;
    this.smokePuffs = [];
    this.embers = [];
    this.waterDrops = [];
    this.droneState = 'idle';
    this.droneX = this.towerX;
    this.droneY = this.towerY;
    this.onLog('Altıgen orman ağı uyku modunda aktif (0,36 mA • 6 sensör + 1 merkez düğüm).', 'ok');
  }

  getSteps(): AssemblyStep[] {
    return [
      {
        step: 1,
        title: 'Altıgen Hücre Topolojisi (6+1)',
        where: 'Konum: 130 m² orman alanı (6 dış köşe + 1 merkez nokta)',
        description:
          'Ormanlık alan altıgen hücrelere bölünerek kör nokta bırakmadan en az düğümle maksimum kapsama elde edilir.',
        focusX: 0.70,
        focusY: 0.58,
        zoom: 1.55,
      },
      {
        step: 2,
        title: 'Ağaç Gövdesine ~2 m Kutu Montajı',
        where: 'Konum: 6 dış ağaç gövdesi, yerden ~2 m yükseklik',
        description:
          'Koruyucu kutular yerdeki nem ve hayvan temasından korunmak, aynı zamanda yükselen dumanı erken yakalamak için ~2 m yüksekliğe takılır.',
        focusX: 0.28,
        focusY: 0.58,
        zoom: 1.9,
      },
      {
        step: 3,
        title: 'Çoklu Çevresel Sensör Dizisi',
        where: 'Konum: Kutu dışı havalandırmalı sensör yuvaları',
        description:
          'Duman sensörü, termistör (ani sıcaklık artışı), nem, CO₂, yağmur ve rüzgâr sensörleri birlikte doğrulama yaparak yanlış alarmı önler.',
        focusX: 0.22,
        focusY: 0.54,
        zoom: 2.1,
      },
      {
        step: 4,
        title: 'LoRa32u4 II + Güneş Paneli',
        where: 'Konum: Kutu içi ATmega32u4 + üstte mini güneş paneli',
        description:
          'Sensör düğümü uyku modunda yalnızca 0,36 mA çeker; 2000 mAh pil ile güneş desteksiz 225 gün, güneş paneliyle yıllarca çalışır.',
        focusX: 0.27,
        focusY: 0.36,
        zoom: 2.05,
      },
      {
        step: 5,
        title: 'Merkez Düğüm & SIM7000 LTE',
        where: 'Konum: Altıgen merkezi → 2,6 km uzaktaki sunucu & İHA müdahalesi',
        description:
          'Merkez düğüm 6 düğümden LoRa alarmını alır, SIM7000 LTE ile (1,41 kB/gün) sunucuya iletir ve itfaiye İHA müdahalesini tetikler.',
        focusX: 0.76,
        focusY: 0.28,
        zoom: 1.7,
      },
    ];
  }

  getHotspots(): PinHotspot[] {
    return [
      { step: 1, label: 'Altıgen Topoloji (6+1)', x: 0.695, y: 0.785, align: 'center' },
      { step: 2, label: 'Ağaç Montajı (~2 m)', x: 0.295, y: 0.725, align: 'center' },
      { step: 3, label: 'Duman/Termistör/CO₂', x: 0.185, y: 0.435, align: 'right' },
      { step: 4, label: 'LoRa32u4 + Güneş', x: 0.265, y: 0.245, align: 'center' },
      { step: 5, label: 'Merkez SIM7000 LTE', x: 0.745, y: 0.195, align: 'right' },
    ];
  }

  private dispatchDrone(): void {
    if (!this.fireActive && this.fireIntensity <= 0.05) {
      this.onLog('Aktif yangın yok — önce Duman/Alev Testi başlatın.', 'info');
      return;
    }
    if (this.droneState === 'dispatched' || this.droneState === 'extinguishing') return;
    this.droneState = 'dispatched';
    this.droneProgress = 0;
    this.droneX = this.towerX;
    this.droneY = this.towerY;
    this.onLog(
      `İtfaiye Söndürme İHA'sı havalandı! Düğüm #${this.fireNodeIdx + 1} koordinatına yöneliyor...`,
      'warn'
    );
  }

  renderControls(container: HTMLElement): void {
    container.innerHTML = `
      <div class="control-row">
        <div class="control-label">
          <span>Güneş Enerjisi Modu</span>
          <strong id="wf-day-label">${this.isDaylight ? 'Gündüz (Şarj)' : 'Gece (0,36 mA)'}</strong>
        </div>
        <div class="toggle-group">
          <button id="wf-btn-day" class="toggle-opt ${this.isDaylight ? 'active' : ''}" type="button">Gündüz (Solar)</button>
          <button id="wf-btn-night" class="toggle-opt ${!this.isDaylight ? 'active' : ''}" type="button">Gece (Pil)</button>
        </div>
      </div>
      <div class="control-row">
        <div class="control-label">
          <span>Müdahale Modu</span>
          <strong id="wf-auto-label">${this.autoRespond ? `Otomatik (${this.autoDelaySec} sn)` : 'Manuel'}</strong>
        </div>
        <div class="toggle-group">
          <button id="wf-auto-on" class="toggle-opt ${this.autoRespond ? 'active' : ''}" type="button">Otomatik İHA</button>
          <button id="wf-auto-off" class="toggle-opt ${!this.autoRespond ? 'active' : ''}" type="button">Manuel</button>
        </div>
      </div>
      <div class="control-row" id="wf-delay-row" style="display: ${this.autoRespond ? 'flex' : 'none'};">
        <div class="control-label">
          <span>Oto İHA Gecikme Süresi</span>
          <strong id="wf-delay-val">${this.autoDelaySec} sn</strong>
        </div>
        <input id="wf-delay-slider" type="range" min="2" max="15" step="1" value="${this.autoDelaySec}" />
      </div>
      <div class="control-row">
        <div class="control-label">
          <span>Rüzgâr Hızı</span>
          <strong id="wf-wind-val">${this.windSpeed} km/sa</strong>
        </div>
        <input id="wf-wind-slider" type="range" min="0" max="55" step="1" value="${this.windSpeed}" />
      </div>
      <div class="btn-grid-2">
        <button id="wf-btn-fire" class="btn danger" type="button">Duman/Alev Testi</button>
        <button id="wf-btn-extinguish" class="btn primary" type="button">İHA ile Söndür</button>
      </div>
    `;

    const dayLabel = container.querySelector('#wf-day-label');
    const btnDay = container.querySelector('#wf-btn-day');
    const btnNight = container.querySelector('#wf-btn-night');
    const autoLabel = container.querySelector('#wf-auto-label');
    const autoOn = container.querySelector('#wf-auto-on');
    const autoOff = container.querySelector('#wf-auto-off');
    const delayRow = container.querySelector<HTMLElement>('#wf-delay-row');
    const delayVal = container.querySelector('#wf-delay-val');
    const delaySlider = container.querySelector<HTMLInputElement>('#wf-delay-slider');
    const windVal = container.querySelector('#wf-wind-val');
    const windSlider = container.querySelector<HTMLInputElement>('#wf-wind-slider');

    btnDay?.addEventListener('click', () => {
      this.isDaylight = true;
      btnDay.classList.add('active');
      btnNight?.classList.remove('active');
      if (dayLabel) dayLabel.textContent = 'Gündüz (Şarj)';
      this.onLog('Güneş panelleri 2000 mAh bataryaları şarj ediyor.', 'ok');
    });

    btnNight?.addEventListener('click', () => {
      this.isDaylight = false;
      btnNight.classList.add('active');
      btnDay?.classList.remove('active');
      if (dayLabel) dayLabel.textContent = 'Gece (0,36 mA)';
      this.onLog('Gece modu: Sensör 0,36 mA (225 gün), Merkez 1,40 mA (59,5 gün).', 'info');
    });

    autoOn?.addEventListener('click', () => {
      this.autoRespond = true;
      autoOn.classList.add('active');
      autoOff?.classList.remove('active');
      if (autoLabel) autoLabel.textContent = `Otomatik (${this.autoDelaySec} sn)`;
      if (delayRow) delayRow.style.display = 'flex';
      this.onLog(`Otomatik mod: Tıklanmazsa ${this.autoDelaySec} sn sonra İHA otomatik kalkar.`, 'ok');
    });

    autoOff?.addEventListener('click', () => {
      this.autoRespond = false;
      autoOff.classList.add('active');
      autoOn?.classList.remove('active');
      if (autoLabel) autoLabel.textContent = 'Manuel';
      if (delayRow) delayRow.style.display = 'none';
      this.onLog('Manuel mod: Sen "İHA ile Söndür" butonuna basmadan İHA kalkmaz.', 'info');
    });

    delaySlider?.addEventListener('input', () => {
      this.autoDelaySec = parseInt(delaySlider.value, 10);
      if (delayVal) delayVal.textContent = `${this.autoDelaySec} sn`;
      if (autoLabel && this.autoRespond) autoLabel.textContent = `Otomatik (${this.autoDelaySec} sn)`;
    });

    windSlider?.addEventListener('input', () => {
      this.windSpeed = parseInt(windSlider.value, 10);
      if (windVal) windVal.textContent = `${this.windSpeed} km/sa`;
    });

    container.querySelector('#wf-btn-fire')?.addEventListener('click', () => {
      this.fireNodeIdx = (this.fireNodeIdx + 1) % 6;
      this.fireActive = true;
      this.fireDuration = 0;
      this.fireIntensity = Math.max(this.fireIntensity, 0.2);
      if (this.droneState === 'returning') {
        this.droneState = 'idle';
      }
      this.onLog(
        `Düğüm #${this.fireNodeIdx + 1} duman + ani sıcaklık algıladı! LoRa → Merkez → SIM7000 LTE → İtfaiye!`,
        'critical'
      );
    });

    container.querySelector('#wf-btn-extinguish')?.addEventListener('click', () => {
      this.dispatchDrone();
    });
  }

  update(dt: number, elapsed: number): void {
    const [fx, fy] = this.hexNodes[this.fireNodeIdx];
    const hoverX = fx;
    const hoverY = fy - 0.145;

    // 1. Fire growth & auto-dispatch logic
    if (this.fireActive) {
      this.fireDuration += dt;
      if (this.droneState !== 'extinguishing') {
        this.fireIntensity = Math.min(1, this.fireIntensity + dt * 0.55);
      }
      if (this.autoRespond && this.droneState === 'idle' && this.fireDuration >= this.autoDelaySec) {
        this.dispatchDrone();
      }
    }

    // 2. Autonomous Firefighting Drone state machine
    if (this.droneState === 'dispatched') {
      this.droneProgress = Math.min(1, this.droneProgress + dt * 0.55);
      const ease = 1 - Math.pow(1 - this.droneProgress, 3);
      this.droneX = this.towerX + (hoverX - this.towerX) * ease;
      const arcLift = Math.sin(this.droneProgress * Math.PI) * 0.08;
      this.droneY = this.towerY + (hoverY - this.towerY) * ease - arcLift;

      if (this.droneProgress >= 1) {
        this.droneState = 'extinguishing';
        this.onLog(
          `İHA Düğüm #${this.fireNodeIdx + 1} üzerinde kilitlendi! Basınçlı su/köpük püskürtülüyor...`,
          'ok'
        );
      }
    } else if (this.droneState === 'extinguishing') {
      // Gentle hover wobble over fire
      this.droneX = hoverX + Math.sin(elapsed * 4.2) * 0.006;
      this.droneY = hoverY + Math.cos(elapsed * 5.0) * 0.004;

      // Spawn pressurized water/foam spray droplets
      for (let i = 0; i < 6; i++) {
        this.waterDrops.push({
          x: this.droneX + (Math.random() - 0.5) * 0.012,
          y: this.droneY + 0.015,
          vx: (Math.random() - 0.5) * 0.032 + (this.windSpeed / 55) * 0.015,
          vy: 0.24 + Math.random() * 0.09,
          age: 0,
          maxAge: 0.58 + Math.random() * 0.14,
          size: 2.0 + Math.random() * 2.2,
        });
      }

      // Billowing white steam clouds where water hits hot flames
      if (this.smokePuffs.length < 65 && Math.random() < 0.85) {
        this.smokePuffs.push({
          x: fx + (Math.random() - 0.5) * 0.03,
          y: fy + 0.005,
          vx: (this.windSpeed / 55) * 0.055 + (Math.random() - 0.5) * 0.025,
          vy: -0.045 - Math.random() * 0.035,
          r: 12 + Math.random() * 14,
          age: 0,
          maxAge: 1.8 + Math.random() * 0.9,
          isSteam: true,
        });
      }

      // Actively extinguish fire!
      this.fireIntensity = Math.max(0, this.fireIntensity - dt * 0.27);
      if (this.fireIntensity <= 0.01) {
        this.fireIntensity = 0;
        this.fireActive = false;
        this.droneState = 'returning';
        this.droneProgress = 0;
        this.onLog(
          `Yangın tamamen söndürüldü! Soğutma tamamlandı, İHA üsse dönüyor (Düğüm 0,36 mA uykuda).`,
          'ok'
        );
      }
    } else if (this.droneState === 'returning') {
      this.droneProgress = Math.min(1, this.droneProgress + dt * 0.5);
      const ease = this.droneProgress * this.droneProgress * (3 - 2 * this.droneProgress);
      this.droneX = hoverX + (this.towerX - hoverX) * ease;
      const arcLift = Math.sin(this.droneProgress * Math.PI) * 0.07;
      this.droneY = hoverY + (this.towerY - hoverY) * ease - arcLift;
      if (this.droneProgress >= 1) {
        this.droneState = 'idle';
        this.droneX = this.towerX;
        this.droneY = this.towerY;
      }
    }

    // 3. Sensor telemetry driven smoothly by real fireIntensity
    const f = this.fireIntensity;
    const targetTemp = 24.5 + f * (59.5 + Math.sin(elapsed * 3.5) * 2.4);
    const targetSmoke = 22 + f * 475;
    const targetCo2 = 415 + f * 1040;
    const targetHum = 52 - f * 34 + (this.droneState === 'extinguishing' ? 18 : 0);

    this.tempC += (targetTemp - this.tempC) * Math.min(1, dt * 3.2);
    this.smokePpm += (targetSmoke - this.smokePpm) * Math.min(1, dt * 3.2);
    this.co2Ppm += (targetCo2 - this.co2Ppm) * Math.min(1, dt * 3.0);
    this.humidityPct += (targetHum - this.humidityPct) * Math.min(1, dt * 2.5);

    // 4. Spawn realistic dark smoke & glowing embers proportional to fireIntensity
    if (f > 0.06) {
      const windX = (this.windSpeed / 55) * 0.095;
      if (this.smokePuffs.length < 65 && Math.random() < 0.72 * f) {
        this.smokePuffs.push({
          x: fx + (Math.random() - 0.5) * 0.018,
          y: fy - 0.025 * f,
          vx: windX + (Math.random() - 0.5) * 0.014,
          vy: -0.055 - Math.random() * 0.035,
          r: 10 + Math.random() * 11 * f,
          age: 0,
          maxAge: 2.3 + Math.random() * 1.2,
          isSteam: false,
        });
      }
      if (this.embers.length < 45 && Math.random() < 0.85 * f) {
        this.embers.push({
          x: fx + (Math.random() - 0.5) * 0.024,
          y: fy + 0.005,
          vx: windX * 1.35 + (Math.random() - 0.5) * 0.03,
          vy: -0.085 - Math.random() * 0.06,
          age: 0,
          maxAge: 0.9 + Math.random() * 0.8,
        });
      }
    }

    // Update particles
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * (p.isSteam ? 22 : 16);
      if (p.age >= p.maxAge) this.smokePuffs.splice(i, 1);
    }

    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.age += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.age >= e.maxAge) this.embers.splice(i, 1);
    }

    for (let i = this.waterDrops.length - 1; i >= 0; i--) {
      const d = this.waterDrops[i];
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.age >= d.maxAge || d.y > fy + 0.025) this.waterDrops.splice(i, 1);
    }

    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.22) {
      this.sampleTimer = 0;
      this.historyTemp.push(this.tempC + (Math.random() - 0.5) * 0.5);
      if (this.historyTemp.length > 42) this.historyTemp.shift();
    }
  }

  private drawRealisticFlame(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    intensity: number,
    elapsed: number
  ): void {
    const sway = (this.windSpeed / 55) * 26 + Math.sin(elapsed * 13) * 5;
    const sc = 0.45 + intensity * 0.95;

    ctx.save();
    // Warm ambient ground/foliage firelight
    const flick = 0.88 + Math.sin(elapsed * 21) * 0.14;
    drawSoftGlow(ctx, cx, cy - 10 * sc, 96 * sc * flick, `rgba(234, 88, 12, ${(0.45 * intensity).toFixed(2)})`);
    drawSoftGlow(ctx, cx, cy - 6 * sc, 48 * sc * flick, `rgba(251, 146, 60, ${(0.62 * intensity).toFixed(2)})`);

    // 7 organic dancing flame tongues (outer crimson -> mid orange -> bright yellow-white core)
    const tongues = [
      { ox: -16, w: 15, h: 48, phase: 0.4, color: 'rgba(220, 38, 38, 0.78)' },
      { ox: 15, w: 14, h: 44, phase: 2.1, color: 'rgba(234, 88, 12, 0.8)' },
      { ox: -7, w: 17, h: 64, phase: 1.2, color: 'rgba(249, 115, 22, 0.88)' },
      { ox: 8, w: 16, h: 58, phase: 3.4, color: 'rgba(249, 115, 22, 0.86)' },
      { ox: 0, w: 19, h: 72, phase: 0.0, color: 'rgba(251, 191, 36, 0.92)' },
      { ox: -3, w: 11, h: 40, phase: 2.7, color: 'rgba(254, 240, 138, 0.96)' },
      { ox: 4, w: 9, h: 32, phase: 4.1, color: 'rgba(255, 255, 255, 0.92)' },
    ];

    ctx.globalCompositeOperation = 'lighter';
    for (const t of tongues) {
      const bx = cx + t.ox * sc;
      const bw = t.w * sc;
      const bh = t.h * sc * (0.86 + Math.sin(elapsed * 16 + t.phase) * 0.18);
      const tipX = bx + sway * sc * (bh / 60) + Math.sin(elapsed * 19 + t.phase) * 5 * sc;
      const tipY = cy - bh;

      const grad = ctx.createLinearGradient(bx, cy + 6, tipX, tipY);
      grad.addColorStop(0, t.color);
      grad.addColorStop(0.65, t.color);
      grad.addColorStop(1, 'rgba(255, 160, 40, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.55, cy + 4);
      ctx.quadraticCurveTo(bx - bw * 0.75, cy - bh * 0.42, tipX, tipY);
      ctx.quadraticCurveTo(bx + bw * 0.75, cy - bh * 0.38, bx + bw * 0.55, cy + 4);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawFirefightingDrone(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    elapsed: number
  ): void {
    ctx.save();
    ctx.translate(x, y);

    // Thermal laser targeting cone while extinguishing
    if (this.droneState === 'extinguishing') {
      const dx = targetX - x;
      const dy = targetY - y;
      const coneGrad = ctx.createLinearGradient(0, 12, dx, dy);
      coneGrad.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
      coneGrad.addColorStop(1, 'rgba(186, 230, 253, 0.06)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(-4, 10);
      ctx.lineTo(4, 10);
      ctx.lineTo(dx + 28, dy + 8);
      ctx.lineTo(dx - 28, dy + 8);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle flight shadow / downward glow
    drawSoftGlow(ctx, 0, 4, 34, 'rgba(56, 189, 248, 0.25)');

    // 4 Quadcopter Arms
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-24, -4);
    ctx.lineTo(24, -4);
    ctx.moveTo(-16, 2);
    ctx.lineTo(16, 2);
    ctx.stroke();

    // Spinning blurred rotor discs
    const rotorW = 14 + Math.sin(elapsed * 55) * 2.5;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    for (const rx of [-24, 24, -15, 15]) {
      const ry = Math.abs(rx) > 20 ? -7 : -1;
      ctx.beginPath();
      ctx.ellipse(rx, ry, rotorW, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Metallic crimson firefighting drone fuselage
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-13, -6, 26, 11, 4);
    ctx.fill();
    ctx.stroke();

    // Underside pressurized water/foam tank + spray nozzle
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(-8, 5, 16, 7, 3);
    ctx.fill();

    // Alternating red/blue emergency strobe lights
    const strobe = Math.sin(elapsed * 18) > 0;
    drawSoftGlow(ctx, -12, -4, 14, strobe ? 'rgba(239, 68, 68, 0.95)' : 'rgba(59, 130, 246, 0.3)');
    drawSoftGlow(ctx, 12, -4, 14, strobe ? 'rgba(59, 130, 246, 0.3)' : 'rgba(56, 189, 248, 0.95)');

    // Crisp status tag above drone
    const tag =
      this.droneState === 'extinguishing'
        ? 'İHA • SU/KÖPÜK MÜDAHALESİ'
        : this.droneState === 'returning'
          ? 'İHA • ÜSSE DÖNÜYOR'
          : 'İTFAİYE İHA • YÖNELİYOR';
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    const tw = ctx.measureText(tag).width + 14;
    ctx.fillStyle = 'rgba(10, 16, 30, 0.88)';
    ctx.strokeStyle = this.droneState === 'extinguishing' ? '#38bdf8' : '#f59e0b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-tw / 2, -29, tw, 18, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, 0, -20);

    ctx.restore();
  }

  drawVfx(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    elapsed: number,
    activeStep: number
  ): void {
    // 1. Subtle glowing hexagonal perimeter linking the 6 outer forest trees
    const order = [0, 1, 4, 5, 3, 2];
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    order.forEach((idx, i) => {
      const [nx, ny] = this.hexNodes[idx];
      if (i === 0) ctx.moveTo(nx * w, ny * h + 12);
      else ctx.lineTo(nx * w, ny * h + 12);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 2. LoRa wireless arcs from all 6 outer nodes -> Central LTE Gateway
    this.hexNodes.forEach(([nx, ny], idx) => {
      const isAlert = this.fireIntensity > 0.05 && idx === this.fireNodeIdx;
      drawGlowingArc(
        ctx,
        nx * w,
        ny * h,
        this.gwX * w,
        this.gwY * h + 26,
        h * 0.08,
        isAlert ? '#ef4444' : '#f59e0b',
        elapsed + idx * 0.3,
        isAlert ? 1.55 : 0.45,
        isAlert ? 3 : 1,
        isAlert ? 0.9 : 0.45
      );
      drawSoftGlow(
        ctx,
        nx * w,
        ny * h,
        isAlert ? 26 : 12,
        isAlert ? 'rgba(239, 68, 68, 0.7)' : 'rgba(16, 185, 129, 0.45)'
      );
    });

    // 3. SIM7000 LTE laser uplink from Central Gateway -> 2.6 km Ridge Tower
    const alertLink = this.fireIntensity > 0.05 || this.droneState !== 'idle';
    drawGlowingArc(
      ctx,
      this.gwX * w,
      this.gwY * h,
      this.towerX * w,
      this.towerY * h,
      h * 0.055,
      this.fireIntensity > 0.05 ? '#ef4444' : '#38bdf8',
      elapsed,
      alertLink ? 1.5 : 0.55,
      alertLink ? 3 : 2,
      0.85
    );
    drawSoftGlow(
      ctx,
      this.towerX * w,
      this.towerY * h,
      24,
      this.fireIntensity > 0.05 ? 'rgba(239,68,68,0.65)' : 'rgba(56,189,248,0.55)'
    );

    // 4. Volumetric Dark Smoke & White Steam Plumes
    for (const p of this.smokePuffs) {
      const k = p.age / p.maxAge;
      const alpha = Math.sin(k * Math.PI) * (p.isSteam ? 0.44 : 0.38);
      drawSoftGlow(
        ctx,
        p.x * w,
        p.y * h,
        p.r,
        p.isSteam
          ? `rgba(226, 242, 254, ${alpha.toFixed(3)})`
          : `rgba(100, 116, 139, ${alpha.toFixed(3)})`,
        'rgba(100, 116, 139, 0)'
      );
    }

    // 5. Realistic Multi-Tongue Dancing Fire + Glowing Embers
    const [fx, fy] = this.hexNodes[this.fireNodeIdx];
    if (this.fireIntensity > 0.02) {
      this.drawRealisticFlame(ctx, fx * w, fy * h + 14, this.fireIntensity, elapsed);

      ctx.save();
      for (const e of this.embers) {
        const alpha = 1 - e.age / e.maxAge;
        ctx.fillStyle = `rgba(253, 186, 116, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(e.x * w, e.y * h, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Pressurized Water / Foam Spray Droplets
    if (this.waterDrops.length > 0) {
      ctx.save();
      for (const d of this.waterDrops) {
        const alpha = Math.max(0, 1 - d.age / d.maxAge) * 0.88;
        ctx.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
        ctx.lineWidth = d.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(d.x * w, d.y * h);
        ctx.lineTo(d.x * w - d.vx * w * 0.04, d.y * h - d.vy * h * 0.045);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 7. Autonomous Firefighting Drone (when dispatched / extinguishing / returning)
    if (this.droneState !== 'idle') {
      this.drawFirefightingDrone(
        ctx,
        this.droneX * w,
        this.droneY * h,
        fx * w,
        fy * h + 10,
        elapsed
      );
    }

    // 8. Solar glint in daylight mode
    if (this.isDaylight) {
      const glint = 0.25 + Math.sin(elapsed * 2.2) * 0.15;
      drawSoftGlow(ctx, w * 0.265, h * 0.355, 36, `rgba(186, 230, 253, ${glint.toFixed(2)})`);
      drawSoftGlow(ctx, w * 0.682, h * 0.365, 42, `rgba(186, 230, 253, ${glint.toFixed(2)})`);
    }

    // 9. Active step reticle
    const stepInfo = this.getSteps().find((s) => s.step === activeStep);
    if (stepInfo && activeStep > 0) {
      drawReticle(ctx, stepInfo.focusX * w, stepInfo.focusY * h, this.accentHex, elapsed);
    }
  }

  getShakeOffset(): { x: number; y: number } {
    return { x: 0, y: 0 };
  }

  getImageFilter(): string {
    return this.isDaylight
      ? 'brightness(1.06) contrast(1.04) saturate(1.06)'
      : 'brightness(0.76) contrast(1.12) saturate(0.88)';
  }

  getTelemetry(): TelemetrySnapshot {
    const isExtinguishing = this.droneState === 'extinguishing';
    const isDispatched = this.droneState === 'dispatched';
    const status: 'normal' | 'warn' | 'critical' =
      this.fireIntensity > 0.25
        ? 'critical'
        : isDispatched || isExtinguishing || this.tempC > 38
          ? 'warn'
          : 'normal';

    let statusText = 'NORMAL İZLEME';
    if (isExtinguishing) statusText = 'İHA SÖNDÜRÜYOR';
    else if (isDispatched) statusText = 'İHA YÖNELİYOR';
    else if (this.fireIntensity > 0.05) statusText = `YANGIN • DÜĞÜM #${this.fireNodeIdx + 1}`;

    let alertTitle: string | undefined;
    let alertMessage: string | undefined;
    const countdown = Math.max(0, this.autoDelaySec - this.fireDuration);
    if (isExtinguishing) {
      alertTitle = 'OTONOM İHA SÖNDÜRME AKTİF';
      alertMessage = `Düğüm #${this.fireNodeIdx + 1} üzerine basınçlı su/köpük uygulanıyor • Alev: %${Math.round(this.fireIntensity * 100)} • Sıcaklık düşüyor!`;
    } else if (isDispatched) {
      alertTitle = 'İTFAİYE SÖNDÜRME İHA SEVK EDİLDİ';
      alertMessage = `SIM7000 LTE alarmı alındı → Otonom İHA 2,6 km merkezden Düğüm #${this.fireNodeIdx + 1} konumuna uçuyor!`;
    } else if (this.fireIntensity > 0.05) {
      alertTitle = 'YANGIN ALARMI • İTFAİYE BİLDİRİMİ';
      alertMessage = this.autoRespond
        ? `Düğüm #${this.fireNodeIdx + 1} → LoRa → LTE! Tıklamazsanız ${countdown.toFixed(1)} sn içinde İHA otomatik kalkacak.`
        : `Düğüm #${this.fireNodeIdx + 1} → LoRa → LTE! Manuel mod aktif — söndürmek için "İHA ile Söndür" butonuna basın.`;
    }

    return {
      status,
      statusText,
      alertTitle,
      alertMessage,
      metrics: [
        { label: 'Sıcaklık / Duman', value: `${this.tempC.toFixed(1)} °C`, sub: `Duman: ${Math.round(this.smokePpm)} ppm` },
        { label: 'CO₂ / Nem', value: `${Math.round(this.co2Ppm)} ppm`, sub: `Nem: %${Math.round(this.humidityPct)}` },
        {
          label: 'Sensör Akımı',
          value: this.fireIntensity > 0.05 ? '18,4 mA' : '0,36 mA',
          sub: '225 gün (2000 mAh)',
        },
        {
          label: 'Müdahale İHA',
          value:
            isExtinguishing
              ? 'Püskürtüyor'
              : isDispatched
                ? 'Uçuşta'
                : this.droneState === 'returning'
                  ? 'Dönüyor'
                  : this.fireIntensity > 0.05
                    ? this.autoRespond
                      ? `Oto: ${countdown.toFixed(1)} sn`
                      : 'Manuel Bekliyor'
                    : 'Hazır (Üs)',
          sub: this.autoRespond ? `Oto süre: ${this.autoDelaySec} sn` : 'Manuel tetikleme',
        },
      ],
      chartLabel: 'Termistör Sıcaklık Eğrisi',
      chartUnit: '°C',
      chartSeries: [{ color: '#ef4444', values: this.historyTemp }],
      chartMin: 15,
      chartMax: 95,
    };
  }
}
