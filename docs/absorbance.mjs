import {channels, summarize} from './science.mjs';

// RGB Colorimeter upstream: onSample, captureNorm, sigOf and absOf.
export function normalize(frame) {
  const cycles = 256 - frame.atime;
  const scale = frame.gain * (cycles * 2.4);
  return Object.fromEntries(channels.map(key => [key, frame[key] / scale]));
}

export function saturated(frame) {
  const cycles = 256 - frame.atime;
  const limit = cycles > 63 ? 65535 : Math.floor(1024 * cycles * 0.75);
  return Math.max(frame.R, frame.G, frame.B, frame.C) >= limit * 0.995;
}

const signal = (sample, dark, key) => Math.max(0, sample[key] - (dark?.[key] ?? 0));

export function colorSignal(sample, {dark, white}) {
  const whiteLevels = white && channels.map(key => signal(white, dark, key));
  const corrected = channels.map(key => signal(sample, dark, key));
  const linear = whiteLevels?.every(value => value > 0)
    ? corrected.map((value,i) => value / whiteLevels[i]) : corrected;
  const scale = whiteLevels?.every(value => value > 0) ? Math.max(1, ...linear) : Math.max(...linear);
  return linear.map(value => scale > 0 ? value / scale : 0).map(value =>
    Math.round(255 * (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055)));
}

export function absorbance(sample, {dark, blank}) {
  return Object.fromEntries(channels.map(key => {
    const i = signal(sample, dark, key), i0 = blank && signal(blank, dark, key);
    return [key, i0 > 0 && i > 0 ? -Math.log10(i / i0) : NaN];
  }));
}

export function measureAbsorbance(frames, references) {
  if (frames.some(saturated)) throw Error('แสงที่เซนเซอร์รับมากเกินไป กรุณาให้ครูตรวจชุดวัด');
  const normalized = frames.map(normalize);
  const {mean, n} = summarize(normalized);
  const average = absorbance(mean, references);
  const repeats = normalized.map(frame => absorbance(frame, references));
  if (![average, ...repeats].every(row => channels.every(key => Number.isFinite(row[key])))) {
    throw Error('สัญญาณตัวอย่างต่ำเกินไปหรือยังไม่ได้สอบเทียบ Blank');
  }
  return {mean: average, sd: summarize(repeats).sd, n};
}
