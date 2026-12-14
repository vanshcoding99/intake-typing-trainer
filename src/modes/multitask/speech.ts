import { useEffect, useState } from 'react'
import { useSettings } from '../../store/settings'

export const speechAvailable = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    if (!speechAvailable()) return
    const load = () =>
      setVoices(window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en')))
    load()
    window.speechSynthesis.addEventListener('voiceschanged', load)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load)
  }, [])
  return voices
}

/** Speak text with the chosen voice and rate. Returns false when speech is not available or sound is off. */
export function speak(text: string, onEnd?: () => void): boolean {
  const s = useSettings.getState()
  if (!speechAvailable() || !s.sound) return false
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = s.speechRate
  u.lang = 'en-CA'
  const v = window.speechSynthesis.getVoices().find((x) => x.voiceURI === s.voiceURI)
  if (v) u.voice = v
  if (onEnd) u.onend = onEnd
  window.speechSynthesis.speak(u)
  return true
}

export function stopSpeaking() {
  if (speechAvailable()) window.speechSynthesis.cancel()
}
