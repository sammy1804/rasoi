import { useCallback, useEffect, useRef, useState } from 'react'
import type { CookLanguage } from '@/data/types'

/**
 * Reading the menu aloud with the phone's built-in voice (Web Speech API).
 * Works in Chrome on Android and Safari on iPhone; where it isn't available
 * the listen buttons simply don't show.
 *
 * Text is spoken as a queue of short sentences: phones cut off long utterances
 * (Chrome stops after ~15 s), and short parts let the screen show which dish
 * is being read.
 */
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'

/** One sentence to read; `key` lets the screen highlight what is being read. */
export interface SpeechPart {
  text: string
  key?: string
}

export type SpeechRate = 'slow' | 'normal'
const RATE: Record<SpeechRate, number> = { slow: 0.78, normal: 0.95 }
const RATE_KEY = 'rasoi:speech-rate'

/** Best voice for the language: the right locale first, then the better-sounding engines. */
export function pickVoice(voices: SpeechSynthesisVoice[], lang: CookLanguage): SpeechSynthesisVoice | undefined {
  const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-')
  const score = (v: SpeechSynthesisVoice) => {
    const l = norm(v)
    let s = 0
    if (lang === 'hi') {
      if (l === 'hi-in') s += 10
      else if (l.startsWith('hi')) s += 8
      else return -1
    } else {
      if (l === 'en-in') s += 10
      else if (l.startsWith('en')) s += 4
      else return -1
    }
    const n = v.name.toLowerCase()
    if (/google|neural|natural|enhanced|premium|siri/.test(n)) s += 3
    if (/lekha|veena|rishi|isha|kiyara/.test(n)) s += 2 // Apple's Indian voices
    if (/compact|eloquence/.test(n)) s -= 2
    return s
  }
  return voices
    .map((v) => [v, score(v)] as const)
    .filter(([, s]) => s >= 0)
    .sort((a, b) => b[1] - a[1])[0]?.[0]
}

function useVoices(supported: boolean) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => (supported ? window.speechSynthesis.getVoices() : []))
  useEffect(() => {
    if (!supported) return
    const load = () => setVoices(window.speechSynthesis.getVoices())
    load()
    window.speechSynthesis.addEventListener?.('voiceschanged', load)
    // some phones never fire the event; look again shortly
    const t = setTimeout(load, 800)
    return () => {
      clearTimeout(t)
      window.speechSynthesis.removeEventListener?.('voiceschanged', load)
    }
  }, [supported])
  return voices
}

export function useSpeech() {
  const supported = canSpeak()
  const voices = useVoices(supported)
  const [speaking, setSpeaking] = useState<string | null>(null)
  const [partKey, setPartKey] = useState<string | null>(null)
  const [partIndex, setPartIndex] = useState(0)
  const [rate, setRateState] = useState<SpeechRate>(() => {
    try {
      return (localStorage.getItem(RATE_KEY) as SpeechRate) || 'slow'
    } catch {
      return 'slow'
    }
  })
  const run = useRef(0)

  useEffect(() => () => {
    if (supported) window.speechSynthesis.cancel()
  }, [supported])

  const stop = useCallback(() => {
    run.current++
    if (supported) window.speechSynthesis.cancel()
    setSpeaking(null)
    setPartKey(null)
  }, [supported])

  const setRate = useCallback((r: SpeechRate) => {
    setRateState(r)
    try {
      localStorage.setItem(RATE_KEY, r)
    } catch {
      /* private mode */
    }
  }, [])

  /** Speak a text or a list of sentences. Tapping the same id again stops it. */
  const speak = useCallback(
    (id: string, what: string | SpeechPart[], lang: CookLanguage) => {
      if (!supported) return
      const wasThis = speaking === id
      run.current++
      window.speechSynthesis.cancel()
      if (wasThis) {
        setSpeaking(null)
        setPartKey(null)
        return
      }
      const parts: SpeechPart[] = (typeof what === 'string' ? splitSentences(what).map((text): SpeechPart => ({ text })) : what).filter((p) => p.text.trim())
      if (!parts.length) return
      const me = run.current
      const voice = pickVoice(voices.length ? voices : window.speechSynthesis.getVoices(), lang)
      setSpeaking(id)
      const say = (i: number) => {
        if (run.current !== me) return
        if (i >= parts.length) {
          setSpeaking(null)
          setPartKey(null)
          return
        }
        setPartIndex(i)
        setPartKey(parts[i].key ?? null)
        const u = new SpeechSynthesisUtterance(parts[i].text)
        u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
        if (voice) u.voice = voice
        u.rate = RATE[rate]
        u.onend = () => setTimeout(() => say(i + 1), 220) // a small breath between sentences
        u.onerror = () => {
          if (run.current === me) {
            setSpeaking(null)
            setPartKey(null)
          }
        }
        window.speechSynthesis.speak(u)
      }
      say(0)
    },
    [supported, speaking, voices, rate],
  )

  /** True when the phone has no voice for this language (it would read Hindi badly or not at all). */
  const missingVoice = (lang: CookLanguage) => supported && voices.length > 0 && !pickVoice(voices, lang)

  return { supported, speaking, partKey, partIndex, speak, stop, rate, setRate, missingVoice }
}

/** Split long text into sentences on । . ! ? so each utterance stays short. */
export function splitSentences(text: string): string[] {
  // no look-behind: older iPhones can't parse it and the whole app would fail to load
  return text
    .replace(/([।.!?])\s+/g, '$1\n')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}
