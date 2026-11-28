// Voice adapter: Sarvam AI speech-to-text and text-to-speech for Indian languages.
// Without SPEECH_API_KEY nothing here is used and the browser's Web Speech API does the voice.
// API reference: https://docs.sarvam.ai (POST /text-to-speech, POST /speech-to-text, header api-subscription-key).

const LOCALE = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN', kn: 'kn-IN', ta: 'ta-IN', te: 'te-IN' };
const SHORT = Object.fromEntries(Object.entries(LOCALE).map(([k, v]) => [v, k]));

const key = () => process.env.SPEECH_API_KEY || '';
const base = () => (process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai').replace(/\/$/, '');
const TIMEOUT_MS = 15000;

export const speechEnabled = () => !!key();
export const speechProvider = () => (speechEnabled() ? 'sarvam' : 'browser');

/** Text → audio. Returns { audio: Buffer, mime }. */
export async function synthesize(text, lang = 'en') {
  const body = {
    text: String(text).slice(0, 2500),
    language_code: LOCALE[lang] || 'en-IN',
    model: process.env.SARVAM_TTS_MODEL || 'bulbul:v3',
    output_audio_codec: 'mp3',
  };
  if (process.env.SARVAM_TTS_SPEAKER) body.speaker = process.env.SARVAM_TTS_SPEAKER;
  if (process.env.SARVAM_TTS_PACE) body.pace = Number(process.env.SARVAM_TTS_PACE);
  const r = await fetch(`${base()}/text-to-speech`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-subscription-key': key() },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) throw new Error(`sarvam tts ${r.status}`);
  const j = await r.json();
  const b64 = j && Array.isArray(j.audios) && j.audios[0];
  if (!b64) throw new Error('sarvam tts: no audio');
  return { audio: Buffer.from(b64, 'base64'), mime: 'audio/mpeg' };
}

/**
 * Audio → text. The language is auto-detected (language_code "unknown") so Munim Ji can reply
 * in whatever language the owner spoke. Returns { text, lang } (lang is en/hi/mr/kn/ta/te or null).
 */
export async function transcribe(audio, mime = 'audio/webm') {
  const form = new FormData();
  const ext = /ogg/.test(mime) ? 'ogg' : /wav/.test(mime) ? 'wav' : /mp4|m4a/.test(mime) ? 'm4a' : 'webm';
  form.append('file', new Blob([audio], { type: mime.split(';')[0] }), `speech.${ext}`);
  form.append('model', process.env.SARVAM_STT_MODEL || 'saaras:v4');
  form.append('language_code', 'unknown');
  const r = await fetch(`${base()}/speech-to-text`, {
    method: 'POST',
    headers: { 'api-subscription-key': key() },
    body: form,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) throw new Error(`sarvam stt ${r.status}`);
  const j = await r.json();
  return { text: String(j.transcript || '').trim(), lang: SHORT[j.language_code] || null };
}
