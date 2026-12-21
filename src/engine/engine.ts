// Loads the C++ engine (WebAssembly) and sends text commands to it.
import wasmUrl from './engine.wasm?url&inline'
import type { Answer, Command } from './types'

interface EngineExports {
  memory: WebAssembly.Memory
  _initialize(): void
  getInputBuffer(length: number): number
  runCommand(): number
}

export type Engine = <T = unknown>(command: Command) => Answer<T>

export async function loadEngine(): Promise<Engine> {
  const bytes = await (await fetch(wasmUrl)).arrayBuffer()

  // The engine does not use files, so these do nothing
  const system = { fd_close: () => 0, fd_seek: () => 0, fd_write: () => 0 }
  const { instance } = await WebAssembly.instantiate(bytes, { wasi_snapshot_preview1: system })
  const cpp = instance.exports as unknown as EngineExports
  cpp._initialize()

  return (command) => {
    // "|" separates the fields, so remove it from the text
    const line = command.map((field) => String(field).replace(/[|\r\n]+/g, ' ')).join('|')

    const input = new TextEncoder().encode(line)
    const inputAddress = cpp.getInputBuffer(input.length)
    new Uint8Array(cpp.memory.buffer).set(input, inputAddress)

    // The answer is a C string, so read until the zero byte
    const start = cpp.runCommand()
    const memory = new Uint8Array(cpp.memory.buffer)
    const end = memory.indexOf(0, start)
    return JSON.parse(new TextDecoder().decode(memory.subarray(start, end)))
  }
}
