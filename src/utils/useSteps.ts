import { useEffect, useState } from 'react'

export interface Steps {
  step: number
  total: number
  playing: boolean
  finished: boolean
  goTo: (step: number) => void
  toggle: () => void
}

/** Plays steps one by one. A new resetKey starts again. */
export function useSteps(total: number, resetKey: unknown, delay = 380): Steps {
  // Infinity = finished
  const [position, setPosition] = useState(Infinity)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!resetKey) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setPosition(reduceMotion ? Infinity : 0)
    setPlaying(!reduceMotion)
  }, [resetKey])

  useEffect(() => {
    if (!playing) return
    if (position >= total) {
      setPosition(Infinity)
      setPlaying(false)
      return
    }
    const timer = setTimeout(() => setPosition(position + 1), delay)
    return () => clearTimeout(timer)
  }, [playing, position, total, delay])

  const finished = position >= total
  return {
    step: Math.min(position, total),
    total,
    playing,
    finished,
    goTo: (step) => {
      setPlaying(false)
      setPosition(step >= total ? Infinity : step)
    },
    toggle: () => {
      if (finished) setPosition(0)
      setPlaying(finished || !playing)
    },
  }
}
