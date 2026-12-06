import * as THREE from 'three';
import {
  AssemblyStep,
  CameraPreset,
  IoTScene,
  PinHotspot,
  TelemetrySnapshot,
} from '../types';
import {
  createAntenna,
  createIP65Box,
  createSolarPanel,
  updateAssemblyGroup,
  WirelessArc,
} from '../components/sceneHelpers';

export class WildfireScene implements IoTScene {
  id = 'wildfire' as const;
  badge = 'MAKALE 3 • ORMAN YANGINI';
  accentHex = '#ef4444';
  title = 'Altıgen Ultra Düşük Güçlü Orman Ağı';
  paperRef = 'Tareq Khan (MDPI IoT, 2023) • 130 m² Prototip • 0,36 mA • 225 Gün Pil';
  group = new THREE.Group();

  private onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void = () => {};
  private currentStep = 5;
  private stepGroups: { obj: THREE.Group; targetY: number }[] = [];

  private nodePositions: THREE.Vector3[] = [];
  private nodeLedMats: THREE.MeshStandardMaterial[] = [];
  private loraArcs: WirelessArc[] = [];
  private lteArc!: WirelessArc;

  // Fire & smoke visuals
  private fireGroup!: THREE.Group;
  private flameMeshes: THREE.Mesh[] = [];
  private smokePoints!: THREE.Points;
  private smokePositions!: Float32Array;

  // Simulation state
  private fireActive = false;
  private fireNodeIdx = 2; // 0..5
  private isDaylight = true;
  private windSpeed = 14; // km/h
  private smokePpm = 22;
  private tempC = 24.5;
  private co2Ppm = 415;
  private humidityPct = 52;
  private historyTemp: number[] = Array(42).fill(24.5);
  private sampleTimer = 0;

  private windValEl: HTMLElement | null = null;

  init(
    _scene: THREE.Scene,
    onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void
  ): void {
    this.onLog = onLog;
    this.buildForestTerrain();
    this.buildAssemblyComponents();
    this.buildFireAndSmoke();
    this.onLog('Altıgen orman ağı uyku modunda aktif (0,36 mA • 6 sensör + 1 merkez düğüm).', 'ok');
  }

