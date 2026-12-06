import * as THREE from 'three';

/** Creates a procedural solar-cell grid canvas texture */
export function createSolarTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f294a';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 64, 0);
    ctx.lineTo(i * 64, 256);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  for (let j = 0; j <= 6; j++) {
    ctx.beginPath();
    ctx.moveTo(0, j * (256 / 6));
    ctx.lineTo(256, j * (256 / 6));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Builds a realistic angled monocrystalline solar panel */
export function createSolarPanel(width = 1.1, height = 0.8): THREE.Group {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.75,
    roughness: 0.3,
  });
  const cellMat = new THREE.MeshStandardMaterial({
    map: createSolarTexture(),
    metalness: 0.4,
    roughness: 0.2,
  });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(width, 0.06, height), frameMat);
  frame.castShadow = true;
  group.add(frame);

  const cells = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.08, 0.02, height - 0.08),
    cellMat
  );
  cells.position.y = 0.03;
  group.add(cells);

  const mount = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.35, 12),
    frameMat
  );
  mount.position.set(0, -0.18, 0);
  group.add(mount);

  return group;
}

/** Builds an IP65 weatherproof enclosure with PCB visible inside and status LED */
export function createIP65Box(scale = 1): { group: THREE.Group; ledMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.45,
    metalness: 0.25,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
  });
  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.4,
    metalness: 0.2,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.5,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.42), boxMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Recessed front window showing green PCB
  const windowBack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.06), darkMat);
  windowBack.position.set(0, 0, 0.2);
  group.add(windowBack);

  const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.04), pcbMat);
  pcb.position.set(0, -0.02, 0.23);
  group.add(pcb);

  const chip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.03), darkMat);
  chip.position.set(0, 0.05, 0.26);
  group.add(chip);

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), ledMat);
  led.position.set(0.14, 0.18, 0.26);
  group.add(led);

  // Cable glands at bottom
  for (let i = -1; i <= 1; i++) {
    const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.14, 10), darkMat);
    gland.position.set(i * 0.17, -0.52, 0);
    group.add(gland);
  }

  group.scale.setScalar(scale);
  return { group, ledMat };
}

/** Builds a vertical LoRa / GSM / LTE dipole antenna */
export function createAntenna(height = 1.0, color = 0x1e293b): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.35,
    metalness: 0.6,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.16, 12), mat);
  base.position.y = 0.08;
  group.add(base);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, height, 10), mat);
  mast.position.y = 0.16 + height / 2;
  mast.castShadow = true;
  group.add(mast);

  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8 })
  );
  tip.position.y = 0.16 + height;
  group.add(tip);

  return group;
}

/** Animated glowing wireless packet arc between two 3D points */
export class WirelessArc {
  public group = new THREE.Group();
  private curve: THREE.QuadraticBezierCurve3;
  private packet: THREE.Mesh;
  private line: THREE.Line;
  private progress = Math.random();
  public speed = 0.65;
  public active = true;

  constructor(
    start: THREE.Vector3,
    end: THREE.Vector3,
    arcHeight: number,
    colorHex: number
  ) {
    const mid = start.clone().add(end).multiplyScalar(0.5);
    mid.y += arcHeight;
    this.curve = new THREE.QuadraticBezierCurve3(start.clone(), mid, end.clone());

    const points = this.curve.getPoints(32);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
    const lineMat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.42,
    });
    this.line = new THREE.Line(lineGeo, lineMat);
    this.group.add(this.line);

    const pktGeo = new THREE.SphereGeometry(0.14, 12, 12);
    const pktMat = new THREE.MeshBasicMaterial({ color: colorHex });
    this.packet = new THREE.Mesh(pktGeo, pktMat);
    this.group.add(this.packet);
  }

  setColor(colorHex: number) {
    (this.line.material as THREE.LineBasicMaterial).color.setHex(colorHex);
    (this.packet.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
  }

  update(dt: number) {
    this.group.visible = this.active;
    if (!this.active) return;
    this.progress = (this.progress + dt * this.speed) % 1;
    const pos = this.curve.getPoint(this.progress);
    this.packet.position.copy(pos);
  }
}

/** Smoothly animate visibility & vertical drop-in of an assembly step group */
export function updateAssemblyGroup(
  group: THREE.Object3D,
  isUnlocked: boolean,
  targetY: number,
  dt: number
) {
  if (isUnlocked) {
    group.visible = true;
    group.position.y += (targetY - group.position.y) * Math.min(1, dt * 7);
    const s = group.scale.x + (1 - group.scale.x) * Math.min(1, dt * 8);
    group.scale.setScalar(s);
  } else {
    group.visible = false;
    group.position.y = targetY + 2.4;
    group.scale.setScalar(0.01);
  }
}
