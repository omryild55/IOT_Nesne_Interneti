import { AssemblyStep, PhotorealScene, PinHotspot, TelemetrySnapshot } from '../types';
import { drawGlowingArc, drawReticle, drawSoftGlow } from '../vfx/vfxUtils';

export class EarthquakeVfxScene implements PhotorealScene {
  id = 'earthquake' as const;
  badge = 'MAKALE 2 • DEPREM (PLUM)';
  accentHex = '#f59e0b';
  title = 'Dağıtık Deprem Erken Uyarı Ağı';
  paperRef = 'Prasanna vd. (MDPI Informatics, 2022) • Wellington 5 RS4D Düğümü';
  imageUrl = './scenes/earthquake_3d.jpg';

  private onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void = () => {};
  private mode: 'decentralized' | 'centralized' = 'decentralized';
  private quakeActive = false;
  private quakeTime = 0;
  private quakeMag = 6.9;
  private detected = false;
  private alertSent = false;
  private detectionTimeSec = 0.14;
  private totalLatencySec = 1.68;

  private histX: number[] = Array(54).fill(0);
  private histY: number[] = Array(54).fill(0);
  private histZ: number[] = Array(54).fill(0);
  private sampleTimer = 0;
  private shakeX = 0;
  private shakeY = 0;

  private readonly neighbors: [number, number][] = [
    [0.22, 0.29],
    [0.78, 0.29],
    [0.095, 0.72],
    [0.91, 0.72],
  ];

  init(onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void): void {
    this.onLog = onLog;
    this.onLog('5 Raspberry Shake RS4D düğümü ZeroTier SD-WAN TCP ağına bağlı.', 'ok');
  }

  getSteps(): AssemblyStep[] {
    return [
      {
        step: 1,
        title: 'Beton Zemin Döşeme Ankrajı',
        where: 'Konum: Bina zemin kat beton tabliyesi (metal ankraj vidaları)',
        description:
          'Bina salınımı gürültüsünü önlemek için sensör üst katlara değil doğrudan zemin kat beton döşemeye rijit sabitlenir.',
        focusX: 0.49,
        focusY: 0.54,
        zoom: 2.0,
      },
      {
        step: 2,
        title: 'Raspberry Shake RS4D (Geofon)',
        where: 'Konum: Ankrajlı kasa içi dikey geofon sensörü',
        description:
          'Pirinç gövdeli dikey geofon, depremin ilk ulaşan hızlı P-dalgalarını yüksek hassasiyetle yakalar.',
        focusX: 0.49,
        focusY: 0.43,
        zoom: 2.15,
      },
      {
        step: 3,
        title: 'Raspberry Pi 3B & 3 Eksenli MEMS',
        where: 'Konum: RS4D içi entegre işlemci kartı (Uçta PLUM)',
        description:
          '3 eksenli MEMS ivmeölçer verisi doğrudan Raspberry Pi 3B üzerindeki PLUM algoritmasıyla 0,10–0,19 sn içinde işlenir.',
        focusX: 0.53,
        focusY: 0.41,
        zoom: 2.15,
      },
      {
        step: 4,
        title: 'ZeroTier SD-WAN Bağlantısı',
        where: 'Konum: Ethernet kablosu ile yerel ağ yönlendiricisi',
        description:
          'ZeroTier sanal ağı, farklı konumlardaki sensör düğümlerini güvenli ve düşük gecikmeli tek ağda birleştirir.',
        focusX: 0.71,
        focusY: 0.50,
        zoom: 2.0,
      },
      {
        step: 5,
        title: 'Wellington 5 Düğüm P2P TCP Ağı',
        where: 'Konum: 5 bölgesel bina düğümü arası eşler arası TCP haberleşmesi',
        description:
          'Güvenilir teslimat için TCP (51,38 ms) seçilir; merkezi MQTT (613,51 ms) beklenmeden komşu düğümlere ~2 sn erken uyarı iletilir.',
        focusX: 0.50,
        focusY: 0.45,
        zoom: 1.08,
      },
    ];
  }

  getHotspots(): PinHotspot[] {
    return [
      { step: 1, label: 'Beton Ankraj', x: 0.425, y: 0.575, align: 'left' },
      { step: 2, label: 'RS4D Geofon', x: 0.435, y: 0.385, align: 'left' },
      { step: 3, label: 'RPi 3B + MEMS', x: 0.565, y: 0.345, align: 'right' },
      { step: 4, label: 'ZeroTier Router', x: 0.735, y: 0.545, align: 'right' },
      { step: 5, label: '5 Düğüm P2P TCP', x: 0.22, y: 0.205, align: 'center' },
    ];
  }

  private triggerQuake(mag: number): void {
    this.quakeMag = mag;
    this.quakeActive = true;
    this.quakeTime = 0;
    this.detected = false;
    this.alertSent = false;
    this.detectionTimeSec = mag > 6 ? 0.12 : 0.17;
    this.totalLatencySec = this.mode === 'decentralized' ? 1.68 : 3.72;
    this.onLog(
      `Deprem simülasyonu başladı (M ${mag.toFixed(1)})! P-dalgası beton zemin tabliyesine ulaşıyor...`,
      'warn'
    );
  }

