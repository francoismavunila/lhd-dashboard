export function SteeringWheel({ activeKeys }) {
  const left = activeKeys.has('ArrowLeft');
  const right = activeKeys.has('ArrowRight');
  const rotation = left ? -35 : right ? 35 : 0;

  return (
    <div className="steering-container">
      <div className="steering-label">STEERING</div>
      <div
        className="steering-wheel-wrap"
        style={{ transform: `rotate(${rotation}deg)`, transition: 'transform 0.12s ease-out' }}
      >
        <svg viewBox="0 0 200 200" width="180" height="180" xmlns="http://www.w3.org/2000/svg">
          {/* Outer rim */}
          <circle
            cx="100" cy="100" r="88"
            fill="none"
            stroke="url(#rimGrad)"
            strokeWidth="12"
          />
          {/* Inner hub */}
          <circle
            cx="100" cy="100" r="22"
            fill="url(#hubGrad)"
            stroke="#2a3040"
            strokeWidth="2"
          />
          {/* Spokes */}
          <line x1="100" y1="78" x2="100" y2="25" stroke="url(#spokeGrad)" strokeWidth="10" strokeLinecap="round" />
          <line x1="100" y1="122" x2="72" y2="173" stroke="url(#spokeGrad)" strokeWidth="10" strokeLinecap="round" />
          <line x1="100" y1="122" x2="128" y2="173" stroke="url(#spokeGrad)" strokeWidth="10" strokeLinecap="round" />
          {/* Grip texture dots */}
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(deg => {
            const rad = (deg * Math.PI) / 180;
            const x = 100 + Math.cos(rad) * 88;
            const y = 100 + Math.sin(rad) * 88;
            return <circle key={deg} cx={x} cy={y} r="2.5" fill="#2a3040" />;
          })}
          {/* Center logo */}
          <text x="100" y="105" textAnchor="middle" dominantBaseline="middle"
            fontSize="9" fontFamily="'Rajdhani', sans-serif" fontWeight="700"
            fill="#7a8299" letterSpacing="1">LHD</text>

          <defs>
            <linearGradient id="rimGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3a4050" />
              <stop offset="50%" stopColor="#5a6070" />
              <stop offset="100%" stopColor="#2a3040" />
            </linearGradient>
            <linearGradient id="hubGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2a3040" />
              <stop offset="100%" stopColor="#141720" />
            </linearGradient>
            <linearGradient id="spokeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3a4050" />
              <stop offset="100%" stopColor="#1e2330" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      <div className="steering-angle">
        {left ? '◀ LEFT' : right ? 'RIGHT ▶' : '— CENTER —'}
      </div>
    </div>
  );
}
