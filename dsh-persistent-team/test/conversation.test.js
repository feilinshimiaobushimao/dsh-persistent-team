import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as tick } from 'node:timers/promises'
import { Conversation } from '../conversation.js'
import { Runner } from '../engine.js'
import { guardFor } from '../index.js'
import { turnProblem } from '../workflow.js'
import { inlineCriteria, effectivePlan, rules } from '../evidence.js'

const sid = 'original'
const message = (text) => ({ role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text }] })
const signal = AbortSignal.timeout(60000)
async function lab() {
  const handlers = {},
    registry = new Map(),
    messages = []
  const agent = {
    id: sid,
    session: { header: {} },
    status: 'idle',
    model: { current: () => ({ provider: 'demo', model: 'low' }) },
    inbox: { nextStep: [], nextTurn: [] },
    ctx: {
      tools: {
        register(tool) {
          registry.set(tool.name, tool)
          return () => registry.delete(tool.name)
        },
      },
    },
    steer: (m) => messages.push(m),
    cancel: () => {},
  }
  const ctx = {
    agents: { get: () => agent },
    get: () => undefined,
    tools: { get: () => undefined },
    on: (event, callback) => {
      handlers[event] = callback
    },
    llm: { resolveCallConfig: async () => ({}) },
  }
  const control = new Conversation(ctx)
  const table = new Map()
  table.put = async (k, j) => table.set(k, structuredClone(j))
  const adapter = { directory: async () => process.cwd(), catalog: async () => ({}) }
  const runner = new Runner({ table, conversation: control, ...adapter })
  control.attach(runner, adapter, guardFor)
  const command = (s) => control.command(agent, s)
  const step = async (t = '') => {
    const messages = t ? [message(t)] : []
    if (t) handlers['agent/inbox/inserted']({ agent, message: messages[0] })
    return handlers['agent/pre-step']({ agent, messages, signal }, async () => ({ kind: 'enter', messages }))
  }
  const checkpoint = async (change = {}, commit = true) => {
    const exec = { agent, signal, name: 'pt_checkpoint' }
    const value = await registry
      .get(exec.name)
      .execute(
        {
          decision: 'complete',
          summary: 'result',
          evidence: 'work',
          challenge: 'tested',
          next: '',
          ...change,
        },
        exec,
      )
    control.observe(exec, { isError: !commit, value })
    return value
  }
  const stopping = () => handlers['agent/turn-stopping']({ agent, signal })
  const finish = async (kind = 'completed') => {
    const live = runner.live.get(sid)
    handlers['session/event'](agent.session, { type: 'turn/end', data: { reason: { kind } } })
    await live?.done
    return runner.get(sid)
  }
  assert.equal((await command('on 5')).kind, 'success')
  return { command, control, runner, agent, step, registry, messages, checkpoint, stopping, finish }
}