  renderControls(container: HTMLElement): void {
    container.innerHTML = `
      <div class="control-row">
        <div class="control-label">
          <span>Haberleşme Mimarisi</span>
          <strong id="eq-mode-label">${this.mode === 'decentralized' ? 'Dağıtık TCP' : 'Merkezi MQTT'}</strong>
        </div>
        <div class="toggle-group">
          <button id="eq-mode-tcp" class="toggle-opt ${this.mode === 'decentralized' ? 'active' : ''}" type="button">Dağıtık TCP (51 ms)</button>
          <button id="eq-mode-mqtt" class="toggle-opt ${this.mode === 'centralized' ? 'active' : ''}" type="button">Merkezi MQTT (613 ms)</button>
        </div>
      </div>
      <div class="btn-grid-2">
        <button id="eq-btn-m48" class="btn amber-btn" type="button">Sarsıntı (M 4.8)</button>
        <button id="eq-btn-m69" class="btn danger" type="button">Deprem (M 6.9)</button>
      </div>
    `;

    const modeLabel = container.querySelector('#eq-mode-label');
    const btnTcp = container.querySelector('#eq-mode-tcp');
    const btnMqtt = container.querySelector('#eq-mode-mqtt');

    btnTcp?.addEventListener('click', () => {
      this.mode = 'decentralized';
      btnTcp.classList.add('active');
      btnMqtt?.classList.remove('active');
      if (modeLabel) modeLabel.textContent = 'Dağıtık TCP';
      this.onLog('Mimari: Dağıtık düğüm içi PLUM + ZeroTier TCP (51,38 ms).', 'ok');
    });

    btnMqtt?.addEventListener('click', () => {
      this.mode = 'centralized';
      btnMqtt.classList.add('active');
      btnTcp?.classList.remove('active');
      if (modeLabel) modeLabel.textContent = 'Merkezi MQTT';
      this.onLog('Mimari: Merkezi sunucu MQTT (613,51 ms — ~2 sn gecikme dezavantajı).', 'warn');
    });

    container.querySelector('#eq-btn-m48')?.addEventListener('click', () => this.triggerQuake(4.8));
    container.querySelector('#eq-btn-m69')?.addEventListener('click', () => this.triggerQuake(6.9));
  }

  update(dt: number, elapsed: number): void {
    let amp = 0;
    if (this.quakeActive) {
      this.quakeTime += dt;
      const decay = Math.max(0, 1 - this.quakeTime / 6.8);
      amp = (this.quakeMag > 6 ? 7.5 : 3.2) * decay;
      this.shakeX = Math.sin(elapsed * 46) * amp;
      this.shakeY = Math.cos(elapsed * 39) * amp * 0.6;

      if (!this.detected && this.quakeTime >= this.detectionTimeSec) {
        this.detected = true;
        this.onLog(
          `PLUM düğüm içi algılama tamamlandı: ${this.detectionTimeSec.toFixed(2)} sn!`,
          'critical'
        );
      }

      const alertDelay = this.mode === 'decentralized' ? 0.35 : 2.35;
      if (!this.alertSent && this.quakeTime >= alertDelay) {
        this.alertSent = true;
        if (this.mode === 'decentralized') {
          this.onLog(
            'ZeroTier TCP P2P uyarısı 4 komşu düğüme S-dalgasından ÖNCE ulaştı (~2 sn kazanç)!',
            'ok'
          );
        } else {
          this.onLog(
            'Merkezi MQTT sunucusu gecikti — S-dalgası bazı binalara uyarıdan önce ulaştı!',
            'warn'
          );
        }
      }

      if (this.quakeTime > 7.5) {
        this.quakeActive = false;
        this.shakeX = 0;
        this.shakeY = 0;
      }
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.075) {
      this.sampleTimer = 0;
      const s = this.quakeActive ? amp * 0.38 : 0.12;
      const n = () => (Math.random() - 0.5) * 0.14;
      this.histX.push(Math.sin(elapsed * 26) * s + n());
      this.histY.push(Math.cos(elapsed * 22) * s * 0.8 + n());
      this.histZ.push(Math.sin(elapsed * 31) * s * 0.65 + n());
      if (this.histX.length > 54) {
        this.histX.shift();
        this.histY.shift();
        this.histZ.shift();
      }
    }
  }

