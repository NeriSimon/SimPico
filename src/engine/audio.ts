// Sintetizador Web Audio API para no depender de MP3 externos y funcionar 100% offline.
type SoundKind =
  | 'click'
  | 'decreto'
  | 'obra'
  | 'aplausos'
  | 'cash'
  | 'sirena'
  | 'phone'
  | 'alert'
  | 'victory'
  | 'gameover'
  | 'newspaper';

let ctx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function setMuted(m: boolean) {
  muted = m;
}

export function isMuted(): boolean {
  return muted;
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType = 'sine',
  gainVal = 0.08,
  delay = 0,
  endFreq?: number
) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

export function playSound(kind: SoundKind) {
  if (muted) return;
  switch (kind) {
    case 'click':
      tone(540, 0.055, 'triangle', 0.05, 0, 420);
      break;
    case 'decreto':
      tone(180, 0.14, 'square', 0.07, 0, 65);
      tone(95, 0.18, 'triangle', 0.09, 0.02, 50);
      break;
    case 'obra':
      tone(220, 0.08, 'sawtooth', 0.04, 0, 180);
      tone(280, 0.08, 'sawtooth', 0.04, 0.11, 220);
      tone(350, 0.12, 'triangle', 0.05, 0.22, 420);
      break;
    case 'aplausos':
      tone(440, 0.14, 'triangle', 0.06, 0);
      tone(554, 0.16, 'triangle', 0.06, 0.08);
      tone(659, 0.28, 'triangle', 0.07, 0.16);
      break;
    case 'cash':
      tone(987, 0.09, 'sine', 0.06, 0);
      tone(1318, 0.22, 'sine', 0.06, 0.07);
      break;
    case 'sirena':
      tone(620, 0.22, 'sine', 0.05, 0, 880);
      tone(880, 0.22, 'sine', 0.05, 0.22, 620);
      break;
    case 'phone':
      tone(440, 0.16, 'sine', 0.06, 0);
      tone(480, 0.16, 'sine', 0.06, 0);
      tone(440, 0.16, 'sine', 0.06, 0.24);
      tone(480, 0.16, 'sine', 0.06, 0.24);
      break;
    case 'alert':
      tone(320, 0.15, 'sawtooth', 0.05, 0, 260);
      tone(260, 0.2, 'sawtooth', 0.05, 0.16, 200);
      break;
    case 'newspaper':
      tone(300, 0.06, 'triangle', 0.05, 0, 500);
      tone(500, 0.12, 'triangle', 0.04, 0.05, 380);
      break;
    case 'victory':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.08, i * 0.12));
      break;
    case 'gameover':
      [330, 293, 246, 196].forEach((f, i) => tone(f, 0.32, 'sawtooth', 0.05, i * 0.16));
      break;
  }
}
