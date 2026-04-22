import { useEffect, useRef } from 'react';

const W = 200;
const H = 200;
const CX = W / 2;
const CY = H / 2 + 10;
const R = 72;
const START_ANGLE = Math.PI * 0.8;
const END_ANGLE = Math.PI * 2.2;

export function BatteryGauge({ voltage = 0 }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const animPct = useRef(0);

  // 7.4V (2s lipo) ≈ 100%, 6.0V ≈ 0%
  const MAX_V = 8.4;
  const MIN_V = 6.0;
  const pct = Math.max(0, Math.min(100, ((voltage - MIN_V) / (MAX_V - MIN_V)) * 100));

  const targetPct = useRef(pct);
  useEffect(() => { targetPct.current = pct; }, [pct]);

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

    const draw = (p) => {
      ctx.clearRect(0, 0, W, H);

      // Bezel
      ctx.beginPath();
      ctx.arc(CX, CY, R + 10, 0, Math.PI * 2);
      ctx.fillStyle = '#0e1016';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      ctx.fillStyle = '#080a0f';
      ctx.fill();

      // Track
      ctx.beginPath();
      ctx.arc(CX, CY, R - 10, START_ANGLE, END_ANGLE);
      ctx.strokeStyle = '#1a1e2a';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Active arc
      const color = p > 60 ? '#00ff88' : p > 30 ? '#ffaa00' : '#ff3355';
      const endA = START_ANGLE + (p / 100) * (END_ANGLE - START_ANGLE);
      if (p > 0) {
        ctx.beginPath();
        ctx.arc(CX, CY, R - 10, START_ANGLE, endA);
        ctx.strokeStyle = color;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.shadowColor = color;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Battery icon in centre
      ctx.font = "24px 'JetBrains Mono', monospace";
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', CX, CY - 18);

      // Voltage text
      ctx.font = "700 18px 'JetBrains Mono', monospace";
      ctx.fillStyle = '#e8eaf0';
      ctx.fillText(voltage > 0 ? voltage.toFixed(1) + 'V' : '--.-V', CX, CY + 6);

      // Pct text
      ctx.font = "600 11px 'Rajdhani', sans-serif";
      ctx.fillStyle = color;
      ctx.fillText(Math.round(p) + '%', CX, CY + 22);

      ctx.font = "600 10px 'Rajdhani', sans-serif";
      ctx.fillStyle = '#4a5068';
      ctx.fillText('BATTERY', CX, CY - R + 16);
    };

    const animate = () => {
      animPct.current += (targetPct.current - animPct.current) * 0.08;
      draw(animPct.current);
      animRef.current = requestAnimationFrame(animate);
    };
    animate();
    return () => cancelAnimationFrame(animRef.current);
  }, [voltage]);

  return (
    <div className="gauge-wrapper">
      <canvas ref={canvasRef} />
    </div>
  );
}
