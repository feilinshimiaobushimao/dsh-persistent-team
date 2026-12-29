import { z } from 'zod'
import path from 'node:path'
import { EvidenceBook, effectivePlan } from './evidence.js'
import { jobTable } from './workflow.js'
import { Conversation } from './conversation.js'
import { Runner, Problem, keyOf, record, route, role, schemaFor, sessionKey } from './engine.js'
import { selection, policyMode, reporting, activation, installReportTool, commitReport } from './compat.js'

export const name = 'persistent-team'
export const inject = [
  'llm',
  'agents',
  'subagents',
  'tools',
  'sessionProjections',
  'storageDomain',
  'webServer',
  'connection',
  'workingDirectory',
  'workspaceRegistry',
  'sessionController',
]
export const API = '/persistent-team/v1'
export function observe(entry, exec, result, observation) {
  if (!entry || result.isError) return
  if (readTools.has(exec.name) || (entry.stage === 'work' && exec.name !== 'structured_output'))
    entry.tools.add(exec.name)
  if (entry.stage === 'review' && exec.name === 'read') entry.book?.capture(result.value, observation)
  if (entry.stage !== 'review' || !entry.proof || exec.name !== 'read') return
  const v = result.value
  if (typeof v?.path !== 'string' || !path.isAbsolute(v.path) || !Array.isArray(v.lines)) return
  if (path.relative(entry.target, v.path) !== '') return
  const line = v.lines.find((l) => typeof l.text === 'string' && l.text.includes(entry.proof.contains))
  if (Number.isSafeInteger(line?.number) && line.number > 0) entry.matchedLine = line.number
}
const readTools = new Set(['read', 'read_image', 'glob', 'grep'])
const safeTools = new Set([...readTools, 'structured_output', 'list_tools', 'list_subagent_models'])
const noDelegate =
  /^(subagent($|_)|workflow($|_)|ralph$|send_message$|schedule_|team_|agent_team|goal_|set_goal$|create_goal$|update_goal$|job_|spawn_agent$|background_|persistent_|pt_)/
const policySchema = z.array(route).min(1)
export function guardFor(stage, name, args = {}) {
  if (!stage) return
  if (stage !== 'work' && !safeTools.has(name))
    return '此阶段只允许 read、read_image、glob、grep 和 structured_output。请交给执行阶段完成修改及测试。'
  if (noDelegate.test(name) || args?.run_in_background === true || args?.background === true)
    return '持续任务禁止二次委派、调度和后台执行。'
}

