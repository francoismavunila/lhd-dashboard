const CMD_LABELS = {
  FORWARD: 'FORWARD',
  BACKWARD: 'REVERSE',
  LEFT: 'TURN LEFT',
  RIGHT: 'TURN RIGHT',
  FORWARD_LEFT: 'FWD-LEFT',
  FORWARD_RIGHT: 'FWD-RIGHT',
  BACKWARD_LEFT: 'REV-LEFT',
  BACKWARD_RIGHT: 'REV-RIGHT',
  STOP: 'STOPPED',
};

function ArrowKey({ label, icon, active, className = '' }) {
  return (
    <div className={`arrow-key ${active ? 'active' : ''} ${className}`}>
      <span className="arrow-icon">{icon}</span>
      <span className="arrow-label">{label}</span>
    </div>
  );
}

export function ControlPad({ activeKeys, currentCmd }) {
  const up = activeKeys.has('ArrowUp');
  const down = activeKeys.has('ArrowDown');
  const left = activeKeys.has('ArrowLeft');
  const right = activeKeys.has('ArrowRight');
  const stop = activeKeys.has(' ');

  return (
    <div className="control-pad-container">
      <div className="control-pad-label">CONTROL INPUT</div>

      <div className="control-grid">
        <div /> {/* spacer */}
        <ArrowKey label="↑" icon="▲" active={up} className="key-up" />
        <div /> {/* spacer */}

        <ArrowKey label="←" icon="◀" active={left} className="key-left" />
        <div className={`key-stop ${stop || currentCmd === 'STOP' ? 'active' : ''}`}>
          <span>■</span>
        </div>
        <ArrowKey label="→" icon="▶" active={right} className="key-right" />

        <div /> {/* spacer */}
        <ArrowKey label="↓" icon="▼" active={down} className="key-down" />
        <div /> {/* spacer */}
      </div>

      <div className={`cmd-display ${currentCmd !== 'STOP' ? 'cmd-active' : ''}`}>
        <span className="cmd-dot" />
        <span className="cmd-text">{CMD_LABELS[currentCmd] || currentCmd}</span>
      </div>

      <div className="key-hints">
        <span>ARROWS: drive</span>
        <span>SPACE: stop</span>
      </div>
    </div>
  );
}
