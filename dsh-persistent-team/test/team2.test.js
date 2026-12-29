import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { EvidenceBook, automatic, rules, keepBetter, describeRow } from '../evidence.js'
import { Runner, plan, promptFor, advance } from '../engine.js'
import { stepName, batch, jobTable, isQuestion, stopChoice, lockedFields } from '../workflow.js'
import { guardFor } from '../index.js'
import { randomUUID } from 'node:crypto'

const cwd = path.resolve('demo')
const metric = { path: 'report.txt', field: 'sampleCount', op: 'gte', target: 60 }
const signal = new AbortController().signal
const fakeFS = (version = 'v1') => ({
  resolve: async (p, opt) => path.resolve(opt.cwd || cwd, p),
  processPath: (p) => p,
  contains: (a, b) => !path.relative(a, b).startsWith('..'),
  stat: async () => ({ type: 'file', version }),
})
const observe = (book, text, extra = {}, stamp = { kind: 'present', version: 'v1' }) => {
  const lines = text.split('\n').map((text, i) => ({ number: i + 1, text }))
  book.capture(
    { offset: 1, totalLines: lines.length, path: path.join(cwd, 'report.txt'), lines, ...extra },
    stamp,
  )
}
const evaluate = async (text, c = { metrics: [metric] }, extra = {}, fs = fakeFS()) => {
  let book = new EvidenceBook(c, cwd)
  observe(book, text, extra)
  return book.verify(fs, signal)
}
test('checks are narrow, accept comparisons in Chinese and symbols, and do not infer arbitrary prose', () => {
  assert.deepEqual(automatic('count 至少为 60。\n错误数≤0；ratio=0.98'), [
    { field: 'count', op: 'gte', target: 60 },
    { field: '错误数', op: 'lte', target: 0 },
    { field: 'ratio', op: 'eq', target: 0.98 },
  ])
  assert.deepEqual(automatic('页面效果理想，不得低于正常流畅度；sampleCount >= 1 or 2'), [])
  assert.equal(rules({ acceptance: 'sampleCount ≥ 60', metrics: [metric] }).length, 1)
})
test('45 vs 60 cannot be made to pass by reporting 61', async () => {
  const result = await evaluate('sampleCount: 45', { acceptance: 'sampleCount 至少为 60。' })
  assert.equal(result.ok, false)
  assert.match(describeRow(result.rows[0]), /实际 45.*相差 15/)
  assert.equal((await evaluate('sampleCount: 62')).ok, true)
})
test('single top-level JSON numbers, exact equalities and thresholds', async () => {
  for (const [op, target, expect] of [
    ['gte', 1.4, true],
    ['lte', 1.4, false],
    ['eq', 1.5, true],
    ['eq', 0, false],
  ]) {
    const result = await evaluate('{"sampleCount":1.5}', { metrics: [{ ...metric, op, target }] })
    assert.equal(result.ok, expect)
    assert.equal(result.rows[0].value, 1.5)
  }
  assert.equal((await evaluate('sampleCount = 6.2e1')).ok, true)
  assert.equal(
    (await evaluate('{"sampleCount":0.1}', { metrics: [{ ...metric, op: 'eq', target: 0.1 }] })).ok,
    true,
  )
})
test('ambiguous, partial, non-numeric, out of range and malformed data never pass', async () => {
  for (const invalid of [
    'sampleCount：61\nsampleCount: 45',
    'sampleCount: 61ms',
    'sampleCount: NaN',
    'not_sampleCount: 65',
    'sampleCount: 1e999',
    'sampleCount: 9007199254740993',
    '{"sampleCount":"61"}',
    '{"sampleCount":45,"sampleCount":61}',
    '{"sampleCount":45,"\\u0073ampleCount":61}',
    '{"wrapper":{"sampleCount":65}}',
    '{"sampleCount":61',
    '{"sampleCount":60.000000000000000001}',
    '{"sampleCount":60,"nest":{"sampleCount":45}}',
  ]) {
    assert.equal((await evaluate(invalid)).ok, false, invalid)
  }
  for (const extra of [
    { offset: 2 },
    { totalLines: 3 },
    { path: path.join(cwd, 'other.txt') },
    { path: path.resolve(cwd, '../report.txt') },
  ]) {
    assert.equal((await evaluate('sampleCount: 61', undefined, extra)).ok, false)
  }
  assert.equal((await evaluate('sampleCount: 62\nabc... (line truncated to 4 chars)')).ok, false)
})
test('two files with a common key require explicit selection', async () => {
  for (const pinned of [true, false]) {
    const book = new EvidenceBook(pinned ? { metrics: [metric] } : { acceptance: 'sampleCount >= 60' }, cwd)
    observe(book, 'sampleCount: 61')
    observe(book, 'sampleCount: 12', { path: path.join(cwd, 'other.txt') })
    assert.equal((await book.verify(fakeFS(), signal)).ok, pinned)
  }
})
test('all explicit conditions must pass in the same round', async () => {
  const c = {
    metrics: [metric, { ...metric, field: 'errors', op: 'eq', target: 0 }],
    proof: { path: 'report.txt', contains: 'FINISH' },
  }
  assert.equal((await evaluate('sampleCount: 62\nerrors: 0\nFINISH', c)).ok, true)
  assert.equal((await evaluate('sampleCount: 62\nerrors: 1\nFINISH', c)).ok, false)
  assert.equal((await evaluate('sampleCount: 62\nerrors: 0', c)).ok, false)
})
test('reads must refer to the same observed version, including a final stat and re-read', async () => {
  const c = { proof: { path: 'report.txt', contains: 'OK' } }
  const b = new EvidenceBook(c, cwd)
  observe(b, 'OK')
  assert.equal((await b.verify(fakeFS(), signal)).matchedLine, 1)
  assert.equal((await b.verify(fakeFS('v2'), signal)).ok, false)
  observe(b, 'BAD', {}, { kind: 'present', version: 'v2' })
  assert.equal((await b.verify(fakeFS('v2'), signal)).ok, false)
  observe(b, 'OK', {}, { kind: 'present', version: 'v2' })
  assert.equal((await b.verify(fakeFS('v2'), signal)).ok, true)
  observe(b, 'OK', {}, null)
  assert.equal((await b.verify(fakeFS(), signal)).ok, false)
})
test('changed path, missing file, broken FS, foreign path, cancelled work cannot produce a receipt', async () => {
  for (const fs of [
    {},
    { ...fakeFS(), stat: async () => undefined },
    { ...fakeFS(), contains: () => false },
    { ...fakeFS(), processPath: () => path.resolve('elsewhere') },
  ]) {
    assert.equal((await evaluate('sampleCount: 61', undefined, {}, fs)).ok, false)
  }
  const b = new EvidenceBook({}, cwd)
  observe(b, 'Hello')
  assert.equal((await b.verify(fakeFS('v2'), signal)).ok, false)
  await assert.rejects(b.verify(fakeFS(), AbortSignal.abort()))
})
test('candidate retention is opt-in, bounded, and prefers verified or closer results', async () => {
  const c = { metrics: [metric], archivePath: 'report.txt' }
  const a = (await evaluate('sampleCount: 45', c)).snapshot,
    b = (await evaluate('sampleCount: 50', c)).snapshot
  assert.equal(keepBetter(a, b), b)
  a.passed = true
  assert.equal(keepBetter(a, b), a)
  assert.equal((await evaluate('sampleCount: 60')).snapshot, undefined)
  assert.equal((await evaluate('sampleCount: 70\n' + 'x'.repeat(66000), c)).ok, false)
})
const route = { provider: 'mock', model: 'example' }
const config = {
  goal: 'test',
  acceptance: 'read report',
  minutes: 1,
  rounds: 3,
  requireTool: true,
  planner: route,
  reviewer: route,
  tasks: [1, 2, 3].map((n) => ({ title: 'investigate ' + n, route, readOnly: n < 3 })),
  blind: true,
  parallel: true,
}
function fixture() {
  const t = new Map()
  t.put = async (s, v) => t.set(s, structuredClone(v))
  return t
}
test('a planned read-only pair respects capacity, and never groups writable jobs', () => {
  assert.deepEqual(batch({ config, step: 1 }, 2), [1, 2])
  assert.deepEqual(batch({ config, step: 1 }, 1), [1])
  assert.deepEqual(batch({ config, step: 2 }, 3), [2])
  assert.deepEqual(batch({ config, step: 3 }, 2), [3])
  assert.deepEqual(batch({ config, step: 1 }, 0), [1])
  assert.equal(stepName(1, config), '只读调查 1')
  for (const bad of ['write', 'bash', 'pwsh', 'edit', 'agent_team', 'pt_dispatch'])
    assert(guardFor('research', bad))
  assert.equal(guardFor('research', 'read'), undefined)
})
test('actual parallel jobs finish in deterministic order even with a slower first reader', async () => {
  let active = 0,
    peak = 0
  const r = new Runner({
    table: fixture(),
    check: async () => {},
    capacity: () => 3,
    run: async (_, j) => {
      active++
      peak = Math.max(peak, active)
      if (j.step >= 3) assert.equal(active, 1)
      await new Promise((res) => setTimeout(res, j.step === 1 ? 30 : 3))
      active--
      return {
        tools: ['read'],
        report: { status: j.step === 4 ? 'pass' : 'ready', summary: 's', next: '', evidence: 'e' },
      }
    },
  })
  await r.command('s', { action: 'start', rev: null, config })
  await r.live.get('s').done
  assert.equal(peak, 2)
  assert.equal(r.get('s').state, 'done')
  assert.deepEqual(
    r.get('s').history.map((h) => h.step),
    [0, 1, 2, 3, 4],
  )
})
test('blind reviewers cannot see earlier conclusions or the chat handoff', () => {
  const prior = { round: 1, step: 4, report: { status: 'retry', next: 'SECRET_FEEDBACK' } }
  const current = { round: 2, step: 1, report: { status: 'ready', summary: 'SECRET_WORKER' } }
  const j = {
    config,
    step: 4,
    round: 2,
    history: [prior, current],
    deadline: Date.now(),
    dialog: { request: 'brief', handoff: 'SECRET_BACKSTORY' },
  }
  assert.doesNotMatch(promptFor(j), /SECRET_/)
  assert.match(promptFor({ ...j, config: { ...config, blind: false } }), /SECRET_WORKER/)
})
test('chat mode is opt-in and an optional reviewer can be selected without workers', () => {
  const chat = {
    mode: 'chat',
    goal: '',
    acceptance: '',
    tasks: [],
    requireTool: false,
    rounds: 1,
    minutes: 60,
  }
  assert(plan.safeParse(chat).success)
  assert(plan.safeParse({ ...chat, reviewer: route }).success)
  assert(!plan.safeParse({ ...chat, tasks: config.tasks }).success)
  assert(!plan.safeParse({ ...chat, mode: undefined }).success)
  for (const path of [
    '../evil.txt',
    'foo/../bar',
    '/tmp/abc',
    'D:\\dir\\file',
    'a\\..\\b',
    'foo:stream',
    'x\u0000',
    '\\\\host\\file',
  ])
    assert(!plan.safeParse({ ...chat, metrics: [{ ...metric, path }] }).success, path)
})
test('resume cannot turn read-only work into writes or lower a threshold', () => {
  const a = lockedFields(config)
  assert.notEqual(a, lockedFields({ ...config, tasks: config.tasks.map((t) => ({ ...t, readOnly: false })) }))
  assert.notEqual(a, lockedFields({ ...config, metrics: [metric] }))
  assert.notEqual(a, lockedFields({ ...config, mode: 'chat' }))
  assert.equal(a, lockedFields({ ...config, minutes: 90, planner: { ...route, model: 'other' } }))
})
test('failed measurement overrides a false positive review and informs repair', async () => {
  const j = { config: { ...config, metrics: [metric] }, history: [], state: 'running', round: 1, step: 4 }
  const input = {
    child: randomUUID(),
    report: { status: 'pass', summary: 'OK', evidence: '61', next: '' },
    tools: ['read'],
    verification: await evaluate('sampleCount: 45'),
  }
  advance(j, input, Date.now())
  assert.equal(j.round, 2)
  assert.equal(j.history[0].report.status, 'retry')
  assert.match(j.history[0].report.next, /相差 15/)
})
test('progress-only questions, stops and mixed messages are separated', () => {
  for (const s of ['现在做到哪一步了？', '进度怎么样了', '目前进度', '还要多久？', 'progress'])
    assert(isQuestion(s), s)
  for (const s of ['现在做到哪一步了？顺便修改一下', '再算一次', '文件不对', '任务变更', '继续'])
    assert(!isQuestion(s), s)
  assert.equal(stopChoice('请先暂停任务'), 'pause')
  assert.equal(stopChoice('停止执行'), 'stop')
  assert.equal(stopChoice('取消保存按钮'), null)
})
test('legacy job remains intact if migration fails, and is moved after durable success', async () => {
  const v1 = fixture(),
    v2 = fixture()
  v1.set('a', { id: 1 })
  const store = jobTable(v2, v1)
  const put = v2.put
  v2.put = async () => {
    throw Error('disk')
  }
  await assert.rejects(store.put('a', { id: 2 }))
  assert.equal(store.get('a').id, 1)
  v2.put = put
  await store.put('a', { id: 2 })
  assert.equal(store.get('a').id, 2)
  assert.equal(v1.has('a'), false)
  assert.equal([...store.entries()].length, 1)
})
