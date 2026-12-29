import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bridge } from '../index.js'
import { schemaFor } from '../engine.js'
import { selection, reporting, activation, installReportTool, commitReport } from '../compat.js'

const sid = 'existing'
const child = 'one-child'
const parent = { provider: 'team', model: 'main' }
const extra = { provider: 'team', model: 'extra' }
const signal = new AbortController().signal
const job = {
  directory: process.cwd(),
  round: 1,
  step: 0,
  history: [],
  config: { tasks: [{ title: 'test' }], goal: 'demo', rounds: 2, acceptance: 'demo' },
  deadline: Date.now() + 60000,
}
const answer = { status: 'ready', summary: 'OK', evidence: '', next: '' }
function host() {
  const agent = {
    id: sid,
    session: { header: {} },
    model: { current: () => parent },
    options: extra,
    status: 'idle',
  }
  let routes = [extra, parent]
  const provider = {
    continuable: true,
    inheritsParentContext: false,
    capabilities: { agentOptions: true, depthLimit: true },
  }
  const active = new Map()
  const ctx = {
    on() {},
    get: (k) => (k === 'subagentModelSelection' ? { allowedRoutes: () => routes } : undefined),
    agents: { get: (id) => (id === sid ? agent : undefined) },
    sessionController: { resolveAgent: () => assert.fail('stale link accessed') },
    tools: { get: () => ({}) },
    subagents: { getProvider: () => provider, resolveMaxDepth: () => 3 },
    workingDirectory: { ensure: async () => job.directory },
    llm: {
      listProviders: () => [{ id: 'team', name: '演示' }],
      listModels: () => [parent, extra].map((r) => ({ id: r.model, name: r.model })),
      resolveCallConfig: async (r) => r,
    },
  }
  const frozen = { stateOf: () => assert.fail('stale policy accessed') }
  const links = new Map([[sid, 'stale']])
  const api = bridge(ctx, frozen, active, links)
  return {
    ctx,
    agent,
    api,
    active,
    links,
    provider,
    set: (r) => {
      routes = r
    },
  }
}

test('live settings grant and revoke access in the original conversation, ignoring old links', async () => {
  const { api, set, links } = host()
  const list = await api.catalog(sid)
  assert.equal(list.liveAuthorization, true)
  assert.equal(list.linkActive, false)
  assert.equal(list.linkId, undefined)
  assert.equal(api.linkedId(sid), undefined)
  assert.equal(api.authorization(sid, extra), 'allowed')
  await api.check(sid, extra, signal)
  set([parent])
  assert.equal(api.authorization(sid, extra), 'missing')
  await assert.rejects(api.check(sid, extra, signal), { status: 403 })
  await assert.rejects(api.bind(sid, 'stale', extra), /无需关联/)
  assert.equal(links.get(sid), 'stale')
  set(undefined)
  assert.equal(api.authorization(sid, extra), 'disabled')
  assert.equal(api.authorization(sid, parent), 'allowed')
  set([extra])
  assert.equal(api.authorization(sid, extra), 'allowed')
  assert.equal(api.authorization(sid, parent), 'missing')
})

test('grant revoked during preflight blocks execution', async () => {
  const { ctx, api, set } = host()
  ctx.llm.resolveCallConfig = async () => set([parent])
  await assert.rejects(api.check(sid, extra, signal), { status: 403 })
})

test('modern parent selection never falls back to stale creation options or frozen grants', () => {
  const { ctx, agent, set } = host()
  set(undefined)
  agent.model.current = () => undefined
  assert.deepEqual(selection(ctx, agent).routes, [])
  ctx.get = () => undefined
  agent.session.requestHeader = () => ({ config: extra })
  assert.deepEqual(selection(ctx, agent, { stateOf: () => [extra] }).routes, [])
})

test('transitional hosts may have both model.current and frozen request headers', () => {
  const { ctx, agent } = host()
  agent.session.requestHeader = () => ({ config: extra })
  ctx.get = () => ({ current: () => ({ enabled: false }) })
  const legacy = selection(ctx, agent, { stateOf: () => [parent] })
  assert.equal(legacy.live, false)
  assert.deepEqual(legacy.parent, extra)
  assert.deepEqual(legacy.routes, [parent])
  ctx.get = () => ({ allowedRoutes: () => [extra] })
  assert.equal(selection(ctx, agent).live, true)
  assert.deepEqual(selection(ctx, agent).parent, parent)
})

