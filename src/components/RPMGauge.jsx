import { useEffect, useRef } from 'react';

const W = 280;
const H = 280;
const CX = W / 2;
const CY = H / 2 + 14;
const R = 108;
const START_ANGLE = Math.PI * 0.75;
const END_ANGLE = Math.PI * 2.25;
const MAX_RPM = 8000;

function toAngle(value) {
  return START_ANGLE + (value / MAX_RPM) * (END_ANGLE - START_ANGLE);
}

function drawRPM(ctx, animatedValue) {
  ctx.clearRect(0, 0, W, H);

  // Bezel
  const bezel = ctx.createRadialGradient(CX, CY, R - 8, CX, CY, R + 14);
  bezel.addColorStop(0, '#1e2330');
  bezel.addColorStop(1, '#0e1016');
  ctx.beginPath();
  ctx.arc(CX, CY, R + 14, 0, Math.PI * 2);
  ctx.fillStyle = bezel;
  ctx.fill();

  // Face
  const face = ctx.createRadialGradient(CX, CY - 20, 8, CX, CY, R - 4);
  face.addColorStop(0, '#12151e');
  face.addColorStop(1, '#080a0f');
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.fillStyle = face;
  ctx.fill();

  // Track
  ctx.beginPath();
  ctx.arc(CX, CY, R - 12, START_ANGLE, END_ANGLE);
  ctx.strokeStyle = '#1a1e2a';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Active arc
  const zones = [
    { from: 0, to: 4000, color: '#00d4ff' },
    { from: 4000, to: 6000, color: '#ffaa00' },
    { from: 6000, to: 8000, color: '#ff3355' },
  ];
  for (const zone of zones) {
    const filled = Math.min(animatedValue, zone.to) - zone.from;
    if (filled <= 0) continue;
    ctx.beginPath();
    ctx.arc(CX, CY, R - 12, toAngle(zone.from), toAngle(Math.min(animatedValue, zone.to)));
    ctx.strokeStyle = zone.color;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Red-line marker at 6500
  const redAngle = toAngle(6500);
  ctx.beginPath();
  ctx.moveTo(CX + Math.cos(redAngle) * (R - 20), CY + Math.sin(redAngle) * (R - 20));
  ctx.lineTo(CX + Math.cos(redAngle) * (R - 4), CY + Math.sin(redAngle) * (R - 4));
  ctx.strokeStyle = '#ff3355';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Ticks
  for (let v = 0; v <= MAX_RPM; v += 1000) {
    const angle = toAngle(v);
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(angle) * (R - 22), CY + Math.sin(angle) * (R - 22));
    ctx.lineTo(CX + Math.cos(angle) * (R - 14), CY + Math.sin(angle) * (R - 14));
    ctx.strokeStyle = v >= 6500 ? '#ff335599' : '#4a5068';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();

    if (v % 2000 === 0) {
      ctx.save();
      ctx.translate(CX + Math.cos(angle) * (R - 32), CY + Math.sin(angle) * (R - 32));
      ctx.font = "500 9px 'JetBrains Mono', monospace";
      ctx.fillStyle = v >= 6500 ? '#ff335599' : '#7a8299';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(v / 1000, 0, 0);
      ctx.restore();
    }
  }

  // Needle
  const needleAngle = toAngle(animatedValue);
  const nx = CX + Math.cos(needleAngle) * (R - 16);
  const ny = CY + Math.sin(needleAngle) * (R - 16);
  const needleColor = animatedValue >= 6500 ? '#ff3355' : animatedValue >= 4000 ? '#ffaa00' : '#00d4ff';

  ctx.save();
  ctx.shadowColor = needleColor;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(CX + Math.cos(needleAngle + Math.PI / 2) * 4, CY + Math.sin(needleAngle + Math.PI / 2) * 4);
  ctx.lineTo(nx, ny);
  ctx.lineTo(CX + Math.cos(needleAngle - Math.PI / 2) * 4, CY + Math.sin(needleAngle - Math.PI / 2) * 4);
  ctx.closePath();
  ctx.fillStyle = needleColor;
  ctx.fill();
  ctx.restore();

  // Cap
  ctx.beginPath();
  ctx.arc(CX, CY, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#0e1016';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(CX, CY, 4, 0, Math.PI * 2);
  ctx.fillStyle = needleColor;
  ctx.shadowColor = needleColor;
  ctx.shadowBlur = 8;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Readout
  ctx.font = "700 28px 'JetBrains Mono', monospace";
  ctx.fillStyle = '#e8eaf0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(Math.round(animatedValue / 100) * 100, CX, CY + 38);

  ctx.font = "600 10px 'Rajdhani', sans-serif";
  ctx.fillStyle = '#4a5068';
  ctx.fillText('RPM', CX, CY + 54);

  ctx.font = "700 13px 'Rajdhani', sans-serif";
  ctx.fillStyle = '#4a5068';
  ctx.fillText('ENGINE RPM', CX, CY - R + 20);
}

export function RPMGauge({ value = 0 }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const animatedValue = useRef(0);
  const targetRef = useRef(value);

  useEffect(() => { targetRef.current = value; }, [value]);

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
      animatedValue.current += (targetRef.current - animatedValue.current) * 0.09;
      drawRPM(ctx, animatedValue.current);
      animRef.current = requestAnimationFrame(animate);
    };
    animate();

    return () => cancelAnimationFrame(animRef.current);
  }, []);

  return (
    <div className="gauge-wrapper">
      <canvas ref={canvasRef} />
    </div>
  );
}
