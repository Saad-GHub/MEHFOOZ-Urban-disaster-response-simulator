// Short sounds made with the Web Audio API.
const STORAGE_KEY = 'mehfooz-muted'

let context: AudioContext | null = null
let muted = localStorage.getItem(STORAGE_KEY) === 'yes'

export const isMuted = () => muted

export function setMuted(value: boolean) {
  muted = value
  localStorage.setItem(STORAGE_KEY, value ? 'yes' : 'no')
}

/** Plays notes one after another. Each note is [frequency in Hz, length in seconds]. */
function play(notes: [number, number][], type: OscillatorType, volume: number) {
  if (muted) return
  context ??= new AudioContext()
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = type
  oscillator.connect(gain).connect(context.destination)

  let time = context.currentTime
  gain.gain.setValueAtTime(volume, time)
  for (const [frequency, length] of notes) {
    oscillator.frequency.linearRampToValueAtTime(frequency, time + length * 0.4)
    time += length
  }
  gain.gain.linearRampToValueAtTime(0, time)
  oscillator.start()
  oscillator.stop(time)
}

export const sounds = {
  siren: () => play([[660, 0.28], [940, 0.28], [660, 0.28], [940, 0.28]], 'sine', 0.06),
  ring: () => play([[880, 0.08], [1100, 0.08], [880, 0.08], [1100, 0.08], [880, 0.08], [1100, 0.08]], 'square', 0.025),
  done: () => play([[520, 0.07], [780, 0.12]], 'sine', 0.05),
  problem: () => play([[220, 0.12], [160, 0.18]], 'triangle', 0.09),
}
