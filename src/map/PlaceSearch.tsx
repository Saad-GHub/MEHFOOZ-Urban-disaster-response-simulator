// Finds a place by name with the C++ hash table.
import { Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PageProps } from '../pages/PageProps'

export default function PlaceSearch({ state, ask, onFound }: Pick<PageProps, 'state' | 'ask'> & { onFound: (id: number) => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { if (open) input.current?.focus() }, [open])

  // Sent by Ctrl+K in App.tsx
  useEffect(() => {
    const openSearch = () => setOpen(true)
    window.addEventListener('open-place-search', openSearch)
    return () => window.removeEventListener('open-place-search', openSearch)
  }, [])

  function find(event: React.FormEvent) {
    event.preventDefault()
    const name = text.trim()
    if (!name) return
    const answer = ask<{ place: number; bucket: number; steps: number }>('FIND', name)
    const checks = `${answer.data.steps} check${answer.data.steps === 1 ? '' : 's'}`
    if (answer.ok) {
      onFound(answer.data.place)
      setNote(`Hash table: bucket ${answer.data.bucket}, found after ${checks}`)
      setText('')
    } else {
      setNote(`Hash table: bucket ${answer.data.bucket}, ${checks}. No place called "${name}".`)
    }
  }

  return (
    <form className={open ? 'place-search open' : 'place-search'} onSubmit={find} role="search">
      <button
        type="button"
        className="place-search-icon"
        aria-label={open ? 'Close place search' : 'Find a place by name (Ctrl+K)'}
        title="Find a place (Ctrl+K)"
        aria-expanded={open}
        onClick={() => { setOpen(!open); setNote('') }}
      >
        {open ? <X size={18} /> : <Search size={18} />}
      </button>
      <input
        ref={input}
        list="place-names"
        placeholder="Type a place, then Enter"
        aria-label="Place name"
        tabIndex={open ? 0 : -1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}
      />
      <datalist id="place-names">
        {state.locations.map((item) => <option key={item.id} value={item.name} />)}
      </datalist>
      {open && note && <p className="place-search-note" role="status">{note}</p>}
    </form>
  )
}
