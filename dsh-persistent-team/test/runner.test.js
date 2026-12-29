import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Runner, plan, Problem, promptFor, record } from '../engine.js'
import { bridge, guardFor, observe, endpoint } from '../index.js'
import path from 'node:path'
import { Readable } from 'node:stream'
import { setImmediate as tick } from 'node:timers/promises'

const sid = 'session-test'
const route = (model, provider = 'one') => ({ provider, model })
const config = {
  goal: '实现空表处理',
  acceptance: '所有测试通过',
  requireTool: true,
  minutes: 10,
  rounds: 3,
  planner: route('a'),
  reviewer: route('c'),
  tasks: [
    { title: '构建', route: route('b', 'two') },
    { title: '测试', route: route('b') },
  ],
}
const start = (changes = {}) => ({ action: 'start', config: { ...config, ...changes }, rev: null })
const resume = (job, changes = {}) => ({
  action: 'resume',
  config: { ...job.config, ...changes },
  rev: job.rev,
})
function output(status, extra = {}) {
  return {
    report: {
      status,
      summary: '完成步骤',
      evidence: '观察到结果',
      next: status === 'retry' ? '修正空值' : '',
      ...extra,
    },
    tools: ['read'],
  }
}
function runner(options = {}) {
  const table = new Map()
  table.put = async (s, j) => table.set(s, structuredClone(j))
  return new Runner({
    table,
    check: () => {},
    run: async (s, j) => output(j.step === 3 ? 'pass' : 'ready'),
    ...options,
  })
}
async function end(r) {
  await r.live.get(sid)?.done
  return r.get(sid)
}
const hold = (s, j, r, child, signal) =>
  new Promise((_, reject) => {
    signal.throwIfAborted()
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  })

