import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { createApp } from './app.mjs'

test('production Express app serves the SPA and API on one origin without swallowing API 404s', async (t) => {
  const frontendDirectory = await mkdtemp(join(tmpdir(), 'period-pal-render-'))
  await writeFile(join(frontendDirectory, 'index.html'), '<!doctype html><div id="root">Period Pal</div>')
  await writeFile(join(frontendDirectory, 'app.js'), 'window.periodPal = true')
  t.after(() => rm(frontendDirectory, { recursive: true, force: true }))

  const app = createApp({ verifyToken: async () => ({ user: { id: 'test-user' }, client: {} }), frontendDirectory })
  const server = createServer(app)
  const address = await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => resolve(server.address()))
  })
  t.after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections() }))
  const origin = `http://127.0.0.1:${address.port}`

  const page = await fetch(`${origin}/`, { headers: { accept: 'text/html' } })
  assert.equal(page.status, 200)
  assert.match(await page.text(), /id="root"/)
  const route = await fetch(`${origin}/cycle-history`, { headers: { accept: 'text/html' } })
  assert.equal(route.status, 200)
  assert.match(await route.text(), /Period Pal/)
  const asset = await fetch(`${origin}/app.js`)
  assert.equal(asset.status, 200)
  assert.match(await asset.text(), /periodPal/)
  const health = await fetch(`${origin}/api/health`)
  assert.deepEqual(await health.json(), { success: true, status: 'ok' })
  const missingApi = await fetch(`${origin}/api/no-such-route`, { headers: { authorization: 'Bearer test-token' } })
  assert.equal(missingApi.status, 404)
  assert.match(missingApi.headers.get('content-type'), /application\/json/)
})
