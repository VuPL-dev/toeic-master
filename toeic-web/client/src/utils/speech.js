export const VOICE_PRESETS = [
  { id: 'cool', label: 'Lạnh lùng', pitch: 0.92, rate: 0.9, sample: 'Hello. Let us begin our English practice.' },
  { id: 'oneesan', label: 'Ngự tỷ', pitch: 0.84, rate: 0.93, sample: 'Take your time. Tell me what is on your mind.' },
  { id: 'loli', label: 'Loli dễ thương', pitch: 1.42, rate: 1.06, sample: 'Yay! Let us practice English together!' },
  { id: 'gentle', label: 'Dịu dàng', pitch: 1.08, rate: 0.95, sample: 'Hi there, I am Master. How are you today?' },
  { id: 'energetic', label: 'Năng động', pitch: 1.22, rate: 1.08, sample: 'Awesome! Let us do our best today!' },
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
    if (v.lang === 'en-US') score += 5;
    if (name.includes('natural') || name.includes('online')) score += 10;
    if (name.includes('google')) score += 6;
    if (FEMALE_HINTS.some((h) => name.includes(h))) score += 20;
    if (MALE_HINTS.some((h) => name.includes(h))) score -= 25;
    return score;
  };

  return [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];
}

export function speakText(
  text,
  { rate, pitch, presetId, voiceURI, lang = 'en-US', onStart, onEnd } = {}
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;

  const savedPresetId =
    presetId || (typeof localStorage !== 'undefined' ? localStorage.getItem('master_voice_style') : null) || 'cool';
  const preset = VOICE_PRESETS.find((p) => p.id === savedPresetId) || VOICE_PRESETS[0];

  utterance.rate = rate ?? preset.rate;
  utterance.pitch = pitch ?? preset.pitch;

  const savedURI =
    voiceURI ?? (typeof localStorage !== 'undefined' ? localStorage.getItem('master_voice_uri') : null);
  const voices = getEnglishVoices();
  const chosen = pickFemaleVoice(voices, savedURI);
  if (chosen) {
    utterance.voice = chosen;
  }

  if (onStart) utterance.onstart = onStart;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  window.speechSynthesis.speak(utterance);
}
