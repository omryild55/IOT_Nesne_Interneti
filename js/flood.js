// PROJE 1: Sel ve Su Seviyesi İzleme Sahnesi (Piksel Hizalı Fotogerçekçi Yükselen Su Morph + Canlı VFX)
window.IoTSim = window.IoTSim || {};

window.IoTSim.FloodScene = class FloodScene {
  constructor() {
    this.id = 'flood';
    this.badge = 'MAKALE 1 • SEL İZLEME';
    this.accentHex = '#06b6d4';
    this.title = 'IoT Sel ve Su Seviyesi İstasyonu';
    this.paperRef = 'Pahuriray & Cerna (IJCSMC, 2025) • 44 Çalışma PRISMA İncelemesi';
    this.imageUrl = 'scenes/flood_3d.jpg';
    this.waterRig = {
      waterUrl: 'scenes/flood_3d_water.png',
      fgUrl: 'scenes/flood_3d_fg.png',
    };

    this.onLog = () => {};
    this.waterLevel = 1.45;
    this.rainfall = 22;
    this.autoFlood = false;
    this.history = Array(42).fill(1.45);
    this.sampleTimer = 0;
    this.lastAlertState = 'normal';

    this.rainDrops = [];
    this.splashes = [];

    this.waterSlider = null;
    this.rainSlider = null;
    this.waterValEl = null;
    this.rainValEl = null;
  }

  init(onLog) {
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

  getSteps() {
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
        focusX: 0.6,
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
        focusX: 0.681,
        focusY: 0.145,
        zoom: 1.9,
      },
    ];
  }

  getHotspots() {
    return [
      { step: 1, label: 'Ultrasonik Sensör', x: 0.385, y: 0.595, align: 'left' },
      { step: 2, label: 'Yağış Sensörü', x: 0.555, y: 0.115, align: 'left' },
      { step: 3, label: 'IP65 MCU Pano', x: 0.665, y: 0.455, align: 'right' },
      { step: 4, label: 'Güneş Paneli', x: 0.525, y: 0.275, align: 'left' },
      { step: 5, label: 'LoRa/GSM Anten', x: 0.692, y: 0.145, align: 'right' },
    ];
  }

  // Sağ panel kontrolleri — doğrudan düzenleyebilirsin!
  renderControls(container) {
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

    this.waterSlider.addEventListener('input', () => {
      this.autoFlood = false;
      this.waterLevel = parseFloat(this.waterSlider.value);
      this.waterValEl.textContent = `${this.waterLevel.toFixed(2)} m`;
    });

    this.rainSlider.addEventListener('input', () => {
      this.autoFlood = false;
      this.rainfall = parseFloat(this.rainSlider.value);
      this.rainValEl.textContent = `${Math.round(this.rainfall)} mm/sa`;
    });

    container.querySelector('#fld-btn-storm').addEventListener('click', () => {
      this.autoFlood = true;
      this.rainfall = 102;
      this.rainSlider.value = '102';
      this.rainValEl.textContent = '102 mm/sa';
      this.onLog('Şiddetli yağış başladı! Su seviyesi hızla yükseliyor...', 'warn');
    });

    container.querySelector('#fld-btn-reset').addEventListener('click', () => {
      this.autoFlood = false;
      this.waterLevel = 1.35;
      this.rainfall = 14;
      this.waterSlider.value = '1.35';
      this.rainSlider.value = '14';
      this.waterValEl.textContent = '1.35 m';
      this.rainValEl.textContent = '14 mm/sa';
      this.onLog('Su seviyesi normal akış kotuna döndü.', 'ok');
    });
  }

  /**
   * 3 katmanlı gerçekçi su yükseltme (GPU translate3d + alttan yukarı yumuşak yükselme maskesi).
   * Donanım, köprü üst tablası ve kayalar flood_3d_fg.png ile %100 keskin üstte kalır!
   */
  getWaterTransform(elapsed) {
    const rise = Math.max(0, Math.min(1, (this.waterLevel - 0.5) / 3.7));
    if (rise <= 0.01) {
      return {
        opacity: '0',
        depthOpacity: '0',
        swayX: '0',
        liftY: '0',
        maskImage: 'none',
      };
    }
    const liftY = -(rise * 13.5);
    const swayX = Math.sin(elapsed * 1.35) * 1.15;
    const opacity = Math.min(0.95, 0.22 + rise * 0.73);
    const depthOpacity = Math.min(0.88, rise * 0.88);
    // Normalde köprü ayağı kuru görünür; taşkında su alt kayaları ve ultrasonik sensörün alt yarısını kaplar!
    const solidTop = (12 + rise * 58).toFixed(1);
    const fadeTop = (22 + rise * 60).toFixed(1);
    return {
      opacity: opacity.toFixed(3),
      depthOpacity: depthOpacity.toFixed(3),
      swayX: swayX.toFixed(2),
      liftY: liftY.toFixed(2),
      maskImage: `linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,1) ${solidTop}%, rgba(0,0,0,0) ${fadeTop}%)`,
    };
  }

  update(dt) {
    if (this.autoFlood) {
      this.waterLevel = Math.min(4.05, this.waterLevel + dt * 0.34);
      if (this.waterSlider) this.waterSlider.value = this.waterLevel.toFixed(2);
      if (this.waterValEl) this.waterValEl.textContent = `${this.waterLevel.toFixed(2)} m`;
    }

    const rainFactor = this.rainfall / 120;
    for (const d of this.rainDrops) {
      d.y += dt * d.speed * (0.7 + rainFactor * 1.1);
      d.x -= dt * 0.14 * (0.6 + rainFactor);
      if (d.y > 0.92) {
        if (Math.random() < rainFactor * 0.38 && d.x > 0.25 && d.x < 0.78) {
          this.splashes.push({
            x: d.x,
            y: 0.60 + Math.random() * 0.26,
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

    const state = this.waterLevel >= 3.2 ? 'critical' : this.waterLevel >= 2.4 ? 'warn' : 'normal';
    if (state !== this.lastAlertState) {
      if (state === 'critical') {
        this.onLog(`KRİTİK TAŞKIN ALARMI! Su: ${this.waterLevel.toFixed(2)} m → SMS & Siren aktif.`, 'critical');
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

  drawVfx(ctx, w, h, elapsed, activeStep) {
    const { drawGlowingArc, drawReticle, drawSoftGlow } = window.IoTSim.Vfx;
    const rise = Math.max(0, Math.min(1, (this.waterLevel - 0.5) / 3.7));
    const isCritical = this.waterLevel >= 3.2;
    const isWarn = this.waterLevel >= 2.4 && !isCritical;

    // 1. Gerçekçi fotogerçekçi su yüzeyi üzerinde ince hareketli su parıltıları (sıfır yapay poligon!)
    ctx.save();
    ctx.lineCap = 'round';
    const shimmerAlpha = 0.14 + rise * 0.12;
    const baseY = h * (0.76 - rise * 0.095);
    for (let i = 0; i < 11; i++) {
      const rx = w * (0.31 + ((i * 0.047 + elapsed * 0.018) % 0.31));
      const ry = baseY + ((i % 4) - 1.5) * (h * 0.036) + Math.sin(elapsed * 2.4 + i) * 2.2;
      const len = 18 + (i % 3) * 14;
      ctx.strokeStyle = `rgba(186, 230, 253, ${(shimmerAlpha * (0.6 + Math.sin(elapsed * 3.1 + i * 1.7) * 0.4)).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + len * 0.5, ry - 1.5, rx + len, ry + 0.5);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Ultrasonik akustik sonar dalgaları (sensör yarı suya batınca halkalar su temas noktasında sıkışır!)
    const sx = w * 0.415;
    const sy = h * 0.592;
    const liveWaterY = h * (0.745 - rise * 0.155);
    const span = Math.max(8, liveWaterY - sy);

    ctx.save();
    for (let i = 0; i < 4; i++) {
      const p = (elapsed * 1.15 + i * 0.25) % 1;
      const py = sy + p * span;
      ctx.strokeStyle = isCritical ? '#f87171' : '#2dd4bf';
      ctx.globalAlpha = (1 - p) * 0.88;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(sx, py, 6 + p * 30, 2.2 + p * 9.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawSoftGlow(ctx, sx, liveWaterY, 24, isCritical ? 'rgba(239,68,68,0.38)' : 'rgba(45,212,191,0.38)');
    ctx.restore();

    // 3. IP65 PCB LED ve siren parıltısı
    const ledColor = isCritical ? '#ef4444' : isWarn ? '#f59e0b' : '#10b981';
    const ledBlink = 0.55 + Math.sin(elapsed * (isCritical ? 14 : 4)) * 0.45;
    drawSoftGlow(ctx, w * 0.614, h * 0.422, 18 * ledBlink + 6, ledColor + 'cc');

    if (isCritical || isWarn) {
      const flash = isCritical ? (Math.sin(elapsed * 14) > 0 ? 1 : 0.2) : 0.65;
      drawSoftGlow(
        ctx,
        w * 0.635,
        h * 0.355,
        isCritical ? 58 * flash + 18 : 34,
        isCritical ? 'rgba(239, 68, 68, 0.65)' : 'rgba(245, 158, 11, 0.45)'
      );
    }

    // 4. LoRa/GSM baz istasyonu veri akışı (tam siyah anten ucundan!)
    drawGlowingArc(
      ctx,
      w * 0.682,
      h * 0.095,
      w * 0.818,
      h * 0.115,
      h * 0.085,
      isCritical ? '#ef4444' : '#22d3ee',
      elapsed,
      isCritical ? 1.25 : 0.55,
      isCritical ? 3 : 2,
      0.75
    );
    drawSoftGlow(ctx, w * 0.818, h * 0.115, 22, isCritical ? 'rgba(239,68,68,0.6)' : 'rgba(56,189,248,0.55)');

    // 5. Eğik yağmur çizgileri ve su yüzeyi sıçrama halkaları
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
        ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - p) * 0.52})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(sp.x * w, sp.y * h, 3.5 + p * 13, 1.3 + p * 4.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Aktif kurulum adımı hedef halkası
    const stepInfo = this.getSteps().find((s) => s.step === activeStep);
    if (stepInfo && activeStep > 0) {
      drawReticle(ctx, stepInfo.focusX * w, stepInfo.focusY * h, this.accentHex, elapsed);
    }
  }

  getShakeOffset() {
    return { x: 0, y: 0 };
  }

  getImageFilter() {
    const stormDim = (this.rainfall / 120) * 0.14;
    return `brightness(${(1 - stormDim).toFixed(2)}) contrast(1.04)`;
  }

  getTelemetry() {
    const pct = Math.min(100, Math.round((this.waterLevel / 4.0) * 100));
    const clearance = Math.max(0.25, 4.5 - this.waterLevel);
    const status = this.waterLevel >= 3.2 ? 'critical' : this.waterLevel >= 2.4 ? 'warn' : 'normal';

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
};
