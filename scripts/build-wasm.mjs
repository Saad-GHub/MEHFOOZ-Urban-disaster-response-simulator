// Compiles the C++ engine to WebAssembly. Run "npm run setup:wasm" once before this.
import { spawnSync } from 'node:child_process'
import { flags, sources } from './cpp-files.mjs'

const output = 'src/engine/engine.wasm'
const result = spawnSync(
  'python',
  [
    '-m', 'ziglang', 'c++', '-target', 'wasm32-wasi', '-mexec-model=reactor', '-O2', '-s', '-fno-exceptions',
    ...flags, 'cpp/src/web_api.cpp', ...sources, '-o', output,
  ],
  { stdio: 'inherit', env: { ...process.env, PYTHONPATH: '.tools' } },
)
if (result.status === 0) console.log(`Built ${output}`)
process.exit(result.status ?? 1)
