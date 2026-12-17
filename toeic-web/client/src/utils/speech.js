export const VOICE_PRESETS = [
  { id: 'cool', label: 'Lạnh lùng', pitch: 0.95, rate: 0.92, sample: 'Hello. Let us begin our English practice, shall we?' },
  { id: 'oneesan', label: 'Ngự tỷ', pitch: 0.9, rate: 0.94, sample: 'Take your time. Tell me, what is on your mind today?' },
  { id: 'loli', label: 'Loli dễ thương', pitch: 1.22, rate: 1.02, sample: 'Yay! Let us practice English together today!' },
  { id: 'gentle', label: 'Dịu dàng', pitch: 1.04, rate: 0.95, sample: 'Hi there, I am Master. How are you feeling today?' },
  { id: 'energetic', label: 'Năng động', pitch: 1.12, rate: 1.03, sample: 'Awesome! You are doing great, let us keep going!' },
];

const FEMALE_HINTS = [
  'aria', 'jenny', 'michelle', 'ava', 'emma', 'sonia', 'libby', 'maisie',
  'natasha', 'clara', 'zira', 'hazel', 'susan', 'samantha', 'victoria',
  'karen', 'tessa', 'moira', 'fiona', 'female', 'google us english',
  'google uk english female',
];

const MALE_HINTS = [
  'david', 'mark', 'guy', 'christopher', 'eric', 'steffan', 'ryan',
  'george', 'daniel', 'male', 'andrew', 'brian', 'roger',
];

let activeSpeakSession = 0;
let pauseTimer = null;

export function stopSpeaking() {
  activeSpeakSession++;
  if (pauseTimer) {
    clearTimeout(pauseTimer);
    pauseTimer = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function getEnglishVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('en'));
}

export function pickFemaleVoice(voices, preferredURI) {
  if (!voices.length) return null;
  if (preferredURI) {
    const exact = voices.find((v) => v.voiceURI === preferredURI);
    if (exact) return exact;
  }

  const scoreVoice = (v) => {
    const name = v.name.toLowerCase();
    let score = 0;
    if (v.lang === 'en-US') score += 6;
    if (name.includes('natural')) score += 35;
    if (name.includes('online')) score += 20;
    if (name.includes('google')) score += 18;
    if (name.includes('aria') || name.includes('jenny') || name.includes('ava') || name.includes('emma')) {
      score += 15;
    }
    if (FEMALE_HINTS.some((h) => name.includes(h))) score += 20;
    if (MALE_HINTS.some((h) => name.includes(h))) score -= 35;
    if (name.includes('desktop') || name.includes('espeak')) score -= 12;
    return score;
  };

  return [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];
}

/**
 * Split text into natural prosody clauses so pitch & rate rise/fall
 * naturally on commas, questions, exclamations, and sentence endings.
 */
function buildProsodyChunks(text, basePitch, baseRate) {
  const rawParts = (text || '')
    .replace(/([.!?])\s+/g, '$1|')
    .replace(/([,;:])\s+/g, '$1|')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);

  if (rawParts.length === 0) return [];

  return rawParts.map((part, idx) => {
    const isLast = idx === rawParts.length - 1;
    let p = basePitch;
    let r = baseRate;
    let pauseMs = 95;

    if (part.endsWith('?')) {
      // Rising, curious intonation on questions
      p = Math.min(1.5, basePitch + 0.08);
      r = Math.max(0.82, baseRate * 0.98);
      pauseMs = 190;
    } else if (part.endsWith('!')) {
      // Bright, expressive emphasis
      p = Math.min(1.5, basePitch + 0.07);
      r = Math.min(1.2, baseRate * 1.03);
      pauseMs = 170;
    } else if (part.endsWith(',') || part.endsWith(';') || part.endsWith(':')) {
      // Gentle mid-sentence lift
      p = Math.min(1.5, basePitch + 0.03);
      r = baseRate;
      pauseMs = 115;
    } else if (isLast) {
      // Soft, warm falling cadence at the end
      p = Math.max(0.75, basePitch - 0.03);
      r = Math.max(0.82, baseRate * 0.96);
      pauseMs = 0;
    } else {
      // Subtle alternation so consecutive sentences don't sound identical
      p = idx % 2 === 0 ? basePitch + 0.02 : basePitch - 0.01;
      pauseMs = 180;
    }

    return { text: part, pitch: p, rate: r, pauseMs };
  });
}

export function speakText(
  text,
  { rate, pitch, presetId, voiceURI, lang = 'en-US', onStart, onEnd } = {}
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }

  stopSpeaking();
  const session = activeSpeakSession;

  const savedPresetId =
    presetId || (typeof localStorage !== 'undefined' ? localStorage.getItem('master_voice_style') : null) || 'cool';
  const preset = VOICE_PRESETS.find((p) => p.id === savedPresetId) || VOICE_PRESETS[0];

  const baseRate = rate ?? preset.rate;
  const basePitch = pitch ?? preset.pitch;

  const savedURI =
    voiceURI ?? (typeof localStorage !== 'undefined' ? localStorage.getItem('master_voice_uri') : null);
  const voices = getEnglishVoices();
  const chosen = pickFemaleVoice(voices, savedURI);

  const chunks = buildProsodyChunks(text, basePitch, baseRate);
  if (chunks.length === 0) {
    if (onEnd) onEnd();
    return;
  }

  let started = false;

  const speakChunk = (index) => {
    if (session !== activeSpeakSession) return;
    if (index >= chunks.length) {
      if (onEnd) onEnd();
      return;
    }

    const chunk = chunks[index];
    const utterance = new SpeechSynthesisUtterance(chunk.text);
    utterance.lang = lang;
    utterance.rate = chunk.rate;
    utterance.pitch = chunk.pitch;
    if (chosen) utterance.voice = chosen;

    utterance.onstart = () => {
      if (session !== activeSpeakSession) return;
      if (!started) {
        started = true;
        if (onStart) onStart();
      }
    };

    utterance.onend = () => {
      if (session !== activeSpeakSession) return;
      if (index + 1 >= chunks.length) {
        if (onEnd) onEnd();
        return;
      }
      pauseTimer = setTimeout(() => speakChunk(index + 1), chunk.pauseMs);
    };

    utterance.onerror = () => {
      if (session !== activeSpeakSession) return;
      if (onEnd) onEnd();
    };

    window.speechSynthesis.speak(utterance);
  };

  speakChunk(0);
}
