import { AssemblyStep, PhotorealScene, PinHotspot, TelemetrySnapshot } from '../types';
import { drawGlowingArc, drawReticle, drawSoftGlow } from '../vfx/vfxUtils';

interface RainDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
}

interface SplashRing {
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

export class FloodVfxScene implements PhotorealScene {
  id = 'flood' as const;
  badge = 'MAKALE 1 • SEL İZLEME';
  accentHex = '#06b6d4';
  title = 'IoT Sel ve Su Seviyesi İstasyonu';
  paperRef = 'Pahuriray & Cerna (IJCSMC, 2025) • 44 Çalışma PRISMA İncelemesi';
  imageUrl = './scenes/flood_3d.jpg';

  private onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void = () => {};
  private waterLevel = 1.45;
  private rainfall = 22;
  private autoFlood = false;
  private history: number[] = Array(42).fill(1.45);
  private sampleTimer = 0;
  private lastAlertState: 'normal' | 'warn' | 'critical' = 'normal';

  private rainDrops: RainDrop[] = [];
  private splashes: SplashRing[] = [];

  private waterSlider: HTMLInputElement | null = null;
  private rainSlider: HTMLInputElement | null = null;
  private waterValEl: HTMLElement | null = null;
  private rainValEl: HTMLElement | null = null;

  init(onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void): void {
    this.onLog = onLog;
    this.rainDrops = Array.from({ length: 220 }, () => ({
      x: Math.random(),
      y: Math.random(),
      speed: 0.75 + Math.random() * 0.65,
      len: 14 + Math.random() * 14,
    }));
    this.splashes = [];
    this.onLog('Sel izleme istasyonu çevrimiçi. Ultrasonik ölçüm aktif.', 'ok');
  }

  getSteps(): AssemblyStep[] {
    return [
      {
        step: 1,
        title: 'Su Seviyesi Sensörü Montajı',
        where: 'Konum: Köprü ayağı direğine bağlı yatay kol (su yüzeyine 90° dik)',
        description:
          'Ultrasonik sensör, su yüzeyinden yansıyan akustik dalgalarla yüksekliği temassız ölçer. Maksimum taşkın kotunun üzerinde sabitlenir.',
        focusX: 0.42,
        focusY: 0.61,
        zoom: 1.9,
      },
      {
        step: 2,
        title: 'Yağış Sensörü Yerleşimi',
        where: 'Konum: Direğin en üst noktası (açık gökyüzü görüşü)',
        description:
          'Devrilen kovalı yağmur sensörü engel olmayacak şekilde direk tepesine takılarak yağış şiddetini ölçer.',
        focusX: 0.60,
        focusY: 0.14,
        zoom: 2.0,
      },
      {
        step: 3,
        title: 'IP65 Pano ve Mikrodenetleyici',
        where: 'Konum: Direk orta gövdesi (su sıçrama seviyesinin üstü)',
        description:
          'ESP32/Arduino kontrol birimi su geçirmez IP65 kutuda muhafaza edilir; alt kablo rakorlarından sensör hatları bağlanır.',
        focusX: 0.61,
        focusY: 0.44,
        zoom: 2.1,
      },
      {
        step: 4,
        title: 'Güneş Paneli ve Batarya',
        where: 'Konum: Direk üst gövdesi (güneşe eğimli montaj)',
        description:
          'Monokristal güneş paneli ve pano içi batarya, şebeke elektriği olmayan dere yataklarında 7/24 kesintisiz izleme sağlar.',
        focusX: 0.61,
        focusY: 0.29,
        zoom: 2.0,
      },
      {
        step: 5,
        title: 'Kablosuz Anten & Bulut Uyarısı',
        where: 'Konum: Yüksek nokta (LoRa / GSM baz istasyonu görüş hattı)',
        description:
          'Ölçülen veriler kablosuz ağla IoT platformuna iletilir; kritik su eşiğinde otomatik SMS, mobil bildirim ve saha sireni tetiklenir.',
        focusX: 0.72,
        focusY: 0.22,
        zoom: 1.65,
      },
    ];
  }

