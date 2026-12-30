const HEIGHT = 24;
const STEP = 4;
const PEAK = 11;
const MODULUS = 2147483647;
const MULTIPLIER = 48271;

export class Waveform {
  static readonly BARS = 52;
  static readonly VIEW_BOX = `0 0 ${Waveform.BARS * STEP} ${HEIGHT}`;

  static placeholder(soundId: string) {
    let seed = Waveform.seedOf(soundId);
    const next = () => (seed = (seed * MULTIPLIER) % MODULUS) / MODULUS;
    next();
    const beats = 2 + Math.floor(next() * 4);
    return Array.from({ length: Waveform.BARS }, (_, index) => {
      const beat = ((index / Waveform.BARS) * beats) % 1;
      const level = Math.exp(-2.2 * beat) * (0.45 + 0.55 * next());
      const height = Math.max(0.6, level * PEAK);
      return `M${index * STEP + STEP / 2} ${(HEIGHT / 2 - height).toFixed(1)}V${(HEIGHT / 2 + height).toFixed(1)}`;
    }).join('');
  }

  private static seedOf(soundId: string) {
    return [...soundId].reduce((seed, char) => (seed * 31 + char.charCodeAt(0)) % MODULUS, 7) || 1;
  }
}
