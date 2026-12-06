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

export class FloodScene implements IoTScene {
  id = 'flood' as const;
  badge = 'MAKALE 1 • SEL İZLEME';
  accentHex = '#06b6d4';
  title = 'IoT Sel ve Su Seviyesi İstasyonu';
  paperRef = 'Pahuriray & Cerna (IJCSMC, 2025) • 44 Çalışma PRISMA İncelemesi';
  group = new THREE.Group();

  private onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void = () => {};
  private currentStep = 5;

  // Assembly groups (1..5)
  private stepGroups: { obj: THREE.Group; targetY: number }[] = [];

  // Dynamic elements
  private waterMesh!: THREE.Mesh;
  private waterGeo!: THREE.PlaneGeometry;
  private waterBaseY: number[] = [];
  private ultrasonicRings: THREE.Mesh[] = [];
  private rainPoints!: THREE.Points;
  private rainPositions!: Float32Array;
  private sirenMat!: THREE.MeshStandardMaterial;
  private ledMat!: THREE.MeshStandardMaterial;
  private wirelessArc!: WirelessArc;
  private alertArc!: WirelessArc;

  // Simulation parameters
  private waterLevel = 1.4; // meters (0.5 - 4.2)
  private rainfall = 18; // mm/hr (0 - 120)
  private autoFlood = false;
  private history: number[] = Array(42).fill(1.4);
  private sampleTimer = 0;
  private lastAlertState: 'normal' | 'warn' | 'critical' = 'normal';

  // Control DOM refs
  private waterSlider: HTMLInputElement | null = null;
  private rainSlider: HTMLInputElement | null = null;
  private waterValEl: HTMLElement | null = null;
  private rainValEl: HTMLElement | null = null;

  init(
    _scene: THREE.Scene,
    onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void
  ): void {
    this.onLog = onLog;
    this.buildEnvironment();
    this.buildAssemblyComponents();
    this.buildRain();
    this.onLog('Sel izleme istasyonu çevrimiçi. Ultrasonik ölçüm aktif.', 'ok');
  }

  private buildEnvironment(): void {
    // Riverbed & banks
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(18, 1.2, 16), bedMat);
    bed.position.set(0, -1.6, 0);
    bed.receiveShadow = true;
    this.group.add(bed);

