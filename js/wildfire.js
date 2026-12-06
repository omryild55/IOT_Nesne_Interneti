// PROJE 3: Orman Yangını İzleme & Otonom İtfaiye İHA Sahnesi (Düz JS — Doğrudan Düzenlenebilir!)
window.IoTSim = window.IoTSim || {};

window.IoTSim.WildfireScene = class WildfireScene {
  constructor() {
    this.id = 'wildfire';
    this.badge = 'MAKALE 3 • ORMAN YANGINI';
    this.accentHex = '#ef4444';
    this.title = 'Altıgen Ultra Düşük Güçlü Orman Ağı';
    this.paperRef = 'Tareq Khan (MDPI IoT, 2023) • 130 m² Prototip • 0,36 mA • 225 Gün Pil';
    this.imageUrl = 'scenes/wildfire_3d.jpg';

    this.onLog = () => {};
    this.fireActive = false;
    this.fireIntensity = 0;
    this.fireDuration = 0;
    this.fireNodeIdx = 5;
    this.isDaylight = true;
    this.autoRespond = true;
    this.autoDelaySec = 5;
    this.windSpeed = 16;

    // Çoklu düğüm yangın durumu ve sıralı İHA söndürme kuyruğu
    this.dugumYogunluklari = [0, 0, 0, 0, 0, 0];
    this.sondurulmusDugumler = [false, false, false, false, false, false];
    this.yayilmaSayaci = 0;
    this.ihaHedefKuyrugu = [];
    this.aktifHedefDugum = null;
    this.hedefKilitlendi = false;

    // Sinyal onay durumu
    this.sondurmeOnayiBekleniyor = false;
    this.sondurmeSinyaliSayaci = 0;
    this.sonSondurulenDugum = null;

    // İtfaiye Söndürme İHA durumları: 'idle' | 'dispatched' | 'extinguishing' | 'returning'
    this.droneState = 'idle';
    this.droneX = 0.914;
    this.droneY = 0.115;
    this.droneProgress = 0;

    this.smokePpm = 22;
    this.tempC = 24.5;
    this.co2Ppm = 415;
    this.humidityPct = 52;
    this.historyTemp = Array(42).fill(24.5);
    this.sampleTimer = 0;

    this.smokePuffs = [];
    this.embers = [];
    this.waterDrops = [];

    this.hexNodes = [
      [0.52, 0.585],
      [0.59, 0.675],
      [0.642, 0.485],
      [0.76, 0.49],
      [0.805, 0.675],
      [0.868, 0.59],
    ];
    this.gwX = 0.708;
    this.gwY = 0.135;
    this.towerX = 0.914;
    this.towerY = 0.115;
  }

  init(onLog) {
    this.onLog = onLog;
    this.smokePuffs = [];
    this.embers = [];
    this.waterDrops = [];
    this.dugumYogunluklari = [0, 0, 0, 0, 0, 0];
    this.sondurulmusDugumler = [false, false, false, false, false, false];
    this.yayilmaSayaci = 0;
    this.ihaHedefKuyrugu = [];
    this.aktifHedefDugum = null;
    this.hedefKilitlendi = false;
    this.sondurmeOnayiBekleniyor = false;
    this.sondurmeSinyaliSayaci = 0;
    this.sonSondurulenDugum = null;
    this.fireActive = false;
    this.fireIntensity = 0;
    this.fireDuration = 0;
    this.droneState = 'idle';
    this.droneX = this.towerX;
    this.droneY = this.towerY;
    this.onLog('Altıgen orman ağı uyku modunda aktif (0,36 mA • 6 sensör + 1 merkez düğüm).', 'ok');
  }

  getSteps() {
    return [
      {
        step: 1,
        title: 'Altıgen Hücre Topolojisi (6+1)',
        where: 'Konum: 130 m² orman alanı (6 dış köşe + 1 merkez nokta)',
        description:
          'Ormanlık alan altıgen hücrelere bölünerek kör nokta bırakmadan en az düğümle maksimum kapsama elde edilir.',
        focusX: 0.7,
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

  getHotspots() {
    return [
      { step: 1, label: 'Altıgen Topoloji (6+1)', x: 0.695, y: 0.785, align: 'center' },
      { step: 2, label: 'Ağaç Montajı (~2 m)', x: 0.295, y: 0.725, align: 'center' },
      { step: 3, label: 'Duman/Termistör/CO₂', x: 0.185, y: 0.435, align: 'right' },
      { step: 4, label: 'LoRa32u4 + Güneş', x: 0.265, y: 0.245, align: 'center' },
      { step: 5, label: 'Merkez SIM7000 LTE', x: 0.745, y: 0.195, align: 'right' },
    ];
  }

  yananDugumleriGetir() {
    const liste = [];
    for (let i = 0; i < this.dugumYogunluklari.length; i++) {
      if (this.dugumYogunluklari[i] > 0.02 && !this.sondurulmusDugumler[i]) {
        liste.push(i);
      }
    }
    return liste;
  }

  sondurmeSinyaliniIsle(dt, hedefIdx) {
    if (!this.sondurmeOnayiBekleniyor) return false;

    const [fx, fy] = this.hexNodes[hedefIdx];
    this.droneX = fx;
    this.droneY = fy - 0.145;
    this.dugumYogunluklari[hedefIdx] = 0;
    this.sondurulmusDugumler[hedefIdx] = true;

    this.sondurmeSinyaliSayaci += dt;
    if (this.sondurmeSinyaliSayaci >= 0.55) {
      this.sondurmeOnayiBekleniyor = false;
      this.sondurmeSinyaliSayaci = 0;
      this.sonSondurulenDugum = hedefIdx;
      this.aktifHedefDugum = null;
      this.hedefKilitlendi = false;

      this.onLog(
        `[SÖNDÜ SİNYALİ ONAYLANDI] Düğüm #${hedefIdx + 1} söndürüldü ve kilitlendi! Sıradaki hedef kontrol ediliyor...`,
        'ok'
      );

      if (this.yananDugumleriGetir().length === 0) {
        this.fireActive = false;
        this.fireIntensity = 0;
      }
      this.siradakiHedefeGec();
    }
    return true;
  }

  siradakiHedefeGec() {
    if (this.sondurmeOnayiBekleniyor) return false;

    while (this.ihaHedefKuyrugu.length > 0) {
      const aday = this.ihaHedefKuyrugu.shift();
      if (this.dugumYogunluklari[aday] > 0.02 && !this.sondurulmusDugumler[aday]) {
        this.aktifHedefDugum = aday;
        this.fireNodeIdx = aday;
        this.droneProgress = 0;
        this.hedefKilitlendi = false;
        this.droneState = 'dispatched';
        this.onLog(`İHA sıradaki yanan Düğüm #${aday + 1} koordinatına yöneliyor!`, 'warn');
        return true;
      }
    }

    this.aktifHedefDugum = null;
    this.hedefKilitlendi = false;
    this.fireActive = false;
    this.fireIntensity = 0;
    this.droneState = 'returning';
    this.droneProgress = 0;
    this.onLog('Kuyruktaki tüm yangınlar söndürüldü ve onaylandı! İHA üsse dönüyor.', 'ok');
    return false;
  }

  dispatchDrone() {
    if (this.sondurmeOnayiBekleniyor) return;

    const yananlar = this.yananDugumleriGetir();
    if (yananlar.length === 0 && !this.fireActive && this.fireIntensity <= 0.05) {
      this.onLog('Aktif yangın yok — önce Duman/Alev Testi başlatın.', 'info');
      return;
    }

    if (this.droneState === 'idle' || this.droneState === 'returning') {
      this.ihaHedefKuyrugu = [...yananlar];
      if (this.ihaHedefKuyrugu.length === 0 && !this.sondurulmusDugumler[this.fireNodeIdx]) {
        this.ihaHedefKuyrugu.push(this.fireNodeIdx);
      }
      this.droneX = this.towerX;
      this.droneY = this.towerY;
      this.onLog(
        `İtfaiye İHA'sı kalktı! ${this.ihaHedefKuyrugu.length} yanan düğüm sırayla söndürülecek.`,
        'warn'
      );
      this.siradakiHedefeGec();
      return;
    }

    for (const idx of yananlar) {
      if (
        idx !== this.aktifHedefDugum &&
        !this.sondurulmusDugumler[idx] &&
        !this.ihaHedefKuyrugu.includes(idx)
      ) {
        this.ihaHedefKuyrugu.push(idx);
      }
    }
  }

  renderControls(container) {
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
    const delayRow = container.querySelector('#wf-delay-row');
    const delayVal = container.querySelector('#wf-delay-val');
    const delaySlider = container.querySelector('#wf-delay-slider');
    const windVal = container.querySelector('#wf-wind-val');
    const windSlider = container.querySelector('#wf-wind-slider');

    btnDay.addEventListener('click', () => {
      this.isDaylight = true;
      btnDay.classList.add('active');
      btnNight.classList.remove('active');
      dayLabel.textContent = 'Gündüz (Şarj)';
      this.onLog('Güneş panelleri 2000 mAh bataryaları şarj ediyor.', 'ok');
    });

    btnNight.addEventListener('click', () => {
      this.isDaylight = false;
      btnNight.classList.add('active');
      btnDay.classList.remove('active');
      dayLabel.textContent = 'Gece (0,36 mA)';
      this.onLog('Gece modu: Sensör 0,36 mA (225 gün), Merkez 1,40 mA (59,5 gün).', 'info');
    });

    autoOn.addEventListener('click', () => {
      this.autoRespond = true;
      autoOn.classList.add('active');
      autoOff.classList.remove('active');
      autoLabel.textContent = `Otomatik (${this.autoDelaySec} sn)`;
      delayRow.style.display = 'flex';
      this.onLog(`Otomatik mod: Tıklanmazsa ${this.autoDelaySec} sn sonra İHA otomatik kalkar.`, 'ok');
    });

    autoOff.addEventListener('click', () => {
      this.autoRespond = false;
      autoOff.classList.add('active');
      autoOn.classList.remove('active');
      autoLabel.textContent = 'Manuel';
      delayRow.style.display = 'none';
      this.onLog('Manuel mod: İHA çağırmazsan yangın diğer ağaçlara sıçrayacak!', 'warn');
    });

    delaySlider.addEventListener('input', () => {
      this.autoDelaySec = parseInt(delaySlider.value, 10);
      delayVal.textContent = `${this.autoDelaySec} sn`;
      if (this.autoRespond) autoLabel.textContent = `Otomatik (${this.autoDelaySec} sn)`;
    });

    windSlider.addEventListener('input', () => {
      this.windSpeed = parseInt(windSlider.value, 10);
      windVal.textContent = `${this.windSpeed} km/sa`;
    });

container.querySelector('#wf-btn-fire').addEventListener('click', () => {
      const mevcutYananlar = this.yananDugumleriGetir();
      if (this.fireActive || mevcutYananlar.length > 0 || this.droneState !== 'idle') {
        this.onLog(
          'Yangın/test zaten çalışıyor! Üst üste basma, mevcut durumu takip et veya İHA ile söndür.',
          'warn'
        );
        return;
      }

      this.sondurulmusDugumler = [false, false, false, false, false, false];
      this.sondurmeOnayiBekleniyor = false;
      this.sondurmeSinyaliSayaci = 0;

      this.fireNodeIdx = (this.fireNodeIdx + 1) % 6;
      this.fireActive = true;
      this.fireDuration = 0;
      this.yayilmaSayaci = 0;
      this.dugumYogunluklari[this.fireNodeIdx] = Math.max(this.dugumYogunluklari[this.fireNodeIdx], 0.25);
      this.fireIntensity = Math.max(this.fireIntensity, 0.25);
      if (this.droneState === 'returning') this.droneState = 'idle';
      this.onLog(
        `Düğüm #${this.fireNodeIdx + 1} duman + ani sıcaklık algıladı! LoRa → Merkez → SIM7000 LTE → İtfaiye!`,
        'critical'
      );
    });
    container.querySelector('#wf-btn-extinguish').addEventListener('click', () => {
      this.dispatchDrone();
    });
  }

  update(dt, elapsed) {
    const yananlar = this.yananDugumleriGetir();
    const aktifYanginVar = yananlar.length > 0 || this.fireActive;
    const dronMudahalede = this.droneState !== 'idle' || this.sondurmeOnayiBekleniyor;

    if (aktifYanginVar && this.droneState !== 'returning') {
      this.fireDuration += dt;

      if (!dronMudahalede) {
        this.yayilmaSayaci += dt;
      }

      for (let i = 0; i < this.dugumYogunluklari.length; i++) {
        if (this.sondurulmusDugumler[i]) {
          this.dugumYogunluklari[i] = 0;
          continue;
        }
        const buHedefSonduruluyor = this.droneState === 'extinguishing' && this.aktifHedefDugum === i;
        if (this.dugumYogunluklari[i] > 0 && !buHedefSonduruluyor) {
          this.dugumYogunluklari[i] = Math.min(1, this.dugumYogunluklari[i] + dt * 0.42);
        }
      }

      const ruzgarSuresiniHesapla = () => {
        if (this.windSpeed >= 38) return 3.0;
        if (this.windSpeed >= 20) return 4.0;
        return 5.0;
      };
      const yayilmaAraligi = ruzgarSuresiniHesapla();

      if (!dronMudahalede && this.yayilmaSayaci >= yayilmaAraligi) {
        this.yayilmaSayaci = 0;
        const guncelYananlar = this.yananDugumleriGetir();
        if (guncelYananlar.length > 0 && guncelYananlar.length < 6) {
          let hedefAday = -1;
          let kaynakDugum = guncelYananlar[guncelYananlar.length - 1];

          for (const kaynak of guncelYananlar) {
            const komsular = [(kaynak + 1) % 6, (kaynak + 5) % 6];
            for (const k of komsular) {
              if (!this.sondurulmusDugumler[k] && this.dugumYogunluklari[k] <= 0.02) {
                hedefAday = k;
                kaynakDugum = kaynak;
                break;
              }
            }
            if (hedefAday !== -1) break;
          }

          if (hedefAday === -1) {
            for (let aday = 0; aday < 6; aday++) {
              if (!this.sondurulmusDugumler[aday] && this.dugumYogunluklari[aday] <= 0.02) {
                hedefAday = aday;
                break;
              }
            }
          }

          if (hedefAday !== -1) {
            this.dugumYogunluklari[hedefAday] = 0.25;
            this.onLog(
              `FELAKET YAYILIMI (${yayilmaAraligi} sn aralık)! Yangın Düğüm #${kaynakDugum + 1} üzerinden Düğüm #${hedefAday + 1} ağacına sıçradı! (Toplam ${this.yananDugumleriGetir().length}/6 yanıyor)`,
              'critical'
            );
          }
        }
      }

      const toplamYogunluk = this.dugumYogunluklari.reduce((acc, v) => acc + v, 0);
      this.fireIntensity = Math.min(1, toplamYogunluk / 1.4);

      if (this.autoRespond && this.droneState === 'idle' && this.fireDuration >= this.autoDelaySec) {
        this.dispatchDrone();
      }
    } else {
      this.fireIntensity = 0;
    }

    const hedefIdx = this.aktifHedefDugum !== null ? this.aktifHedefDugum : this.fireNodeIdx;
    const [fx, fy] = this.hexNodes[hedefIdx];
    const hoverX = fx;
    const hoverY = fy - 0.145;

    if (this.droneState === 'dispatched') {
      this.droneProgress = Math.min(1, this.droneProgress + dt * 0.65);
      const ease = 1 - Math.pow(1 - this.droneProgress, 3);
      this.droneX = this.droneX + (hoverX - this.droneX) * Math.min(1, dt * 6) * (0.35 + ease * 0.65);
      const arcLift = Math.sin(this.droneProgress * Math.PI) * 0.06;
      this.droneY = this.droneY + (hoverY - arcLift - this.droneY) * Math.min(1, dt * 6) * (0.35 + ease * 0.65);

      const mesafe = Math.hypot(hoverX - this.droneX, hoverY - this.droneY);
      if (this.droneProgress >= 1 || mesafe < 0.015) {
        this.droneX = hoverX;
        this.droneY = hoverY;
        this.droneState = 'extinguishing';
        if (!this.hedefKilitlendi) {
          this.hedefKilitlendi = true;
          this.onLog(`İHA Düğüm #${hedefIdx + 1} üzerinde kilitlendi! Su/köpük püskürtülüyor...`, 'ok');
        }
      }
    } else if (this.droneState === 'extinguishing') {
      if (!this.sondurmeSinyaliniIsle(dt, hedefIdx)) {
        this.droneX = hoverX + Math.sin(elapsed * 4.2) * 0.006;
        this.droneY = hoverY + Math.cos(elapsed * 5.0) * 0.004;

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

        if (this.smokePuffs.length < 75 && Math.random() < 0.85) {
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

        this.dugumYogunluklari[hedefIdx] = Math.max(0, this.dugumYogunluklari[hedefIdx] - dt * 0.34);

        if (this.dugumYogunluklari[hedefIdx] <= 0.001) {
          this.dugumYogunluklari[hedefIdx] = 0;
          this.sondurmeOnayiBekleniyor = true;
          this.sondurmeSinyaliSayaci = 0;
          this.onLog(
            `Düğüm #${hedefIdx + 1} alevi sıfırlandı. Düğümden 'SÖNDÜ' sinyali bekleniyor...`,
            'info'
          );
        }
      }
    } else if (this.droneState === 'returning') {
      this.droneProgress = Math.min(1, this.droneProgress + dt * 0.5);
      const ease = this.droneProgress * this.droneProgress * (3 - 2 * this.droneProgress);
      this.droneX = this.droneX + (this.towerX - this.droneX) * Math.min(1, dt * 5) * (0.3 + ease * 0.7);
      const arcLift = Math.sin(this.droneProgress * Math.PI) * 0.07;
      this.droneY = this.droneY + (this.towerY - arcLift - this.droneY) * Math.min(1, dt * 5) * (0.3 + ease * 0.7);
      if (this.droneProgress >= 1) {
        this.droneState = 'idle';
        this.droneX = this.towerX;
        this.droneY = this.towerY;
      }
    }

    const yananSayisi = this.yananDugumleriGetir().length;
    const felaketCarpani = Math.min(2.2, Math.max(this.fireIntensity, yananSayisi * 0.45));
    const targetTemp = 24.5 + felaketCarpani * (42 + Math.sin(elapsed * 3.5) * 2.4);
    const targetSmoke = 22 + felaketCarpani * 360;
    const targetCo2 = 415 + felaketCarpani * 780;
    const targetHum = 52 - Math.min(35, felaketCarpani * 18) + (this.droneState === 'extinguishing' ? 16 : 0);

    this.tempC += (targetTemp - this.tempC) * Math.min(1, dt * 3.2);
    this.smokePpm += (targetSmoke - this.smokePpm) * Math.min(1, dt * 3.2);
    this.co2Ppm += (targetCo2 - this.co2Ppm) * Math.min(1, dt * 3.0);
    this.humidityPct += (targetHum - this.humidityPct) * Math.min(1, dt * 2.5);

    for (let i = 0; i < this.dugumYogunluklari.length; i++) {
      const yogunluk = this.dugumYogunluklari[i];
      if (yogunluk > 0.05 && !this.sondurulmusDugumler[i]) {
        const [nx, ny] = this.hexNodes[i];
        const windX = (this.windSpeed / 55) * 0.095;
        if (this.smokePuffs.length < 75 && Math.random() < 0.65 * yogunluk) {
          this.smokePuffs.push({
            x: nx + (Math.random() - 0.5) * 0.018,
            y: ny - 0.025 * yogunluk,
            vx: windX + (Math.random() - 0.5) * 0.014,
            vy: -0.055 - Math.random() * 0.035,
            r: 10 + Math.random() * 11 * yogunluk,
            age: 0,
            maxAge: 2.3 + Math.random() * 1.2,
            isSteam: false,
          });
        }
        if (this.embers.length < 65 && Math.random() < 0.8 * yogunluk) {
          this.embers.push({
            x: nx + (Math.random() - 0.5) * 0.024,
            y: ny + 0.005,
            vx: windX * 1.35 + (Math.random() - 0.5) * 0.03,
            vy: -0.085 - Math.random() * 0.06,
            age: 0,
            maxAge: 0.9 + Math.random() * 0.8,
          });
        }
      }
    }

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

  drawRealisticFlame(ctx, cx, cy, intensity, elapsed) {
    const { drawSoftGlow } = window.IoTSim.Vfx;
    const sway = (this.windSpeed / 55) * 26 + Math.sin(elapsed * 13) * 5;
    const sc = 0.45 + intensity * 0.95;

    ctx.save();
    const flick = 0.88 + Math.sin(elapsed * 21) * 0.14;
    drawSoftGlow(ctx, cx, cy - 10 * sc, 96 * sc * flick, `rgba(234, 88, 12, ${(0.45 * intensity).toFixed(2)})`);
    drawSoftGlow(ctx, cx, cy - 6 * sc, 48 * sc * flick, `rgba(251, 146, 60, ${(0.62 * intensity).toFixed(2)})`);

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

  drawFirefightingDrone(ctx, x, y, targetX, targetY, elapsed) {
    const { drawSoftGlow } = window.IoTSim.Vfx;
    ctx.save();
    ctx.translate(x, y);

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

    drawSoftGlow(ctx, 0, 4, 34, 'rgba(56, 189, 248, 0.25)');

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-24, -4);
    ctx.lineTo(24, -4);
    ctx.moveTo(-16, 2);
    ctx.lineTo(16, 2);
    ctx.stroke();

    const rotorW = 14 + Math.sin(elapsed * 55) * 2.5;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    for (const rx of [-24, 24, -15, 15]) {
      const ry = Math.abs(rx) > 20 ? -7 : -1;
      ctx.beginPath();
      ctx.ellipse(rx, ry, rotorW, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-13, -6, 26, 11, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(-8, 5, 16, 7, 3);
    ctx.fill();

    const strobe = Math.sin(elapsed * 18) > 0;
    drawSoftGlow(ctx, -12, -4, 14, strobe ? 'rgba(239, 68, 68, 0.95)' : 'rgba(59, 130, 246, 0.3)');
    drawSoftGlow(ctx, 12, -4, 14, strobe ? 'rgba(59, 130, 246, 0.3)' : 'rgba(56, 189, 248, 0.95)');

    const hedefNo = this.aktifHedefDugum !== null ? `#${this.aktifHedefDugum + 1}` : '';
    const tag =
      this.droneState === 'extinguishing'
        ? this.sondurmeOnayiBekleniyor
          ? `İHA ${hedefNo} SİNYAL BEKLİYOR`
          : `İHA ${hedefNo} SÖNDÜRÜYOR`
        : this.droneState === 'returning'
          ? 'İHA • ÜSSE DÖNÜYOR'
          : `İTFAİYE İHA ${hedefNo} • UÇUYOR`;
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

  drawVfx(ctx, w, h, elapsed, activeStep) {
    const { drawGlowingArc, drawReticle, drawSoftGlow } = window.IoTSim.Vfx;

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

    this.hexNodes.forEach(([nx, ny], idx) => {
      const yogunluk = this.dugumYogunluklari[idx];
      const isAlert = yogunluk > 0.05 && !this.sondurulmusDugumler[idx];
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

    const herhangiYanan = this.yananDugumleriGetir().length > 0;
    const alertLink = herhangiYanan || this.droneState !== 'idle';
    drawGlowingArc(
      ctx,
      this.gwX * w,
      this.gwY * h,
      this.towerX * w,
      this.towerY * h,
      h * 0.055,
      herhangiYanan ? '#ef4444' : '#38bdf8',
      elapsed,
      alertLink ? 1.5 : 0.55,
      alertLink ? 3 : 2,
      0.85
    );
    drawSoftGlow(ctx, this.towerX * w, this.towerY * h, 24, herhangiYanan ? 'rgba(239,68,68,0.65)' : 'rgba(56,189,248,0.55)');

    for (const p of this.smokePuffs) {
      const k = p.age / p.maxAge;
      const alpha = Math.sin(k * Math.PI) * (p.isSteam ? 0.44 : 0.38);
      drawSoftGlow(
        ctx,
        p.x * w,
        p.y * h,
        p.r,
        p.isSteam ? `rgba(226, 242, 254, ${alpha.toFixed(3)})` : `rgba(100, 116, 139, ${alpha.toFixed(3)})`,
        'rgba(100, 116, 139, 0)'
      );
    }

    for (let i = 0; i < this.dugumYogunluklari.length; i++) {
      const yogunluk = this.dugumYogunluklari[i];
      if (yogunluk > 0.02 && !this.sondurulmusDugumler[i]) {
        const [nx, ny] = this.hexNodes[i];
        this.drawRealisticFlame(ctx, nx * w, ny * h + 14, yogunluk, elapsed + i);
      }
    }

    if (this.embers.length > 0) {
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

    const hedefIdx = this.aktifHedefDugum !== null ? this.aktifHedefDugum : this.fireNodeIdx;
    const [fx, fy] = this.hexNodes[hedefIdx];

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

    if (this.droneState !== 'idle') {
      this.drawFirefightingDrone(ctx, this.droneX * w, this.droneY * h, fx * w, fy * h + 10, elapsed);
    }

    if (this.isDaylight) {
      const glint = 0.25 + Math.sin(elapsed * 2.2) * 0.15;
      drawSoftGlow(ctx, w * 0.265, h * 0.355, 36, `rgba(186, 230, 253, ${glint.toFixed(2)})`);
      drawSoftGlow(ctx, w * 0.682, h * 0.365, 42, `rgba(186, 230, 253, ${glint.toFixed(2)})`);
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
    return this.isDaylight
      ? 'brightness(1.06) contrast(1.04) saturate(1.06)'
      : 'brightness(0.76) contrast(1.12) saturate(0.88)';
  }

  getTelemetry() {
    const yananlar = this.yananDugumleriGetir();
    const yananSayisi = yananlar.length;
    const isExtinguishing = this.droneState === 'extinguishing';
    const isDispatched = this.droneState === 'dispatched';
    const status =
      yananSayisi >= 2 || this.fireIntensity > 0.25
        ? 'critical'
        : isDispatched || isExtinguishing || this.tempC > 38 || yananSayisi > 0
          ? 'warn'
          : 'normal';

    let statusText = 'NORMAL İZLEME';
    if (isExtinguishing && this.aktifHedefDugum !== null) {
      statusText = this.sondurmeOnayiBekleniyor
        ? `SİNYAL BEKLENİYOR (#${this.aktifHedefDugum + 1})`
        : `İHA SÖNDÜRÜYOR (#${this.aktifHedefDugum + 1})`;
    } else if (isDispatched && this.aktifHedefDugum !== null) {
      statusText = `İHA YÖNELİYOR (#${this.aktifHedefDugum + 1})`;
    } else if (yananSayisi > 0) {
      statusText = `FELAKET: ${yananSayisi}/6 AĞAÇ YANIYOR`;
    }

    let alertTitle;
    let alertMessage;
    const countdown = Math.max(0, this.autoDelaySec - this.fireDuration);

    if (isExtinguishing && this.aktifHedefDugum !== null) {
      const kalanKuyruk = this.ihaHedefKuyrugu.length;
      alertTitle = 'OTONOM İHA SIRALI SÖNDÜRME AKTİF';
      alertMessage = `Düğüm #${this.aktifHedefDugum + 1} söndürülüyor • Kuyrukta bekleyen: ${kalanKuyruk} düğüm • Toplam yanan: ${yananSayisi}`;
    } else if (isDispatched && this.aktifHedefDugum !== null) {
      alertTitle = 'İTFAİYE SÖNDÜRME İHA SEVK EDİLDİ';
      alertMessage = `SIM7000 LTE alarmı alındı → İHA sıradaki Düğüm #${this.aktifHedefDugum + 1} üzerine uçuyor!`;
    } else if (yananSayisi > 0) {
      alertTitle = yananSayisi > 1 ? 'YANGIN YAYILDI • ÇOKLU ALARM' : 'YANGIN ALARMI • İTFAİYE BİLDİRİMİ';
      alertMessage = this.autoRespond
        ? `Yanan düğümler: ${yananlar.map((n) => `#${n + 1}`).join(', ')}! Tıklamazsanız ${countdown.toFixed(1)} sn sonra İHA kalkacak.`
        : `Yanan düğümler: ${yananlar.map((n) => `#${n + 1}`).join(', ')}! Manuel modda İHA çağırmazsan yangın diğer ağaçlara yayılır.`;
    }

    return {
      status,
      statusText,
      alertTitle,
      alertMessage,
      metrics: [
        { label: 'Sıcaklık / Duman', value: `${this.tempC.toFixed(1)} °C`, sub: `Duman: ${Math.round(this.smokePpm)} ppm` },
        { label: 'Yanan Ağaç / CO₂', value: `${yananSayisi} / 6 Düğüm`, sub: `CO₂: ${Math.round(this.co2Ppm)} ppm` },
        { label: 'Sensör Akımı', value: yananSayisi > 0 ? '18,4 mA' : '0,36 mA', sub: `Nem: %${Math.round(this.humidityPct)}` },
        {
          label: 'Müdahale İHA',
          value: isExtinguishing
            ? `Püskürtüyor (#${(this.aktifHedefDugum ?? 0) + 1})`
            : isDispatched
              ? `Uçuşta (#${(this.aktifHedefDugum ?? 0) + 1})`
              : this.droneState === 'returning'
                ? 'Dönüyor'
                : yananSayisi > 0
                  ? this.autoRespond
                    ? `Oto: ${countdown.toFixed(1)} sn`
                    : 'Manuel Bekliyor'
                  : 'Hazır (Üs)',
          sub:
            this.ihaHedefKuyrugu.length > 0
              ? `Sıra: ${this.ihaHedefKuyrugu.map((n) => `#${n + 1}`).join(', ')}`
              : this.autoRespond
                ? `Oto süre: ${this.autoDelaySec} sn`
                : 'Manuel tetikleme',
        },
      ],
      chartLabel: 'Termistör Sıcaklık Eğrisi',
      chartUnit: '°C',
      chartSeries: [{ color: '#ef4444', values: this.historyTemp }],
      chartMin: 15,
      chartMax: 95,
    };
  }
};