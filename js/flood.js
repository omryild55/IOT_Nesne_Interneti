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

    // Gerçek zamanlı Gerstner / normal-map su yüzeyi shader tamponu (128x96, 60 FPS)
    this.wBufW = 128;
    this.wBufH = 96;
    this.wCanvas = document.createElement('canvas');
    this.wCanvas.width = this.wBufW;
    this.wCanvas.height = this.wBufH;
    this.wCtx = this.wCanvas.getContext('2d');
    this.wImgData = this.wCtx.createImageData(this.wBufW, this.wBufH);
  }

  /**
   * 4 yönlü Gerstner akıntı dalgası + Phong/Fresnel gece-alacakaranlık su gölgelendiricisi.
   * Her karede <0.5 ms içinde gerçekçi akan, parıldayan ve köpüren su yüzeyi üretir.
   */
  renderWaterShader(elapsed, rise, rainRatio) {
    const W = this.wBufW;
    const H = this.wBufH;
    const data = this.wImgData.data;
    const turb = 0.55 + rise * 0.75 + rainRatio * 0.85;
    const flow = elapsed * (2.1 + rise * 1.4);

    for (let y = 0; y < H; y++) {
      const ny = y / H;
      // Üst kıyı kenarlarında yumuşak organik geçiş (asla sert kesik çizgi yok)
      const topFeather = Math.min(1, y / 10);
      const leftFeather = Math.min(1, (y * 0.6 + 8) / 14);
      const baseAlpha = (0.68 + rise * 0.24) * topFeather * leftFeather;

      for (let x = 0; x < W; x++) {
        const nx = x / W;
        // 4 katmanlı çapraz akan nehir dalgası türevleri (dH/dx, dH/dy)
        const p1 = nx * 17.0 + ny * 11.0 - flow * 1.25;
        const p2 = nx * 27.0 - ny * 19.0 - flow * 0.95;
        const p3 = nx * 9.5 + ny * 23.0 - flow * 1.65;
        const p4 = nx * 41.0 + ny * 34.0 - flow * 2.25;

        const dhdx =
          Math.cos(p1) * 0.42 +
          Math.cos(p2) * 0.28 +
          Math.cos(p3) * 0.18 +
          Math.cos(p4) * 0.14;
        const dhdy =
          Math.cos(p1) * 0.28 -
          Math.cos(p2) * 0.22 +
          Math.cos(p3) * 0.36 +
          Math.cos(p4) * 0.12;

        const crest =
          Math.sin(p1) * 0.42 +
          Math.sin(p2) * 0.25 +
          Math.sin(p3) * 0.22 +
          Math.sin(p4) * 0.11;

        // Yüzey normali ile alacakaranlık üst-sağ ışık açısı (flood_3d.jpg ışık yönüyle birebir)
        const lightDot = Math.max(0, dhdx * 0.55 - dhdy * 0.72 + 0.35);
        const spec = Math.pow(lightDot, 4.2) * (0.85 + turb * 0.35);
        const fresnel = 0.25 + (1 - ny) * 0.38;

        // Dalga çukuru (koyu gece laciverti) -> orta su (parlak derin mavi) -> parıltı (camgöbeği-beyaz)
        const waveShade = Math.max(0, Math.min(1, 0.48 + crest * 0.32 * turb));
        let r = 8 + waveShade * 14 + spec * 145 + fresnel * 10;
        let g = 30 + waveShade * 44 + spec * 185 + fresnel * 26;
        let b = 54 + waveShade * 66 + spec * 210 + fresnel * 44;

        // Taşkın / yüksek yağışta dik dalga tepelerinde beyaz türbülans köpüğü
        const foam = Math.max(0, crest * turb - 0.82) * 3.1;
        if (foam > 0) {
          r += foam * 165;
          g += foam * 180;
          b += foam * 190;
        }

        const idx = (y * W + x) * 4;
        data[idx] = r > 255 ? 255 : r;
        data[idx + 1] = g > 255 ? 255 : g;
        data[idx + 2] = b > 255 ? 255 : b;
        const a = Math.min(1, baseAlpha + spec * 0.16 + foam * 0.22);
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
        focusX: 0.72,
        focusY: 0.22,
        zoom: 1.65,
      },
    ];
  }

  getHotspots() {
    return [
      { step: 1, label: 'Ultrasonik Sensör', x: 0.385, y: 0.595, align: 'left' },
      { step: 2, label: 'Yağış Sensörü', x: 0.555, y: 0.115, align: 'left' },
      { step: 3, label: 'IP65 MCU Pano', x: 0.665, y: 0.455, align: 'right' },
      { step: 4, label: 'Güneş Paneli', x: 0.525, y: 0.275, align: 'left' },
      { step: 5, label: 'LoRa/GSM Anten', x: 0.705, y: 0.175, align: 'right' },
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

    // 1. GERÇEKÇİ DALGALANAN & YÜKSELEN NEHİR SUYU (Sıfır Kutu Çizgisi!)
    // Maksimum yükselmede bile ultrasonik sensörün (y=0.595) hemen altında durur, sensörü ve beton üst tablayı kaplamaz!
    const lift = rise * h * 0.112;
    const waveAmp = (2.2 + rise * 3.8 + rainRatio * 3.2);

    const botL = { x: w * 0.278, y: h * 0.722 };
    const botTip = { x: w * 0.498, y: h * 0.942 };
    const botR = { x: w * 0.646, y: h * 0.800 };

    const bankCreepX = rise * w * 0.032;
    const surfL = { x: botL.x - bankCreepX, y: botL.y - lift };
    const surfBackL = { x: w * 0.445 - bankCreepX * 0.55, y: h * 0.600 - lift * 0.48 };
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

    // Organik dalgalı kenar noktaları üret (düz çizgi yok, su kenarı canlı dalgalanır!)
    const waveY = (t, seed) =>
      Math.sin(elapsed * 3.8 + t * 14 + seed) * waveAmp +
      Math.cos(elapsed * 2.4 - t * 9 + seed) * waveAmp * 0.45;

    const frontLeftPts = [];
    const frontRightPts = [];
    const bankPts = [];
    const segs = 16;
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
        x: surfL.x + (surfBackL.x - surfL.x) * t + Math.sin(t * Math.PI) * (-8),
        y: surfL.y + (surfBackL.y - surfL.y) * t + waveY(t, 4.1) * 0.7,
      });
    }

    // Katman A: Ön kesit derin su gölgesi (yumuşak, çizgisiz, doğal derinlik)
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

    // Katman B: Gerçek Zamanlı Normal-Map Akan Su Yüzeyi (Organik Dalgalı Kırpma)
    const waterShaderCanvas = this.renderWaterShader(elapsed, rise, rainRatio);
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

    // Katman C: Yumuşak Köpüklü Kıyı & Köprü Ayağı Çalkantısı (Sert çizgi yok, yumuşak köpük kümeleri!)
    ctx.save();
    for (let i = 1; i < segs; i += 2) {
      const bp = bankPts[i];
      const pulse = 0.55 + Math.sin(elapsed * 4.5 + i * 1.4) * 0.45;
      drawSoftGlow(ctx, bp.x + 5, bp.y + 2, 11 * pulse + 5, 'rgba(203, 241, 255, 0.36)');
    }
    // Beton köprü ayağına vuran dalga köpükleri
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const px = surfPierIn.x + (surfPierOut.x - surfPierIn.x) * t;
      const py = surfPierIn.y + (surfPierOut.y - surfPierIn.y) * t + Math.sin(elapsed * 5.2 + i) * 2.5;
      drawSoftGlow(ctx, px, py, 10 + (rise * 7), 'rgba(224, 242, 254, 0.42)');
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

    // 4. LoRa/GSM baz istasyonu veri akışı
    drawGlowingArc(
      ctx,
      w * 0.684,
      h * 0.115,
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
