import { useEffect, useRef } from 'react';

const W = 380;
const H = 380;
const CX = W / 2;
const CY = H / 2 + 20;
const R = 150;
const START_ANGLE = Math.PI * 0.75;   // 135°
const END_ANGLE = Math.PI * 2.25;     // 405° (270° sweep)
const MAX_SPEED = 100;

function toAngle(value) {
  return START_ANGLE + (value / MAX_SPEED) * (END_ANGLE - START_ANGLE);
}

function drawGauge(ctx, animatedValue) {
  ctx.clearRect(0, 0, W, H);

  // Outer bezel gradient
  const bezelGrad = ctx.createRadialGradient(CX, CY, R - 10, CX, CY, R + 18);
  bezelGrad.addColorStop(0, '#1e2330');
  bezelGrad.addColorStop(0.5, '#2a3040');
  bezelGrad.addColorStop(1, '#0e1016');
  ctx.beginPath();
  ctx.arc(CX, CY, R + 18, 0, Math.PI * 2);
  ctx.fillStyle = bezelGrad;
  ctx.fill();

  // Face
  const faceGrad = ctx.createRadialGradient(CX, CY - 30, 10, CX, CY, R - 5);
  faceGrad.addColorStop(0, '#12151e');
  faceGrad.addColorStop(1, '#080a0f');
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Track arc
  ctx.beginPath();
  ctx.arc(CX, CY, R - 14, START_ANGLE, END_ANGLE);
  ctx.strokeStyle = '#1a1e2a';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Color zones: green → amber → red
  const zones = [
    { from: 0, to: 40, color: '#00ff88' },
    { from: 40, to: 70, color: '#ffaa00' },
    { from: 70, to: 100, color: '#ff3355' },
  ];

  for (const zone of zones) {
    const filled = Math.min(animatedValue, zone.to) - zone.from;
    if (filled <= 0) continue;
    const startA = toAngle(zone.from);
    const endA = toAngle(Math.min(animatedValue, zone.to));
    const grad = ctx.createLinearGradient(
      CX + Math.cos(startA) * R,
      CY + Math.sin(startA) * R,
      CX + Math.cos(endA) * R,
      CY + Math.sin(endA) * R
    );
    grad.addColorStop(0, zone.color + 'cc');
    grad.addColorStop(1, zone.color);
    ctx.beginPath();
    ctx.arc(CX, CY, R - 14, startA, endA);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Tick marks
  for (let v = 0; v <= MAX_SPEED; v += 10) {
    const angle = toAngle(v);
    const isMajor = v % 20 === 0;
    const inner = R - (isMajor ? 30 : 24);
    const outer = R - 20;
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(angle) * inner, CY + Math.sin(angle) * inner);
    ctx.lineTo(CX + Math.cos(angle) * outer, CY + Math.sin(angle) * outer);
    ctx.strokeStyle = isMajor ? '#e8eaf0cc' : '#4a5068';
    ctx.lineWidth = isMajor ? 2.5 : 1.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Labels for major ticks
    if (isMajor) {
      ctx.save();
      ctx.translate(CX + Math.cos(angle) * (R - 42), CY + Math.sin(angle) * (R - 42));
      ctx.font = "500 11px 'JetBrains Mono', monospace";
      ctx.fillStyle = '#7a8299';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(v, 0, 0);
      ctx.restore();
    }
  }

  // Needle shadow / glow
  const needleAngle = toAngle(animatedValue);
  const nx = CX + Math.cos(needleAngle) * (R - 22);
  const ny = CY + Math.sin(needleAngle) * (R - 22);

  ctx.save();
  ctx.shadowColor = '#00ff88';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(CX + Math.cos(needleAngle + Math.PI / 2) * 5, CY + Math.sin(needleAngle + Math.PI / 2) * 5);
  ctx.lineTo(nx, ny);
  ctx.lineTo(CX + Math.cos(needleAngle - Math.PI / 2) * 5, CY + Math.sin(needleAngle - Math.PI / 2) * 5);
  ctx.closePath();
  const needleColor = animatedValue > 70 ? '#ff3355' : animatedValue > 40 ? '#ffaa00' : '#00ff88';
  ctx.fillStyle = needleColor;
  ctx.fill();
  ctx.restore();

  // Center cap
  const capGrad = ctx.createRadialGradient(CX - 3, CY - 3, 1, CX, CY, 14);
  capGrad.addColorStop(0, '#3a4050');
  capGrad.addColorStop(1, '#0e1016');
  ctx.beginPath();
  ctx.arc(CX, CY, 13, 0, Math.PI * 2);
  ctx.fillStyle = capGrad;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(CX, CY, 5, 0, Math.PI * 2);
  ctx.fillStyle = needleColor;
  ctx.shadowColor = needleColor;
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Digital readout
  const displayValue = Math.round(animatedValue);
  ctx.font = "700 42px 'JetBrains Mono', monospace";
  ctx.fillStyle = '#e8eaf0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayValue, CX, CY + 52);

  ctx.font = "600 13px 'Rajdhani', sans-serif";
  ctx.fillStyle = '#4a5068';
  ctx.letterSpacing = '3px';
  ctx.fillText('KM/H', CX, CY + 74);

  // Label
  ctx.font = "700 16px 'Rajdhani', sans-serif";
  ctx.fillStyle = '#4a5068';
  ctx.fillText('SPEED', CX, CY - R + 28);
}

export function Speedometer({ value = 0 }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const animatedValue = useRef(0);
  const targetRef = useRef(value);

  useEffect(() => {
    targetRef.current = value;
  }, [value]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.scale(dpr, dpr);

    const animate = () => {
      const diff = targetRef.current - animatedValue.current;
      animatedValue.current += diff * 0.08;
      if (Math.abs(diff) < 0.05) animatedValue.current = targetRef.current;
      drawGauge(ctx, animatedValue.current);
      animRef.current = requestAnimationFrame(animate);
    };
    animate();

    return () => cancelAnimationFrame(animRef.current);
  }, []);

  return (
    <div className="gauge-wrapper speedometer">
      <canvas ref={canvasRef} />
    </div>
  );
}
