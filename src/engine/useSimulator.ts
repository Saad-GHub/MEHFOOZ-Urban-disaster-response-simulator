import { useCallback, useState } from 'react'
import type { Engine } from './engine'
import type { Answer, Command, State } from './types'

// The number goes up when the saved commands change their form
const STORAGE_KEY = 'mehfooz-islamabad-2'

// The browser saves the successful commands. Running them again after a reload
// rebuilds every C++ structure.
let savedCommands: Command[] = []

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedCommands))
  } catch {
    // Storage can be blocked; the simulator still works
  }
}

/** Runs the saved commands once, before the first render. */
export function restoreSession(engine: Engine): State {
  try {
    savedCommands = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    for (const command of savedCommands) engine(command)
  } catch {
    savedCommands = []
  }
  if (savedCommands.length === 0) {
    savedCommands = [['SCENARIO', 'EARTHQUAKE']]
    engine(savedCommands[0])
  }
  return engine(['STATE']).state
}

/** One line of the engine console. */
export interface LogEntry {
  id: number
  time: string
  line: string
  ok: boolean
  message: string
}

let nextLogId = 1

export interface Simulator {
  state: State
  /** Runs a command that changes the city, then saves it. */
  run: <T = unknown>(...command: Command) => Answer<T>
  /** Runs a command that only reads. */
  ask: <T = unknown>(...command: Command) => Answer<T>
  /** Newest first. */
  log: LogEntry[]
  record: (command: Command, answer: Answer) => void
}

export function useSimulator(engine: Engine, initialState: State): Simulator {
  const [state, setState] = useState(initialState)
  const [log, setLog] = useState<LogEntry[]>([])

  const record = useCallback((command: Command, answer: Answer) => {
    const entry: LogEntry = {
      id: nextLogId++,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      line: command.join('|'),
      ok: answer.ok,
      message: answer.message,
    }
    setLog((entries) => [entry, ...entries].slice(0, 60))
  }, [])

  const run = useCallback(<T,>(...command: Command) => {
    const answer = engine<T>(command)
    if (answer.ok) {
      if (command[0] === 'SCENARIO') savedCommands = []
      savedCommands.push(command)
      save()
      setState(answer.state)
    }
    record(command, answer)
    return answer
  }, [engine, record])

  const ask = useCallback(<T,>(...command: Command) => engine<T>(command), [engine])

  return { state, run, ask, log, record }
}
