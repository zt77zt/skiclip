/**
 * Skifahrer-Symbol für Karte und Profil (schlicht, als Vektor gezeichnet).
 * Draufsicht: dreht mit der Fahrtrichtung. Seitenansicht: schaut nach links oder rechts.
 */
export type SkierView = 'top' | 'side';

const JACKET = '#e8432e';
const SKI = '#ffffff';
const OUTLINE = '#0b1f33';

/** Draufsicht, Spitze der Ski in Richtung angle (Bogenmaß, 0 = nach rechts). */
export function drawSkierTop(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, scale = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  // zwei Ski, vorne leicht aufgebogen
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 9;
  for (const dy of [-8, 8]) {
    ctx.beginPath();
    ctx.moveTo(-26, dy);
    ctx.lineTo(28, dy);
    ctx.stroke();
  }
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = SKI;
  ctx.lineWidth = 5;
  for (const dy of [-8, 8]) {
    ctx.beginPath();
    ctx.moveTo(-24, dy);
    ctx.lineTo(26, dy);
    ctx.stroke();
  }
  // Stöcke schräg nach hinten
  ctx.strokeStyle = '#d9e6ef';
  ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(2, s * 13);
    ctx.lineTo(-22, s * 22);
    ctx.stroke();
  }
  // Körper (Schultern) und Helm
  ctx.fillStyle = JACKET;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(3, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Seitenansicht in Hocke, dir = 1 fährt nach rechts, -1 nach links; (x, y) = Ski unter den Füßen. */
export function drawSkierSide(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1, scale = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Ski
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.lineTo(26, 0);
  ctx.quadraticCurveTo(34, 0, 36, -7);
  ctx.stroke();
  // Beine
  ctx.strokeStyle = '#1c3d5a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-2, -4);
  ctx.lineTo(8, -20);
  ctx.lineTo(-6, -32);
  ctx.stroke();
  // Oberkörper nach vorn gebeugt
  ctx.strokeStyle = JACKET;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(-6, -32);
  ctx.lineTo(8, -48);
  ctx.stroke();
  // Stock
  ctx.strokeStyle = '#d9e6ef';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(10, -40);
  ctx.lineTo(-18, -2);
  ctx.stroke();
  // Helm
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(13, -56, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
