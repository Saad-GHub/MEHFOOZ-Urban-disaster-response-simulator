// Light or dark theme, saved in the browser.
import { useSyncExternalStore } from 'react'
import type { Theme } from '../map/mapStyle'

const THEME_KEY = 'mehfooz-theme'
const listeners = new Set<() => void>()
let theme: Theme = (localStorage.getItem(THEME_KEY) as Theme | null)
  ?? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')

function apply() {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b1a22' : '#eef1ec')
}
apply()

export function setTheme(next: Theme) {
  theme = next
  localStorage.setItem(THEME_KEY, next)
  apply()
  listeners.forEach((listener) => listener())
}

export function useTheme() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => listeners.delete(listener) },
    () => theme,
  )
}
