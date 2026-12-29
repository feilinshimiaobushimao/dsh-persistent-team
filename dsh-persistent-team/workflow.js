import { randomUUID } from 'node:crypto'
import { keepBetter } from './evidence.js'

export function stepName(step, c) {
  if (step === 0) return '规划'
  if (step > c.tasks.length) return '验收'
  return (c.tasks[step - 1].readOnly ? '只读调查 ' : '执行 ') + step
}
export function batch(j, capacity = 1) {
  const { step, config: c } = j
  const group = [step]
  if (c.parallel && capacity >= 2 && c.tasks[step - 1]?.readOnly && c.tasks[step]?.readOnly)
    group.push(step + 1)
  return group
}
export function updateCandidate(job, verification, passed) {
  if (verification?.snapshot) {
    job.best = keepBetter(job.best, { ...verification.snapshot, passed })
  }
}
export function turnProblem(reason) {
  const error = reason?.error
  const code = String(error?.code || '').toUpperCase()
  const status = Number(error?.status)
  if (reason?.kind === 'max-tokens') return '主模型达到输出长度上限，请核对当前内容后继续。'
  if (reason?.kind === 'aborted') return '原会话被中断。继续前请检查已有操作和产物。'
  if (status === 401 || status === 403 || /CREDENTIAL|AUTHENTICATION|UNAUTHORIZED|API_KEY/.test(code))
    return '主模型未就绪。请在 DSH 的模型设置中检查登录信息和型号权限，或在原会话切换到可用模型后继续。'
  if (status === 402 || /INSUFFICIENT|QUOTA/.test(code))
    return '主模型的可用额度不足。请核对供应商额度后继续。'
  if (status === 429 || /RATE_LIMIT/.test(code)) return '主模型请求受到限流，已暂停。请稍后继续。'
  return '主会话中断或未正常结束，请查看原对话中的原因后再继续。'
}
export function progress(j) {
  if (!j) return '当前会话没有持续任务。'
  const status = { running: '运行中', paused: '已暂停', stopped: '已停止', done: '已通过' }
  const last = j.history.at(-1) // Only send the latest stage in response to an explicit status request.
  return [
    j.dialog ? '对话续跑' : '分工执行',
    status[j.state] + ' · 第 ' + j.round + '/' + j.config.rounds + ' 轮 · 已派发 ' + j.calls + ' 次',
    j.message,
    j.dialog?.steps ? '主会话已执行 ' + j.dialog.steps + ' 步。' : '',
    last ? '最近阶段 ' + stepName(last.step, j.config) + ' · ' + last.report.summary : '',
    j.state === 'running' ? '本次截止 ' + new Date(j.deadline).toLocaleString() : '',
  ]
    .filter(Boolean)
    .join('\n')
}
export function isQuestion(raw) {
  const s = raw.trim().replace(/[\s？?。!！]+$/u, '')
  return /^(?:请问|请问一下|问一下)?[，, ]*(?:现在|目前|当前|你)?(?:任务|工作|执行|测试|你)?(?:进度|进展|做到哪(?:里|一步)了?|进行到哪(?:里|一步)了?|怎么样了?|做得怎么样了?|还要多久|还在(?:工作|做|跑|执行|运行)吗|完成了吗|进度怎么样了?|进展如何|进度如何|status|progress|how is it going)$/iu.test(
    s,
  )
}
export const stopChoice = (s) =>
  /^(?:请|现在|先)*(?:暂停|先停一下|停一下|等等|等我确认|别做了|不用继续了|不要继续|pause)(?:任务|执行|工作|一下|吧|了|[。!！\s])*$/iu.test(
    s.trim(),
  )
    ? 'pause'
    : /^(?:请|现在|先)*(?:停止|取消|终止|stop|cancel)(?:任务|执行|工作|吧|了|[。!！\s])*$/iu.test(s.trim())
      ? 'stop'
      : null
export const messageText = (m) =>
  m?.source?.kind === 'user'
    ? (m.content || [])
        .map((p) => (p.type === 'text' ? p.text : '[' + p.type + ']'))
        .join('\n')
        .trim()
    : ''
export const note = (text) => ({
  role: 'user',
  id: randomUUID(),
  source: { kind: 'persistent-team' },
  content: [{ type: 'text', text: '[Persistent Team] ' + text }],
})

// V1 still reads its own schema after a downgrade. Only move an old record
// after its replacement has been durably written in the new domain.
export function jobTable(current, legacy) {
  return {
    get: (key) => current.get(key) ?? legacy.get(key),
    entries: () => new Map([...legacy.entries(), ...current.entries()]).entries(),
    async put(key, value) {
      await current.put(key, value)
      if (legacy.get(key)) await legacy.delete(key)
    },
    async delete(key) {
      if (legacy.get(key)) await legacy.delete(key)
      if (current.get(key)) await current.delete(key)
    },
  }
}
export function lockedFields(config) {
  return JSON.stringify([
    config.mode,
    config.goal,
    config.acceptance,
    config.requireTool,
    config.proof,
    config.metrics,
    config.archivePath,
    config.parallel,
    config.blind,
    !!config.planner,
    !!config.reviewer,
    config.tasks.map((t) => [t.title, t.readOnly]),
  ])
}
export function collapse(text, max) {
  return text.length > max
    ? text.slice(0, Math.floor(max / 2) - 8) + '\n…已截短…\n' + text.slice(-Math.floor(max / 2))
    : text
}