  drawVfx(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    elapsed: number,
    activeStep: number
  ): void {
    const routerX = w * 0.715;
    const routerY = h * 0.495;
    const serverX = w * 0.498;
    const serverY = h * 0.145;
    const epiX = w * 0.50;
    const epiY = h * 0.74;

    // 1. Subtle glowing RS4D MEMS & router LEDs
    drawSoftGlow(ctx, w * 0.53, h * 0.41, 22, this.quakeActive ? 'rgba(239,68,68,0.65)' : 'rgba(245,158,11,0.35)');
    drawSoftGlow(ctx, routerX - 10, routerY + 4, 24, 'rgba(34, 211, 238, 0.45)');

    // 2. Seismic P-Wave (amber fast) & S-Wave (crimson destructive) shockwave rings
    if (this.quakeActive) {
      const pProg = Math.min(1, this.quakeTime / 3.8);
      const sProg = Math.max(0, Math.min(1, (this.quakeTime - 0.85) / 5.0));

      ctx.save();
      // P-Wave ellipses
      for (let i = 0; i < 2; i++) {
        const p = Math.max(0, pProg - i * 0.12);
        if (p <= 0 || p >= 1) continue;
        ctx.strokeStyle = '#f59e0b';
        ctx.globalAlpha = (1 - p) * 0.85;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(epiX, epiY - p * h * 0.22, p * w * 0.56, p * h * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // S-Wave ellipses
      if (sProg > 0 && sProg < 1) {
        ctx.strokeStyle = '#ef4444';
        ctx.globalAlpha = (1 - sProg) * 0.92;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(epiX, epiY - sProg * h * 0.22, sProg * w * 0.54, sProg * h * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
        drawSoftGlow(ctx, epiX, epiY, 85 * (1 - sProg), 'rgba(239,68,68,0.45)');
      }
      ctx.restore();
    }

    // 3. Peer-to-Peer ZeroTier TCP vs Centralized MQTT beams
    if (this.mode === 'decentralized') {
      const spd = this.alertSent ? 1.55 : 0.65;
      for (const [nx, ny] of this.neighbors) {
        drawGlowingArc(
          ctx,
          routerX,
          routerY,
          nx * w,
          ny * h,
          h * 0.14,
          '#22d3ee',
          elapsed,
          spd,
          this.alertSent ? 3 : 2,
          0.72
        );
        if (this.alertSent) {
          drawSoftGlow(ctx, nx * w, ny * h, 36, 'rgba(34, 211, 238, 0.55)');
        }
      }
    } else {
      const spd = this.alertSent ? 0.45 : 0.25;
      drawGlowingArc(ctx, routerX, routerY, serverX, serverY, h * 0.1, '#ef4444', elapsed, spd, 2, 0.72);
      drawSoftGlow(ctx, serverX, serverY, 34, 'rgba(239, 68, 68, 0.55)');
      for (const [nx, ny] of this.neighbors) {
        drawGlowingArc(ctx, serverX, serverY, nx * w, ny * h, h * 0.11, '#ef4444', elapsed, spd, 2, 0.62);
        if (this.alertSent) {
          drawSoftGlow(ctx, nx * w, ny * h, 32, 'rgba(239, 68, 68, 0.5)');
        }
      }
    }

    // 4. Active step reticle
    const stepInfo = this.getSteps().find((s) => s.step === activeStep);
    if (stepInfo && activeStep > 0 && activeStep < 5) {
      drawReticle(ctx, stepInfo.focusX * w, stepInfo.focusY * h, this.accentHex, elapsed);
    }
  }

  getShakeOffset(): { x: number; y: number } {
    return { x: this.shakeX, y: this.shakeY };
  }

  getImageFilter(): string {
    return 'brightness(1.0) contrast(1.04)';
  }

  getTelemetry(): TelemetrySnapshot {
    const isDecent = this.mode === 'decentralized';
    const status: 'normal' | 'warn' | 'critical' = this.quakeActive
      ? this.quakeMag > 6
        ? 'critical'
        : 'warn'
      : 'normal';

    return {
      status,
      statusText: this.quakeActive ? `DEPREM M ${this.quakeMag.toFixed(1)}` : 'İZLENİYOR',
      alertTitle: this.quakeActive ? 'DEPREM ERKEN UYARISI (PLUM)' : undefined,
      alertMessage: this.quakeActive
        ? isDecent
          ? `Düğüm içi algılama: ${this.detectionTimeSec.toFixed(2)} sn • ZeroTier TCP (51,38 ms) ile 4 komşu bina S-dalgasından önce uyarıldı!`
          : `Merkezi MQTT gecikmesi (613,51 ms) nedeniyle uyarı ~2 sn daha geç ulaştı!`
        : undefined,
      metrics: [
        { label: 'PLUM Algılama', value: `${this.detectionTimeSec.toFixed(2)} sn`, sub: 'Hedef: 0,10–0,19 sn' },
        {
          label: 'Protokol Gecikmesi',
          value: isDecent ? '51,38 ms' : '613,51 ms',
          sub: isDecent ? 'TCP (UDP: 16,1 ms)' : 'Merkezi MQTT',
        },
        {
          label: 'Toplam Gecikme',
          value: `${this.totalLatencySec.toFixed(2)} sn`,
          sub: isDecent ? '1,24–2,88 sn aralığı' : '+2 sn merkezi yükü',
        },
        { label: 'Aktif Ağ', value: '5 RS4D', sub: 'Wellington ZeroTier' },
      ],
      chartLabel: '3 Eksenli MEMS Sismograf (X/Y/Z)',
      chartUnit: 'm/s²',
      chartSeries: [
        { color: '#f59e0b', values: this.histX },
        { color: '#22d3ee', values: this.histY },
        { color: '#ef4444', values: this.histZ },
      ],
      chartMin: -3.2,
      chartMax: 3.2,
    };
  }
}
