import type { GeminiVoiceName, ReelScene, SceneAudioClip } from './types';

function decodeBase64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hasRiffHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 // F
  );
}

function parseSampleRateFromMime(mimeType: string): number {
  const match = mimeType.match(/rate=(\d+)/i);
  if (match) {
    const rate = Number(match[1]);
    if (Number.isFinite(rate) && rate >= 8000 && rate <= 96000) {
      return rate;
    }
  }
  return 24000;
}

/**
 * Encodes a mono Float32Array into a standard 16-bit PCM RIFF WAV Blob.
 */
export function encodeFloat32ToWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * blockAlign;

  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Trims excessive leading/trailing silence while keeping clean breathing room.
 */
function trimSilence(samples: Float32Array, sampleRate: number): Float32Array {
  const threshold = 0.006;
  const padSamples = Math.floor(sampleRate * 0.045);

  let start = 0;
  while (start < samples.length && Math.abs(samples[start]) < threshold) {
    start++;
  }
  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) < threshold) {
    end--;
  }

  if (end <= start) return samples;
  const s = Math.max(0, start - padSamples);
  const e = Math.min(samples.length, end + padSamples);
  return samples.slice(s, e);
}

/**
 * Pitch-preserving WSOLA time-stretcher for mono audio.
 * speed > 1.0 speeds up playback without raising vocal pitch.
 */
function timeStretchMonoWsola(
  input: Float32Array,
  sampleRate: number,
  speed: number
): Float32Array {
  if (Math.abs(speed - 1.0) < 0.02 || input.length < sampleRate * 0.15) {
    return input;
  }

  const clampedSpeed = Math.max(0.75, Math.min(2.0, speed));
  const winSize = Math.floor(sampleRate * 0.04); // 40ms window
  const overlap = Math.floor(winSize * 0.5); // 20ms overlap
  const synHop = winSize - overlap;
  const anaHop = Math.max(1, Math.round(synHop * clampedSpeed));
  const searchRadius = Math.floor(sampleRate * 0.012);

  const outputLen = Math.max(winSize, Math.floor(input.length / clampedSpeed) + winSize);
  const output = new Float32Array(outputLen);
  const norm = new Float32Array(outputLen);

  // Hann window
  const hann = new Float32Array(winSize);
  for (let i = 0; i < winSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (winSize - 1)));
  }

  // Copy first frame directly
  for (let i = 0; i < winSize && i < input.length; i++) {
    output[i] = input[i] * hann[i];
    norm[i] = hann[i];
  }

  let outPos = synHop;
  let idealInPos = anaHop;

  while (idealInPos + winSize < input.length && outPos + winSize < outputLen) {
    // Search small neighborhood for best cross-correlation with existing overlap tail
    let bestOffset = 0;
    let bestScore = -Infinity;

    const minSearch = Math.max(-searchRadius, -idealInPos);
    const maxSearch = Math.min(searchRadius, input.length - winSize - idealInPos);

    for (let delta = minSearch; delta <= maxSearch; delta += 2) {
      let score = 0;
      const candStart = idealInPos + delta;
      for (let i = 0; i < overlap; i += 2) {
        score += output[outPos + i] * input[candStart + i];
      }
      if (score > bestScore) {
        bestScore = score;
        bestOffset = delta;
      }
    }

    const chosenStart = idealInPos + bestOffset;
    for (let i = 0; i < winSize; i++) {
      output[outPos + i] += input[chosenStart + i] * hann[i];
      norm[outPos + i] += hann[i];
    }

    outPos += synHop;
    idealInPos += anaHop;
  }

  const finalLen = Math.min(outputLen, outPos + overlap);
  const result = new Float32Array(finalLen);
  for (let i = 0; i < finalLen; i++) {
    result[i] = norm[i] > 1e-4 ? output[i] / norm[i] : output[i];
  }

  return result;
}

export function createSilentAudioBuffer(
  audioCtx: BaseAudioContext,
  durationSeconds: number,
  sampleRate = 48000
): AudioBuffer {
  const length = Math.max(1, Math.round(durationSeconds * sampleRate));
  return audioCtx.createBuffer(1, length, sampleRate);
}

export async function generateGeminiTtsForScene(
  scene: ReelScene,
  geminiApiKey: string,
  voiceName: GeminiVoiceName,
  speed: number,
  audioCtx: AudioContext
): Promise<SceneAudioClip> {
  const styledPrompt = `Read this short promo line in a fast, upbeat, crisp, studio-smooth young-adult American voice without pauses: ${scene.text}`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(
      geminiApiKey.trim()
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: styledPrompt }],
          },
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        },
      }),
    }
  );

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Gemini TTS HTTP ${response.status}: ${errBody.slice(0, 140)}`);
  }

  const json = await response.json();
  const inlineData = json?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  const base64Audio: string | undefined = inlineData?.data;
  const mimeType: string = inlineData?.mimeType ?? 'audio/L16;rate=24000';

  if (!base64Audio) {
    throw new Error('Gemini TTS returned no audio data.');
  }

  const rawBytes = decodeBase64ToUint8Array(base64Audio);

  let monoSamples: Float32Array;
  let sampleRate = parseSampleRateFromMime(mimeType);

  if (hasRiffHeader(rawBytes)) {
    const copyBuf = rawBytes.buffer.slice(
      rawBytes.byteOffset,
      rawBytes.byteOffset + rawBytes.byteLength
    );
    const decoded = await audioCtx.decodeAudioData(copyBuf as ArrayBuffer);
    sampleRate = decoded.sampleRate;
    monoSamples = decoded.getChannelData(0).slice();
  } else {
    // Raw 16-bit little-endian signed PCM
    const numSamples = Math.floor(rawBytes.byteLength / 2);
    monoSamples = new Float32Array(numSamples);
    const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
    for (let i = 0; i < numSamples; i++) {
      monoSamples[i] = view.getInt16(i * 2, true) / 32768;
    }
  }

  const trimmed = trimSilence(monoSamples, sampleRate);
  const stretched = timeStretchMonoWsola(trimmed, sampleRate, speed);

  const audioBuffer = audioCtx.createBuffer(1, stretched.length, sampleRate);
  audioBuffer.getChannelData(0).set(stretched);

  const wavBlob = encodeFloat32ToWavBlob(stretched, sampleRate);

  return {
    sceneId: scene.id,
    duration: audioBuffer.duration,
    source: 'gemini',
    audioBuffer,
    wavBlob,
  };
}

export function pickPreferredBrowserVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const americanMale = voices.find(
    (v) =>
      /en-US/i.test(v.lang) &&
      /(guy|daniel|david|alex|mark|andrew|christopher|google us english)/i.test(v.name)
  );
  if (americanMale) return americanMale;

  const englishUs = voices.find((v) => /en-US/i.test(v.lang));
  if (englishUs) return englishUs;

  return voices.find((v) => /^en/i.test(v.lang)) ?? voices[0];
}

export function speakTextWithBrowserVoice(text: string, speed: number): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickPreferredBrowserVoice();
  if (voice) utterance.voice = voice;
  utterance.rate = Math.max(0.7, Math.min(2.0, speed));
  utterance.pitch = 1.02;
  window.speechSynthesis.speak(utterance);
}

export function stopBrowserVoice(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
}
