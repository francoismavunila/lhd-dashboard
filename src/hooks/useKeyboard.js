import { useState, useEffect, useRef, useCallback } from 'react';

const MOTOR_KEYS  = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']);
const SERVO_KEYS  = new Set(['q', 'e', 'r', 'f']);
const SERVO_STEP  = 3;   // degrees per tick
const SERVO_TICK  = 50;  // ms between steps while key held

function deriveCommand(keys) {
  const up    = keys.has('ArrowUp');
  const down  = keys.has('ArrowDown');
  const left  = keys.has('ArrowLeft');
  const right = keys.has('ArrowRight');
  const stop  = keys.has(' ');

  if (stop) return 'STOP';
  if (up && left)   return 'FORWARD_LEFT';
  if (up && right)  return 'FORWARD_RIGHT';
  if (down && left) return 'BACKWARD_LEFT';
  if (down && right)return 'BACKWARD_RIGHT';
  if (up)    return 'FORWARD';
  if (down)  return 'BACKWARD';
  if (left)  return 'LEFT';
  if (right) return 'RIGHT';
  return 'STOP';
}

export function useKeyboard() {
  const [activeKeys,   setActiveKeys]   = useState(new Set());
  const [currentCmd,   setCurrentCmd]   = useState('STOP');
  const [speed,        setSpeed]        = useState(200);
  const [servoPan,     setServoPan]     = useState(90);
  const [servoBucket,  setServoBucket]  = useState(90);

  // ref so the interval closure always sees the current held servo keys
  const servoHeldRef = useRef(new Set());

  useEffect(() => {
    const onDown = (e) => {
      // Don't hijack typing in inputs
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (MOTOR_KEYS.has(e.key)) {
        if (e.repeat) return;
        e.preventDefault();
        setActiveKeys(prev => {
          const next = new Set(prev);
          next.add(e.key);
          setCurrentCmd(deriveCommand(next));
          return next;
        });
        return;
      }

      if (SERVO_KEYS.has(e.key.toLowerCase())) {
        if (e.repeat) return;
        e.preventDefault();
        servoHeldRef.current.add(e.key.toLowerCase());
        setActiveKeys(prev => { const n = new Set(prev); n.add(e.key.toLowerCase()); return n; });
      }
    };

    const onUp = (e) => {
      if (MOTOR_KEYS.has(e.key)) {
        setActiveKeys(prev => {
          const next = new Set(prev);
          next.delete(e.key);
          setCurrentCmd(deriveCommand(next));
          return next;
        });
        return;
      }

      if (SERVO_KEYS.has(e.key.toLowerCase())) {
        const k = e.key.toLowerCase();
        servoHeldRef.current.delete(k);
        setActiveKeys(prev => { const n = new Set(prev); n.delete(k); return n; });
      }
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup',   onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup',   onUp);
    };
  }, []);

  // Interval that steps servo angles while keys are held
  useEffect(() => {
    const id = setInterval(() => {
      const held = servoHeldRef.current;
      if (held.size === 0) return;
      if (held.has('q')) setServoPan(p  => Math.max(0,   p - SERVO_STEP));
      if (held.has('e')) setServoPan(p  => Math.min(180, p + SERVO_STEP));
      if (held.has('r')) setServoBucket(p => Math.min(180, p + SERVO_STEP));
      if (held.has('f')) setServoBucket(p => Math.max(0,   p - SERVO_STEP));
    }, SERVO_TICK);
    return () => clearInterval(id);
  }, []);

  const setServoPanExternal    = useCallback(v => setServoPan(v),    []);
  const setServoBucketExternal = useCallback(v => setServoBucket(v), []);

  return {
    activeKeys,
    currentCmd,
    speed,        setSpeed,
    servoPan,     setServoPan: setServoPanExternal,
    servoBucket,  setServoBucket: setServoBucketExternal,
  };
}
