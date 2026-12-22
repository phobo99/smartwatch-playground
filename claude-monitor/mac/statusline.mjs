// Claude Code status line: saves usage for the watch and prints one short line.
// Whatever happens it exits 0.
const quit = () => process.exit(0)
process.on('uncaughtException', quit)
process.on('unhandledRejection', quit)
setTimeout(quit, 1000).unref()

const { recordStatus } = await import('./state.mjs')
const chunks = []
for await (const chunk of process.stdin) chunks.push(chunk)
const input = JSON.parse(Buffer.concat(chunks))

const parts = [
  ['5h', input.rate_limits?.five_hour?.used_percentage],
  ['7d', input.rate_limits?.seven_day?.used_percentage],
  ['ctx', input.context_window?.used_percentage],
].filter(([, value]) => Number.isFinite(value)).map(([name, value]) => `${name} ${Math.round(value)}%`)
console.log([input.model?.display_name, ...parts].filter(Boolean).join(' · '))
recordStatus(input)
