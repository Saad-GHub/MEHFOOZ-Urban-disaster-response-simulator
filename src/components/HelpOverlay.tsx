// List of keyboard shortcuts.
import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { pages } from './Header'

const keys: [string[], string][] = [
  [['Ctrl', 'K'], 'Find a place by name (hash table)'],
  [['1', '–', String(pages.length)], 'Open a page: ' + pages.map((page, index) => `${index + 1} ${page.name}`).join(', ')],
  [['Ctrl', 'Z'], 'Undo (stack)'],
  [['Ctrl', 'Y'], 'Redo'],
  [['F'], 'Presentation mode: full screen, bigger text'],
  [['Right click'], 'On the map: report, route, evacuate or add a place'],
  [['?'], 'Show or hide this list'],
  [['Esc'], 'Close'],
]

export default function HelpOverlay({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])

  return (
    <dialog ref={dialog} className="help" onClose={onClose} onClick={(event) => { if (event.target === dialog.current) onClose() }}>
      <div className="section-title">
        <h2>Keyboard shortcuts</h2>
        <button className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button>
      </div>
      <dl>
        {keys.map(([combo, about]) => (
          <div key={about}>
            <dt>{combo.map((key, index) => (key === '–' ? <span key={index}>–</span> : <kbd key={index}>{key}</kbd>))}</dt>
            <dd>{about}</dd>
          </div>
        ))}
      </dl>
    </dialog>
  )
}
