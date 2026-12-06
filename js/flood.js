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
    this.waterTexCanvas = null;
    this.waterTexTried = false;
  }

  getWaterTexture() {
    if (this.waterTexCanvas) return this.waterTexCanvas;
    if (this.waterTexTried) return null;
    const img = document.getElementById('scene-img');
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    this.waterTexTried = true;
    try {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const g = c.getContext('2d');
      // Sample photorealistic dark-blue rippled water patch from scenes/flood_3d.jpg
      g.drawImage(
        img,
        img.naturalWidth * 0.35,
        img.naturalHeight * 0.64,
        img.naturalWidth * 0.20,
        img.naturalHeight * 0.22,
        0,
        0,
        256,
        256
      );
      // Verify canvas is not tainted before caching
      g.getImageData(0, 0, 1, 1);
      this.waterTexCanvas = c;
      return c;
    } catch (_err) {
      return null;
    }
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
    const isCritical = this.waterLevel >= 3.2;
    const isWarn = this.waterLevel >= 2.4 && !isCritical;

    // 1. GERÇEK 3D İZOMETRİK YÜKSELEN SU HACMİ (5 Katmanlı)
    // Taban kesit köşeleri (flood_3d.jpg izometrik dere yatağı tabanı)
    const lift = rise * h * 0.145; // 0.5m -> 0px, 4.2m -> beton köprü tablası altına kadar yükselir
    const botL = { x: w * 0.278, y: h * 0.720 };
    const botTip = { x: w * 0.498, y: h * 0.946 };
    const botR = { x: w * 0.648, y: h * 0.802 };

    // Yükseldikçe sol kayalık kıyıya doğru genişleyen ve köprü ayağına tırmanan su yüzeyi köşeleri
    const bankCreepX = rise * w * 0.042;
    const surfL = { x: botL.x - bankCreepX, y: botL.y - lift };
    const surfBackL = { x: w * 0.438 - bankCreepX * 0.7, y: h * 0.558 - lift * 0.62 };
    const surfBackR = { x: w * 0.562, y: h * 0.622 - lift * 0.65 };
    const surfPierIn = { x: w * 0.558, y: h * 0.715 - lift * 0.92 };
    const surfPierOut = { x: botR.x, y: botR.y - lift };
    const surfTip = { x: botTip.x, y: botTip.y - lift };

    // Katman 1A: Köprü ayağındaki su seviyesi ölçüm cetveli (1m / 2m / 3m / 4m)
    // Su yükselince altındaki çizgileri fiziksel olarak yutar!
    ctx.save();
    const gx = w * 0.576;
    const gTop = h * 0.635;
    const gBot = h * 0.778;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(gx - 5, gTop, 28, gBot - gTop);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(gx - 5, gTop, 28, gBot - gTop);
    const marks = [
      { m: '4m', t: 0.08, col: '#ef4444' },
      { m: '3m', t: 0.36, col: '#f59e0b' },
      { m: '2m', t: 0.64, col: '#38bdf8' },
      { m: '1m', t: 0.90, col: '#10b981' },
    ];
    ctx.font = 'bold 9px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const mk of marks) {
      const my = gTop + (gBot - gTop) * mk.t;
      ctx.fillStyle = mk.col;
      ctx.fillRect(gx - 4, my - 1, 7, 2);
      ctx.fillText(mk.m, gx + 5, my);
    }
    ctx.restore();

    if (rise > 0.02) {
      // Katman 1B: Ön Sol ve Ön Sağ 3D İzometrik Su Kesit Duvarları (Derinlik Hissi)
      ctx.save();
      // Ön-Sol kesit duvarı
      ctx.beginPath();
      ctx.moveTo(botL.x, botL.y);
      ctx.lineTo(botTip.x, botTip.y);
      ctx.lineTo(surfTip.x, surfTip.y);
      ctx.lineTo(surfL.x + bankCreepX, surfL.y);
      ctx.closePath();
      const wallL = ctx.createLinearGradient(0, surfL.y, 0, botTip.y);
      wallL.addColorStop(0, isCritical ? 'rgba(14, 116, 144, 0.78)' : 'rgba(6, 132, 175, 0.72)');
      wallL.addColorStop(1, 'rgba(7, 36, 62, 0.88)');
      ctx.fillStyle = wallL;
      ctx.fill();

      // Ön-Sağ kesit duvarı
      ctx.beginPath();
      ctx.moveTo(botTip.x, botTip.y);
      ctx.lineTo(botR.x, botR.y);
      ctx.lineTo(surfPierOut.x, surfPierOut.y);
      ctx.lineTo(surfTip.x, surfTip.y);
      ctx.closePath();
      const wallR = ctx.createLinearGradient(0, surfPierOut.y, 0, botTip.y);
      wallR.addColorStop(0, isCritical ? 'rgba(12, 92, 120, 0.82)' : 'rgba(3, 105, 161, 0.76)');
      wallR.addColorStop(1, 'rgba(6, 26, 48, 0.92)');
      ctx.fillStyle = wallR;
      ctx.fill();
      ctx.restore();

      // Katman 1C: Yükselen Gerçekçi Su Yüzeyi (Örneklenmiş Su Dokusu + Organik Dalgalar)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(surfL.x, surfL.y);
      ctx.quadraticCurveTo(w * 0.35 - bankCreepX, (surfL.y + surfBackL.y) * 0.5 - 6, surfBackL.x, surfBackL.y);
      ctx.lineTo(surfBackR.x, surfBackR.y);
      ctx.lineTo(surfPierIn.x, surfPierIn.y);
      ctx.lineTo(surfPierOut.x, surfPierOut.y);
      ctx.lineTo(surfTip.x, surfTip.y);
      ctx.closePath();

      const surfGrad = ctx.createLinearGradient(surfBackL.x, surfBackL.y, surfTip.x, surfTip.y);
      surfGrad.addColorStop(0, isCritical ? 'rgba(15, 76, 108, 0.88)' : 'rgba(12, 74, 110, 0.82)');
      surfGrad.addColorStop(0.55, isCritical ? 'rgba(20, 98, 132, 0.86)' : 'rgba(14, 116, 162, 0.80)');
      surfGrad.addColorStop(1, 'rgba(7, 65, 102, 0.86)');
      ctx.fillStyle = surfGrad;
      ctx.fill();

      ctx.clip();

      // Gerçek fotoğraftan örneklenmiş su dokusunu hareketli yansıt
      const waterTex = this.getWaterTexture();
      if (waterTex) {
        ctx.globalAlpha = 0.52;
        const driftX = Math.sin(elapsed * 0.7) * 14;
        const driftY = (elapsed * 12) % 64;
        ctx.drawImage(
          waterTex,
          surfL.x - 40 + driftX,
          surfBackL.y - 64 + driftY,
          w * 0.48,
          h * 0.48
        );
        ctx.drawImage(
          waterTex,
          surfL.x - 40 + driftX,
          surfBackL.y - 64 + driftY - h * 0.48,
          w * 0.48,
          h * 0.48
        );
        ctx.globalAlpha = 1;
      }

      // Organik akıntı dalga tepeleri (asla düz paralel çizgi değil!)
      const waveAmp = 3.5 + (this.rainfall / 120) * 5.5;
      for (let i = 0; i < 14; i++) {
        const t = i / 13;
        const wyLine = surfBackL.y + t * (surfTip.y - surfBackL.y);
        const wxStart = surfL.x + (i % 3) * 24 + Math.sin(elapsed * 1.4 + i) * 14;
        const segW = 48 + (i % 4) * 26;
        ctx.strokeStyle = isCritical
          ? `rgba(186, 230, 253, ${(0.18 + (i % 3) * 0.08).toFixed(2)})`
          : `rgba(125, 211, 252, ${(0.16 + (i % 3) * 0.07).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(wxStart, wyLine);
        ctx.bezierCurveTo(
          wxStart + segW * 0.35,
          wyLine - Math.sin(elapsed * 2.8 + i) * waveAmp,
          wxStart + segW * 0.7,
          wyLine + Math.cos(elapsed * 2.4 + i) * waveAmp,
          wxStart + segW,
          wyLine + 3
        );
        ctx.stroke();
      }
      ctx.restore();

      // Katman 1D: Kıyı & Beton Köprü Ayağı Köpük ve Su Çizgisi (Menisküs)
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(surfL.x, surfL.y);
      ctx.lineTo(surfTip.x, surfTip.y);
      ctx.lineTo(surfPierOut.x, surfPierOut.y);
      ctx.stroke();

      // Köprü beton ayağına çarpan beyaz köpükler
      ctx.strokeStyle = 'rgba(240, 249, 255, 0.85)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(surfPierIn.x, surfPierIn.y);
      ctx.quadraticCurveTo(
        (surfPierIn.x + surfPierOut.x) * 0.5,
        (surfPierIn.y + surfPierOut.y) * 0.5 + Math.sin(elapsed * 5) * 2.5,
        surfPierOut.x,
        surfPierOut.y
      );
      ctx.stroke();

      // Sol kayalık kıyıya vuran köpük çizgisi
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(surfL.x, surfL.y);
      ctx.quadraticCurveTo(
        w * 0.35 - bankCreepX,
        (surfL.y + surfBackL.y) * 0.5 - 5 + Math.sin(elapsed * 4.2) * 2,
        surfBackL.x,
        surfBackL.y
      );
      ctx.stroke();
      ctx.restore();
    }

    // 2. Ultrasonik akustik sonar dalgaları (sensör ağzından GERÇEK yükselen su yüzeyine!)
    const sx = w * 0.415;
    const sy = h * 0.608;
    const liveWaterUnderSensorY = h * 0.755 - lift * 0.92;
    const span = Math.max(12, liveWaterUnderSensorY - sy);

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
    drawSoftGlow(ctx, sx, liveWaterUnderSensorY, 26, isCritical ? 'rgba(239,68,68,0.42)' : 'rgba(45,212,191,0.42)');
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
