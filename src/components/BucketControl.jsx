export function BucketControl({ value = 90, onChange, onCenter, connected, activeKeys }) {
  const dotTop  = (1 - value / 180) * 100;
  const upActive   = activeKeys?.has('r');
  const downActive = activeKeys?.has('f');

  return (
    <div className="cam-ctrl">
      <div className="cam-ctrl-header">
        <span className="cam-ctrl-title">BUCKET</span>
        <span className={`cam-ws-dot ${connected ? 'dot-live' : 'dot-off'}`} />
      </div>

      {/* 1-D tilt indicator */}
      <div className="cam-arena bucket-arena">
        <div className="cam-crosshair-h" />
        <span className={`cam-corner c-tl ${upActive   ? 'corner-active' : ''}`}>▲</span>
        <span className={`cam-corner c-bl ${downActive ? 'corner-active' : ''}`}>▼</span>
        <div className="cam-dot" style={{ left: '50%', top: `${dotTop}%` }} />
      </div>

      <div className="cam-sliders">
        <div className="cam-slider-row">
          <span className={`cam-sl-lbl ${upActive ? 'lbl-active' : ''}`}>R</span>
          <input
            type="range" min="0" max="180" value={value}
            className="cam-slider"
            onChange={e => onChange?.(Number(e.target.value))}
          />
          <span className={`cam-sl-lbl ${downActive ? 'lbl-active' : ''}`}>F</span>
          <span className="cam-sl-val">{value}°</span>
        </div>
      </div>

      <button className="cam-center-btn" onClick={onCenter}>⊕ CENTER</button>
    </div>
  );
}
