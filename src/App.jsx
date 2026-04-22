import { useEffect, useRef, useState } from 'react';
import { useWebSocket } from './hooks/useWebSocket';
import { useKeyboard } from './hooks/useKeyboard';
import { Header } from './components/Header';
import { Speedometer } from './components/Speedometer';
import { RPMGauge } from './components/RPMGauge';
import { SteeringWheel } from './components/SteeringWheel';
import { ControlPad } from './components/ControlPad';
import { ConnectionPanel } from './components/ConnectionPanel';
import { VideoFeed } from './components/VideoFeed';
import { CameraControl } from './components/CameraControl';
import { BucketControl } from './components/BucketControl';
import './App.css';

function speedToRpm(speedPct) {
  return speedPct * 60; // 0–100% → 0–6000 RPM
}

export default function App() {
  const { status, telemetry, connect, disconnect, send, sendServo, sendBucket } = useWebSocket();
  const {
    activeKeys, currentCmd, speed, setSpeed,
    servoPan,    setServoPan,
    servoBucket, setServoBucket,
  } = useKeyboard();
  const [camStreamUrl, setCamStreamUrl] = useState('http://192.168.4.2/stream');
  const [flashOn, setFlashOn] = useState(false);
  const prevCmdRef = useRef(null);

  const toggleFlash = () => {
    const next = !flashOn;
    setFlashOn(next);
    try {
      const url = new URL(camStreamUrl);
      url.port     = '81';
      url.pathname = '/flash';
      url.search   = `?state=${next ? 1 : 0}`;
      fetch(url.toString()).catch(() => {});
    } catch { /* invalid camStreamUrl */ }
  };

  // Send motor command on key state change
  useEffect(() => {
    if (currentCmd !== prevCmdRef.current) {
      prevCmdRef.current = currentCmd;
      send(currentCmd, speed);
    }
  }, [currentCmd, speed, send]);

  // Resend on speed change while moving
  useEffect(() => {
    if (currentCmd !== 'STOP') send(currentCmd, speed);
  }, [speed]);

  // Send servo commands whenever pan/bucket angle changes (keyboard or slider)
  useEffect(() => { sendServo(servoPan); },    [servoPan]);
  useEffect(() => { sendBucket(servoBucket); }, [servoBucket]);

  const displaySpeed = telemetry.speedPct;
  const displayRpm   = speedToRpm(telemetry.speedPct);
  const isReversing  = currentCmd.startsWith('BACKWARD');
  const connected    = status === 'connected';

  return (
    <div className="dashboard">
      <Header status={status} telemetry={telemetry} />

      <main className="dashboard-main">

        {/* ── Dominant video feed ─────────────────────── */}
        <div className="video-section">
          <VideoFeed
            streamUrl={camStreamUrl}
            streaming={!!camStreamUrl}
            currentCmd={currentCmd}
            speedPct={displaySpeed}
          />
        </div>

        {/* ── Bottom instrument bar ───────────────────── */}
        <div className="bottom-bar">

          {/* RPM gauge (scaled) */}
          <div className="gauge-panel bottom-gauge bottom-rpm">
            <RPMGauge value={displayRpm} />
          </div>

          {/* Speedometer + gear (scaled) */}
          <div className="gauge-panel bottom-gauge bottom-speed">
            <Speedometer value={displaySpeed} />
            <div className="gear-display gear-mini">
              <div className="gear-label">GEAR</div>
              <div className="gear-value">
                {currentCmd === 'STOP' ? 'N' : isReversing ? 'R' : 'D'}
              </div>
            </div>
          </div>

          {/* Steering wheel */}
          <div className="control-panel steering-panel">
            <SteeringWheel activeKeys={activeKeys} />
          </div>

          {/* D-pad */}
          <div className="control-panel pad-panel">
            <ControlPad activeKeys={activeKeys} currentCmd={currentCmd} />
          </div>

          {/* Camera pan servo */}
          <div className="control-panel cam-control-panel">
            <CameraControl
              value={servoPan}
              onChange={setServoPan}
              onCenter={() => setServoPan(90)}
              connected={connected}
              activeKeys={activeKeys}
              flashOn={flashOn}
              onFlashToggle={toggleFlash}
            />
          </div>

          {/* Bucket tilt servo */}
          <div className="control-panel cam-control-panel">
            <BucketControl
              value={servoBucket}
              onChange={setServoBucket}
              onCenter={() => setServoBucket(90)}
              connected={connected}
              activeKeys={activeKeys}
            />
          </div>

          {/* Data strip */}
          <div className="control-panel data-strip">
            <div className="data-item">
              <span className="data-label">SPEED PWM</span>
              <div className="data-bar-wrap">
                <div className="data-bar" style={{ width: `${(speed / 255) * 100}%` }} />
              </div>
              <span className="data-value">{speed}</span>
            </div>
            <div className="data-item">
              <span className="data-label">MOTOR OUTPUT</span>
              <div className="data-bar-wrap">
                <div className="data-bar bar-blue" style={{ width: `${telemetry.speedPct}%` }} />
              </div>
              <span className="data-value">{telemetry.speedPct}%</span>
            </div>
            <div className="data-item">
              <span className="data-label">CAR LINK</span>
              <span className={`data-value ${connected ? 'val-green' : 'val-dim'}`}>
                {status.toUpperCase()}
              </span>
            </div>
            <div className="data-item">
              <span className="data-label">CAM FEED</span>
              <span className={`data-value ${camStreamUrl ? 'val-green' : 'val-dim'}`}>
                {camStreamUrl ? 'ACTIVE' : 'OFFLINE'}
              </span>
            </div>
            <div className="data-item">
              <span className="data-label">BUZZER</span>
              <span className={`data-value ${isReversing ? 'val-amber' : 'val-dim'}`}>
                {isReversing ? 'BEEPING' : '—'}
              </span>
            </div>
          </div>

        </div>
      </main>

      <footer className="dashboard-footer">
        <ConnectionPanel
          status={status}
          onConnect={connect}
          onDisconnect={disconnect}
          speed={speed}
          onSpeedChange={setSpeed}
          onCamUrlChange={setCamStreamUrl}
        />
      </footer>
    </div>
  );
}