  getHotspots(): PinHotspot[] {
    return [
      { step: 1, label: 'Ultrasonik Sensör', x: 0.385, y: 0.595, align: 'left' },
      { step: 2, label: 'Yağış Sensörü', x: 0.555, y: 0.115, align: 'left' },
      { step: 3, label: 'IP65 MCU Pano', x: 0.665, y: 0.455, align: 'right' },
      { step: 4, label: 'Güneş Paneli', x: 0.525, y: 0.275, align: 'left' },
      { step: 5, label: 'LoRa/GSM Anten', x: 0.705, y: 0.175, align: 'right' },
    ];
  }

  renderControls(container: HTMLElement): void {
    container.innerHTML = `
      <div class="control-row">
        <div class="control-label">
          <span>Su Seviyesi</span>
          <strong id="fld-water-val">${this.waterLevel.toFixed(2)} m</strong>
        </div>
        <input id="fld-water-slider" type="range" min="0.5" max="4.2" step="0.05" value="${this.waterLevel}" />
      </div>
      <div class="control-row">
        <div class="control-label">
          <span>Yağış Şiddeti</span>
          <strong id="fld-rain-val">${Math.round(this.rainfall)} mm/sa</strong>
        </div>
        <input id="fld-rain-slider" type="range" min="0" max="120" step="2" value="${this.rainfall}" />
      </div>
      <div class="btn-grid-2">
        <button id="fld-btn-storm" class="btn danger" type="button">Taşkın Senaryosu</button>
        <button id="fld-btn-reset" class="btn secondary" type="button">Normal Seviye</button>
      </div>
    `;

    this.waterSlider = container.querySelector('#fld-water-slider');
    this.rainSlider = container.querySelector('#fld-rain-slider');
    this.waterValEl = container.querySelector('#fld-water-val');
    this.rainValEl = container.querySelector('#fld-rain-val');

    this.waterSlider?.addEventListener('input', () => {
      this.autoFlood = false;
      this.waterLevel = parseFloat(this.waterSlider!.value);
      if (this.waterValEl) this.waterValEl.textContent = `${this.waterLevel.toFixed(2)} m`;
    });

    this.rainSlider?.addEventListener('input', () => {
      this.autoFlood = false;
      this.rainfall = parseFloat(this.rainSlider!.value);
      if (this.rainValEl) this.rainValEl.textContent = `${Math.round(this.rainfall)} mm/sa`;
    });

    container.querySelector('#fld-btn-storm')?.addEventListener('click', () => {
      this.autoFlood = true;
      this.rainfall = 102;
      if (this.rainSlider) this.rainSlider.value = '102';
      if (this.rainValEl) this.rainValEl.textContent = '102 mm/sa';
      this.onLog('Şiddetli yağış başladı! Su seviyesi hızla yükseliyor...', 'warn');
    });

    container.querySelector('#fld-btn-reset')?.addEventListener('click', () => {
      this.autoFlood = false;
      this.waterLevel = 1.35;
      this.rainfall = 14;
      if (this.waterSlider) this.waterSlider.value = '1.35';
      if (this.rainSlider) this.rainSlider.value = '14';
      if (this.waterValEl) this.waterValEl.textContent = '1.35 m';
      if (this.rainValEl) this.rainValEl.textContent = '14 mm/sa';
      this.onLog('Su seviyesi normal akış kotuna döndü.', 'ok');
    });
  }

  update(dt: number, _elapsed: number): void {
    if (this.autoFlood) {
      this.waterLevel = Math.min(3.95, this.waterLevel + dt * 0.34);
      if (this.waterSlider) this.waterSlider.value = this.waterLevel.toFixed(2);
      if (this.waterValEl) this.waterValEl.textContent = `${this.waterLevel.toFixed(2)} m`;
    }

    // Update rain streaks
    const rainFactor = this.rainfall / 120;
    for (const d of this.rainDrops) {
      d.y += dt * d.speed * (0.7 + rainFactor * 1.1);
      d.x -= dt * 0.14 * (0.6 + rainFactor);
      if (d.y > 0.92) {
        if (Math.random() < rainFactor * 0.35 && d.x > 0.25 && d.x < 0.72) {
          this.splashes.push({
            x: d.x,
            y: 0.62 + Math.random() * 0.24,
            age: 0,
            maxAge: 0.45 + Math.random() * 0.25,
          });
        }
        d.y = -0.05;
        d.x = Math.random() * 1.15;
      }
    }

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      this.splashes[i].age += dt;
      if (this.splashes[i].age >= this.splashes[i].maxAge) {
        this.splashes.splice(i, 1);
      }
    }

