import type { AudioTrackId } from './types';

export interface AudioTrackMeta {
  id: AudioTrackId;
  name: string;
  genre: 'None' | 'Lo-Fi' | 'Synthwave' | 'Acoustic';
  bpm: number;
  description: string;
  loopDurationSeconds: number;
}

export const AUDIO_TRACKS: AudioTrackMeta[] = [
  {
    id: 'none',
    name: 'No Background Beat',
    genre: 'None',
    bpm: 0,
    description: 'Voiceover narration only without background music.',
    loopDurationSeconds: 0,
  },
  {
    id: 'lofi-chill',
    name: 'Lo-Fi Chill',
    genre: 'Lo-Fi',
    bpm: 76,
    description: 'Warm electric piano chords, dusty snare & soft sub-bass.',
    loopDurationSeconds: (16 * 60) / 76,
  },
  {
    id: 'lofi-midnight',
    name: 'Midnight Tape',
    genre: 'Lo-Fi',
    bpm: 84,
    description: 'Mellow late-night Rhodes progression & swung hi-hats.',
    loopDurationSeconds: (16 * 60) / 84,
  },
  {
    id: 'synthwave-neon',
    name: 'Neon Synthwave',
    genre: 'Synthwave',
    bpm: 104,
    description: 'Driving retro bassline, gated snare & shimmering synth pad.',
    loopDurationSeconds: (16 * 60) / 104,
  },
  {
    id: 'acoustic-breeze',
    name: 'Acoustic Breeze',
    genre: 'Acoustic',
    bpm: 92,
    description: 'Warm fingerpicked guitar arpeggio & light shaker.',
    loopDurationSeconds: (16 * 60) / 92,
  },
  {
    id: 'acoustic-uplift',
    name: 'Campfire Strum',
    genre: 'Acoustic',
    bpm: 108,
    description: 'Upbeat acoustic chords, warm bass & soft cajon groove.',
    loopDurationSeconds: (16 * 60) / 108,
  },
];

export function getAudioTrackMeta(id?: AudioTrackId): AudioTrackMeta {
  return AUDIO_TRACKS.find((t) => t.id === id) ?? AUDIO_TRACKS[0];
}

const bufferCache = new Map<string, AudioBuffer>();

function createNoiseBuffer(
  ctx: BaseAudioContext,
  durationSeconds: number,
  seedOffset = 1
): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSeconds));
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  // Deterministic LCG PRNG so loops are repeatable and pure
  let state = (1337 * seedOffset) >>> 0;
  for (let i = 0; i < length; i++) {
    state = (1664525 * state + 1013904223) >>> 0;
    data[i] = (state / 0xffffffff) * 2 - 1;
  }
  return buf;
}

function scheduleKick(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  startFreq = 120,
  endFreq = 42,
  decay = 0.24,
  level = 0.65
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(startFreq, time);
  osc.frequency.exponentialRampToValueAtTime(endFreq, time + 0.085);

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(level, time + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + decay + 0.02);
}

function scheduleSnare(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  time: number,
  filterFreq = 1600,
  decay = 0.17,
  level = 0.34
) {
  // Noise transient
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, time);
  filter.Q.setValueAtTime(0.9, time);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.0001, time);
  nGain.gain.linearRampToValueAtTime(level, time + 0.004);
  nGain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(dest);
  noise.start(time);
  noise.stop(time + decay + 0.02);

  // Body tone
  const osc = ctx.createOscillator();
  const oGain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(195, time);
  osc.frequency.exponentialRampToValueAtTime(110, time + 0.07);
  oGain.gain.setValueAtTime(level * 0.55, time);
  oGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
  osc.connect(oGain);
  oGain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.13);
}

function scheduleHat(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  time: number,
  highpassHz = 6200,
  decay = 0.05,
  level = 0.12
) {
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(highpassHz, time);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(level, time + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

  noise.connect(hp);
  hp.connect(gain);
  gain.connect(dest);
  noise.start(time);
  noise.stop(time + decay + 0.015);
}

function scheduleElectricPianoChord(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  duration: number,
  freqs: number[],
  level = 0.18
) {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1450, time);
  lp.frequency.exponentialRampToValueAtTime(680, time + duration);

  const chordGain = ctx.createGain();
  chordGain.gain.setValueAtTime(0.0001, time);
  chordGain.gain.linearRampToValueAtTime(level, time + 0.045);
  chordGain.gain.setValueAtTime(level * 0.8, time + duration * 0.65);
  chordGain.gain.exponentialRampToValueAtTime(0.0001, time + duration - 0.02);

  lp.connect(chordGain);
  chordGain.connect(dest);

  freqs.forEach((f, idx) => {
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(f, time);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(f * (idx % 2 === 0 ? 1.0025 : 0.9975), time);

    const mix = ctx.createGain();
    mix.gain.setValueAtTime(0.32 / freqs.length, time);

    osc1.connect(mix);
    osc2.connect(mix);
    mix.connect(lp);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration);
    osc2.stop(time + duration);
  });
}