    // Left green-gray riverbank
    const bankMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });
    const leftBank = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.6, 16), bankMat);
    leftBank.position.set(-6.5, 0.2, 0);
    leftBank.receiveShadow = true;
    this.group.add(leftBank);

    // Right concrete bridge pier & embankment
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.78,
      metalness: 0.08,
    });
    const pier = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.2, 8.2), concreteMat);
    pier.position.set(3.4, 0.5, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    this.group.add(pier);

    const rightBank = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.8, 16), bankMat);
    rightBank.position.set(7.5, 0.3, 0);
    rightBank.receiveShadow = true;
    this.group.add(rightBank);

    // Rocks along left bank
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
    for (let i = 0; i < 9; i++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (i % 3) * 0.16, 0), rockMat);
      rock.position.set(-3.7 + Math.sin(i * 1.7) * 0.4, -0.35 + (i % 2) * 0.2, -5.5 + i * 1.4);
      rock.castShadow = true;
      this.group.add(rock);
    }

    // Animated river water plane
    this.waterGeo = new THREE.PlaneGeometry(8.2, 15.8, 28, 32);
    this.waterGeo.rotateX(-Math.PI / 2);
    const posAttr = this.waterGeo.attributes.position;
    this.waterBaseY = [];
    for (let i = 0; i < posAttr.count; i++) {
      this.waterBaseY.push(posAttr.getY(i));
    }
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.84,
    });
    this.waterMesh = new THREE.Mesh(this.waterGeo, waterMat);
    this.waterMesh.position.set(-1.3, 0.2, 0);
    this.waterMesh.receiveShadow = true;
    this.group.add(this.waterMesh);

    // Main galvanized steel monitoring pole (always present as base frame)
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.8,
      roughness: 0.28,
    });
    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.95), steelMat);
    basePlate.position.set(2.3, 2.66, 0);
    basePlate.castShadow = true;
    this.group.add(basePlate);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 5.6, 16), steelMat);
    pole.position.set(2.3, 5.45, 0);
    pole.castShadow = true;
    this.group.add(pole);

    // Distant IoT Cloud Cellular / LoRa Tower
    const towerGroup = new THREE.Group();
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.7,
      roughness: 0.35,
      wireframe: true,
    });
    const tower = new THREE.Mesh(new THREE.ConeGeometry(0.9, 5.5, 4), towerMat);
    tower.position.y = 2.75;
    towerGroup.add(tower);
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1 })
    );
    dish.position.y = 5.6;
    towerGroup.add(dish);
    towerGroup.position.set(8.2, 2.2, -5.8);
    this.group.add(towerGroup);
  }

  private buildAssemblyComponents(): void {
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.75,
      roughness: 0.3,
    });

    // STEP 1: Horizontal arm + Ultrasonic water-level sensor + acoustic rings
    const step1 = new THREE.Group();
    const arm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.14), steelMat);
    arm.position.set(0.65, 5.4, 0);
    arm.castShadow = true;
    step1.add(arm);

    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 8), steelMat);
    brace.position.set(0.95, 6.2, 0);
    brace.rotation.z = Math.PI / 3.1;
    step1.add(brace);

    const transducer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.22, 0.55, 16),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.25 })
    );
    transducer.position.set(-0.95, 5.05, 0);
    transducer.castShadow = true;
    step1.add(transducer);

    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.18 + i * 0.18, 0.23 + i * 0.18, 28),
        new THREE.MeshBasicMaterial({
          color: 0x2dd4bf,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(-0.95, 4.5 - i * 0.75, 0);
      step1.add(ring);
      this.ultrasonicRings.push(ring);
    }
    this.group.add(step1);
    this.stepGroups.push({ obj: step1, targetY: 0 });

    // STEP 2: Tipping-bucket rain gauge on pole top
    const step2 = new THREE.Group();
    const bucket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.28, 0.75, 18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.25 })
    );
    bucket.position.set(2.3, 8.6, 0);
    bucket.castShadow = true;
    step2.add(bucket);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.035, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.2 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(2.3, 8.98, 0);
    step2.add(rim);
    this.group.add(step2);
    this.stepGroups.push({ obj: step2, targetY: 0 });

    // STEP 3: IP65 Microcontroller Enclosure + Siren beacon
    const step3 = new THREE.Group();
    const { group: ipBox, ledMat } = createIP65Box(1.15);
    this.ledMat = ledMat;
    ipBox.position.set(2.3, 4.35, 0.45);
    step3.add(ipBox);

    this.sirenMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const siren = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.28, 16), this.sirenMat);
    siren.position.set(2.3, 5.15, 0.45);
    step3.add(siren);

    this.group.add(step3);
    this.stepGroups.push({ obj: step3, targetY: 0 });

    // STEP 4: Monocrystalline Solar Panel
    const step4 = new THREE.Group();
    const solar = createSolarPanel(1.5, 1.05);
    solar.position.set(2.95, 6.6, 0.35);
    solar.rotation.set(0.55, -0.3, -0.2);
    step4.add(solar);
    this.group.add(step4);
    this.stepGroups.push({ obj: step4, targetY: 0 });

    // STEP 5: LoRa/GSM Antenna + Wireless Data Packet Arcs
    const step5 = new THREE.Group();
    const antenna = createAntenna(1.35, 0x0f172a);
    antenna.position.set(2.65, 7.6, -0.2);
    step5.add(antenna);

    this.wirelessArc = new WirelessArc(
      new THREE.Vector3(2.65, 9.0, -0.2),
      new THREE.Vector3(8.2, 7.8, -5.8),
      2.2,
      0x22d3ee
    );
    step5.add(this.wirelessArc.group);

    this.alertArc = new WirelessArc(
      new THREE.Vector3(8.2, 7.8, -5.8),
      new THREE.Vector3(2.3, 5.2, 0.45),
      2.8,
      0xef4444
    );
    this.alertArc.active = false;
    step5.add(this.alertArc.group);

    this.group.add(step5);
    this.stepGroups.push({ obj: step5, targetY: 0 });
  }

  private buildRain(): void {
    const count = 420;
    this.rainPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 18;
      this.rainPositions[i * 3 + 1] = Math.random() * 12;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 16;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.14,
      transparent: true,
      opacity: 0.65,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.group.add(this.rainPoints);
  }

  setAssemblyStep(step: number): void {
    this.currentStep = step;
  }

  getSteps(): AssemblyStep[] {
    return [
      {
        step: 1,
        title: 'Su Seviyesi Sensörü Montajı',
        where: 'Konum: Köprü ayağı direğine bağlı yatay kol (su yüzeyine 90° dik)',
        description:
          'Ultrasonik sensör, su yüzeyinden yansıyan akustik dalgalarla yüksekliği temassız ölçer. Maksimum taşkın kotunun üzerinde sabitlenir.',
        cameraPos: [-3.8, 6.2, 6.8],
        cameraTarget: [-0.8, 3.6, 0],
      },
      {
        step: 2,
        title: 'Yağış Sensörü Yerleşimi',
        where: 'Konum: Direğin en üst noktası (açık gökyüzü görüşü)',
        description:
          'Devrilen kovalı yağmur sensörü ağaç veya yapı gölgesinden uzak olacak şekilde direk tepesine takılarak yağış şiddetini ölçer.',
        cameraPos: [4.8, 9.8, 5.2],
        cameraTarget: [2.3, 8.5, 0],
      },
      {
        step: 3,
        title: 'IP65 Pano ve Mikrodenetleyici',
        where: 'Konum: Direk orta gövdesi (su sıçrama seviyesinin üstü)',
        description:
          'ESP32/Arduino kontrol birimi su geçirmez IP65 kutuda muhafaza edilir; alt kablo rakorlarından sensör hatları bağlanır.',
        cameraPos: [5.4, 5.2, 5.4],
        cameraTarget: [2.3, 4.4, 0.3],
      },
      {
        step: 4,
        title: 'Güneş Paneli ve Batarya',
        where: 'Konum: Direk üst gövdesi (güneşe eğimli montaj)',
        description:
          'Monokristal güneş paneli ve pano içi batarya, şebeke elektriği olmayan dere yataklarında 7/24 kesintisiz izleme sağlar.',
        cameraPos: [6.4, 7.6, 5.0],
        cameraTarget: [2.8, 6.5, 0.2],
      },
      {
        step: 5,
        title: 'Kablosuz Anten & Bulut Uyarısı',
        where: 'Konum: Yüksek nokta (LoRa / GSM baz istasyonu görüş hattı)',
        description:
          'Ölçülen veriler kablosuz ağla IoT platformuna iletilir; kritik su eşiğinde otomatik SMS, mobil bildirim ve saha sireni tetiklenir.',
        cameraPos: [9.5, 8.2, 11.5],
        cameraTarget: [2.4, 4.2, -1.2],
      },
    ];
  }

  getHotspots(): PinHotspot[] {
    return [
      { step: 1, label: 'Ultrasonik Sensör', position: new THREE.Vector3(-0.95, 5.2, 0) },
      { step: 2, label: 'Yağış Sensörü', position: new THREE.Vector3(2.3, 9.1, 0) },
      { step: 3, label: 'IP65 MCU Pano', position: new THREE.Vector3(2.3, 4.4, 0.75) },
      { step: 4, label: 'Güneş Paneli', position: new THREE.Vector3(3.1, 6.9, 0.5) },
      { step: 5, label: 'LoRa/GSM Anten', position: new THREE.Vector3(2.65, 9.0, -0.2) },
    ];
  }

  getCameraPreset(name: 'overview' | 'closeup' | 'network'): CameraPreset {
    if (name === 'closeup') {
      return { pos: [3.6, 5.5, 6.2], target: [1.0, 4.6, 0.1] };
    }
    if (name === 'network') {
      return { pos: [11.5, 9.8, 12.2], target: [3.2, 4.8, -2.0] };
    }
    return { pos: [8.8, 7.6, 11.4], target: [1.2, 3.6, -0.5] };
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
      this.rainfall = 96;
      if (this.rainSlider) this.rainSlider.value = '96';
      if (this.rainValEl) this.rainValEl.textContent = '96 mm/sa';
      this.onLog('Şiddetli yağış başladı! Su seviyesi hızla yükseliyor...', 'warn');
    });

    container.querySelector('#fld-btn-reset')?.addEventListener('click', () => {
      this.autoFlood = false;
      this.waterLevel = 1.3;
      this.rainfall = 12;
      if (this.waterSlider) this.waterSlider.value = '1.3';
      if (this.rainSlider) this.rainSlider.value = '12';
      if (this.waterValEl) this.waterValEl.textContent = '1.30 m';
      if (this.rainValEl) this.rainValEl.textContent = '12 mm/sa';
      this.onLog('Su seviyesi normal akış kotuna döndü.', 'ok');
    });
  }

  update(dt: number, elapsed: number): void {
    // Animate assembly steps
    this.stepGroups.forEach((sg, i) => {
      updateAssemblyGroup(sg.obj, i + 1 <= this.currentStep, sg.targetY, dt);
    });

    // Auto flood escalation
    if (this.autoFlood) {
      this.waterLevel = Math.min(3.95, this.waterLevel + dt * 0.36);
      if (this.waterSlider) this.waterSlider.value = this.waterLevel.toFixed(2);
      if (this.waterValEl) this.waterValEl.textContent = `${this.waterLevel.toFixed(2)} m`;
    }

    // Water height & vertex waves
    const targetWaterY = -0.8 + (this.waterLevel / 4.2) * 3.1;
    this.waterMesh.position.y += (targetWaterY - this.waterMesh.position.y) * Math.min(1, dt * 5);

    const posAttr = this.waterGeo.attributes.position;
    const amp = 0.05 + (this.rainfall / 120) * 0.12;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const wave =
        Math.sin(z * 0.8 + elapsed * 3.2) * amp + Math.cos(x * 1.1 + elapsed * 2.1) * amp * 0.5;
      posAttr.setY(i, this.waterBaseY[i] + wave);
    }
    posAttr.needsUpdate = true;

    // Water color shifts darker/turbid during flood
    const waterMat = this.waterMesh.material as THREE.MeshStandardMaterial;
    const floodRatio = Math.max(0, Math.min(1, (this.waterLevel - 1.5) / 2.2));
    waterMat.color.setRGB(0.02 + floodRatio * 0.22, 0.52 - floodRatio * 0.16, 0.78 - floodRatio * 0.35);

    // Ultrasonic acoustic pulse animation from sensor down to water surface
    const sensorY = 4.75;
    const dist = Math.max(0.6, sensorY - this.waterMesh.position.y);
    this.ultrasonicRings.forEach((ring, i) => {
      const phase = (elapsed * 1.3 + i * 0.25) % 1;
      ring.position.y = sensorY - phase * dist;
      const sc = 0.4 + phase * 1.6;
      ring.scale.set(sc, sc, 1);
      (ring.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.75;
    });

    // Rain particle fall
    const rainOpacity = Math.min(0.85, this.rainfall / 90);
    (this.rainPoints.material as THREE.PointsMaterial).opacity = rainOpacity;
    this.rainPoints.visible = this.rainfall > 2;
    if (this.rainPoints.visible) {
      const fallSpeed = 6 + (this.rainfall / 120) * 10;
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i + 1] -= dt * fallSpeed;
        if (this.rainPositions[i + 1] < 0) {
          this.rainPositions[i + 1] = 11.5;
        }
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    }

    // Status & siren beacon
    const state: 'normal' | 'warn' | 'critical' =
      this.waterLevel >= 3.2 ? 'critical' : this.waterLevel >= 2.4 ? 'warn' : 'normal';

    if (state !== this.lastAlertState) {
      if (state === 'critical') {
        this.onLog(`KRİTİK TAŞKIN ALARMI! Su: ${this.waterLevel.toFixed(2)} m → SMS/Siren aktif.`, 'critical');
      } else if (state === 'warn') {
        this.onLog(`Dikkat eşiği aşıldı (${this.waterLevel.toFixed(2)} m). Sık örnekleme devrede.`, 'warn');
      } else {
        this.onLog('Su seviyesi güvenli aralıkta.', 'ok');
      }
      this.lastAlertState = state;
    }

    if (state === 'critical') {
      const flash = Math.sin(elapsed * 14) > 0 ? 2.5 : 0.2;
      this.sirenMat.color.setHex(0xef4444);
      this.sirenMat.emissive.setHex(0xef4444);
      this.sirenMat.emissiveIntensity = flash;
      this.ledMat.color.setHex(0xef4444);
      this.ledMat.emissive.setHex(0xef4444);
      this.wirelessArc.speed = 1.6;
      this.alertArc.active = this.currentStep >= 5;
    } else if (state === 'warn') {
      this.sirenMat.color.setHex(0xf59e0b);
      this.sirenMat.emissive.setHex(0xf59e0b);
      this.sirenMat.emissiveIntensity = 1.0;
      this.ledMat.color.setHex(0xf59e0b);
      this.ledMat.emissive.setHex(0xf59e0b);
      this.wirelessArc.speed = 1.05;
      this.alertArc.active = false;
    } else {
      this.sirenMat.color.setHex(0x64748b);
      this.sirenMat.emissive.setHex(0x000000);
      this.sirenMat.emissiveIntensity = 0;
      this.ledMat.color.setHex(0x10b981);
      this.ledMat.emissive.setHex(0x10b981);
      this.wirelessArc.speed = 0.6;
      this.alertArc.active = false;
    }

    this.wirelessArc.active = this.currentStep >= 5;
    this.wirelessArc.update(dt);
    this.alertArc.update(dt);

    // Telemetry history sampling
    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.25) {
      this.sampleTimer = 0;
      const jitter = (Math.random() - 0.5) * 0.04;
      this.history.push(Math.max(0.4, this.waterLevel + jitter));
      if (this.history.length > 42) this.history.shift();
    }
  }

  getTelemetry(): TelemetrySnapshot {
    const pct = Math.min(100, Math.round((this.waterLevel / 4.0) * 100));
    const clearance = Math.max(0.25, 4.5 - this.waterLevel);
    const status: 'normal' | 'warn' | 'critical' =
      this.waterLevel >= 3.2 ? 'critical' : this.waterLevel >= 2.4 ? 'warn' : 'normal';

    return {
      status,
      statusText: status === 'critical' ? 'KRİTİK TAŞKIN' : status === 'warn' ? 'DİKKAT' : 'NORMAL',
      alertTitle: status === 'critical' ? 'TAŞKIN ERKEN UYARI ALARMI' : status === 'warn' ? 'SU SEVİYESİ YÜKSELİYOR' : undefined,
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

  dispose(): void {
    this.group.clear();
  }
}
