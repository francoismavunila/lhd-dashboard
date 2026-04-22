import { useState } from 'react';

const STATUS_CONFIG = {
  connected:    { label: '● LIVE',        cls: 'status-connected' },
  connecting:   { label: '◌ CONNECTING…', cls: 'status-connecting' },
  error:        { label: '✕ ERROR',       cls: 'status-error' },
  disconnected: { label: '○ OFFLINE',     cls: 'status-disconnected' },
};

export function ConnectionPanel({
  status, onConnect, onDisconnect,
  speed, onSpeedChange,
  onCamUrlChange,
}) {
  const [ip, setIp]         = useState('192.168.4.1');
  const [port, setPort]     = useState('81');
  const [camIp, setCamIp]   = useState('192.168.4.2');
  const [camPort, setCamPort] = useState('80');

  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.disconnected;

  const applyCamera = () => {
    onCamUrlChange(`http://${camIp}:${camPort}/stream`);
  };

  const clearCamera = () => onCamUrlChange('');

  return (
    <div className="conn-panel">

      {/* ── CAR section ──────────────────────────────── */}
      <div className="conn-section">
        <div className="conn-section-title">
          <span className="section-icon">🚗</span> CAR
        </div>
        <div className={`conn-status-badge ${cfg.cls}`}>{cfg.label}</div>
        <div className="conn-address">
          {status === 'connected' ? `ws://${ip}:${port}/ws` : 'Not connected'}
        </div>

        <div className="conn-inputs">
          <label className="conn-input-group">
            <span>IP ADDRESS</span>
            <input
              type="text" value={ip}
              onChange={e => setIp(e.target.value)}
              placeholder="192.168.4.1"
              disabled={status === 'connected' || status === 'connecting'}
            />
          </label>
          <label className="conn-input-group conn-input-short">
            <span>PORT</span>
            <input
              type="text" value={port}
              onChange={e => setPort(e.target.value)}
              placeholder="81"
              disabled={status === 'connected' || status === 'connecting'}
            />
          </label>
        </div>

        <div className="conn-buttons">
          {status !== 'connected' ? (
            <button
              className="btn-connect"
              onClick={() => onConnect(ip, port)}
              disabled={status === 'connecting'}
            >
              {status === 'connecting' ? 'CONNECTING…' : 'CONNECT'}
            </button>
          ) : (
            <button className="btn-disconnect" onClick={onDisconnect}>
              DISCONNECT
            </button>
          )}
        </div>
      </div>

      {/* ── SPEED section ────────────────────────────── */}
      <div className="conn-section conn-section-speed">
        <div className="conn-section-title">
          <span className="section-icon">⚡</span> SPEED
        </div>
        <div className="conn-speed-header">
          <span className="conn-speed-value">{speed}</span>
          <span className="conn-speed-sub">/255</span>
        </div>
        <input
          type="range" min="60" max="255" value={speed}
          onChange={e => onSpeedChange(Number(e.target.value))}
          className="speed-slider"
        />
      </div>

      {/* ── CAM section ──────────────────────────────── */}
      <div className="conn-section">
        <div className="conn-section-title">
          <span className="section-icon">📷</span> CAMERA
        </div>
        <div className="conn-inputs">
          <label className="conn-input-group">
            <span>CAM IP</span>
            <input
              type="text" value={camIp}
              onChange={e => setCamIp(e.target.value)}
              placeholder="192.168.4.2"
            />
          </label>
          <label className="conn-input-group conn-input-short">
            <span>PORT</span>
            <input
              type="text" value={camPort}
              onChange={e => setCamPort(e.target.value)}
              placeholder="80"
            />
          </label>
        </div>
        <div className="conn-buttons">
          <button className="btn-connect" onClick={applyCamera}>
            START FEED
          </button>
          <button className="btn-disconnect" onClick={clearCamera}>
            STOP
          </button>
        </div>
      </div>

    </div>
  );
}
