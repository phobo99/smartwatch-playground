// Claude Code command hook: event JSON on stdin -> session state file.
// Whatever happens it prints nothing and exits 0, so it can never affect Claude.
const quit = () => process.exit(0)
process.on('uncaughtException', quit)
process.on('unhandledRejection', quit)
setTimeout(quit, 1000).unref()

const { record } = await import('./state.mjs')
const chunks = []
for await (const chunk of process.stdin) chunks.push(chunk)
record(JSON.parse(Buffer.concat(chunks)), process.env.CLAUDE_PROJECT_DIR)
quit()
