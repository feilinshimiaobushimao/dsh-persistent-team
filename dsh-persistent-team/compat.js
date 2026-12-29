import { Problem, parseReport, promptFor, schemaFor } from './engine.js'

// Probe the running services. A distributor can backport the live model
// policy without also changing its spawn provider or its version string.
export function policyMode(ctx, agent) {
  const service = ctx.get?.('subagentModelSelection')
  if (typeof service?.allowedRoutes === 'function') return 'live'
  if (typeof service?.current === 'function' && typeof agent.session.requestHeader === 'function')
    return 'frozen'
  return 'unknown'
}

export function selection(ctx, agent, policy) {
  const mode = policyMode(ctx, agent)
  const live = mode === 'live'
  const frozen = mode === 'frozen'
  const c = !frozen
    ? (agent.model?.current?.() ?? {})
    : (agent.session.requestHeader?.()?.config ?? agent.options ?? {})
  const parent = {
    provider: c.provider,
    model: c.model,
    ...(c.reasoningEffort ? { reasoningEffort: c.reasoningEffort } : {}),
  }
  // Never replay a frozen grant when the modern service is disabled or missing.
  let list
  try {
    if (live) list = ctx.get('subagentModelSelection').allowedRoutes()
    else if (frozen) list = policy?.stateOf(agent.session)
  } catch {
    throw new Problem('无法读取子智能体授权，请在「插件」中核对允许列表后刷新。')
  }
  if (
    list != null &&
    (!Array.isArray(list) ||
      !list.every(
        (r) => typeof r?.provider === 'string' && r.provider && typeof r.model === 'string' && r.model,
      ))
  )
    throw new Problem('无法识别宿主的模型授权格式，已停止分配。')
  const routes =
    list ?? (parent.provider && parent.model ? [{ provider: parent.provider, model: parent.model }] : [])
  return { agent, parent, routes, parentOnly: list == null, live, frozen }
}

export function reporting(ctx, agent) {
  const host = ctx.subagents.getProvider('spawn')
  if (
    !ctx.tools.get('subagent', agent) ||
    !host?.capabilities?.agentOptions ||
    !host.capabilities.depthLimit ||
    host.inheritsParentContext ||
    !(host.continuable === true || typeof host.prepareContinuable === 'function')
  )
    return
  if (host.capabilities.outputSchema === true) return 'native'
  if (host.continuable === true && typeof ctx.on === 'function') return 'scoped'
}

export function activation(ctx, agent, job, route, childId, signal, label, mode) {
  const request = {
    parent: agent,
    agentOptions: { ...route },
    maxDepth: ctx.subagents.resolveMaxDepth(),
    cwd: job.directory,
    prompt: [{ type: 'text', text: promptFor(job) }],
    ...(mode === 'native' ? { outputSchema: schemaFor(job) } : {}),
  }
  // rc.1 reads request, later builds read the same fields at the top level.
  // One activation only. Retrying an ambiguous failure could repeat writes.
  return ctx.subagents.startActivation({
    provider: 'spawn',
    delivery: 'caller',
    label,
    childId,
    signal,
    ...request,
    request,
  })
}

// Newer hosts omit outputSchema. A tool scoped to this specific child is
// installed before it starts. Plain model text is never treated as a report.
export function installReportTool(agent, entry) {
  if (!entry?.schema) return
  const tools = agent.ctx.tools
  tools.register({
    name: 'structured_output',
    description: '在该阶段结束时提交一次符合参数要求的最终报告，直接调用此工具。',
    parameters: entry.schema,
    output: {
      schema: {
        type: 'object',
        properties: { recorded: { type: 'boolean', const: true } },
        required: ['recorded'],
        additionalProperties: false,
      },
      render: () => [{ type: 'text', text: '已记录阶段报告。' }],
    },
    async execute(args, exec) {
      if (exec.agent?.id !== agent.id || exec.parent !== undefined || entry.staged || entry.report)
        throw new Problem('请由当前子代理直接提交一次阶段报告。')
      const value = parseReport(entry.schema, args)
      exec.concludeTurn()
      entry.staged = { exec, value }
      return { recorded: true }
    },
  })
}

export function commitReport(entry, exec, result) {
  // Only commit the exact successful invocation observed by the host.
  if (!entry?.staged || entry.staged.exec !== exec) return
  if (!result.isError && result.value?.recorded === true) entry.report = entry.staged.value
  entry.staged = undefined
}