test('two providers, same model id, feedback, final pass and durable report', async () => {
  const seen = [],
    prompts = []
  const r = runner({
    run: async (s, j, m) => {
      seen.push(m.provider + '/' + m.model)
      prompts.push(promptFor(j))
      return output(j.step < 3 ? 'ready' : j.round === 1 ? 'retry' : 'pass')
    },
  })
  await r.command(sid, start())
  const j = await end(r)
  assert.deepEqual(seen, ['one/a', 'two/b', 'one/b', 'one/c', 'one/a', 'two/b', 'one/b', 'one/c'])
  assert.match(prompts[4], /修正空值/)
  assert.equal(j.state, 'done')
  assert.equal(j.history.length, 8)
  assert.deepEqual(record.parse(JSON.parse(JSON.stringify(j))), j)
})
test('a worker cannot approve its own work', async () => {
  const r = runner({ run: async () => output('pass') })
  await r.command(sid, start())
  const j = await end(r)
  assert.equal(j.state, 'paused')
  assert.equal(j.step, 0)
  assert.equal(j.history.length, 0)
})
test('evidence, tool and optional literal are enforced independently', async () => {
  for (const bad of [
    { tools: [] },
    { report: { ...output('pass').report, evidence: '' } },
    { matchedLine: undefined },
  ]) {
    const r = runner({
      run: async (s, j) => (j.step === 3 ? { ...output('pass'), matchedLine: 1, ...bad } : output('ready')),
    })
    await r.command(sid, start({ proof: { path: 'test.txt', contains: 'successful' } }))
    const j = await end(r)
    assert.equal(j.state, 'paused')
    assert.equal(j.step, 3)
  }
})
test('proof only accepts a successful native read of the precise file', () => {
  const target = path.resolve('result.txt')
  const entry = { stage: 'review', target, proof: { contains: 'passed' }, tools: new Set() }
  const value = { path: target, lines: [{ number: 9, text: 'all passed' }] }
  observe(entry, { name: 'read' }, { value, isError: true })
  observe(entry, { name: 'read' }, { value: { ...value, path: target + '.old' } })
  observe(entry, { name: 'grep' }, { value })
  observe(entry, { name: 'read' }, { value: { ...value, lines: [{ text: 'failed', number: 8 }] } })
  assert.equal(entry.matchedLine, undefined)
  observe(entry, { name: 'read' }, { value })
  assert.equal(entry.matchedLine, 9)
})
test('round ceiling requires explicit extension and repeated advice pauses', async () => {
  const r = runner({ run: async (s, j) => output(j.step === 3 ? 'retry' : 'ready') })
  await r.command(sid, start({ rounds: 1 }))
  let j = await end(r)
  assert.equal(j.state, 'paused')
  assert.equal(j.calls, 4)
  await assert.rejects(r.command(sid, resume(j)), /增加/)
  await r.command(sid, resume(j, { rounds: 4 }))
  j = await end(r)
  assert.match(j.message, /空转/)
  assert.equal(j.calls, 8)
  assert.equal(j.round, 3)
})
test('deadline drops late success even when a backend ignores abort', async () => {
  let now = 1000
  const r = runner({
    now: () => now,
    run: async () => {
      now += 60001
      return output('ready')
    },
  })
  await r.command(sid, start({ minutes: 1 }))
  const j = await end(r)
  assert.match(j.message, /时间预算/)
  assert.equal(j.history.length, 0)
})
test('pause cancels active child and resume preserves earlier work', async () => {
  const r = runner({ run: (s, j, ...args) => (j.step === 1 ? hold(s, j, ...args) : output('ready')) })
  const old = await r.command(sid, start())
  await tick()
  const j = await r.command(sid, { action: 'pause', id: old.id })
  assert.equal(j.state, 'paused')
  assert.equal(j.step, 1)
  assert.equal(j.history.length, 1)
  await assert.rejects(r.command(sid, resume(j, { goal: '更换目标' })), /不能改动/)
  r.run = async (s, j) => output(j.step === 3 ? 'pass' : 'ready')
  const tasks = [{ ...config.tasks[0], route: route('replacement') }, config.tasks[1]]
  await r.command(sid, { ...resume(j, { tasks }), note: '核对上次修改' })
  const done = await end(r)
  assert.equal(done.state, 'done')
  assert.equal(done.history[1].route.model, 'replacement')
  assert.equal(done.calls, 5)
  assert.equal(done.history[0].child, j.history[0].child)
})
test('same directory cannot run twice, changed workspace fails closed', async () => {
  let root = 'A'
  const r = runner({ directory: () => root, run: hold })
  const j = await r.command(sid, start())
  await assert.rejects(r.command('other', start()), /目录/)
  const paused = await r.command(sid, { action: 'pause', id: j.id })
  root = 'B'
  await assert.rejects(r.command(sid, resume(paused)), /改变/)
})
test('restart is paused and never dispatches automatically', async () => {
  const r = runner({ run: hold })
  await r.command(sid, start())
  await tick()
  const next = runner({ run: () => assert.fail('automatic dispatch') })
  next.table.set(sid, r.get(sid))
  await r.close()
  await next.recover()
  const j = next.get(sid)
  assert.equal(j.state, 'paused')
  assert.equal(j.step, 0)
  assert.ok(j.activeChild)
  assert.equal(next.live.size, 0)
})
test('stale controls, double start, stop and clear', async () => {
  const r = runner({ run: hold })
  const a = r.command(sid, start())
  await assert.rejects(r.command(sid, start()))
  const j = await a
  await assert.rejects(r.command(sid, { action: 'stop', id: 'another' }))
  const stopped = await r.command(sid, { action: 'stop', id: j.id })
  assert.equal(stopped.state, 'stopped')
  await assert.rejects(r.command(sid, resume(stopped)))
  await assert.rejects(r.command(sid, { action: 'clear', rev: j.rev }))
  assert.equal(await r.command(sid, { action: 'clear', rev: stopped.rev }), null)
})
test('all unique model + effort choices preflight before work', async () => {
  let calls = 0
  const r = runner({
    check: (s, m) => {
      if (m.reasoningEffort === 'invalid') throw new Problem('unsupported')
    },
    run: () => {
      calls++
    },
  })
  await assert.rejects(
    r.command(sid, start({ reviewer: { ...config.planner, reasoningEffort: 'invalid' } })),
    /unsupported/,
  )
  assert.equal(calls, 0)
  assert.equal(r.get(sid), null)
})
test('config boundaries', () => {
  for (const partial of [
    { goal: ' ' },
    { rounds: 31 },
    { minutes: 0 },
    { minutes: 1441 },
    { minutes: 1.5 },
    { tasks: [] },
    { tasks: Array(9).fill(config.tasks[0]) },
    { planner: { ...config.planner, key: 'bad' } },
    { proof: { path: '../foo', contains: 'a' } },
    { proof: { path: 'C:/foo', contains: 'a' } },
  ])
    assert.equal(plan.safeParse({ ...config, ...partial }).success, false)
})
test('role guards apply to managed children only', () => {
  assert.equal(guardFor(undefined, 'write'), undefined)
  for (const stage of ['review', 'plan']) {
    assert.equal(guardFor(stage, 'read'), undefined)
    assert.ok(guardFor(stage, 'write'))
    assert.ok(guardFor(stage, 'pwsh'))
  }
  assert.ok(guardFor('work', 'subagent'))
  assert.ok(guardFor('work', 'bash', { run_in_background: true }))
  assert.equal(guardFor('work', 'write'), undefined)
})
function harness() {
  let routes = null
  const agent = {
    id: sid,
    status: 'idle',
    session: { header: {}, requestHeader: () => undefined },
    options: route('a'),
  }
  const ctx = {
    agents: { get: () => agent },
    get: (k) => (k === 'subagentModelSelection' ? { current: () => undefined } : undefined),
    tools: { get: () => ({}) },
    subagents: {
      getProvider: () => ({
        capabilities: { agentOptions: true, outputSchema: true, depthLimit: true },
        prepareContinuable() {},
      }),
    },
    llm: {
      listProviders: () => [
        { id: 'one', name: 'A' },
        { id: 'two', name: 'B' },
      ],
      listModels: async (p) => {
        if (p === 'two') throw Error('offline')
        return [
          { id: 'a', name: 'A' },
          { id: 'b', name: 'B' },
        ]
      },
      resolveModelInfo: async () => ({
        reasoning: { efforts: [{ id: 'high', name: '高' }] },
        irrelevantSecret: 'secret',
      }),
      resolveCallConfig: async (c) => c,
    },
  }
  return { adapter: bridge(ctx, { stateOf: () => routes }, new Map()), authorize: (v) => (routes = v) }
}
test('built-in selector, parent fallback, allowlisted custom models and disabled entries', async () => {
  const { adapter, authorize } = harness(),
    signal = new AbortController().signal
  const before = await adapter.catalog(sid)
  assert.equal(before.parentOnly, true)
  assert.deepEqual(
    before.models.map((m) => m.allowed),
    [true, false],
  )
  await assert.rejects(adapter.check(sid, route('b'), signal))
  await assert.rejects(adapter.details(sid, route('b')))
  authorize([route('b'), route('custom', 'two')])
  const after = await adapter.catalog(sid)
  assert.deepEqual(
    after.models.filter((m) => m.allowed).map((m) => m.model),
    ['b', 'custom'],
  )
  assert.equal(after.models.at(-1).listed, false)
  const info = await adapter.details(sid, route('b'))
  assert.equal(info.efforts[0].id, 'high')
  assert.equal(JSON.stringify(info).includes('secret'), false)
  await adapter.check(sid, route('custom', 'two'), signal)
  await assert.rejects(adapter.check(sid, route('a'), signal))
})
test('reject unauthenticated, non-owner, cross-site, oversized or malformed requests', async () => {
  async function request(admit, headers = {}, src = '{}') {
    const req = Readable.from([src])
    req.method = 'POST'
    req.headers = { 'content-type': 'application/json', 'x-dsh-persistent-team': '1', ...headers }
    const res = {
      writeHead(code) {
        this.status = code
      },
      end() {},
    }
    await endpoint({ connection: { admit: () => admit } }, {}, {})(req, res)
    return res.status
  }
  const owner = { peer: { principal: { kind: 'owner' } } }
  assert.equal(await request({ rejection: 401 }), 401)
  assert.equal(await request({ peer: { principal: { kind: 'guest' } } }), 403)
  assert.equal(await request(owner, { 'sec-fetch-site': 'cross-site' }), 403)
  assert.equal(await request(owner, { 'x-dsh-persistent-team': '' }), 403)
  assert.equal(await request(owner, {}, 'x'.repeat(65537)), 413)
  assert.equal(await request(owner, {}, '{'), 400)
})

