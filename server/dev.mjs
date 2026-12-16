import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const vitePath = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
const api = spawn(process.execPath, [fileURLToPath(new URL('./index.mjs', import.meta.url))], { cwd: fileURLToPath(root), stdio: 'inherit' })
const vite = spawn(process.execPath, [vitePath, '--host', '127.0.0.1'], { cwd: fileURLToPath(root), stdio: 'inherit' })
const children = [api, vite]

function stop() {
  for (const child of children) if (child.exitCode === null) child.kill()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
api.on('exit',(code)=>{if(code&&code!==0)console.error('Period Pal API stopped. Configure Supabase in .env and restart the API.')})
vite.on('exit',(code)=>{if(code&&code!==0)process.exitCode=code;stop()})
