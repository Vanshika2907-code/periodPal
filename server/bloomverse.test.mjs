import test from 'node:test'
import assert from 'node:assert/strict'
import { addBloomverseActivity, getBloomverseActivityIds, getBloomverseXp } from '../src/lib/bloomverseProgress.ts'

test('Bloomverse progress counts unique activities and ignores other settings', () => {
  const stored = ['stretch', 'pcosQuest:guide:cycle', 'pcosQuest:guide:cycle', 'pcosQuest:daily:2026-12-17']
  const ids = getBloomverseActivityIds(stored)
  assert.deepEqual(ids, ['guide:cycle', 'daily:2026-12-17'])
  assert.equal(getBloomverseXp(ids), 20)
})

test('Bloomverse activity saving is idempotent and preserves existing settings', () => {
  const stored = ['stretch', 'pcosQuest:guide:cycle']
  assert.deepEqual(addBloomverseActivity(stored, 'guide:cycle'), stored)
  assert.deepEqual(addBloomverseActivity(stored, 'guide:hormones'), ['stretch', 'pcosQuest:guide:cycle', 'pcosQuest:guide:hormones'])
})
