#!/usr/bin/env node
// Runs a command, then records its name, duration and exit code for the watch:
//   node mac/notify.mjs [--name=build] -- <command> [args...]
// The command runs without a shell, so aliases and shell functions do not work here.
// Exits with the command's own exit code.
import { spawn } from 'node:child_process'
import { constants } from 'node:os'
import { jobName, recordJob } from './jobs.mjs'
import { push } from './ntfy.mjs'

function parse(args) {
  const split = args.indexOf('--')
  const own = split >= 0 ? args.slice(0, split) : []
  const command = split >= 0 ? args.slice(split + 1) : args
  const named = own.find((a) => a.startsWith('--name='))
  return { command, name: named ? named.slice(7) : jobName(command) }
}

function run(command) {
  return new Promise((resolve) => {
    const child = spawn(command[0], command.slice(1), { stdio: 'inherit' })
    // Ctrl+C reaches the command by itself; other signals are passed on.
    // Either way this process stays to write down the result.
    process.on('SIGINT', () => {})
    for (const sig of ['SIGTERM', 'SIGHUP']) process.on(sig, () => child.kill(sig))
    child.on('error', (err) => {
      console.error(`notify: ${err.message}`)
      resolve(err.code === 'ENOENT' ? 127 : 126)
    })
    child.on('exit', (code, signal) => resolve(code ?? 128 + (constants.signals[signal] || 1)))
  })
}

async function main() {
  const { command, name } = parse(process.argv.slice(2))
  if (!command.length) {
    console.error('usage: node mac/notify.mjs [--name=...] -- <command> [args...]')
    process.exit(2)
  }
  const start = Date.now()
  const code = await run(command)
  const job = recordJob({ name, start, end: Date.now(), code })
  await push(job)
  process.exit(code)
}

if (import.meta.main) main()
