export function drawSoftGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  innerColor: string,
  outerColor = 'rgba(0,0,0,0)'
): void {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(1, outerColor);
  ctx.save();
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawGlowingArc(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  liftPx: number,
  color: string,
  elapsed: number,
  speed = 0.55,
  packetCount = 2,
  lineAlpha = 0.55
): void {
  const cx = (x1 + x2) * 0.5;
  const cy = (y1 + y2) * 0.5 - liftPx;

  ctx.save();
  // Outer soft glow curve
  ctx.strokeStyle = color;
  ctx.globalAlpha = lineAlpha * 0.35;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();

  // Crisp inner beam
  ctx.globalAlpha = lineAlpha;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([7, 6]);
  ctx.lineDashOffset = -elapsed * 42 * speed;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Traveling glowing data packets along Bezier
  for (let i = 0; i < packetCount; i++) {
    const t = (elapsed * speed + i / packetCount) % 1;
    const inv = 1 - t;
    const px = inv * inv * x1 + 2 * inv * t * cx + t * t * x2;
    const py = inv * inv * y1 + 2 * inv * t * cy + t * t * y2;

    ctx.globalAlpha = 0.9;
    drawSoftGlow(ctx, px, py, 16, color);

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawReticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  elapsed: number
): void {
  const pulse = 1 + Math.sin(elapsed * 4.5) * 0.08;
  const r1 = 26 * pulse;
  const r2 = 38 * pulse;

  ctx.save();
  ctx.translate(x, y);

  // Ambient spotlight halo
  drawSoftGlow(ctx, 0, 0, 62, color + '33');

  // Rotating dashed outer engineering ring
  ctx.rotate(elapsed * 0.65);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.85;
  ctx.setLineDash([12, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, r2, 0, Math.PI * 2);
  ctx.stroke();

  // Counter-rotating inner ring
  ctx.rotate(-elapsed * 1.45);
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  ctx.arc(0, 0, r1, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair ticks
  ctx.setLineDash([]);
  ctx.rotate(elapsed * 0.8);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(r1 + 4, 0);
    ctx.lineTo(r2 + 8, 0);
    ctx.stroke();
  }

  ctx.restore();
}
