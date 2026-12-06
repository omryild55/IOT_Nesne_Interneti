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
}

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
}

export class WildfireVfxScene implements PhotorealScene {
  id = 'wildfire' as const;
  badge = 'MAKALE 3 • ORMAN YANGINI';
  accentHex = '#ef4444';
  title = 'Altıgen Ultra Düşük Güçlü Orman Ağı';
  paperRef = 'Tareq Khan (MDPI IoT, 2023) • 130 m² Prototip • 0,36 mA • 225 Gün Pil';
  imageUrl = './scenes/wildfire_3d.jpg';

  private onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void = () => {};
  private fireActive = false;
  private fireNodeIdx = 5; // 0..5
  private isDaylight = true;
  private windSpeed = 16;

  private smokePpm = 22;
  private tempC = 24.5;
  private co2Ppm = 415;
  private humidityPct = 52;
  private historyTemp: number[] = Array(42).fill(24.5);
  private sampleTimer = 0;

  private smokePuffs: SmokePuff[] = [];
  private embers: Ember[] = [];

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
        where: 'Konum: Altıgen merkezi → 2,6 km uzaktaki sunucu & itfaiye',
        description:
          'Merkez düğüm 6 düğümden LoRa alarmını alır, SIM7000 LTE ile (1,41 kB/gün) sunucuya iletir ve itfaiye telefonlarına harita bildirimi gönderir.',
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
      { step: 3, label: 'Duman/Termistör/CO₂', x: 0.155, y: 0.445, align: 'left' },
      { step: 4, label: 'LoRa32u4 + Güneş', x: 0.265, y: 0.245, align: 'center' },
      { step: 5, label: 'Merkez SIM7000 LTE', x: 0.745, y: 0.195, align: 'right' },
    ];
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
          <span>Rüzgâr Hızı</span>
          <strong id="wf-wind-val">${this.windSpeed} km/sa</strong>
        </div>
        <input id="wf-wind-slider" type="range" min="0" max="55" step="1" value="${this.windSpeed}" />
      </div>
      <div class="btn-grid-2">
        <button id="wf-btn-fire" class="btn danger" type="button">Duman/Alev Testi</button>
        <button id="wf-btn-stop" class="btn secondary" type="button">Yangını Söndür</button>
      </div>
    `;

    const dayLabel = container.querySelector('#wf-day-label');
    const btnDay = container.querySelector('#wf-btn-day');
    const btnNight = container.querySelector('#wf-btn-night');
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

    windSlider?.addEventListener('input', () => {
      this.windSpeed = parseInt(windSlider.value, 10);
      if (windVal) windVal.textContent = `${this.windSpeed} km/sa`;
    });

    container.querySelector('#wf-btn-fire')?.addEventListener('click', () => {
      this.fireNodeIdx = (this.fireNodeIdx + 1) % 6;
      this.fireActive = true;
      this.onLog(
        `Düğüm #${this.fireNodeIdx + 1} duman + ani sıcaklık algıladı! LoRa → Merkez → SIM7000 LTE → İtfaiye!`,
        'critical'
      );
    });

    container.querySelector('#wf-btn-stop')?.addEventListener('click', () => {
      this.fireActive = false;
      this.onLog('Kontrollü test sonlandırıldı. Düğüm ultra düşük güç uykusuna döndü (0,36 mA).', 'ok');
    });
  }

  update(dt: number, elapsed: number): void {
    const targetTemp = this.fireActive ? 81.2 + Math.sin(elapsed * 3) * 2.5 : 24.5;
    const targetSmoke = this.fireActive ? 490 : 22;
    const targetCo2 = this.fireActive ? 1420 : 415;
    const targetHum = this.fireActive ? 18 : 52;

    this.tempC += (targetTemp - this.tempC) * Math.min(1, dt * 2.6);
    this.smokePpm += (targetSmoke - this.smokePpm) * Math.min(1, dt * 2.8);
    this.co2Ppm += (targetCo2 - this.co2Ppm) * Math.min(1, dt * 2.5);
    this.humidityPct += (targetHum - this.humidityPct) * Math.min(1, dt * 2.2);

    // Spawn volumetric smoke puffs & embers when fire is active
    if (this.fireActive) {
      const [fx, fy] = this.hexNodes[this.fireNodeIdx];
      const windX = (this.windSpeed / 55) * 0.085;
      if (this.smokePuffs.length < 48 && Math.random() < 0.75) {
        this.smokePuffs.push({
          x: fx + (Math.random() - 0.5) * 0.015,
          y: fy - 0.01,
          vx: windX + (Math.random() - 0.5) * 0.012,
          vy: -0.055 - Math.random() * 0.03,
          r: 10 + Math.random() * 10,
          age: 0,
          maxAge: 2.2 + Math.random() * 1.2,
        });
      }
      if (this.embers.length < 35 && Math.random() < 0.7) {
        this.embers.push({
          x: fx + (Math.random() - 0.5) * 0.02,
          y: fy + 0.01,
          vx: windX * 1.3 + (Math.random() - 0.5) * 0.025,
          vy: -0.08 - Math.random() * 0.05,
          age: 0,
          maxAge: 1.0 + Math.random() * 0.8,
        });
      }
    }

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 16;
      if (p.age >= p.maxAge) this.smokePuffs.splice(i, 1);
    }

    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.age += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.age >= e.maxAge) this.embers.splice(i, 1);
    }

    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.25) {
      this.sampleTimer = 0;
      this.historyTemp.push(this.tempC + (Math.random() - 0.5) * 0.5);
      if (this.historyTemp.length > 42) this.historyTemp.shift();
    }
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
      const isAlert = this.fireActive && idx === this.fireNodeIdx;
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
    drawGlowingArc(
      ctx,
      this.gwX * w,
      this.gwY * h,
      this.towerX * w,
      this.towerY * h,
      h * 0.055,
      this.fireActive ? '#ef4444' : '#38bdf8',
      elapsed,
      this.fireActive ? 1.6 : 0.55,
      this.fireActive ? 3 : 2,
      0.85
    );
    drawSoftGlow(
      ctx,
      this.towerX * w,
      this.towerY * h,
      24,
      this.fireActive ? 'rgba(239,68,68,0.65)' : 'rgba(56,189,248,0.55)'
    );

    // 4. Soft Volumetric Smoke Plume (multi-layered translucent radial gradients)
    for (const p of this.smokePuffs) {
      const k = p.age / p.maxAge;
      const alpha = Math.sin(k * Math.PI) * 0.34;
      drawSoftGlow(
        ctx,
        p.x * w,
        p.y * h,
        p.r,
        `rgba(148, 163, 184, ${alpha.toFixed(3)})`,
        'rgba(100, 116, 139, 0)'
      );
    }

    // 5. Volumetric Flickering Fire & Floating Embers at active test node
    if (this.fireActive) {
      const [fx, fy] = this.hexNodes[this.fireNodeIdx];
      const cx = fx * w;
      const cy = fy * h + 10;
      const flicker = 0.88 + Math.sin(elapsed * 22) * 0.14;

      // Ground warm fire illumination
      drawSoftGlow(ctx, cx, cy, 78 * flicker, 'rgba(249, 115, 22, 0.52)');
      drawSoftGlow(ctx, cx, cy - 10, 38 * flicker, 'rgba(251, 146, 60, 0.78)');
      drawSoftGlow(ctx, cx, cy - 6, 18 * flicker, 'rgba(254, 240, 138, 0.95)');

      // Rising glowing sparks/embers
      ctx.save();
      for (const e of this.embers) {
        const alpha = 1 - e.age / e.maxAge;
        ctx.fillStyle = `rgba(253, 186, 116, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(e.x * w, e.y * h, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Solar glint in daylight mode
    if (this.isDaylight) {
      const glint = 0.25 + Math.sin(elapsed * 2.2) * 0.15;
      drawSoftGlow(ctx, w * 0.265, h * 0.355, 36, `rgba(186, 230, 253, ${glint.toFixed(2)})`);
      drawSoftGlow(ctx, w * 0.682, h * 0.365, 42, `rgba(186, 230, 253, ${glint.toFixed(2)})`);
    }

    // 7. Active step reticle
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
    const status: 'normal' | 'warn' | 'critical' = this.fireActive
      ? 'critical'
      : this.tempC > 40
        ? 'warn'
        : 'normal';

    return {
      status,
      statusText: this.fireActive ? `YANGIN • DÜĞÜM #${this.fireNodeIdx + 1}` : 'NORMAL İZLEME',
      alertTitle: this.fireActive ? 'İTFAİYE MOBİL BİLDİRİMİ GÖNDERİLDİ' : undefined,
      alertMessage: this.fireActive
        ? `Düğüm #${this.fireNodeIdx + 1} (130 m² Altıgen Hücre) → LoRa → SIM7000 LTE → 2,6 km Sunucu Harita İşareti!`
        : undefined,
      metrics: [
        { label: 'Sıcaklık / Duman', value: `${this.tempC.toFixed(1)} °C`, sub: `Duman: ${Math.round(this.smokePpm)} ppm` },
        { label: 'CO₂ / Nem', value: `${Math.round(this.co2Ppm)} ppm`, sub: `Nem: %${Math.round(this.humidityPct)}` },
        {
          label: 'Sensör Akımı',
          value: this.fireActive ? '18,4 mA' : '0,36 mA',
          sub: '225 gün (2000 mAh)',
        },
        {
          label: 'Merkez / LTE Veri',
          value: '1,40 mA',
          sub: '1,41 kB/gün • 59,5 gün',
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
