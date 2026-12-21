// Compiles the C++ code with g++ and runs it.
// Usage: node scripts/build-native.mjs console | tests
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { flags, sources } from './cpp-files.mjs'

const target = process.argv[2]
const mainFile = target === 'tests' ? 'cpp/tests/tests.cpp' : 'cpp/src/console_main.cpp'
const output = resolve('build', target + (process.platform === 'win32' ? '.exe' : ''))

mkdirSync('build', { recursive: true })
const compile = spawnSync(
  'g++',
  [...flags, '-Wall', '-Wextra', '-static', mainFile, ...sources, '-o', output],
  { stdio: 'inherit' },
)
if (compile.error) console.error('g++ was not found. Install MinGW and add it to PATH.')
if (compile.status !== 0) process.exit(1)

process.exit(spawnSync(output, { stdio: 'inherit' }).status ?? 1)