function supported(ctx, agent) {
  return !!reporting(ctx, agent)
}
export function bridge(ctx, policy, active, links = new Map(), activity) {
  function access(sid) {
    const agent = ctx.agents.get(sid)
    if (!agent || agent.session.header.origin === 'subagent' || agent.options?.subagentDepth > 0)
      throw new Problem('请先打开顶层会话，再刷新持续任务。')
    return selection(ctx, agent, policy)
  }
  // A saved association never grants model access. Each child is created only
  // under the actual parent whose effective policy permits its route.
  const permits = (source, r) => source.routes.some((v) => keyOf(v) === keyOf(r))
  function sameWorkspace(sid, id) {
    const w = ctx.workspaceRegistry
    return (
      sid !== id &&
      !w.archivedSessionIds.includes(id) &&
      !w.archivedSessionIds.includes(sid) &&
      w.list().some((item) => item.sessionIds.includes(sid) && item.sessionIds.includes(id))
    )
  }
  function security(a) {
    const sandbox = a.ctx.get('sandboxPolicy')
    return JSON.stringify([
      a.ctx.get('permissionPresets')?.current(a.session),
      sandbox?.resolve({ session: a.session })?.mode,
      ctx.get('agentPresets')?.presetForSession(a.session) ?? a.session.header.agentPreset,
    ])
  }
  function linked(sid, id = links.get(sid)) {
    if (!id) return
    const source = access(sid)
    if (!source.frozen || !sameWorkspace(sid, id)) return
    const target = access(id)
    if (
      !target.frozen ||
      target.parentOnly ||
      target.agent.session.requestHeader() ||
      !supported(ctx, target.agent) ||
      security(source.agent) !== security(target.agent)
    )
      return
    const settings = ctx.get('subagentModelSelection')?.current()
    if (!settings?.enabled) return
    const enabled = new Set(settings.allowedModels.map(keyOf))
    return { ...target, routes: target.routes.filter((r) => enabled.has(keyOf(r))) }
  }
  async function restore(sid) {
    if (!ctx.agents.get(sid)) await ctx.sessionController.resolveAgent(sid)
    if (!access(sid).frozen) return
    const id = links.get(sid)
    if (!id || !sameWorkspace(sid, id)) return
    if (!ctx.agents.get(id)) await ctx.sessionController.resolveAgent(id)
    const target = linked(sid)
    if (!target) return
    const sig = AbortSignal.timeout(8000)
    if ((await directory(sid, sig)) !== (await directory(id, sig))) return
    return target
  }
  async function bind(sid, id, r) {
    if (!id) {
      await links.delete(sid)
      return
    }
    if (!access(sid).frozen) throw new Problem('当前授权方式无需关联会话。请核对原生子智能体设置。')
    if (!sameWorkspace(sid, id)) throw new Problem('只能关联同一工作区中的独立会话。')
    const target = linked(sid, id)
    if (!target || !permits(target, r) || target.agent.status !== 'idle')
      throw new Problem('关联失败。请确认新授权已生效，且两个会话的权限和预设一致。')
    const sig = AbortSignal.timeout(8000)
    if ((await directory(sid, sig)) !== (await directory(id, sig)))
      throw new Problem('两个会话的工作目录不同，不能关联。')
    await links.put(sid, id)
  }
  function parentFor(sid, r) {
    const source = access(sid)
    if (permits(source, r)) return source
    const target = linked(sid)
    if (target && permits(target, r)) return target
    throw new Problem(
      '当前未授权 ' + r.provider + ' / ' + r.model + '。请打开模型选择器，点击「如何授权」或更换型号。',
      403,
    )
  }
  function checkNow(sid, r, signal, withMain = false) {
    signal.throwIfAborted()
    const source = access(sid)
    const { agent, parent } = parentFor(sid, r)
    if (!supported(ctx, source.agent) || !supported(ctx, agent))
      throw new Problem('本会话没有可选模型的原生 spawn 子代理，请使用标准预设。')
    if (
      (agent.id !== sid && agent.status !== 'idle') ||
      (source.agent.status !== 'idle' && !activity?.permitted(sid, withMain))
    )
      throw new Problem('主会话正在运行。请等它结束后再继续。')
    if (!ctx.llm.listProviders().some((p) => p.id === r.provider))
      throw new Problem('模型未获本会话授权或供应商未就绪，请刷新后重新选择。')
    const inherited =
      r.reasoningEffort ??
      (r.provider === parent.provider && r.model === parent.model ? parent.reasoningEffort : undefined)
    return { agent, selection: { ...r, ...(inherited ? { reasoningEffort: inherited } : {}) } }
  }
  async function check(sid, r, signal, withMain = false) {
    const { selection, agent } = checkNow(sid, r, signal, withMain)
    if (agent.id !== sid && (await directory(sid, signal)) !== (await directory(agent.id, signal)))
      throw new Problem('关联会话的工作目录已改变。')
    try {
      await ctx.llm.resolveCallConfig(selection, signal)
    } catch {
      throw new Problem(
        '模型 ' + r.provider + ' / ' + r.model + ' 无法通过预检，请检查登录、供应商配置及型号。',
      )
    }
    checkNow(sid, r, signal, withMain)
  }
  async function details(sid, r) {
    parentFor(sid, r)
    try {
      const info = await ctx.llm.resolveModelInfo(r.provider, r.model, AbortSignal.timeout(10000))
      return {
        efforts: (info.reasoning?.efforts || []).map((e) => ({ id: e.id, name: e.name })),
        defaultEffort: info.reasoning?.defaultEffort,
        contextWindow: info.context?.contextWindow,
      }
    } catch {
      throw new Problem('无法查询该模型的能力，请核对供应商配置或换一个模型。')
    }
  }
  async function catalog(sid) {
    const helper = await restore(sid).catch(() => undefined)
    const source = access(sid)
    const { agent, parentOnly } = source
    const routes = [...source.routes, ...(helper?.routes ?? []).filter((r) => !permits(source, r))]
    const providers = ctx.llm.listProviders()
    const groups = await Promise.all(
      providers.map(async (p) => {
        const allowed = routes.filter((r) => r.provider === p.id)
        let models = [],
          timer
        try {
          models = await Promise.race([
            ctx.llm.listModels(p.id),
            new Promise((resolve) => {
              timer = setTimeout(() => resolve([]), 5000)
            }),
          ])
        } catch {
        } finally {
          clearTimeout(timer)
        }
        const permitted = new Set(allowed.map((r) => r.model))
        const choices = new Map(
          models.map((m) => [
            m.id,
            {
              provider: p.id,
              providerName: p.name,
              model: m.id,
              label: m.name,
              listed: true,
              allowed: permitted.has(m.id),
            },
          ]),
        )
        for (const r of allowed)
          if (!choices.has(r.model))
            choices.set(r.model, {
              provider: p.id,
              providerName: p.name,
              model: r.model,
              label: r.model,
              listed: false,
              allowed: true,
            })
        return [...choices.values()].sort((a, b) => Number(b.allowed) - Number(a.allowed))
      }),
    )
    const models = groups.flat()
    for (const item of models) if (item.allowed && !permits(source, item)) item.linked = true
    return {
      models,
      parentOnly,
      compatible: supported(ctx, agent),
      conversation: activity?.checkAgent(agent) || '',
      main: agent.model?.current?.() || source.parent,
      parallelAvailable: capacity(sid) > 1,
      liveAuthorization: source.live,
      linkId: source.frozen ? links.get(sid) : undefined,
      policyAvailable: source.frozen || source.live,
      linkActive: !!helper,
      unavailable: routes.filter((r) => !providers.some((p) => p.id === r.provider)).length,
    }
  }
  // Live permissions apply immediately. Frozen sessions may need an association.
  function authorization(sid, r) {
    const source = access(sid)
    if (permits(source, r)) return 'allowed'
    if (source.live) return source.parentOnly ? 'disabled' : 'missing'
    if (!source.frozen) return 'unknown'
    try {
      const helper = linked(sid)
      if (helper && permits(helper, r)) return 'allowed'
      const settings = ctx.get('subagentModelSelection')?.current()
      if (!settings) return 'unknown'
      if (!settings.enabled) return 'disabled'
      return settings.allowedModels.some((v) => keyOf(v) === keyOf(r)) ? 'new-session' : 'missing'
    } catch {
      return 'unknown'
    }
  }
  async function run(sid, job, r, child, signal) {
    const stage =
      job.step === 0
        ? 'plan'
        : job.step > job.config.tasks.length
          ? 'review'
          : job.config.tasks[job.step - 1].readOnly
            ? 'research'
            : 'work'
    if ((await directory(sid, signal)) !== job.directory) throw new Problem('工作目录发生变化，已暂停。')
    const { agent } = checkNow(sid, r, signal, !!job.dialog)
    const mode = reporting(ctx, agent)
    if (!mode) throw new Problem('宿主缺少所需的子代理能力，已停止分配。')
    const stamp = {
      stage,
      schema: mode === 'scoped' ? schemaFor(job) : undefined,
      tools: new Set(),
      book: stage === 'review' ? new EvidenceBook(effectivePlan(job), job.directory) : undefined,
      proof: job.config.proof,
      target: job.config.proof ? path.join(job.directory, job.config.proof.path) : undefined,
    }
    active.set(child, stamp)
    let handle, cleanup
    const cancel = () => {
      if (handle && !cleanup) {
        cleanup = Promise.resolve().then(() => handle.dispose())
        cleanup.catch(() => {})
      }
    }
    signal.addEventListener('abort', cancel, { once: true })
    try {
      const label = '持续任务 · ' + job.round + ' · ' + role(job)
      handle = await activation(ctx, agent, job, r, child, signal, label, mode)
      if (signal.aborted || handle.childId !== child) {
        cancel()
        throw new Problem('子代理启动中断。')
      }
      const result = await handle.result
      signal.throwIfAborted()
      const report = mode === 'native' ? result.structured : stamp.report
      if (result.stopReason !== 'completed' || !report)
        throw new Problem('子代理未正常提交结构化报告。请检查工具支持、额度和原生会话记录，再重试当前阶段。')
      const verification = stamp.book ? await stamp.book.verify(ctx.get('fs'), signal, job.round) : undefined
      const recheck =
        stamp.book && report.status === 'pass' && verification.ok
          ? async (freshSignal = signal) => {
              const stale = await stamp.book.current(ctx.get('fs'), freshSignal)
              if (stale) throw new Problem(stale)
            }
          : undefined
      return {
        report,
        verification,
        recheck,
        tools: [...stamp.tools].slice(0, 32),
        matchedLine: verification?.matchedLine,
        parent: agent.id,
      }
    } finally {
      signal.removeEventListener('abort', cancel)
      try {
        if (cleanup) await cleanup
      } finally {
        active.delete(child)
      }
    }
  }
  async function directory(sid, signal) {
    return path.resolve(await ctx.workingDirectory.ensure(access(sid).agent, signal))
  }
  function linkedId(sid) {
    if (!links.get(sid)) return
    const agent = ctx.agents.get(sid)
    if (agent && policyMode(ctx, agent) === 'frozen') return links.get(sid)
  }
  function capacity(sid) {
    const agent = ctx.agents.get(sid)
    const cap = agent && ctx.subagents.capacityOf?.(agent)
    if (cap) return Math.max(0, cap.limit - cap.running)
    // Early hosts publish the configured ceiling, and enforce occupancy in
    // startActivation itself. Never replay a partially launched batch.
    const legacy = ctx.subagents.config?.maxActiveSubagents?.get?.()
    return Number.isSafeInteger(legacy) ? legacy : 1
  }
  return { check, catalog, details, run, directory, authorization, bind, linkedId, capacity }
}

