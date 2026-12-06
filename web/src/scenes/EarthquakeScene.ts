import * as THREE from 'three';
import {
  AssemblyStep,
  CameraPreset,
  IoTScene,
  PinHotspot,
  TelemetrySnapshot,
} from '../types';
import { updateAssemblyGroup, WirelessArc } from '../components/sceneHelpers';

export class EarthquakeScene implements IoTScene {
  id = 'earthquake' as const;
  badge = 'MAKALE 2 • DEPREM (PLUM)';
  accentHex = '#f59e0b';
  title = 'Dağıtık Deprem Erken Uyarı Ağı';
  paperRef = 'Prasanna vd. (MDPI Informatics, 2022) • Wellington 5 RS4D Düğümü';
  group = new THREE.Group();

  private onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void = () => {};
  private currentStep = 5;
  private stepGroups: { obj: THREE.Group; targetY: number }[] = [];

  // Interactive 3D refs
  private heroNode!: THREE.Group;
  private heroBasePos = new THREE.Vector3(0, 0.25, 0);
  private neighborBuildings: { group: THREE.Group; basePos: THREE.Vector3; dist: number; ledMat: THREE.MeshStandardMaterial }[] = [];
  private pWaveRing!: THREE.Mesh;
  private sWaveRing!: THREE.Mesh;
  private tcpArcs: WirelessArc[] = [];
  private mqttArcs: WirelessArc[] = [];
  private cloudServer!: THREE.Group;

  // Simulation state
  private mode: 'decentralized' | 'centralized' = 'decentralized';
  private quakeActive = false;
  private quakeTime = 0;
  private quakeMag = 6.8;
  private detected = false;
  private alertSent = false;
  private detectionTimeSec = 0.14;
  private totalLatencySec = 1.84;

  // 3-axis seismograph history
  private histX: number[] = Array(54).fill(0);
  private histY: number[] = Array(54).fill(0);
  private histZ: number[] = Array(54).fill(0);
  private sampleTimer = 0;

  init(
    _scene: THREE.Scene,
    onLog: (msg: string, level?: 'info' | 'ok' | 'warn' | 'critical') => void
  ): void {
    this.onLog = onLog;
    this.buildTerrainAndNeighbors();
    this.buildAssemblyComponents();
    this.buildSeismicWaves();
    this.onLog('5 Raspberry Shake RS4D düğümü ZeroTier SD-WAN TCP ağına bağlı.', 'ok');
  }