function scheduleSynthBass(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  duration: number,
  freq: number,
  cutoffHz = 620,
  level = 0.28,
  wave: OscillatorType = 'sawtooth'
) {
  const osc = ctx.createOscillator();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, time);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.setValueAtTime(2.4, time);
  lp.frequency.setValueAtTime(cutoffHz * 1.6, time);
  lp.frequency.exponentialRampToValueAtTime(cutoffHz * 0.45, time + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(level, time + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

  osc.connect(lp);
  lp.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + duration + 0.015);
}

function scheduleSynthPad(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  duration: number,
  freqs: number[],
  level = 0.16
) {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1850, time);

  const padGain = ctx.createGain();
  padGain.gain.setValueAtTime(0.0001, time);
  padGain.gain.linearRampToValueAtTime(level, time + 0.18);
  padGain.gain.setValueAtTime(level * 0.85, time + duration - 0.25);
  padGain.gain.exponentialRampToValueAtTime(0.0001, time + duration - 0.02);

  lp.connect(padGain);
  padGain.connect(dest);

  freqs.forEach((f) => {
    [-4, 4].forEach((cents) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.setValueAtTime(cents, time);
      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(0.22 / freqs.length, time);
      osc.connect(voiceGain);
      voiceGain.connect(lp);
      osc.start(time);
      osc.stop(time + duration);
    });
  });
}

