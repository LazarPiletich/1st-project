/**
 * The only place that makes sound. Today every voice is the phone's own speech
 * synthesis. Real recordings can be dropped in by adding them to CLIPS
 * (sentence → file); nothing else in the app has to change.
 */
import { toCyr } from './engine/translit'
import { setSound } from './engine/drills'
import { settings } from './store'

const CLIPS: Record<string, string> = {}
let voices: SpeechSynthesisVoice[] = []
const syn = typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis
const load = () => { voices = syn?.getVoices() ?? []; setSound(voices.some((v) => /^(sr|hr|bs)/i.test(v.lang))) }
syn?.addEventListener?.('voiceschanged', load)

const RANK = [/^sr/i, /^hr/i, /^bs/i]
load()
export const usable = () => { load(); return voices.filter((v) => RANK.some((r) => r.test(v.lang))).sort((a, b) => RANK.findIndex((r) => r.test(a.lang)) - RANK.findIndex((r) => r.test(b.lang)) || Number(/enhanced|premium|natural/i.test(b.name)) - Number(/enhanced|premium|natural/i.test(a.name))) }
export const voice = () => { const u = usable(); return u.find((v) => v.voiceURI === settings().voice) ?? u[0] }
export const voiceNote = () => { const v = voice(); return !v ? 'No Serbian or Croatian voice on this device' : /^sr/i.test(v.lang) ? `Serbian voice: ${v.name}` : `Croatian voice reading Serbian: ${v.name}` }

export function say(text: string, slow = false): Promise<void> {
  return new Promise((done) => {
    const clip = CLIPS[text]
    if (clip) { const a = new Audio(clip); a.playbackRate = slow ? 0.7 : 1; a.onended = () => done(); a.onerror = () => done(); void a.play(); return }
    const v = voice()
    if (!syn || !v) { dispatchEvent(new CustomEvent('no-voice')); done(); return }
    syn.cancel()
    const u = new SpeechSynthesisUtterance(/^sr/i.test(v.lang) && !/latn/i.test(v.lang) ? toCyr(text) : text)
    u.voice = v; u.lang = v.lang; u.rate = settings().rate * (slow ? 0.6 : 1)
    u.onend = () => done(); u.onerror = () => done()
    syn.speak(u)
  })
}
export const hush = () => syn?.cancel()

/** Microphone recording. Safari gives mp4, everyone else webm; both play back in place. */
export async function recorder(): Promise<{ stop: () => Promise<{ blob: Blob; secs: number }> }> {
  const s = await navigator.mediaDevices.getUserMedia({ audio: true })
  const m = new MediaRecorder(s), parts: Blob[] = [], t0 = Date.now()
  m.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
  m.start()
  return { stop: () => new Promise((r) => { m.onstop = () => { s.getTracks().forEach((t) => t.stop()); r({ blob: new Blob(parts, { type: m.mimeType }), secs: Math.round((Date.now() - t0) / 1000) }) }; m.stop() }) }
}