    const state: 'normal' | 'warn' | 'critical' =
      this.waterLevel >= 3.2 ? 'critical' : this.waterLevel >= 2.4 ? 'warn' : 'normal';
    if (state !== this.lastAlertState) {
      if (state === 'critical') {
        this.onLog(
          `KRİTİK TAŞKIN ALARMI! Su: ${this.waterLevel.toFixed(2)} m → SMS & Siren aktif.`,
          'critical'
        );
      } else if (state === 'warn') {
        this.onLog(`Dikkat eşiği aşıldı (${this.waterLevel.toFixed(2)} m). Sık izleme devrede.`, 'warn');
      } else {
        this.onLog('Su seviyesi güvenli aralıkta.', 'ok');
      }
      this.lastAlertState = state;
    }

    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.24) {
      this.sampleTimer = 0;
      this.history.push(Math.max(0.4, this.waterLevel + (Math.random() - 0.5) * 0.04));
      if (this.history.length > 42) this.history.shift();
    }
  }

  drawVfx(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    elapsed: number,
    activeStep: number
  ): void {
    const floodRatio = Math.max(0, Math.min(1, (this.waterLevel - 0.5) / 3.7));
    const isCritical = this.waterLevel >= 3.2;
    const isWarn = this.waterLevel >= 2.4 && !isCritical;

    // 1. Dynamic rising translucent river water sheen & caustic ripples
    const waterTopY = h * (0.74 - floodRatio * 0.11);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(w * 0.26, waterTopY + h * 0.02);
    ctx.lineTo(w * 0.45, waterTopY - h * 0.06);
    ctx.lineTo(w * 0.79, waterTopY + h * 0.04);
    ctx.lineTo(w * 0.51, h * 0.90);
    ctx.closePath();

    const waterGrad = ctx.createLinearGradient(0, waterTopY - h * 0.06, 0, h * 0.9);
    waterGrad.addColorStop(0, isCritical ? 'rgba(239, 68, 68, 0.22)' : 'rgba(6, 182, 212, 0.28)');
    waterGrad.addColorStop(0.5, 'rgba(14, 165, 233, 0.16)');
    waterGrad.addColorStop(1, 'rgba(2, 132, 199, 0.06)');
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Animated water surface shimmer lines
    ctx.clip();
    ctx.strokeStyle = isCritical ? 'rgba(252, 165, 165, 0.35)' : 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      const ly = waterTopY + i * (h * 0.026) + Math.sin(elapsed * 2.2 + i) * 3;
      const shift = Math.sin(elapsed * 1.6 + i * 1.3) * 18;
      ctx.beginPath();
      ctx.moveTo(w * 0.31 + shift, ly);
      ctx.quadraticCurveTo(w * 0.46 + shift, ly - 5, w * 0.62 + shift, ly + 2);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Ultrasonic Acoustic Sonar Waves (sensor head -> water surface)
    const sx = w * 0.415;
    const sy = h * 0.612;
    const wy = waterTopY + h * 0.015;
    const span = Math.max(18, wy - sy);

    ctx.save();
    for (let i = 0; i < 4; i++) {
      const p = (elapsed * 1.15 + i * 0.25) % 1;
      const py = sy + p * span;
      const rx = 8 + p * 34;
      const ry = 3 + p * 11;
      ctx.strokeStyle = isCritical ? '#f87171' : '#2dd4bf';
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(sx, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawSoftGlow(ctx, sx, wy, 26, isCritical ? 'rgba(239,68,68,0.35)' : 'rgba(45,212,191,0.38)');
    ctx.restore();

    // 3. Open IP65 PCB blinking status LED + volumetric siren halo
    const pcbLedX = w * 0.614;
    const pcbLedY = h * 0.422;
    const ledColor = isCritical ? '#ef4444' : isWarn ? '#f59e0b' : '#10b981';
    const ledBlink = 0.55 + Math.sin(elapsed * (isCritical ? 14 : 4)) * 0.45;
    drawSoftGlow(ctx, pcbLedX, pcbLedY, 18 * ledBlink + 6, ledColor + 'cc');

    if (isCritical || isWarn) {
      const sirenX = w * 0.635;
      const sirenY = h * 0.355;
      const flash = isCritical ? (Math.sin(elapsed * 14) > 0 ? 1 : 0.2) : 0.65;
      drawSoftGlow(
        ctx,
        sirenX,
        sirenY,
        isCritical ? 58 * flash + 18 : 34,
        isCritical ? 'rgba(239, 68, 68, 0.65)' : 'rgba(245, 158, 11, 0.45)'
      );
    }

    // 4. Wireless LoRa/GSM data packets to distant communications tower
    const antX = w * 0.684;
    const antY = h * 0.115;
    const towX = w * 0.818;
    const towY = h * 0.115;
    drawGlowingArc(
      ctx,
      antX,
      antY,
      towX,
      towY,
      h * 0.085,
      isCritical ? '#ef4444' : '#22d3ee',
      elapsed,
      isCritical ? 1.25 : 0.55,
      isCritical ? 3 : 2,
      0.75
    );
    drawSoftGlow(ctx, towX, towY, 22, isCritical ? 'rgba(239,68,68,0.6)' : 'rgba(56,189,248,0.55)');

    // 5. Realistic velocity-blurred slanted rain streaks + water splashes
    const rainAlpha = Math.min(0.62, (this.rainfall / 120) * 0.62);
    if (rainAlpha > 0.03) {
      ctx.save();
      ctx.strokeStyle = `rgba(186, 230, 253, ${rainAlpha})`;
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const activeCount = Math.floor((this.rainfall / 120) * this.rainDrops.length);
      for (let i = 0; i < activeCount; i++) {
        const d = this.rainDrops[i];
        const rx = d.x * w;
        const ry = d.y * h;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - d.len * 0.24, ry + d.len);
      }
      ctx.stroke();

      for (const sp of this.splashes) {
        const p = sp.age / sp.maxAge;
        ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - p) * 0.55})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(sp.x * w, sp.y * h, 4 + p * 14, 1.5 + p * 4.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Active installation step reticle
    const stepInfo = this.getSteps().find((s) => s.step === activeStep);
    if (stepInfo && activeStep > 0) {
      drawReticle(ctx, stepInfo.focusX * w, stepInfo.focusY * h, this.accentHex, elapsed);
    }
  }

  getShakeOffset(): { x: number; y: number } {
    return { x: 0, y: 0 };
  }

  getImageFilter(): string {
    const stormDim = (this.rainfall / 120) * 0.14;
    return `brightness(${(1 - stormDim).toFixed(2)}) contrast(1.04)`;
  }

  getTelemetry(): TelemetrySnapshot {
    const pct = Math.min(100, Math.round((this.waterLevel / 4.0) * 100));
    const clearance = Math.max(0.25, 4.5 - this.waterLevel);
    const status: 'normal' | 'warn' | 'critical' =
      this.waterLevel >= 3.2 ? 'critical' : this.waterLevel >= 2.4 ? 'warn' : 'normal';

    return {
      status,
      statusText: status === 'critical' ? 'KRİTİK TAŞKIN' : status === 'warn' ? 'DİKKAT' : 'NORMAL',
      alertTitle:
        status === 'critical'
          ? 'TAŞKIN ERKEN UYARI ALARMI'
          : status === 'warn'
            ? 'SU SEVİYESİ YÜKSELİYOR'
            : undefined,
      alertMessage:
        status === 'critical'
          ? `Su yüksekliği ${this.waterLevel.toFixed(2)} m (%${pct}). SMS, mobil uygulama ve nehir sireni tetiklendi!`
          : status === 'warn'
            ? `Su yüksekliği %${pct} eşiğini geçti. IoT platformu sık veri takibinde.`
            : undefined,
      metrics: [
        { label: 'Su Yüksekliği', value: `${this.waterLevel.toFixed(2)} m`, sub: `Doluluk: %${pct}` },
        { label: 'Yağış Şiddeti', value: `${Math.round(this.rainfall)} mm/sa`, sub: 'Devrilen kova' },
        { label: 'Sensör Mesafesi', value: `${clearance.toFixed(2)} m`, sub: 'Ultrasonik yankı' },
        { label: 'Enerji & İletim', value: '12.6 V', sub: 'Güneş + LoRa/GSM' },
      ],
      chartLabel: 'Anlık Su Seviyesi (Ultrasonik)',
      chartUnit: 'metre',
      chartSeries: [{ color: '#06b6d4', values: this.history }],
      chartMin: 0,
      chartMax: 4.5,
    };
  }
}