function scheduleAcousticPluck(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  duration: number,
  freq: number,
  level = 0.22
) {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2800, time);
  lp.frequency.exponentialRampToValueAtTime(640, time + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(level, time + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

  const fundamental = ctx.createOscillator();
  fundamental.type = 'triangle';
  fundamental.frequency.setValueAtTime(freq, time);

  const harmonic = ctx.createOscillator();
  harmonic.type = 'sine';
  harmonic.frequency.setValueAtTime(freq * 2, time);
  const harmGain = ctx.createGain();
  harmGain.gain.setValueAtTime(0.28, time);
  harmGain.gain.exponentialRampToValueAtTime(0.02, time + duration * 0.5);

  fundamental.connect(lp);
  harmonic.connect(harmGain);
  harmGain.connect(lp);
  lp.connect(gain);
  gain.connect(dest);

  fundamental.start(time);
  harmonic.start(time);
  fundamental.stop(time + duration + 0.02);
  harmonic.stop(time + duration + 0.02);
}

function normalizeLoopBuffer(buf: AudioBuffer, targetPeak = 0.52) {
  const data = buf.getChannelData(0);
  let maxAbs = 0;
  for (let i = 0; i < data.length; i++) {
    const a = Math.abs(data[i]);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs > 0.001) {
    const scale = targetPeak / maxAbs;
    for (let i = 0; i < data.length; i++) {
      data[i] *= scale;
    }
  }
  // Smooth 12ms boundary fade to ensure click-free looping
  const fadeSamples = Math.min(Math.floor(buf.sampleRate * 0.012), Math.floor(data.length / 8));
  for (let i = 0; i < fadeSamples; i++) {
    const ramp = i / fadeSamples;
    data[i] *= ramp;
    data[data.length - 1 - i] *= ramp;
  }
}

function renderLoFiTrack(
  ctx: OfflineAudioContext,
  bpm: number,
  chords: { root: number; notes: number[] }[],
  variant: 'chill' | 'midnight'
) {
  const beat = 60 / bpm;
  const barDur = beat * 4;
  const noiseBuf = createNoiseBuffer(ctx, 0.35, variant === 'chill' ? 7 : 19);

  const masterLp = ctx.createBiquadFilter();
  masterLp.type = 'lowpass';
  masterLp.frequency.setValueAtTime(variant === 'chill' ? 4200 : 3600, 0);
  masterLp.connect(ctx.destination);

  // Subtle dusty vinyl noise floor
  const vinylSrc = ctx.createBufferSource();
  vinylSrc.buffer = createNoiseBuffer(ctx, 16, 41);
  vinylSrc.loop = true;
  const vinylBp = ctx.createBiquadFilter();
  vinylBp.type = 'bandpass';
  vinylBp.frequency.setValueAtTime(2400, 0);
  const vinylGain = ctx.createGain();
  vinylGain.gain.setValueAtTime(0.014, 0);
  vinylSrc.connect(vinylBp);
  vinylBp.connect(vinylGain);
  vinylGain.connect(masterLp);
  vinylSrc.start(0);
  vinylSrc.stop(barDur * chords.length);

  chords.forEach((chord, barIdx) => {
    const barStart = barIdx * barDur;
    // Chord pad hit (plus gentle mid-bar re-voicing on midnight)
    scheduleElectricPianoChord(
      ctx,
      masterLp,
      barStart,
      barDur * 0.96,
      chord.notes,
      0.28
    );

    // Sub-bass
    scheduleSynthBass(ctx, masterLp, barStart, beat * 2.2, chord.root, 240, 0.36, 'sine');
    scheduleSynthBass(
      ctx,
      masterLp,
      barStart + beat * 2.5,
      beat * 1.4,
      chord.root * (variant === 'chill' ? 1.0 : 1.5),
      220,
      0.26,
      'sine'
    );

    // Dusty swung boom-bap drum pattern
    scheduleKick(ctx, masterLp, barStart, 112, 42, 0.28, 0.72);
    scheduleKick(ctx, masterLp, barStart + beat * 1.75, 108, 42, 0.24, 0.5);
    scheduleKick(ctx, masterLp, barStart + beat * 2.5, 110, 42, 0.26, 0.62);

    scheduleSnare(ctx, masterLp, noiseBuf, barStart + beat * 1, 1350, 0.16, 0.36);
    scheduleSnare(ctx, masterLp, noiseBuf, barStart + beat * 3, 1350, 0.16, 0.38);

    // Swung eighth hi-hats
    for (let step = 0; step < 8; step++) {
      const swing = step % 2 === 1 ? beat * 0.08 : 0;
      const t = barStart + step * (beat / 2) + swing;
      scheduleHat(ctx, masterLp, noiseBuf, t, 5400, 0.045, step % 2 === 0 ? 0.1 : 0.06);
    }
  });
}

function renderSynthwaveTrack(ctx: OfflineAudioContext, bpm: number) {
  const beat = 60 / bpm;
  const barDur = beat * 4;
  const noiseBuf = createNoiseBuffer(ctx, 0.35, 31);

  // Am -> F -> C -> G
  const chords = [
    { root: 110.0, notes: [220.0, 261.63, 329.63, 392.0] },
    { root: 87.31, notes: [174.61, 220.0, 261.63, 349.23] },
    { root: 130.81, notes: [261.63, 329.63, 392.0, 493.88] },
    { root: 98.0, notes: [196.0, 246.94, 293.66, 392.0] },
  ];

  chords.forEach((chord, barIdx) => {
    const barStart = barIdx * barDur;

    // Lush retro poly pad
    scheduleSynthPad(ctx, ctx.destination, barStart, barDur * 0.96, chord.notes, 0.22);

    // Driving 8th-note synthwave octave bassline
    for (let step = 0; step < 8; step++) {
      const t = barStart + step * (beat / 2);
      const freq = step % 4 === 3 ? chord.root * 2 : chord.root;
      scheduleSynthBass(ctx, ctx.destination, t, beat * 0.42, freq, 680, 0.3, 'sawtooth');
    }

    // 4-on-the-floor punchy kick & gated 80s snare on 2 and 4
    for (let b = 0; b < 4; b++) {
      scheduleKick(ctx, ctx.destination, barStart + b * beat, 138, 46, 0.22, 0.68);
      if (b === 1 || b === 3) {
        scheduleSnare(ctx, ctx.destination, noiseBuf, barStart + b * beat, 2100, 0.22, 0.42);
      }
      scheduleHat(ctx, ctx.destination, noiseBuf, barStart + (b + 0.5) * beat, 6800, 0.06, 0.11);
    }
  });
}

function renderAcousticTrack(
  ctx: OfflineAudioContext,
  bpm: number,
  variant: 'breeze' | 'uplift'
) {
  const beat = 60 / bpm;
  const barDur = beat * 4;
  const noiseBuf = createNoiseBuffer(ctx, 0.25, variant === 'breeze' ? 53 : 67);

  // G -> D -> Em -> C (Breeze) or C -> G -> Am -> F (Uplift)
  const chords =
    variant === 'breeze'
      ? [
          { root: 98.0, arp: [196.0, 246.94, 293.66, 392.0, 293.66, 246.94, 392.0, 293.66] },
          { root: 73.42, arp: [146.83, 220.0, 293.66, 369.99, 293.66, 220.0, 369.99, 293.66] },
          { root: 82.41, arp: [164.81, 246.94, 329.63, 392.0, 329.63, 246.94, 392.0, 329.63] },
          { root: 65.41, arp: [130.81, 196.0, 261.63, 329.63, 261.63, 196.0, 329.63, 261.63] },
        ]
      : [
          { root: 130.81, arp: [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 523.25, 392.0] },
          { root: 98.0, arp: [196.0, 246.94, 293.66, 392.0, 293.66, 246.94, 392.0, 293.66] },
          { root: 110.0, arp: [220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 440.0, 329.63] },
          { root: 87.31, arp: [174.61, 220.0, 261.63, 349.23, 261.63, 220.0, 349.23, 261.63] },
        ];

  chords.forEach((chord, barIdx) => {
    const barStart = barIdx * barDur;

    // Warm upright bass root notes
    scheduleSynthBass(ctx, ctx.destination, barStart, beat * 1.9, chord.root, 260, 0.3, 'triangle');
    scheduleSynthBass(
      ctx,
      ctx.destination,
      barStart + beat * 2,
      beat * 1.85,
      chord.root * 1.5,
      260,
      0.22,
      'triangle'
    );

    // Fingerpicked guitar notes
    chord.arp.forEach((freq, step) => {
      const t = barStart + step * (beat / 2);
      scheduleAcousticPluck(ctx, ctx.destination, t, beat * 1.35, freq, 0.24);
    });

    // Soft cajon thump + shaker percussion
    scheduleKick(ctx, ctx.destination, barStart, 95, 48, 0.16, 0.45);
    scheduleKick(ctx, ctx.destination, barStart + beat * 2.5, 92, 48, 0.15, 0.35);
    scheduleSnare(ctx, ctx.destination, noiseBuf, barStart + beat * 1, 950, 0.09, 0.16);
    scheduleSnare(ctx, ctx.destination, noiseBuf, barStart + beat * 3, 950, 0.09, 0.18);

    for (let step = 0; step < 8; step++) {
      const t = barStart + step * (beat / 2);
      scheduleHat(ctx, ctx.destination, noiseBuf, t, 4600, 0.035, step % 2 === 0 ? 0.07 : 0.04);
    }
  });
}

/**
 * Synthesizes and caches a seamless mono AudioBuffer loop for the chosen background track.
 */
export async function synthesizeTrackLoopBuffer(
  trackId: AudioTrackId,
  sampleRate = 48000
): Promise<AudioBuffer | null> {
  if (trackId === 'none') return null;
  const meta = getAudioTrackMeta(trackId);
  if (!meta.loopDurationSeconds) return null;

  const cacheKey = `${trackId}_${sampleRate}`;
  const cached = bufferCache.get(cacheKey);
  if (cached) return cached;

  if (typeof OfflineAudioContext === 'undefined') {
    throw new Error('OfflineAudioContext is not supported in this browser.');
  }

  const totalSamples = Math.max(1, Math.round(meta.loopDurationSeconds * sampleRate));
  const offline = new OfflineAudioContext(1, totalSamples, sampleRate);

  if (trackId === 'lofi-chill') {
    // Fmaj7 -> Em7 -> Dm7 -> Cmaj7
    renderLoFiTrack(
      offline,
      meta.bpm,
      [
        { root: 87.31, notes: [174.61, 220.0, 261.63, 329.63] },
        { root: 82.41, notes: [164.81, 196.0, 246.94, 293.66] },
        { root: 73.42, notes: [146.83, 174.61, 220.0, 261.63] },
        { root: 65.41, notes: [130.81, 164.81, 196.0, 246.94] },
      ],
      'chill'
    );
  } else if (trackId === 'lofi-midnight') {
    // Dm9 -> G13 -> Cmaj9 -> A7
    renderLoFiTrack(
      offline,
      meta.bpm,
      [
        { root: 73.42, notes: [146.83, 174.61, 220.0, 261.63, 329.63] },
        { root: 98.0, notes: [174.61, 220.0, 246.94, 329.63] },
        { root: 65.41, notes: [164.81, 196.0, 246.94, 293.66] },
        { root: 110.0, notes: [164.81, 207.65, 246.94, 293.66] },
      ],
      'midnight'
    );
  } else if (trackId === 'synthwave-neon') {
    renderSynthwaveTrack(offline, meta.bpm);
  } else if (trackId === 'acoustic-breeze') {
    renderAcousticTrack(offline, meta.bpm, 'breeze');
  } else if (trackId === 'acoustic-uplift') {
    renderAcousticTrack(offline, meta.bpm, 'uplift');
  }

  const rendered = await offline.startRendering();
  normalizeLoopBuffer(rendered, 0.55);
  bufferCache.set(cacheKey, rendered);
  return rendered;
}
