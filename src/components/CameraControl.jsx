export function CameraControl({ value = 90, onChange, onCenter, connected, activeKeys, flashOn, onFlashToggle }) {
  const dotLeft = (value / 180) * 100;
  const leftActive  = activeKeys?.has('q');
  const rightActive = activeKeys?.has('e');

  return (
    <div className="cam-ctrl">
      <div className="cam-ctrl-header">
        <span className="cam-ctrl-title">CAM PAN</span>
        <span className={`cam-ws-dot ${connected ? 'dot-live' : 'dot-off'}`} />
      </div>

      {/* 1-D pan indicator */}
      <div className="cam-arena cam-arena-1d">
        <div className="cam-crosshair-v" />
        <span className={`cam-corner c-tl ${leftActive  ? 'corner-active' : ''}`}>◀</span>
        <span className={`cam-corner c-tr ${rightActive ? 'corner-active' : ''}`}>▶</span>
        <div className="cam-dot" style={{ left: `${dotLeft}%`, top: '50%' }} />
      </div>

      <div className="cam-sliders">
        <div className="cam-slider-row">
          <span className={`cam-sl-lbl ${leftActive ? 'lbl-active' : ''}`}>Q</span>
          <input
            type="range" min="0" max="180" value={value}
            className="cam-slider"
            onChange={e => onChange?.(Number(e.target.value))}
          />
          <span className={`cam-sl-lbl ${rightActive ? 'lbl-active' : ''}`}>E</span>
          <span className="cam-sl-val">{value}°</span>
        </div>
      </div>

      <div className="cam-btn-row">
        <button className="cam-center-btn" onClick={onCenter}>⊕ CENTER</button>
        <button
          className={`cam-flash-btn ${flashOn ? 'flash-on' : ''}`}
          onClick={onFlashToggle}
        >
          {flashOn ? '◉ FLASH ON' : '◎ FLASH'}
        </button>
      </div>
    </div>
  );
}
