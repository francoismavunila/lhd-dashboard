import { useRef, useEffect, useState } from 'react';

function NoSignal() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf;

    const resize = () => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      // Guard: only update if size actually changed to avoid ResizeObserver loops
      if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) {
        canvas.width  = w;
        canvas.height = h;
      }
    };

    const draw = () => {
      const { width: w, height: h } = canvas;
      if (w > 0 && h > 0) {
        const imageData = ctx.createImageData(w, h);
        const data = imageData.data;
        for (let i = 0; i < data.length; i += 4) {
          const v = Math.random() > 0.985 ? 180 : Math.floor(Math.random() * 18);
          data[i] = data[i + 1] = data[i + 2] = v;
          data[i + 3] = 255;
        }
        ctx.putImageData(imageData, 0, 0);
        ctx.fillStyle = 'rgba(7,8,11,0.82)';
        ctx.fillRect(0, 0, w, h);
      }
      raf = requestAnimationFrame(draw);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    draw();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return (
    <div className="no-signal">
      <canvas ref={canvasRef} className="noise-canvas" />
      <div className="no-signal-overlay">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
          <rect x="6" y="10" width="36" height="26" rx="3" stroke="#4a5068" strokeWidth="2" />
          <path d="M2 38 L14 26" stroke="#4a5068" strokeWidth="2" strokeLinecap="round" />
          <path d="M46 38 L34 26" stroke="#4a5068" strokeWidth="2" strokeLinecap="round" />
          <line x1="24" y1="36" x2="24" y2="42" stroke="#4a5068" strokeWidth="2" />
          <line x1="18" y1="42" x2="30" y2="42" stroke="#4a5068" strokeWidth="2" />
          <line x1="16" y1="20" x2="32" y2="28" stroke="#2a3040" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="16" y1="24" x2="32" y2="24" stroke="#2a3040" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="16" y1="28" x2="32" y2="20" stroke="#2a3040" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span className="no-signal-text">NO SIGNAL</span>
        <span className="no-signal-sub">Configure camera IP below</span>
      </div>
    </div>
  );
}

// Corner bracket decorations (FPV-style)
function CornerBrackets() {
  const s = 20; // bracket size
  const t = 2;  // thickness
  const g = 8;  // gap from edge
  return (
    <svg className="corner-brackets" viewBox="0 0 100 100" preserveAspectRatio="none">
      {/* Top-left */}
      <rect x={g} y={g} width={s} height={t} fill="#00ff88" opacity="0.7" />
      <rect x={g} y={g} width={t} height={s} fill="#00ff88" opacity="0.7" />
      {/* Top-right */}
      <rect x={100 - g - s} y={g} width={s} height={t} fill="#00ff88" opacity="0.7" />
      <rect x={100 - g - t} y={g} width={t} height={s} fill="#00ff88" opacity="0.7" />
      {/* Bottom-left */}
      <rect x={g} y={100 - g - t} width={s} height={t} fill="#00ff88" opacity="0.7" />
      <rect x={g} y={100 - g - s} width={t} height={s} fill="#00ff88" opacity="0.7" />
      {/* Bottom-right */}
      <rect x={100 - g - s} y={100 - g - t} width={s} height={t} fill="#00ff88" opacity="0.7" />
      <rect x={100 - g - t} y={100 - g - s} width={t} height={s} fill="#00ff88" opacity="0.7" />
      {/* Center crosshair */}
      <rect x={49} y={44} width={2} height={12} fill="#00ff88" opacity="0.25" />
      <rect x={44} y={49} width={12} height={2} fill="#00ff88" opacity="0.25" />
    </svg>
  );
}

export function VideoFeed({ streamUrl, streaming, currentCmd, speedPct }) {
  const showFeed = !!streamUrl;
  const [loaded, setLoaded] = useState(false);

  // Reset loaded state when URL changes
  useEffect(() => { setLoaded(false); }, [streamUrl]);

  const cmdColor =
    currentCmd === 'STOP' ? '#4a5068' :
    currentCmd.startsWith('BACKWARD') ? '#ffaa00' : '#00ff88';

  return (
    <div className="video-feed-wrapper">
      {/* Main feed or placeholder */}
      {!showFeed ? (
        <NoSignal />
      ) : (
        <div className="video-img-wrap">
          <img
            key={streamUrl}
            src={streamUrl}
            alt="ESP32-CAM live feed"
            className={`video-img ${loaded ? 'img-visible' : 'img-hidden'}`}
            onLoad={() => setLoaded(true)}
          />
        </div>
      )}

      {/* Corner brackets always visible */}
      <CornerBrackets />

      {/* HUD overlay — top bar */}
      <div className="video-hud video-hud-top">
        <div className="hud-left">
          {streaming ? (
            <span className="rec-badge"><span className="rec-dot" />REC</span>
          ) : (
            <span className="hud-offline">● OFFLINE</span>
          )}
        </div>
        <div className="hud-center">
          <span className="hud-label">ESP32-CAM LIVE</span>
        </div>
        <div className="hud-right">
          <span className="hud-label">MJPEG</span>
        </div>
      </div>

      {/* HUD overlay — bottom bar */}
      <div className="video-hud video-hud-bottom">
        <div className="hud-left">
          <span className="hud-speed">{speedPct}<span className="hud-unit"> KM/H</span></span>
        </div>
        <div className="hud-center">
          <span className="hud-cmd" style={{ color: cmdColor }}>
            {currentCmd}
          </span>
        </div>
        <div className="hud-right">
          <span className="hud-label">{streamUrl || '—'}</span>
        </div>
      </div>
    </div>
  );
}