test('both activation layouts use one call, even when starting it throws', async () => {
  const { ctx, agent } = host()
  let count = 0
  ctx.subagents.startActivation = async (spec) => {
    count++
    assert.equal(spec.parent, agent)
    assert.equal(spec.childId, child)
    assert.equal(spec.request.parent, agent)
    assert.equal(spec.request.prompt, spec.prompt)
    assert.equal(spec.request.outputSchema, spec.outputSchema)
    assert.deepEqual(spec.outputSchema, schemaFor(job))
    assert.equal(spec.agentOptions.model, extra.model)
    throw Error('interrupted')
  }
  await assert.rejects(activation(ctx, agent, job, extra, child, signal, 'label', 'native'), /interrupted/)
  assert.equal(count, 1)
})

test('spawn capability checks accept both provider generations and reject inherited contexts', () => {
  const { ctx, agent, provider } = host()
  assert.equal(reporting(ctx, agent), 'scoped')
  provider.capabilities.outputSchema = true
  assert.equal(reporting(ctx, agent), 'native')
  delete provider.continuable
  provider.prepareContinuable = () => {}
  assert.equal(reporting(ctx, agent), 'native')
  provider.inheritsParentContext = true
  assert.equal(reporting(ctx, agent), undefined)
  provider.inheritsParentContext = false
  delete provider.capabilities.depthLimit
  assert.equal(reporting(ctx, agent), undefined)
})

function scoped() {
  let tool
  const entry = { schema: schemaFor(job) }
  const agent = {
    id: child,
    ctx: {
      tools: {
        register(t) {
          tool = t
        },
      },
    },
  }
  const exec = { agent, concludeTurn() {} }
  installReportTool(agent, {})
  assert.equal(tool, undefined)
  installReportTool(agent, entry)
  return { entry, tool, exec }
}
test('scoped reports require a direct call by the selected child with role-correct fields', async () => {
  const { tool, exec, entry } = scoped()
  await assert.rejects(tool.execute(answer, { ...exec, agent: { id: 'other' } }))
  await assert.rejects(tool.execute(answer, { ...exec, parent: {} }))
  await assert.rejects(tool.execute({ ...answer, status: 'pass' }, exec))
  await assert.rejects(tool.execute({ ...answer, undeclared: true }, exec))
  assert.equal(entry.staged, undefined)
  assert.equal(entry.report, undefined)
})
test('only a matching successful tool result commits, failed reports can be corrected', async () => {
  const { tool, exec, entry } = scoped()
  const result = { value: await tool.execute(answer, exec), isError: false }
  commitReport(entry, { ...exec }, result)
  assert.equal(entry.report, undefined)
  await assert.rejects(tool.execute(answer, exec))
  commitReport(entry, exec, { ...result, isError: true })
  assert.equal(entry.report, undefined)
  const retry = { ...exec }
  await tool.execute(answer, retry)
  commitReport(entry, retry, result)
  assert.deepEqual(entry.report, answer)
  await assert.rejects(tool.execute(answer, exec))
})
test('0.4 never accepts plain text, foreign structured fields, or reports from an aborted stage', async () => {
  const { ctx, api, active } = host()
  ctx.subagents.startActivation = ({ childId, outputSchema }) => {
    assert.equal(outputSchema, undefined)
    assert.ok(active.get(childId)?.schema)
    return {
      childId,
      result: { stopReason: 'completed', structured: answer, output: [JSON.stringify(answer)] },
    }
  }
  await assert.rejects(api.run(sid, job, extra, child, signal), /结构化报告/)
  assert.equal(active.size, 0)
  ctx.subagents.startActivation = ({ childId }) => {
    active.get(childId).report = answer
    return { childId, result: { stopReason: 'aborted' } }
  }
  await assert.rejects(api.run(sid, job, extra, child, signal), /结构化报告/)
  assert.equal(active.size, 0)
})

test('a missing settings service never revives frozen grants even if requestHeader still exists', async () => {
  const { ctx, agent, api } = host()
  agent.session.requestHeader = () => ({ config: extra })
  ctx.get = () => undefined
  const info = await api.catalog(sid)
  assert.equal(info.policyAvailable, false)
  assert.equal(api.authorization(sid, extra), 'unknown')
  assert.equal(api.authorization(sid, parent), 'allowed')
  await assert.rejects(api.check(sid, extra, signal), { status: 403 })
})
test('malformed or unavailable live permissions fail closed without leaking host exceptions', async () => {
  const { ctx, api, set } = host()
  set([{ model: 'extra' }])
  await assert.rejects(api.catalog(sid), /授权格式/)
  ctx.get = () => ({
    allowedRoutes() {
      throw Error('internal text')
    },
  })
  await assert.rejects(
    api.check(sid, extra, signal),
    (err) => err.message.includes('无法读取') && !err.message.includes('internal text'),
  )
})
