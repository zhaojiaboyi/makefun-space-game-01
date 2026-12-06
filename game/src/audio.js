// Ship sounds, synthesised with WebAudio: no audio files to load, so the
// game stays a handful of text files and plays the same offline.

export function makeAudio() {
  let ctx = null;
  let thrustNodes = null;

  const ensure = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };

  const tone = (freq, seconds, type = 'sine', gainValue = 0.08, slideTo = null) => {
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds);
  };

  return {
    unlock() { ensure(); },
    setThrust(on) {
      const ac = ensure();
      if (!ac) return;
      if (on && !thrustNodes) {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 55;
        gain.gain.value = 0.035;
        osc.connect(gain).connect(ac.destination);
        osc.start();
        thrustNodes = { osc, gain };
      } else if (!on && thrustNodes) {
        thrustNodes.gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.15);
        const nodes = thrustNodes;
        setTimeout(() => nodes.osc.stop(), 180);
        thrustNodes = null;
      }
    },
    scanPing(progress) { tone(600 + progress * 500, 0.09, 'sine', 0.05); },
    discovery() { tone(523, 0.16, 'sine', 0.09); setTimeout(() => tone(784, 0.22, 'sine', 0.09), 110); setTimeout(() => tone(1046, 0.3, 'sine', 0.07), 240); },
    bank() { tone(392, 0.12, 'triangle', 0.09); setTimeout(() => tone(587, 0.18, 'triangle', 0.09), 90); },
    hurt() { tone(140, 0.18, 'square', 0.06, 70); },
    warn() { tone(880, 0.1, 'square', 0.05); },
    end(win) { tone(win ? 659 : 220, 0.4, 'triangle', 0.09, win ? 988 : 110); },
  };
}