test('arming is silent, ordinary input starts the main session, closing cleans up tools', async () => {
  const m = await lab()
  assert.equal(m.messages.length, 0)
  assert(m.registry.has('pt_checkpoint'))
  assert(!m.registry.has('pt_dispatch'))
  const first = await m.step('核对已有对话的工作')
  assert.match(first.messages.at(-1).content[0].text, /核对已有对话/)
  await m.checkpoint()
  assert(m.control.guard({ agent: m.agent, name: 'write' }))
  await m.stopping()
  assert.equal((await m.finish()).state, 'done')
  assert.equal(m.registry.size, 0)
  assert.equal(m.runner.live.size, 0)
})
test('a chat progress question preserves the initial goal; revisions replace prior acceptance', async () => {
  const m = await lab()
  await m.step('核对报告')
  await m.checkpoint()
  await m.step('现在做到哪一步了？')
  assert.equal(m.runner.get(sid).dialog.changes, '')
  await m.step('额外核对图例')
  assert.equal(m.runner.get(sid).dialog.request, '核对报告')
  assert.equal(m.runner.get(sid).dialog.changes, '额外核对图例')
  assert.equal(m.runner.get(sid).dialog.submitted, false)
  assert.equal(m.control.guard({ agent: m.agent, name: 'read' }), undefined)
  await m.command('pause')
  assert.equal(m.runner.get(sid).state, 'paused')
})
test('an error result cannot conclude successfully, and two nudges are a hard limit', async () => {
  const m = await lab()
  await m.step('核验')
  await m.checkpoint({}, false)
  await m.stopping()
  await m.step()
  await m.stopping()
  await m.step()
  await m.stopping()
  await tick()
  assert.equal(m.messages.length, 2)
  assert.equal(m.runner.get(sid).state, 'paused')
})
test('no report or late success after cancellation, and resume needs a deliberate action', async () => {
  const m = await lab()
  await m.step('检查')
  await m.checkpoint()
  await m.stopping()
  assert.equal((await m.finish('aborted')).state, 'paused')
  assert.equal(m.messages.length, 0)
  assert.equal((await m.command('resume')).kind, 'success')
  assert.equal(m.messages.length, 1)
  await m.command('off')
  assert.equal(m.runner.get(sid).state, 'stopped')
})
test('an inline threshold pins the source file and rejects a self-attested number', async () => {
  const m = await lab()
  await m.step('检查样本\n验收：report.txt#sampleCount ≥ 60')
  const j = m.runner.get(sid)
  assert.deepEqual(rules(effectivePlan(j)), [
    { field: 'sampleCount', path: 'report.txt', op: 'gte', target: 60 },
  ])
  assert.match(await m.checkpoint({ evidence: 'sampleCount: 61' }), /没有唯一读数/)
  await m.command('pause')
})
test('inline syntax is opt-in and cannot weaken explicit panel rules', () => {
  assert.equal(inlineCriteria('source text\na=1\nsummary\n收到：sampleCount >= 60'), '')
  assert.equal(inlineCriteria('验收：../other.txt#a >= 12'), '')
  const j = { config: { acceptance: 'ok >= 60' }, dialog: { inline: '验收：ok >= 12' } }
  assert.equal(rules(effectivePlan(j))[0].target, 60)
})
test('blocked response can close with no false success', async () => {
  const m = await lab()
  await m.step('查询')
  await m.checkpoint({ decision: 'blocked', next: '需要用户选择版本' })
  await m.stopping()
  const j = await m.finish()
  assert.equal(j.state, 'paused')
  assert.match(j.message, /需要用户选择版本/)
})
test('empty evidence or no counterexample and repeated no-change work never pass', async () => {
  const m = await lab()
  await m.step('核对')
  assert.match(await m.checkpoint({ challenge: '' }), /反例/)
  assert.match(await m.checkpoint({ evidence: '' }), /实际证据/)
  await m.checkpoint({ challenge: '' })
  await m.stopping()
  assert.equal((await m.finish()).state, 'paused')
})
test('the session is not handed off to a second scheduler', async () => {
  const m = await lab()
  await m.step('分工')
  for (const name of [
    'subagent',
    'subagent_fork',
    'create_goal',
    'workflow',
    'agent_team',
    'persistent_checkpoint',
  ])
    assert(m.control.guard({ agent: m.agent, name }))
  assert.equal(m.control.guard({ agent: { id: 'unrelated' }, name: 'write' }), undefined)
  await m.command('pause')
})
test('interruption diagnostics distinguish missing credentials, rate limits and output limits', () => {
  const secret = 'test-message-not-for-user'
  for (const [r, pattern] of [
    [{ kind: 'max-tokens' }, /输出/],
    [{ error: { code: 'MISSING_CREDENTIAL', message: secret } }, /登录/],
    [{ error: { status: 429 } }, /限流/],
    [{ error: { status: 402 } }, /额度/],
  ]) {
    const hint = turnProblem(r)
    assert.match(hint, pattern)
    assert(!hint.includes(secret))
  }
})