  private buildTerrainAndNeighbors(): void {
    // Subterranean bedrock + soil cutaway under hero node
    const bedrock = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 1.4, 5.8),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92 })
    );
    bedrock.position.set(0, -1.35, 0);
    this.group.add(bedrock);

    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.7, 5.8),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    soil.position.set(0, -0.3, 0);
    this.group.add(soil);

    // Wide regional map plane (Wellington region)
    const mapPlane = new THREE.Mesh(
      new THREE.CircleGeometry(15.5, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 })
    );
    mapPlane.rotation.x = -Math.PI / 2;
    mapPlane.position.y = -0.02;
    mapPlane.receiveShadow = true;
    this.group.add(mapPlane);

    const grid = new THREE.GridHelper(28, 28, 0x334155, 0x1e293b);
    grid.position.y = 0.01;
    this.group.add(grid);

    // Distant central cloud server (visible especially for Centralized MQTT comparison)
    this.cloudServer = new THREE.Group();
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.4, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.35 })
    );
    rack.position.y = 1.2;
    rack.castShadow = true;
    this.cloudServer.add(rack);
    const srvLed = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.16, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    srvLed.position.set(0, 1.9, 0.62);
    this.cloudServer.add(srvLed);
    this.cloudServer.position.set(0, 0, -10.5);
    this.group.add(this.cloudServer);
  }

  private buildAssemblyComponents(): void {
    // STEP 1: Concrete ground floor slab + 4 anchor bolts
    const step1 = new THREE.Group();
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 0.42, 5.4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 })
    );
    slab.position.set(0, 0.25, 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    step1.add(slab);

    // Cutaway back walls of ground-floor room
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.4, 0.18), wallMat);
    wallBack.position.set(0, 1.65, -2.6);
    step1.add(wallBack);
    const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 5.4), wallMat);
    wallLeft.position.set(-2.6, 1.65, 0);
    step1.add(wallLeft);

    const boltMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.25 });
    for (const [bx, bz] of [
      [-0.75, -0.65],
      [0.75, -0.65],
      [-0.75, 0.65],
      [0.75, 0.65],
    ]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.25, 10), boltMat);
      bolt.position.set(bx, 0.56, bz);
      step1.add(bolt);
    }
    this.group.add(step1);
    this.stepGroups.push({ obj: step1, targetY: 0 });

    // STEP 2: Raspberry Shake RS4D base + vertical brass geophone + translucent case
    const step2 = new THREE.Group();
    this.heroNode = new THREE.Group();
    this.heroNode.position.copy(this.heroBasePos);

    const rsBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.24, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.4 })
    );
    rsBase.position.y = 0.34;
    rsBase.castShadow = true;
    this.heroNode.add(rsBase);

    const geophone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.85, 20),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.22 })
    );
    geophone.position.set(-0.4, 0.88, 0);
    geophone.castShadow = true;
    this.heroNode.add(geophone);

    const acrylicCase = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 1.15, 1.36),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.26,
        roughness: 0.1,
        metalness: 0.1,
      })
    );
    acrylicCase.position.y = 1.02;
    this.heroNode.add(acrylicCase);

    step2.add(this.heroNode);
    this.group.add(step2);
    this.stepGroups.push({ obj: step2, targetY: 0 });

    // STEP 3: Raspberry Pi 3 Model B + 3-axis MEMS Accelerometer PCB inside RS4D
    const step3 = new THREE.Group();
    const rpi = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.08, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 })
    );
    rpi.position.set(0.32, 0.82, 0);
    step3.add(rpi);

    const memsChip = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.08, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.65,
      })
    );
    memsChip.position.set(0.32, 0.9, 0.12);
    step3.add(memsChip);

    this.group.add(step3);
    this.stepGroups.push({ obj: step3, targetY: 0 });

    // STEP 4: Ethernet + ZeroTier SD-WAN Router
    const step4 = new THREE.Group();
    const router = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.24, 0.78),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.5 })
    );
    router.position.set(1.72, 0.58, 0.4);
    router.castShadow = true;
    step4.add(router);

    const routerGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.06, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    routerGlow.position.set(1.72, 0.62, 0.8);
    step4.add(routerGlow);

    const cableCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.8, 0.65, 0.2),
      new THREE.Vector3(1.25, 0.52, 0.85),
      new THREE.Vector3(1.35, 0.58, 0.5)
    );
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 16, 0.035, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
    );
    step4.add(cable);

    this.group.add(step4);
    this.stepGroups.push({ obj: step4, targetY: 0 });

    // STEP 5: 4 Neighboring Wellington RS4D Building Nodes + Peer-to-Peer ZeroTier TCP Mesh
    const step5 = new THREE.Group();
    const neighborCoords: [number, number, number][] = [
      [-8.5, 0, -4.5],
      [8.2, 0, -4.8],
      [-7.8, 0, 5.8],
      [8.4, 0, 5.4],
    ];

    const heroOrigin = new THREE.Vector3(1.72, 0.85, 0.4);
    const cloudOrigin = new THREE.Vector3(0, 2.2, -10.5);

    neighborCoords.forEach(([nx, ny, nz]) => {
      const bGroup = new THREE.Group();
      const bPos = new THREE.Vector3(nx, ny, nz);
      bGroup.position.copy(bPos);

      const base = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.3, 2.6),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 })
      );
      base.position.y = 0.15;
      bGroup.add(base);

      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 1.8, 2.1),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 })
      );
      bldg.position.y = 1.2;
      bldg.castShadow = true;
      bGroup.add(bldg);

      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 1.4,
      });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), ledMat);
      dome.position.y = 2.25;
      bGroup.add(dome);

      step5.add(bGroup);
      this.neighborBuildings.push({
        group: bGroup,
        basePos: bPos,
        dist: bPos.length(),
        ledMat,
      });

      // Decentralized ZeroTier TCP P2P arc
      const tcpArc = new WirelessArc(
        heroOrigin,
        new THREE.Vector3(nx, 2.25, nz),
        3.2,
        0x22d3ee
      );
      tcpArc.speed = 1.35;
      step5.add(tcpArc.group);
      this.tcpArcs.push(tcpArc);

      // Centralized MQTT arc (to server and down to neighbor)
      const mqttArc = new WirelessArc(
        cloudOrigin,
        new THREE.Vector3(nx, 2.25, nz),
        2.6,
        0xef4444
      );
      mqttArc.speed = 0.32;
      mqttArc.active = false;
      step5.add(mqttArc.group);
      this.mqttArcs.push(mqttArc);
    });

    // Hero -> Central server MQTT uplink arc
    const heroToCloud = new WirelessArc(heroOrigin, cloudOrigin, 3.5, 0xef4444);
    heroToCloud.speed = 0.32;
    heroToCloud.active = false;
    step5.add(heroToCloud.group);
    this.mqttArcs.push(heroToCloud);

    this.group.add(step5);
    this.stepGroups.push({ obj: step5, targetY: 0 });
  }

  private buildSeismicWaves(): void {
    this.pWaveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.18, 48),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    this.pWaveRing.rotation.x = -Math.PI / 2;
    this.pWaveRing.position.y = 0.08;
    this.group.add(this.pWaveRing);

    this.sWaveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1.3, 48),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    this.sWaveRing.rotation.x = -Math.PI / 2;
    this.sWaveRing.position.y = 0.1;
    this.group.add(this.sWaveRing);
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
      `Deprem simülasyonu başladı (M ${mag.toFixed(1)})! P-dalgası zemin tabliyesine ulaşıyor...`,
      'warn'
    );
  }

  setAssemblyStep(step: number): void {
    this.currentStep = step;
  }

  getSteps(): AssemblyStep[] {
    return [
      {
        step: 1,
        title: 'Beton Zemin Döşeme Ankrajı',
        where: 'Konum: Bina zemin kat beton tabliyesi (metal ankraj vidaları)',
        description:
          'Bina salınımı gürültüsünü önlemek için sensör üst katlara değil doğrudan zemin kat beton döşemeye rijit sabitlenir.',
        cameraPos: [4.8, 3.8, 5.6],
        cameraTarget: [0, 0.5, 0],
      },
      {
        step: 2,
        title: 'Raspberry Shake RS4D (Geofon)',
        where: 'Konum: Ankrajlı kasa içi dikey geofon sensörü',
        description:
          'Dikey geofon, depremin ilk ulaşan hızlı P-dalgalarını yüksek hassasiyetle yakalar.',
        cameraPos: [3.2, 2.8, 3.8],
        cameraTarget: [-0.2, 1.0, 0],
      },
      {
        step: 3,
        title: 'Raspberry Pi 3B & 3 Eksenli MEMS',
        where: 'Konum: RS4D içi entegre işlemci kartı (Uçta PLUM)',
        description:
          '3 eksenli MEMS ivmeölçer verisi doğrudan Raspberry Pi 3B üzerindeki PLUM algoritmasıyla 0,10–0,19 sn içinde işlenir.',
        cameraPos: [3.0, 2.4, 3.2],
        cameraTarget: [0.3, 0.9, 0],
      },
      {
        step: 4,
        title: 'ZeroTier SD-WAN Bağlantısı',
        where: 'Konum: Ethernet kablosu ile yerel ağ yönlendiricisi',
        description:
          'ZeroTier sanal ağı, farklı konumlardaki sensör düğümlerini güvenli ve düşük gecikmeli tek ağda birleştirir.',
        cameraPos: [4.2, 2.9, 3.8],
        cameraTarget: [1.5, 0.65, 0.3],
      },
      {
        step: 5,
        title: 'Wellington 5 Düğüm P2P TCP Ağı',
        where: 'Konum: 5 bölgesel düğüm arası eşler arası TCP haberleşmesi',
        description:
          'Güvenilir teslimat için TCP (51,38 ms) seçilir; merkezi MQTT (613,51 ms) beklenmeden komşu düğümlere ~2 sn erken uyarı iletilir.',
        cameraPos: [12.2, 11.4, 14.5],
        cameraTarget: [0, 0.8, -1.0],
      },
    ];
  }

  getHotspots(): PinHotspot[] {
    return [
      { step: 1, label: 'Beton Ankraj', position: new THREE.Vector3(-0.75, 0.55, 0.7) },
      { step: 2, label: 'RS4D Geofon', position: new THREE.Vector3(-0.4, 1.55, 0) },
      { step: 3, label: 'RPi 3B + MEMS (PLUM)', position: new THREE.Vector3(0.4, 1.35, 0.2) },
      { step: 4, label: 'ZeroTier Router', position: new THREE.Vector3(1.75, 0.95, 0.4) },
      { step: 5, label: '5 Düğüm P2P TCP', position: new THREE.Vector3(-8.5, 2.6, -4.5) },
    ];
  }

  getCameraPreset(name: 'overview' | 'closeup' | 'network'): CameraPreset {
    if (name === 'closeup') {
      return { pos: [3.8, 3.2, 4.4], target: [0.3, 0.9, 0.1] };
    }
    if (name === 'network') {
      return { pos: [0.5, 16.5, 16.5], target: [0, 0.5, -1.5] };
    }
    return { pos: [10.5, 9.2, 13.5], target: [0, 0.8, -0.5] };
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
    this.stepGroups.forEach((sg, i) => {
      updateAssemblyGroup(sg.obj, i + 1 <= this.currentStep, sg.targetY, dt);
    });

    const showMesh = this.currentStep >= 5;
    this.tcpArcs.forEach((a) => {
      a.active = showMesh && this.mode === 'decentralized';
      a.speed = this.alertSent ? 2.4 : 0.9;
      a.update(dt);
    });
    this.mqttArcs.forEach((a) => {
      a.active = showMesh && this.mode === 'centralized';
      a.speed = this.alertSent ? 0.55 : 0.25;
      a.update(dt);
    });

    let shakeAmp = 0.01;
    if (this.quakeActive) {
      this.quakeTime += dt;
      const pRadius = this.quakeTime * 5.2;
      const sRadius = Math.max(0, (this.quakeTime - 0.9) * 3.0);

      // Update P-wave & S-wave rings
      this.pWaveRing.scale.setScalar(Math.max(0.1, pRadius));
      (this.pWaveRing.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        0.85 - pRadius / 16
      );

      if (sRadius > 0) {
        this.sWaveRing.scale.setScalar(sRadius);
        (this.sWaveRing.material as THREE.MeshBasicMaterial).opacity = Math.max(
          0,
          0.9 - sRadius / 15
        );
      } else {
        (this.sWaveRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      // Node-level PLUM detection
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
            'Merkezi MQTT sunucusu gecikti — S-dalgası bazı düğümlere uyarıdan önce ulaştı!',
            'warn'
          );
        }
      }

      // Hero node vibration
      const decay = Math.max(0, 1 - this.quakeTime / 6.5);
      shakeAmp = (this.quakeMag > 6 ? 0.24 : 0.11) * decay;
      this.heroNode.position.set(
        this.heroBasePos.x + Math.sin(elapsed * 42) * shakeAmp,
        this.heroBasePos.y + Math.cos(elapsed * 37) * shakeAmp * 0.4,
        this.heroBasePos.z + Math.sin(elapsed * 33) * shakeAmp
      );

      // Neighbor building alerts & shake
      this.neighborBuildings.forEach((nb) => {
        const sHit = Math.abs(sRadius - nb.dist) < 2.2;
        if (sHit) {
          nb.group.position.set(
            nb.basePos.x + Math.sin(elapsed * 38) * shakeAmp * 1.1,
            nb.basePos.y,
            nb.basePos.z + Math.cos(elapsed * 35) * shakeAmp * 1.1
          );
        } else {
          nb.group.position.copy(nb.basePos);
        }

        if (this.alertSent) {
          nb.ledMat.color.setHex(this.mode === 'decentralized' ? 0x22d3ee : 0xef4444);
          nb.ledMat.emissive.setHex(this.mode === 'decentralized' ? 0x22d3ee : 0xef4444);
        }
      });

      if (this.quakeTime > 7.5) {
        this.quakeActive = false;
        this.heroNode.position.copy(this.heroBasePos);
        this.neighborBuildings.forEach((nb) => {
          nb.group.position.copy(nb.basePos);
          nb.ledMat.color.setHex(0x10b981);
          nb.ledMat.emissive.setHex(0x10b981);
        });
        (this.pWaveRing.material as THREE.MeshBasicMaterial).opacity = 0;
        (this.sWaveRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    } else {
      this.heroNode.position.copy(this.heroBasePos);
    }

    // 3-axis seismograph sampling
    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.08) {
      this.sampleTimer = 0;
      const n = (scale: number) => (Math.random() - 0.5) * scale;
      const s = this.quakeActive ? shakeAmp * 12 : 0.14;
      this.histX.push(Math.sin(elapsed * 26) * s + n(0.12));
      this.histY.push(Math.cos(elapsed * 22) * s * 0.8 + n(0.12));
      this.histZ.push(Math.sin(elapsed * 31) * s * 0.65 + n(0.12));
      if (this.histX.length > 54) {
        this.histX.shift();
        this.histY.shift();
        this.histZ.shift();
      }
    }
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
          ? `Düğüm içi algılama: ${this.detectionTimeSec.toFixed(2)} sn • ZeroTier TCP (51,38 ms) ile komşu düğümler S-dalgasından önce uyarıldı!`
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

  dispose(): void {
    this.group.clear();
  }
}
