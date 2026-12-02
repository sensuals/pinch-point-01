// Synthesized WebAudio effects: no audio files, every sound is a few oscillators.
// The context opens on the first user gesture, as browsers require.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let pearlStep = 0;

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  }

  function tone(freqFrom, freqTo, dur, type = 'square', vol = 0.22, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol = 0.16, when = 0, freq = 1800) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock,
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted: () => muted,
    playSnap() { noise(0.07, 0.2, 0, 2600); tone(320, 140, 0.07, 'square', 0.12); },
    playSnapHit() { noise(0.09, 0.26, 0, 1500); tone(210, 90, 0.1, 'square', 0.2); },
    playKill() { tone(520, 180, 0.14, 'triangle', 0.22); noise(0.1, 0.14, 0, 900); },
    playPearl() {
      const scale = [660, 740, 880, 990, 1175, 1320];
      tone(scale[pearlStep % scale.length], scale[pearlStep % scale.length], 0.12, 'sine', 0.2);
      pearlStep += 1;
    },
    playEdgePearl() { tone(880, 1320, 0.16, 'sine', 0.22); tone(1320, 1760, 0.18, 'sine', 0.16, 0.07); },
    playGraze() { tone(1200, 1600, 0.06, 'sine', 0.1); },
    playHurt() { tone(160, 60, 0.22, 'sawtooth', 0.26); noise(0.14, 0.2, 0, 700); },
    playShield() { tone(740, 1100, 0.14, 'sine', 0.2); },
    playPickup() { tone(523, 523, 0.09, 'triangle', 0.18); tone(784, 784, 0.09, 'triangle', 0.18, 0.08); tone(1046, 1046, 0.14, 'triangle', 0.18, 0.16); },
    playWave() { tone(392, 392, 0.14, 'triangle', 0.2); tone(523, 523, 0.14, 'triangle', 0.2, 0.13); tone(659, 659, 0.22, 'triangle', 0.22, 0.26); },
    playBoss() { tone(110, 55, 0.5, 'sawtooth', 0.24); tone(165, 82, 0.5, 'sawtooth', 0.16, 0.08); },
    playSlam() { tone(90, 40, 0.2, 'sine', 0.34); noise(0.16, 0.24, 0, 500); },
    playGameOver() { tone(392, 392, 0.2, 'triangle', 0.2); tone(330, 330, 0.2, 'triangle', 0.2, 0.2); tone(262, 196, 0.45, 'triangle', 0.22, 0.4); },
    playDive() { tone(900, 300, 0.3, 'sine', 0.12); },
    playPulse() { tone(240, 480, 0.18, 'sine', 0.14); },
    playChain(mult) {
      const base = 440 + (mult - 5) * 90;
      tone(base, base, 0.09, 'triangle', 0.2);
      tone(base * 1.25, base * 1.25, 0.09, 'triangle', 0.2, 0.07);
      tone(base * 1.5, base * 1.5, 0.16, 'triangle', 0.22, 0.14);
    },
    playSurge() { noise(0.7, 0.2, 0, 600); tone(180, 90, 0.6, 'sine', 0.16); tone(240, 120, 0.6, 'sine', 0.1, 0.1); },
    playStarDash() { tone(500, 1500, 0.22, 'sawtooth', 0.08); noise(0.18, 0.1, 0, 2200); },
    playFeat() { tone(784, 784, 0.1, 'triangle', 0.2); tone(988, 988, 0.1, 'triangle', 0.2, 0.08); tone(1319, 1319, 0.2, 'triangle', 0.22, 0.16); },
    playEelLunge() { tone(300, 900, 0.18, 'sawtooth', 0.1); noise(0.16, 0.12, 0, 1600); },
    playPufferPop() { tone(200, 60, 0.16, 'square', 0.24); noise(0.2, 0.2, 0, 900); },
    playPufferDeflate() { tone(900, 1400, 0.14, 'sine', 0.2); tone(1400, 1800, 0.12, 'sine', 0.14, 0.06); },
    playKingCharge() { tone(140, 320, 0.3, 'sawtooth', 0.16); noise(0.3, 0.12, 0, 500); },
    playTidePush() { noise(0.55, 0.22, 0, 700); tone(220, 440, 0.4, 'sine', 0.14); },
  };
}
