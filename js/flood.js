// PROJE 1: Sel ve Su Seviyesi İzleme Sahnesi (Düz JS — Doğrudan Düzenlenebilir)
window.IoTSim = window.IoTSim || {};

window.IoTSim.FloodScene = class FloodScene {
  constructor() {
    this.id = 'flood';
    this.badge = 'MAKALE 1 • SEL İZLEME';
    this.accentHex = '#06b6d4';
    this.title = 'IoT Sel ve Su Seviyesi İstasyonu';
    this.paperRef = 'Pahuriray & Cerna (IJCSMC, 2025) • 44 Çalışma PRISMA İncelemesi';
    this.imageUrl = 'scenes/flood_3d.jpg';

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

    // Gerçek zamanlı ince dalgalı nehir suyu shader tamponu (192x128, 60 FPS)
    this.wBufW = 192;
    this.wBufH = 128;
    this.wCanvas = document.createElement('canvas');
    this.wCanvas.width = this.wBufW;
    this.wCanvas.height = this.wBufH;
    this.wCtx = this.wCanvas.getContext('2d');
    this.wImgData = this.wCtx.createImageData(this.wBufW, this.wBufH);
  }

  /**
   * Yüksek frekanslı gerçekçi nehir dalgası + Phong/Fresnel gece-alacakaranlık gölgelendiricisi.
   * Büyük bulanık lekeler yerine flood_3d.jpg nehir dokusuna birebir uyan ince keskin dalgacıklar üretir.
   */
  renderWaterShader(elapsed, rise, rainRatio) {
    const W = this.wBufW;
    const H = this.wBufH;
    const data = this.wImgData.data;
    const turb = 0.45 + rise * 0.65 + rainRatio * 0.7;
    const flow = elapsed * (2.6 + rise * 1.5);

    for (let y = 0; y < H; y++) {
      const ny = y / H;
      const topFeather = Math.min(1, y / 8);
      const baseAlpha = (0.70 + rise * 0.22) * topFeather;

      for (let x = 0; x < W; x++) {
        const nx = x / W;
        // Yüksek frekanslı ince çapraz akan nehir dalgacıkları
        const p1 = nx * 46.0 + ny * 34.0 - flow * 1.35;
        const p2 = nx * 68.0 - ny * 48.0 - flow * 1.05;
        const p3 = nx * 28.0 + ny * 62.0 - flow * 1.75;
        const p4 = nx * 92.0 + ny * 74.0 - flow * 2.35;

        const dhdx =
          Math.cos(p1) * 0.36 +
          Math.cos(p2) * 0.28 +
          Math.cos(p3) * 0.20 +
          Math.cos(p4) * 0.16;
        const dhdy =
          Math.cos(p1) * 0.26 -
          Math.cos(p2) * 0.24 +
          Math.cos(p3) * 0.34 +
          Math.cos(p4) * 0.16;

        const crest =
          Math.sin(p1) * 0.38 +
          Math.sin(p2) * 0.28 +
          Math.sin(p3) * 0.22 +
          Math.sin(p4) * 0.12;

        // İnce keskin alacakaranlık parıltısı (büyük beyaz leke yapmaz!)
        const lightDot = Math.max(0, dhdx * 0.52 - dhdy * 0.74 + 0.24);
        const spec = Math.pow(lightDot, 8.5) * (0.65 + turb * 0.35);
        const fresnel = 0.20 + (1 - ny) * 0.28;

        const waveShade = Math.max(0, Math.min(1, 0.46 + crest * 0.30 * turb));
        let r = 8 + waveShade * 15 + spec * 68 + fresnel * 9;
        let g = 30 + waveShade * 44 + spec * 96 + fresnel * 24;
        let b = 55 + waveShade * 68 + spec * 118 + fresnel * 42;

        // Sadece yüksek taşkında ince beyaz köpük izleri
        const foam = Math.max(0, crest * turb - 0.92) * 2.2;
        if (foam > 0) {
          r += foam * 95;
          g += foam * 115;
          b += foam * 125;
        }

        const idx = (y * W + x) * 4;
        data[idx] = r > 255 ? 255 : r;
        data[idx + 1] = g > 255 ? 255 : g;
        data[idx + 2] = b > 255 ? 255 : b;
        const a = Math.min(1, baseAlpha + spec * 0.12);
        data[idx + 3] = Math.round(a * 255);
      }
    }
    this.wCtx.putImageData(this.wImgData, 0, 0);
    return this.wCanvas;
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

  // Sağ panel kontrolleri — buradaki HTML'i doğrudan düzenleyebilirsin!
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

  update(dt) {
    if (this.autoFlood) {
      this.waterLevel = Math.min(3.95, this.waterLevel + dt * 0.34);
      if (this.waterSlider) this.waterSlider.value = this.waterLevel.toFixed(2);
      if (this.waterValEl) this.waterValEl.textContent = `${this.waterLevel.toFixed(2)} m`;
    }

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
    const rainRatio = this.rainfall / 120;
    const isCritical = this.waterLevel >= 3.2;
    const isWarn = this.waterLevel >= 2.4 && !isCritical;

    // 1. TÜM NEHİRDE EŞZAMANLI YÜKSELEN GERÇEKÇİ SU (Ön Havza + Arka Kanal + Köprü Sağ Çıkışı!)
    const lift = rise * h * 0.105;
    const waveAmp = 1.3 + rise * 1.5 + rainRatio * 1.2;
    const waterShaderCanvas = this.renderWaterShader(elapsed, rise, rainRatio);

    const waveY = (t, seed) =>
      Math.sin(elapsed * 4.2 + t * 18 + seed) * waveAmp +
      Math.cos(elapsed * 2.8 - t * 12 + seed) * waveAmp * 0.4;

    // --- BÖLGE 1: ARKA KANAL SUYU (Yatay kol ve kayaların arkasındaki nehir kısmı) ---
    {
      const bLift = lift * 0.75;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(w * 0.422, h * 0.538 - bLift * 0.7);
      ctx.lineTo(w * 0.515, h * 0.482 - bLift * 0.65);
      ctx.lineTo(w * 0.590, h * 0.530 - bLift * 0.7);
      ctx.lineTo(w * 0.562, h * 0.646 - lift * 0.46);
      ctx.lineTo(w * 0.445, h * 0.602 - lift * 0.48);
      ctx.closePath();
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(waterShaderCanvas, w * 0.41, h * 0.44 - bLift, w * 0.20, h * 0.24);
      ctx.restore();
    }

    // --- BÖLGE 2: KÖPRÜ SAĞ ARKA SU ÇIKIŞI (Köprü beton ayağının sağındaki nehir kısmı) ---
    {
      const rLift = lift * 0.88;
      const rBotL = { x: w * 0.705, y: h * 0.742 };
      const rBotR = { x: w * 0.805, y: h * 0.678 };
      const rSurfBack = { x: w * 0.735, y: h * 0.592 - rLift * 0.8 };
      const rSurfR = { x: rBotR.x, y: rBotR.y - rLift };
      const rSurfL = { x: rBotL.x, y: rBotL.y - rLift };
      const rSurfPier = { x: w * 0.688, y: h * 0.655 - rLift * 0.85 };

      if (rise > 0.04) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(rBotL.x, rBotL.y);
        ctx.lineTo(rBotR.x, rBotR.y);
        ctx.lineTo(rSurfR.x, rSurfR.y);
        ctx.lineTo(rSurfL.x, rSurfL.y);
        ctx.closePath();
        const rDepth = ctx.createLinearGradient(0, rSurfR.y, 0, rBotL.y);
        rDepth.addColorStop(0, 'rgba(10, 62, 96, 0.78)');
        rDepth.addColorStop(1, 'rgba(5, 22, 40, 0.90)');
        ctx.fillStyle = rDepth;
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(rSurfPier.x, rSurfPier.y);
      ctx.lineTo(rSurfBack.x, rSurfBack.y);
      ctx.lineTo(rSurfR.x, rSurfR.y);
      ctx.lineTo(rSurfL.x, rSurfL.y);
      ctx.closePath();
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(waterShaderCanvas, w * 0.675, rSurfBack.y - 12, w * 0.145, h * 0.18);
      ctx.restore();
    }

    // --- BÖLGE 3: ANA ÖN NEHİR HAVZASI ---
    const botL = { x: w * 0.278, y: h * 0.722 };
    const botTip = { x: w * 0.498, y: h * 0.942 };
    const botR = { x: w * 0.646, y: h * 0.800 };

    const bankCreepX = rise * w * 0.030;
    const surfL = { x: botL.x - bankCreepX, y: botL.y - lift };
    const surfBackL = { x: w * 0.445 - bankCreepX * 0.5, y: h * 0.600 - lift * 0.48 };
    const surfBackR = { x: w * 0.558, y: h * 0.646 - lift * 0.46 };
    const surfPierIn = { x: w * 0.556, y: h * 0.718 - lift * 0.82 };
    const surfPierOut = { x: botR.x, y: botR.y - lift * 0.95 };
    const surfTip = { x: botTip.x, y: botTip.y - lift * 0.96 };

    // Köprü ayağındaki su seviyesi ölçüm cetveli (1m / 2m / 3m / 4m)
    ctx.save();
    const gx = w * 0.576;
    const gTop = h * 0.645;
    const gBot = h * 0.782;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(gx - 4, gTop, 26, gBot - gTop);
    const marks = [
      { m: '4m', t: 0.10, col: '#ef4444' },
      { m: '3m', t: 0.38, col: '#f59e0b' },
      { m: '2m', t: 0.66, col: '#38bdf8' },
      { m: '1m', t: 0.90, col: '#10b981' },
    ];
    ctx.font = 'bold 9px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const mk of marks) {
      const my = gTop + (gBot - gTop) * mk.t;
      ctx.fillStyle = mk.col;
      ctx.fillRect(gx - 3, my - 1, 6, 2);
      ctx.fillText(mk.m, gx + 5, my);
    }
    ctx.restore();

    const frontLeftPts = [];
    const frontRightPts = [];
    const bankPts = [];
    const segs = 18;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      frontLeftPts.push({
        x: surfL.x + (surfTip.x - surfL.x) * t,
        y: surfL.y + (surfTip.y - surfL.y) * t + waveY(t, 0.5),
      });
      frontRightPts.push({
        x: surfTip.x + (surfPierOut.x - surfTip.x) * t,
        y: surfTip.y + (surfPierOut.y - surfTip.y) * t + waveY(t, 2.3),
      });
      bankPts.push({
        x: surfL.x + (surfBackL.x - surfL.x) * t + Math.sin(t * Math.PI) * (-7),
        y: surfL.y + (surfBackL.y - surfL.y) * t + waveY(t, 4.1) * 0.6,
      });
    }

    if (rise > 0.04) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(botL.x, botL.y);
      ctx.lineTo(botTip.x, botTip.y);
      ctx.lineTo(botR.x, botR.y);
      for (let i = segs; i >= 0; i--) ctx.lineTo(frontRightPts[i].x, frontRightPts[i].y);
      for (let i = segs; i >= 0; i--) ctx.lineTo(frontLeftPts[i].x, frontLeftPts[i].y);
      ctx.closePath();

      const depthGrad = ctx.createLinearGradient(0, surfL.y, 0, botTip.y);
      depthGrad.addColorStop(0, 'rgba(9, 64, 98, 0.76)');
      depthGrad.addColorStop(0.6, 'rgba(6, 36, 62, 0.84)');
      depthGrad.addColorStop(1, 'rgba(4, 18, 34, 0.90)');
      ctx.fillStyle = depthGrad;
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bankPts[0].x, bankPts[0].y);
    for (let i = 1; i <= segs; i++) ctx.lineTo(bankPts[i].x, bankPts[i].y);
    ctx.lineTo(surfBackR.x, surfBackR.y);
    ctx.lineTo(surfPierIn.x, surfPierIn.y);
    ctx.lineTo(surfPierOut.x, surfPierOut.y);
    for (let i = segs; i >= 0; i--) ctx.lineTo(frontRightPts[i].x, frontRightPts[i].y);
    for (let i = segs; i >= 0; i--) ctx.lineTo(frontLeftPts[i].x, frontLeftPts[i].y);
    ctx.closePath();
    ctx.clip();

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const minX = surfL.x - 14;
    const minY = surfBackL.y - 16;
    const boxW = surfPierOut.x - minX + 20;
    const boxH = surfTip.y - minY + 24;
    ctx.drawImage(waterShaderCanvas, minX, minY, boxW, boxH);
    ctx.restore();

    // Yumuşak kıyı ve köprü ayağı köpükleri
    ctx.save();
    for (let i = 1; i < segs; i += 2) {
      const bp = bankPts[i];
      const pulse = 0.55 + Math.sin(elapsed * 4.5 + i * 1.4) * 0.45;
      drawSoftGlow(ctx, bp.x + 4, bp.y + 2, 9 * pulse + 4, 'rgba(203, 241, 255, 0.28)');
    }
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const px = surfPierIn.x + (surfPierOut.x - surfPierIn.x) * t;
      const py = surfPierIn.y + (surfPierOut.y - surfPierIn.y) * t + Math.sin(elapsed * 5.2 + i) * 2;
      drawSoftGlow(ctx, px, py, 8 + rise * 6, 'rgba(224, 242, 254, 0.34)');
    }
    ctx.restore();

    // 2. Ultrasonik akustik sonar dalgaları (sensör ağzından canlı dalgalı su yüzeyine!)
    const sx = w * 0.415;
    const sy = h * 0.608;
    const liveWaterUnderSensorY = h * 0.748 - lift * 0.90 + Math.sin(elapsed * 3.8) * waveAmp * 0.5;
    const span = Math.max(14, liveWaterUnderSensorY - sy);

    ctx.save();
    for (let i = 0; i < 4; i++) {
      const p = (elapsed * 1.15 + i * 0.25) % 1;
      const py = sy + p * span;
      ctx.strokeStyle = isCritical ? '#f87171' : '#2dd4bf';
      ctx.globalAlpha = (1 - p) * 0.88;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(sx, py, 7 + p * 32, 2.5 + p * 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawSoftGlow(ctx, sx, liveWaterUnderSensorY, 24, isCritical ? 'rgba(239,68,68,0.40)' : 'rgba(45,212,191,0.40)');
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

    // 5. Eğik yağmur çizgileri ve su sıçramaları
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
