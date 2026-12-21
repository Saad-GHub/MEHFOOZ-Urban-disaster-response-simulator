// Engine console: send text commands straight to the C++ engine.
import { CornerDownLeft, Terminal } from 'lucide-react'
import { useRef, useState } from 'react'
import type { PageProps } from './PageProps'
import type { Command } from '../engine/types'
import type { LogEntry, Simulator } from '../engine/useSimulator'

// These commands only read, so they do not change the city or the undo stack
const readOnly = ['STATE', 'SEARCH', 'ROUTE', 'PATHS', 'TRAVERSE', 'REPAIR', 'FIND']

const examples: { line: string; about: string }[] = [
  { line: 'ROUTE|DIJKSTRA|13', about: 'Shortest route from Faizabad to a safe zone' },
  { line: 'ROUTE|BFS|13', about: 'Route with the fewest roads' },
  { line: 'FIND|pims hospital', about: 'Hash table lookup by name' },
  { line: 'REPAIR', about: 'Kruskal + Union-Find repair plan' },
  { line: 'SEARCH|104', about: 'Linked list scan and AVL search' },
  { line: 'TRAVERSE|LEVEL', about: 'Level order walk of the disaster tree' },
  { line: 'SORT|urgency', about: 'Merge sort on the linked list' },
  { line: 'DISPATCH|URGENT', about: 'Take the top of the max heap' },
  { line: 'UNDO', about: 'Pop the undo stack' },
]

interface Props extends PageProps {
  log: LogEntry[]
  record: Simulator['record']
}

export default function ConsolePage({ act, ask, log, record }: Props) {
  const [text, setText] = useState('')
  const [reply, setReply] = useState<{ line: string; json: string } | null>(null)
  const input = useRef<HTMLInputElement>(null)

  function send(line: string) {
    const command: Command = line.split('|').map((field) => field.trim())
    command[0] = String(command[0]).toUpperCase()
    if (!command[0]) return
    if (readOnly.includes(String(command[0]))) {
      const answer = ask(...command)
      record(command, answer)
      setReply({ line, json: JSON.stringify({ ok: answer.ok, message: answer.message, data: answer.data }, null, 2) })
    } else {
      act(...command)
      setReply(null)
    }
    setText('')
    input.current?.focus()
  }

  return (
    <div className="page console-page">
      <div className="page-title">
        <div>
          <h2><Terminal size={26} aria-hidden /> Engine console</h2>
          <p className="muted">
            Every button sends one line like these to <code>CommandRunner.cpp</code>. The C++ engine answers in JSON.
          </p>
        </div>
      </div>

      <div className="console-grid">
        <section className="terminal">
          <form className="terminal-input" onSubmit={(event) => { event.preventDefault(); send(text) }}>
            <span aria-hidden>&gt;</span>
            <input
              ref={input}
              aria-label="Command"
              placeholder="ROUTE|DIJKSTRA|13"
              autoComplete="off"
              spellCheck={false}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <button className="icon-button" aria-label="Send command"><CornerDownLeft size={18} /></button>
          </form>

          {reply && (
            <div className="terminal-reply">
              <p className="muted">Answer to <code>{reply.line}</code></p>
              <pre>{reply.json.length > 2400 ? `${reply.json.slice(0, 2400)}\n…` : reply.json}</pre>
            </div>
          )}

          <ol className="terminal-log" aria-label="Commands sent">
            {log.length === 0 && <li className="muted">Commands you send on any page appear here.</li>}
            {log.map((entry) => (
              <li key={entry.id} className={entry.ok ? '' : 'failed'}>
                <time>{entry.time}</time>
                <code>{entry.line}</code>
                <span>{entry.message || (entry.ok ? 'ok' : 'failed')}</span>
              </li>
            ))}
          </ol>
        </section>

        <aside className="panel">
          <h3>Try these</h3>
          <ul className="examples">
            {examples.map((example) => (
              <li key={example.line}>
                <button onClick={() => send(example.line)}>
                  <code>{example.line}</code>
                  <small>{example.about}</small>
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  )
}