function send(res, status, value) {
  if (res.destroyed || res.writableEnded) return
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(JSON.stringify(value))
}
async function body(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''))
    throw new Problem('需要 JSON。', 415)
  const parts = []
  let size = 0
  for await (const part of req) {
    size += Buffer.byteLength(part)
    if (size > 65536) throw new Problem('请求过长。', 413)
    parts.push(Buffer.from(part))
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'))
  } catch {
    throw new Problem('无效 JSON。', 400)
  }
}
export function endpoint(ctx, runner, adapter) {
  return async (req, res) => {
    try {
      const admission = ctx.connection.admit(req)
      if ('rejection' in admission) throw new Problem('请从已登录的 Harness 打开。', admission.rejection)
      if (
        admission.peer.principal.kind !== 'owner' ||
        req.headers['x-dsh-persistent-team'] !== '1' ||
        req.headers['sec-fetch-site'] === 'cross-site'
      )
        throw new Problem('仅限 Harness 所有者在本应用操作。', 403)
      if (req.method !== 'POST') throw new Problem('请使用 POST。', 405)
      const data = await body(req)
      const sid = sessionKey.parse(data?.sessionId)
      if (data.action === 'catalog')
        return send(res, 200, { catalog: await adapter.catalog(sid), job: runner.get(sid) })
      if (data.action === 'details')
        return send(res, 200, { details: await adapter.details(sid, route.parse(data.route)) })
      if (data.action === 'authorization')
        return send(res, 200, { authorization: adapter.authorization(sid, route.parse(data.route)) })
      if (data.action === 'link' || data.action === 'unlink') {
        if (runner.live.has(sid) || runner.busy.has(sid)) throw new Problem('请先暂停任务。')
        runner.busy.add(sid)
        try {
          if (data.action === 'unlink') await adapter.bind(sid, null)
          else await adapter.bind(sid, sessionKey.parse(data.targetId), route.parse(data.route))
        } finally {
          runner.busy.delete(sid)
        }
        return send(res, 200, { catalog: await adapter.catalog(sid), job: runner.get(sid) })
      }
      if (data.action === 'status') return send(res, 200, { job: runner.get(sid) })
      return send(res, 200, { job: await runner.command(sid, data) })
    } catch (e) {
      if (e instanceof Problem) return send(res, e.status, { error: e.message })
      if (e instanceof z.ZodError)
        return send(res, 400, {
          error: '请检查目标、验收、模型及预算。无效字段 ' + e.issues[0]?.path.join('.'),
        })
      return send(res, 500, { error: '操作失败或超时，请刷新状态并查看 Harness 日志。' })
    }
  }
}
export async function apply(ctx) {
  const policy = await ctx.sessionProjections.register({
    key: 'persistentTeamModelPolicy',
    stateVersion: 1,
    stateSchema: policySchema.nullable(),
    init: () => null,
    apply: (state, event) =>
      state === null && event.type === 'subagent/model-selection-policy'
        ? policySchema.parse(event.data.allowedModels)
        : state,
  })
  const domain = await ctx.storageDomain.open({
    name: 'persistent_team',
    version: 1,
    layout: 'per-record',
    tables: { jobs: { valueSchema: record }, links: { valueSchema: sessionKey } },
  })
  const modern = await ctx.storageDomain
    .open({
      name: 'persistent_team_v2',
      version: 1,
      layout: 'per-record',
      tables: { jobs: { valueSchema: record } },
    })
    .catch(async (e) => {
      await domain.close()
      throw e
    })
  const active = new Map(),
    observations = new WeakMap()
  const links = domain.table('links')
  const conversation = new Conversation(ctx)
  const adapter = bridge(ctx, policy, active, links, conversation)
  const runner = new Runner({
    table: jobTable(modern.table('jobs'), domain.table('jobs')),
    ...adapter,
    conversation,
  })
  conversation.attach(runner, adapter, guardFor)
  ctx.effect(() => async () => {
    await runner.close()
    await modern.close()
    await domain.close()
  })
  await runner.recover()
  ctx.on('agent/created', ({ agent }) => installReportTool(agent, active.get(agent.id)))
  ctx.effect(() =>
    ctx.tools.guard((exec) => {
      const entry = active.get(exec.agent?.id)
      if (entry?.report || entry?.staged) return '已提交阶段报告，不能再执行其他工具。'
      return entry ? guardFor(entry.stage, exec.name, exec.arguments) : conversation.guard(exec)
    }),
  )
  ctx.on('fs/observed', (_target, version, exec) => {
    if (
      exec?.name === 'read' &&
      exec.agent &&
      (active.has(exec.agent.id) || conversation.sessions.has(exec.agent.id))
    )
      observations.set(exec, version)
  })
  ctx.on('tools/result', (exec, result) => {
    const entry = active.get(exec.agent?.id)
    commitReport(entry, exec, result)
    if (entry) observe(entry, exec, result, observations.get(exec))
    else conversation.observe(exec, result, observations.get(exec))
    observations.delete(exec)
  })
  function interrupt(id, reason) {
    runner.interrupt(id, reason)
    for (const sid of runner.live.keys()) if (adapter.linkedId(sid) === id) runner.interrupt(sid, reason)
  }
  ctx.on('agent/disposed', ({ agent }) => interrupt(agent.id, '会话已卸载，重新打开后可继续。'))
  ctx.on('agent/status', ({ agent, status }) => {
    if (status === 'running' && !conversation.permitted(agent.id, true))
      interrupt(agent.id, '主会话或关联会话开始工作，持续任务已暂停以避免并发修改。')
  })
  ctx.on('workspace/session-stop', ({ sessionId }) => interrupt(sessionId, '工作区要求停止。'))
  ctx.on('workspace/session-activity', async ({ sessionId }, next) => {
    const rest = await next()
    return runner.live.has(sessionId) ||
      [...runner.live.keys()].some((s) => adapter.linkedId(s) === sessionId)
      ? [{ kind: 'turn' }, ...rest]
      : rest
  })
  // Authentication is part of connection in the early hosts and is a
  // separately injected service (with two published names) in later ones.
  const mountApi = (scope) => {
    scope.effect(() =>
      scope.webServer.register({ kind: 'exact', path: API, handler: endpoint(scope, runner, adapter) }),
    )
  }
  const auth = ['connection:authentication', 'connection.authentication'].find((key) => ctx.get(key))
  if (auth) ctx.inject([auth], mountApi)
  else mountApi(ctx)
}
