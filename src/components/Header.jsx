import { useState, useEffect } from 'react';

function SignalBars({ connected }) {
  return (
    <div className={`signal-bars ${connected ? 'signal-active' : ''}`}>
      {[1, 2, 3, 4].map(i => (
        <div key={i} className={`signal-bar bar-${i} ${connected ? 'bar-lit' : ''}`} />
      ))}
    </div>
  );
}

function UptimeDisplay({ uptime }) {
  const s = Math.floor(uptime / 1000) % 60;
  const m = Math.floor(uptime / 60000) % 60;
  const h = Math.floor(uptime / 3600000);
  return (
    <span className="uptime">
      {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
    </span>
  );
}

export function Header({ status, telemetry }) {
  const [time, setTime] = useState('');

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString('en-GB', { hour12: false }));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const connected = status === 'connected';

  return (
    <header className="dashboard-header">
      {/* Left: branding */}
      <div className="header-brand">
        <div className="header-logo">
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
            <polygon points="14,2 26,8 26,20 14,26 2,20 2,8" fill="none" stroke="var(--accent-green)" strokeWidth="1.5" />
            <polygon points="14,7 21,11 21,19 14,23 7,19 7,11" fill="none" stroke="var(--accent-green)" strokeWidth="1" opacity="0.4" />
            <circle cx="14" cy="15" r="3" fill="var(--accent-green)" />
          </svg>
        </div>
        <div className="header-title-block">
          <span className="header-title">LHD REMOTE CONTROL</span>
          <span className="header-sub">ROBOTIC CAR COMMAND CENTER</span>
        </div>
      </div>

      {/* Center: uptime if connected */}
      <div className="header-center">
        {connected && (
          <div className="header-uptime">
            <span className="uptime-label">UPTIME</span>
            <UptimeDisplay uptime={telemetry.uptime} />
          </div>
        )}
        <div className="header-clock">{time}</div>
      </div>

      {/* Right: indicators */}
      <div className="header-indicators">
        {/* Signal */}
        <div className="indicator-chip" style={{ '--chip-color': connected ? 'var(--accent-blue)' : 'var(--text-dim)' }}>
          <SignalBars connected={connected} />
          <span className="chip-label">{connected ? 'ESP32' : 'NO SIGNAL'}</span>
        </div>

        {/* Connection badge */}
        <div className={`conn-badge ${connected ? 'badge-connected' : 'badge-offline'}`}>
          <span className={`badge-pulse ${connected ? 'pulse-green' : ''}`} />
          {status === 'connecting' ? 'CONNECTING' : connected ? 'LIVE' : 'OFFLINE'}
        </div>
      </div>
    </header>
  );
}