function oldSession() {
  const old = 'session-old',
    other = 'session-new',
    m = route('new-model')
  const agents = new Map()
  const links = new Map()
  links.put = async (s, id) => links.set(s, id)
  let enabled = true,
    allowedModels = [m]
  const ctx = {
    agents: { get: (id) => agents.get(id) },
    tools: { get: () => ({}) },
    subagents: {
      getProvider: () => ({
        capabilities: { agentOptions: true, outputSchema: true, depthLimit: true },
        prepareContinuable() {},
      }),
    },
    workspaceRegistry: { archivedSessionIds: [], list: () => [{ sessionIds: [old, other] }] },
    llm: {
      listProviders: () => [{ id: 'one', name: 'One' }],
      listModels: async () => [{ id: 'new-model', name: 'New' }],
      resolveCallConfig: async (c) => c,
    },
    workingDirectory: { ensure: (a) => a.dir },
    get: (k) =>
      k === 'subagentModelSelection' ? { current: () => ({ enabled, allowedModels }) } : undefined,
  }
  for (const id of [old, other])
    agents.set(id, {
      id,
      ctx,
      dir: process.cwd(),
      status: 'idle',
      options: route('original'),
      session: {
        header: { agentPreset: 'standard' },
        requestHeader: () => undefined,
        models: id === old ? null : [m],
      },
    })
  const build = () => bridge(ctx, { stateOf: (s) => s.models }, new Map(), links)
  return {
    old,
    other,
    m,
    ctx,
    links,
    agents,
    build,
    enabled: (v) => {
      enabled = v
    },
    routes: (v) => {
      allowedModels = v
    },
  }
}
test('old session works alone; guidance distinguishes disabled, missing and new-session authorization', async () => {
  const { old, m, links, build, enabled, routes } = oldSession()
  const adapter = build()
  const signal = new AbortController().signal
  await adapter.check(old, route('original'), signal)
  assert.equal(links.size, 0)
  enabled(false)
  assert.equal(adapter.authorization(old, m), 'disabled')
  enabled(true)
  routes([])
  assert.equal(adapter.authorization(old, m), 'missing')
  routes([m])
  assert.equal(adapter.authorization(old, m), 'new-session')
  await assert.rejects(adapter.check(old, m, signal))
})
test('association survives restart, only covers missing routes, cannot amend old policy', async () => {
  const { old, other, m, ctx, links, agents, build, routes } = oldSession()
  const signal = new AbortController().signal
  await build().bind(old, other, m)
  const adapter = build(),
    helper = agents.get(other)
  agents.delete(other)
  ctx.sessionController = { resolveAgent: async (id) => agents.set(id, helper) }
  const catalog = await adapter.catalog(old)
  assert.equal(catalog.linkActive, true)
  assert.equal(catalog.models.find((x) => x.model === m.model).linked, true)
  assert.equal(catalog.models.find((x) => x.model === 'original').linked, undefined)
  await adapter.check(old, m, signal)
  await adapter.check(old, route('original'), signal)
  assert.equal(agents.get(old).session.models, null)
  routes([])
  await assert.rejects(adapter.check(old, m, signal))
  await adapter.bind(old, null)
  assert.equal(links.size, 0)
  assert.equal(agents.size, 2)
})
test('do not borrow another workspace, preset, sandbox or occupied conversation', async () => {
  const { old, other, m, ctx, agents, build } = oldSession()
  const adapter = build(),
    helper = agents.get(other)
  const bind = () => adapter.bind(old, other, m)
  ctx.workspaceRegistry.archivedSessionIds.push(other)
  await assert.rejects(bind)
  ctx.workspaceRegistry.archivedSessionIds = []
  helper.dir = path.resolve('elsewhere')
  await assert.rejects(bind)
  helper.dir = process.cwd()
  helper.session.header.agentPreset = 'different'
  await assert.rejects(bind)
  helper.session.header.agentPreset = 'standard'
  helper.ctx = {
    get: (k) => (k === 'sandboxPolicy' ? { resolve: () => ({ mode: 'different' }) } : undefined),
  }
  await assert.rejects(bind)
  helper.ctx = ctx
  helper.session.requestHeader = () => ({ config: m })
  await assert.rejects(bind)
  helper.session.requestHeader = () => undefined
  ctx.workspaceRegistry.list = () => [{ sessionIds: [old] }, { sessionIds: [other] }]
  await assert.rejects(bind)
})