  private createPineTree(x: number, z: number, scale = 1): THREE.Group {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.25 * scale, 2.8 * scale, 10),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 })
    );
    trunk.position.y = 1.4 * scale;
    trunk.castShadow = true;
    tree.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry((1.35 - i * 0.3) * scale, (1.9 - i * 0.2) * scale, 9),
        leafMat
      );
      cone.position.y = (3.0 + i * 1.05) * scale;
      cone.castShadow = true;
      tree.add(cone);
    }

    tree.position.set(x, 0, z);
    return tree;
  }

  private buildForestTerrain(): void {
    // 130 m² woodland clearing base
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(13.5, 14.2, 0.9, 32),
      new THREE.MeshStandardMaterial({ color: 0x1e3a20, roughness: 0.95 })
    );
    ground.position.y = -0.45;
    ground.receiveShadow = true;
    this.group.add(ground);

    // 6 Hexagon vertex positions (radius 6.2m)
    const radius = 6.2;
    this.nodePositions = [];
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3 + Math.PI / 6;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      this.nodePositions.push(new THREE.Vector3(x, 0, z));
      this.group.add(this.createPineTree(x, z, 1.15));
    }

    // Extra background forest trees
    const extraCoords: [number, number, number][] = [
      [-9.5, -5.0, 1.1],
      [-10.2, 2.5, 0.95],
      [-6.5, -9.2, 1.2],
      [6.8, -8.8, 1.05],
      [10.0, -2.5, 1.15],
      [9.4, 5.2, 0.9],
      [-2.5, -10.0, 1.0],
    ];
    extraCoords.forEach(([tx, tz, sc]) => {
      this.group.add(this.createPineTree(tx, tz, sc));
    });

    // Distant Central Server & Firefighter Dispatch Tower (2.6 km away symbolically)
    const dispatchGroup = new THREE.Group();
    const tower = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 5.6, 4),
      new THREE.MeshStandardMaterial({ color: 0x64748b, wireframe: true })
    );
    tower.position.y = 2.8;
    dispatchGroup.add(tower);
    const station = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 1.4, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
    );
    station.position.set(1.6, 0.7, 0);
    dispatchGroup.add(station);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    beacon.position.y = 5.7;
    dispatchGroup.add(beacon);
    dispatchGroup.position.set(10.5, 0, -9.2);
    this.group.add(dispatchGroup);
  }

  private buildAssemblyComponents(): void {
    // STEP 1: Glowing Hexagonal Topology Grid (6 outer vertices + 1 center)
    const step1 = new THREE.Group();
    const hexPts = [...this.nodePositions.map((p) => new THREE.Vector3(p.x, 0.12, p.z))];
    hexPts.push(hexPts[0].clone());
    const hexGeo = new THREE.BufferGeometry().setFromPoints(hexPts);
    const hexLine = new THREE.Line(
      hexGeo,
      new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 })
    );
    step1.add(hexLine);

    this.nodePositions.forEach((p) => {
      const spokeGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.12, 0),
        new THREE.Vector3(p.x, 0.12, p.z),
      ]);
      step1.add(
        new THREE.Line(
          spokeGeo,
          new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.28 })
        )
      );
    });
    this.group.add(step1);
    this.stepGroups.push({ obj: step1, targetY: 0 });

    // STEP 2: 6 Tree-mounted Weatherproof Enclosures at ~2m height
    const step2 = new THREE.Group();
    this.nodeLedMats = [];
    this.nodePositions.forEach((p) => {
      const { group: box, ledMat } = createIP65Box(0.78);
      const dirToCenter = new THREE.Vector3(-p.x, 0, -p.z).normalize();
      box.position.set(p.x + dirToCenter.x * 0.42, 2.0, p.z + dirToCenter.z * 0.42);
      box.lookAt(0, 2.0, 0);
      step2.add(box);
      this.nodeLedMats.push(ledMat);
    });
    this.group.add(step2);
    this.stepGroups.push({ obj: step2, targetY: 0 });

    // STEP 3: Multi-Sensor Probes (Smoke, Thermistor, CO2, Humidity, Wind) on each node
    const step3 = new THREE.Group();
    const sensorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.35 });
    const probeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.7, roughness: 0.3 });
    this.nodePositions.forEach((p) => {
      const dir = new THREE.Vector3(-p.x, 0, -p.z).normalize();
      const perp = new THREE.Vector3(-dir.z, 0, dir.x);
      const base = new THREE.Vector3(p.x + dir.x * 0.48, 2.0, p.z + dir.z * 0.48);

      const smokeChamber = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.28, 12), sensorMat);
      smokeChamber.position.copy(base).addScaledVector(perp, 0.45);
      step3.add(smokeChamber);

      const thermistor = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 8), probeMat);
      thermistor.rotation.z = Math.PI / 2;
      thermistor.position.copy(base).addScaledVector(perp, -0.45);
      step3.add(thermistor);
    });
    this.group.add(step3);
    this.stepGroups.push({ obj: step3, targetY: 0 });

    // STEP 4: LoRa32u4 II Antenna + Mini Solar Panels on all 6 sensor nodes
    const step4 = new THREE.Group();
    this.nodePositions.forEach((p) => {
      const dir = new THREE.Vector3(-p.x, 0, -p.z).normalize();
      const bx = p.x + dir.x * 0.45;
      const bz = p.z + dir.z * 0.45;

      const solar = createSolarPanel(0.75, 0.55);
      solar.position.set(bx, 2.7, bz);
      solar.rotation.set(0.45, Math.atan2(-p.x, -p.z), 0);
      step4.add(solar);

      const ant = createAntenna(0.75, 0x0f172a);
      ant.position.set(bx, 2.45, bz);
      step4.add(ant);
    });
    this.group.add(step4);
    this.stepGroups.push({ obj: step4, targetY: 0 });

    // STEP 5: Central Gateway Node (SIM7000 LTE + Large Solar Panel) + LoRa & LTE Links
    const step5 = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.3 });
    const centerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 4.4, 14), poleMat);
    centerPole.position.y = 2.2;
    centerPole.castShadow = true;
    step5.add(centerPole);

    const { group: gwBox } = createIP65Box(1.1);
    gwBox.position.set(0, 1.9, 0.32);
    step5.add(gwBox);

    const gwSolar = createSolarPanel(1.55, 1.1);
    gwSolar.position.set(0, 3.65, 0.25);
    gwSolar.rotation.set(0.45, 0, 0);
    step5.add(gwSolar);

    const lteAnt = createAntenna(1.3, 0x0f172a);
    lteAnt.position.set(0, 4.35, 0);
    step5.add(lteAnt);

    const centerTop = new THREE.Vector3(0, 4.8, 0);
    this.loraArcs = [];
    this.nodePositions.forEach((p) => {
      const arc = new WirelessArc(
        new THREE.Vector3(p.x, 3.1, p.z),
        centerTop,
        1.8,
        0xf59e0b
      );
      arc.speed = 0.65;
      step5.add(arc.group);
      this.loraArcs.push(arc);
    });

    this.lteArc = new WirelessArc(
      new THREE.Vector3(0, 5.65, 0),
      new THREE.Vector3(10.5, 5.7, -9.2),
      2.6,
      0x38bdf8
    );
    this.lteArc.speed = 0.7;
    step5.add(this.lteArc.group);

    this.group.add(step5);
    this.stepGroups.push({ obj: step5, targetY: 0 });
  }

  private buildFireAndSmoke(): void {
    this.fireGroup = new THREE.Group();
    this.flameMeshes = [];
    for (let i = 0; i < 6; i++) {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.32 + (i % 2) * 0.14, 1.2 + (i % 3) * 0.35, 8),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xf97316 : 0xfacc15,
          transparent: true,
          opacity: 0.9,
        })
      );
      flame.position.set((Math.random() - 0.5) * 0.65, 0.55, (Math.random() - 0.5) * 0.65);
      this.fireGroup.add(flame);
      this.flameMeshes.push(flame);
    }

    const smokeCount = 90;
    this.smokePositions = new Float32Array(smokeCount * 3);
    for (let i = 0; i < smokeCount; i++) {
      this.smokePositions[i * 3] = (Math.random() - 0.5) * 0.9;
      this.smokePositions[i * 3 + 1] = 0.6 + Math.random() * 5.2;
      this.smokePositions[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(this.smokePositions, 3));
    this.smokePoints = new THREE.Points(
      smokeGeo,
      new THREE.PointsMaterial({
        color: 0x94a3b8,
        size: 0.48,
        transparent: true,
        opacity: 0.62,
      })
    );
    this.fireGroup.add(this.smokePoints);

    this.positionFireAtNode(this.fireNodeIdx);
    this.fireGroup.visible = false;
    this.group.add(this.fireGroup);
  }

  private positionFireAtNode(idx: number): void {
    const p = this.nodePositions[idx];
    if (!p) return;
    this.fireGroup.position.set(p.x * 0.85, 0.05, p.z * 0.85);
  }

  setAssemblyStep(step: number): void {
    this.currentStep = step;
  }

  getSteps(): AssemblyStep[] {
    return [
      {
        step: 1,
        title: 'Altıgen Hücre Topolojisi (6+1)',
        where: 'Konum: 130 m² orman alanı (6 dış köşe + 1 merkez nokta)',
        description:
          'Ormanlık alan altıgen hücrelere bölünerek kör nokta bırakmadan en az düğümle maksimum kapsama elde edilir.',
        cameraPos: [0, 15.5, 13.5],
        cameraTarget: [0, 0.5, 0],
      },
      {
        step: 2,
        title: 'Ağaç Gövdesine ~2 m Kutu Montajı',
        where: 'Konum: 6 dış ağaç gövdesi, yerden ~2 m yükseklik',
        description:
          'Koruyucu kutular yerdeki nem ve yabani hayvan temasından korunmak, aynı zamanda yükselen dumanı erken yakalamak için ~2 m yüksekliğe takılır.',
        cameraPos: [6.4, 3.6, 8.2],
        cameraTarget: [3.2, 2.0, 5.2],
      },
      {
        step: 3,
        title: 'Çoklu Çevresel Sensör Dizisi',
        where: 'Konum: Kutu dışı havalandırmalı sensör yuvaları',
        description:
          'Duman sensörü, termistör (ani sıcaklık artışı), nem, CO₂, yağmur ve rüzgâr sensörleri birlikte doğrulama yaparak yanlış alarmı önler.',
        cameraPos: [5.2, 3.1, 7.6],
        cameraTarget: [3.1, 2.0, 5.3],
      },
      {
        step: 4,
        title: 'LoRa32u4 II + Güneş Paneli',
        where: 'Konum: Kutu içi ATmega32u4 + üstte mini güneş paneli',
        description:
          'Sensör düğümü uyku modunda yalnızca 0,36 mA çeker; 2000 mAh pil ile güneş desteksiz 225 gün, güneş paneliyle yıllarca çalışır.',
        cameraPos: [4.8, 4.4, 7.8],
        cameraTarget: [3.1, 2.6, 5.2],
      },
      {
        step: 5,
        title: 'Merkez Düğüm & SIM7000 LTE',
        where: 'Konum: Altıgen merkezi → 2,6 km uzaktaki sunucu & itfaiye',
        description:
          'Merkez düğüm 6 düğümden LoRa alarmını alır, SIM7000 LTE ile (1,41 kB/gün) sunucuya iletir ve itfaiye telefonlarına harita bildirimi gönderir.',
        cameraPos: [12.5, 9.5, 13.8],
        cameraTarget: [1.8, 2.4, -1.2],
      },
    ];
  }

  getHotspots(): PinHotspot[] {
    const p0 = this.nodePositions[1] || new THREE.Vector3(0, 0, 6.2);
    return [
      { step: 1, label: 'Altıgen Topoloji', position: new THREE.Vector3(-4.5, 0.3, 3.8) },
      { step: 2, label: 'Ağaç Montaj (2 m)', position: new THREE.Vector3(p0.x, 2.0, p0.z) },
      { step: 3, label: 'Duman/Termistör/CO₂', position: new THREE.Vector3(p0.x + 0.6, 2.1, p0.z) },
      { step: 4, label: 'LoRa32u4 + Güneş', position: new THREE.Vector3(p0.x, 3.2, p0.z) },
      { step: 5, label: 'Merkez SIM7000 LTE', position: new THREE.Vector3(0, 4.9, 0) },
    ];
  }

  getCameraPreset(name: 'overview' | 'closeup' | 'network'): CameraPreset {
    if (name === 'closeup') {
      const p = this.nodePositions[1] || new THREE.Vector3(0, 0, 6.2);
      return { pos: [p.x + 2.8, 3.6, p.z + 3.4], target: [p.x, 2.2, p.z] };
    }
    if (name === 'network') {
      return { pos: [11.0, 14.5, 13.5], target: [2.2, 2.2, -2.0] };
    }
    return { pos: [11.5, 9.2, 13.5], target: [0.5, 2.2, -0.5] };
  }

  renderControls(container: HTMLElement): void {
    container.innerHTML = `
      <div class="control-row">
        <div class="control-label">
          <span>Güneş Enerjisi Modu</span>
          <strong id="wf-day-label">${this.isDaylight ? 'Gündüz (Şarj)' : 'Gece (2000 mAh Pil)'}</strong>
        </div>
        <div class="toggle-group">
          <button id="wf-btn-day" class="toggle-opt ${this.isDaylight ? 'active' : ''}" type="button">Gündüz (Solar)</button>
          <button id="wf-btn-night" class="toggle-opt ${!this.isDaylight ? 'active' : ''}" type="button">Gece (0,36 mA)</button>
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
    this.windValEl = container.querySelector('#wf-wind-val');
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
      if (dayLabel) dayLabel.textContent = 'Gece (2000 mAh Pil)';
      this.onLog('Gece modu: Sensör 0,36 mA (225 gün), Merkez 1,40 mA (59,5 gün).', 'info');
    });

    windSlider?.addEventListener('input', () => {
      this.windSpeed = parseInt(windSlider.value, 10);
      if (this.windValEl) this.windValEl.textContent = `${this.windSpeed} km/sa`;
    });

    container.querySelector('#wf-btn-fire')?.addEventListener('click', () => {
      this.fireNodeIdx = (this.fireNodeIdx + 1) % 6;
      this.positionFireAtNode(this.fireNodeIdx);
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
    this.stepGroups.forEach((sg, i) => {
      updateAssemblyGroup(sg.obj, i + 1 <= this.currentStep, sg.targetY, dt);
    });

    // Update sensor readings smoothly
    const targetTemp = this.fireActive ? 78.4 + Math.sin(elapsed * 3) * 3 : 24.5;
    const targetSmoke = this.fireActive ? 485 : 22;
    const targetCo2 = this.fireActive ? 1380 : 415;
    const targetHum = this.fireActive ? 19 : 52;

    this.tempC += (targetTemp - this.tempC) * Math.min(1, dt * 2.5);
    this.smokePpm += (targetSmoke - this.smokePpm) * Math.min(1, dt * 2.8);
    this.co2Ppm += (targetCo2 - this.co2Ppm) * Math.min(1, dt * 2.4);
    this.humidityPct += (targetHum - this.humidityPct) * Math.min(1, dt * 2.2);

    // Fire & smoke particle animation
    this.fireGroup.visible = this.fireActive;
    if (this.fireActive) {
      this.flameMeshes.forEach((f, idx) => {
        const s = 0.8 + Math.sin(elapsed * 14 + idx * 1.9) * 0.25;
        f.scale.set(1, s, 1);
      });
      const windDrift = (this.windSpeed / 55) * 2.6;
      for (let i = 0; i < this.smokePositions.length; i += 3) {
        this.smokePositions[i + 1] += dt * 1.85;
        this.smokePositions[i] += dt * windDrift;
        if (this.smokePositions[i + 1] > 6.2) {
          this.smokePositions[i] = (Math.random() - 0.5) * 0.7;
          this.smokePositions[i + 1] = 0.6;
          this.smokePositions[i + 2] = (Math.random() - 0.5) * 0.7;
        }
      }
      this.smokePoints.geometry.attributes.position.needsUpdate = true;
    }

    // Node LEDs & LoRa/LTE arcs
    const showLinks = this.currentStep >= 5;
    this.nodeLedMats.forEach((mat, i) => {
      const isAlertNode = this.fireActive && i === this.fireNodeIdx;
      mat.color.setHex(isAlertNode ? 0xef4444 : 0x10b981);
      mat.emissive.setHex(isAlertNode ? 0xef4444 : 0x10b981);
      mat.emissiveIntensity = isAlertNode ? (Math.sin(elapsed * 12) > 0 ? 2.6 : 0.4) : 1.0;
    });

    this.loraArcs.forEach((arc, i) => {
      arc.active = showLinks;
      const isAlertArc = this.fireActive && i === this.fireNodeIdx;
      arc.setColor(isAlertArc ? 0xef4444 : 0xf59e0b);
      arc.speed = isAlertArc ? 2.1 : 0.55;
      arc.update(dt);
    });

    this.lteArc.active = showLinks;
    this.lteArc.setColor(this.fireActive ? 0xef4444 : 0x38bdf8);
    this.lteArc.speed = this.fireActive ? 1.9 : 0.55;
    this.lteArc.update(dt);

    // Sample temperature chart
    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.25) {
      this.sampleTimer = 0;
      this.historyTemp.push(this.tempC + (Math.random() - 0.5) * 0.6);
      if (this.historyTemp.length > 42) this.historyTemp.shift();
    }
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

  dispose(): void {
    this.group.clear();
  }
}
