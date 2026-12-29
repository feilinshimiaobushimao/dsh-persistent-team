import path from 'node:path'
import { z } from 'zod'

// The plugin never opens an arbitrary path. File content is exclusively taken
// from successful native read calls. The host's opaque version is used for a
// fresh stat at acceptance, including when no explicit metric was configured.
export const relativeName = z
  .string()
  .trim()
  .min(1)
  .max(400)
  .refine(
    (p) =>
      !/[:\x00-\x1f\x7f]/.test(p) &&
      p.split(/[\\/]/).every((x) => x && x !== '.' && x !== '..' && !/[. ]$/.test(x)),
  )
export const literal = z.strictObject({
  path: relativeName,
  contains: z
    .string()
    .trim()
    .min(1)
    .max(240)
    .refine((s) => !s.includes('\n') && !s.includes('\r')),
})
const field = z
  .string()
  .trim()
  .regex(/^[\p{L}_][\p{L}\p{N}_-]{0,79}$/u)
const finite = z
  .number()
  .finite()
  .refine((v) => Math.abs(v) <= Number.MAX_SAFE_INTEGER)
export const metric = z.strictObject({
  path: relativeName,
  field,
  op: z.enum(['gte', 'lte', 'eq']),
  target: finite,
})
export const measurement = z.strictObject({
  path: relativeName,
  field,
  op: z.enum(['gte', 'lte', 'eq']),
  target: finite,
  value: finite,
  line: z.number().int().positive().optional(),
  passed: z.boolean(),
})
export const savedVersion = z.strictObject({
  text: z.string().max(65536),
  path: relativeName,
  round: z.int().positive(),
  at: z.number(),
  passed: z.boolean(),
  distance: z.number().nonnegative(),
})
const opName = { gte: '≥', lte: '≤', eq: '=' }
const fail = (message, rows = []) => ({ ok: false, message, rows })
const sameFile = (a, b) => path.relative(a, b) === ''
const decimal = /^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/
function number(raw) {
  if (typeof raw !== 'string' || !decimal.test(raw)) return
  const n = Number(raw)
  if (!finite.safeParse(n).success || (n === 0 && /[1-9]/.test(raw.split(/[eE]/)[0]))) return
  // Avoid silently rounding away a failed threshold. High precision and
  // large-integer reports require a separate domain-specific check.
  if (
    raw
      .split(/[eE]/)[0]
      .replace(/[^0-9]/g, '')
      .replace(/^0+|0+$/g, '').length > 15
  )
    return
  return n
}
// Natural-language inference is deliberately limited to one complete and
// unambiguous condition per line. More complex prose requires explicit fields.
export function automatic(acceptance = '') {
  const found = []
  for (const raw of acceptance.split(/[\n;；]/)) {
    const input = raw.trim().replace(/^验收(?:条件|指标)?\s*[：:]\s*/u, '')
    const hash = input.lastIndexOf('#')
    const name = hash < 0 ? null : relativeName.safeParse(input.slice(0, hash))
    if (name && !name.success) continue
    const m = input
      .slice(hash + 1)
      .trim()
      .match(
        /^([\p{L}_][\p{L}\p{N}_-]{0,79}?)\s*(>=|<=|≥|≤|==?|至少为?|至多为?|不低于|不超过|等于)\s*([+-]?\d+(?:\.\d+)?)\s*[。.]?$/u,
      )
    if (!m) continue
    const target = number(m[3])
    if (target === undefined) continue
    const op = ['>=', '≥', '至少', '至少为', '不低于'].includes(m[2])
      ? 'gte'
      : ['<=', '≤', '至多', '至多为', '不超过'].includes(m[2])
        ? 'lte'
        : 'eq'
    found.push({ field: m[1], target, op, ...(name ? { path: name.data } : {}) })
  }
  return found
}
export function inlineCriteria(text) {
  return String(text || '')
    .split('\n')
    .filter((s) => /^\s*验收(?:条件|指标)?\s*[：:]/u.test(s) && automatic(s).length > 0)
    .map((s) => s.trim())
    .join('\n')
}
export function effectivePlan(j) {
  return j.dialog?.inline && !j.config.acceptance ? { ...j.config, acceptance: j.dialog.inline } : j.config
}
export function rules(config) {
  const explicit = config.metrics || []
  const auto = automatic(config.acceptance).filter(
    (a) =>
      !explicit.some(
        (m) =>
          m.field === a.field &&
          m.op === a.op &&
          m.target === a.target &&
          (!a.path || sameFile(m.path, a.path)),
      ),
  )
  return [...explicit, ...auto.map((a) => ({ ...a, path: a.path || config.proof?.path }))]
}
export function explainRules(c) {
  const list = rules(c).map(
    (m) => (m.path || '唯一包含该字段的工作区报告') + ' · ' + m.field + ' ' + opName[m.op] + ' ' + m.target,
  )
  if (c.proof) list.push(c.proof.path + ' 的一行包含 ' + JSON.stringify(c.proof.contains))
  if (c.archivePath) list.push('本地保留 ' + c.archivePath + ' 的文本候选')
  if (!list.length) return ''
  return (
    '文件硬性条件（每次验收须用原生 read 读取当前文件；数值及留存文件须一次读全，字段使用顶层 JSON 数字或独占一行的 字段: 数字）。不得直接改写检查结果来制造通过。\n' +
    list.map((s) => '• ' + s).join('\n')
  )
}

function full(v) {
  return (
    v.offset === 1 &&
    v.lines.length === v.totalLines &&
    v.lines.every(
      (l, i) =>
        l.number === i + 1 &&
        typeof l.text === 'string' &&
        !/\.\.\. \(line truncated to \d+ chars\)$/.test(l.text),
    )
  )
}
// No expression evaluation, JSONPath, arbitrary regex or shell snippets.
function lookup(v, key) {
  const text = v.lines
    .map((l) => l.text)
    .join('\n')
    .replace(/^\uFEFF/, '')
  const relevant = text.includes(key)
  if (!full(v)) return relevant ? { error: '需要一次完整读取数值报告' } : null
  if (/^\s*[\[{]/.test(text) || v.path.toLowerCase().endsWith('.json')) {
    let raw, data
    try {
      data = JSON.parse(text, function (k, value, context) {
        if (k === key) raw = context?.source
        return value
      })
    } catch {
      return relevant ? { error: 'JSON 解析失败' } : null
    }
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.hasOwn(data, key)) return null
    // Count exact key tokens, including escaped equivalents. Repeated keys
    // would otherwise be silently overwritten by JSON.parse.
    const keys = [...text.matchAll(/"(?:\\.|[^"\\])*"\s*:/gu)]
    if (keys.filter((m) => JSON.parse(m[0].slice(0, -1)) === key).length !== 1)
      return { error: '同名字段不唯一' }
    if (typeof data[key] !== 'number' || number(raw) === undefined)
      return { error: '需要可精确比较的 JSON 数字' }
    return { value: data[key] }
  }
  const hits = []
  for (const l of v.lines) {
    const pair = l.text.match(/^\s*([^:=：\s]+)\s*[:=：]\s*(.*?)\s*$/u)
    if (pair && pair[1] === key) hits.push({ value: number(pair[2]), line: l.number })
  }
  if (hits.length > 1) return { error: '同名字段不唯一' }
  if (hits.length && hits[0].value === undefined) return { error: '数值必须为单个普通数字，不含单位' }
  return hits[0] || null
}
const delta = (m, v) =>
  m.op === 'gte'
    ? Math.max(0, m.target - v)
    : m.op === 'lte'
      ? Math.max(0, v - m.target)
      : Math.abs(v - m.target)
export function describeRow(m) {
  return (
    m.path +
    ' · ' +
    m.field +
    ' 实际 ' +
    m.value +
    '，要求 ' +
    opName[m.op] +
    ' ' +
    m.target +
    (m.passed ? '，通过' : '，相差 ' + Number(delta(m, m.value).toPrecision(12)))
  )
}
export function keepBetter(previous, candidate) {
  if (!candidate) return previous
  if (
    !previous ||
    (candidate.passed && !previous.passed) ||
    (candidate.passed === previous.passed && candidate.distance <= previous.distance)
  )
    return candidate
  return previous
}

export class EvidenceBook {
  constructor(config, cwd) {
    this.config = config
    this.cwd = cwd
    this.files = new Map()
    this.limits = rules(config)
  }
  reset() {
    this.files.clear()
    this.problem = undefined
  }
  capture(value, observation) {
    if (
      !value ||
      typeof value.path !== 'string' ||
      !path.isAbsolute(value.path) ||
      !Array.isArray(value.lines)
    )
      return
    const name = path.relative(this.cwd, value.path)
    if (!relativeName.safeParse(name).success) return
    if (this.files.size >= 64 && !this.files.has(name)) {
      this.problem = '核验文件超过 64 个，请缩小本次验收范围。'
      return
    }
    const old = this.files.get(name)
    const valid =
      observation?.kind === 'present' && typeof observation.version === 'string' && !!observation.version
    let entry =
      valid && old?.version === observation.version
        ? old
        : { name, version: valid ? observation.version : null }
    const c = this.config
    if (c.proof && sameFile(name, c.proof.path)) {
      const hit = value.lines.find(
        (l) =>
          Number.isSafeInteger(l.number) &&
          l.number > 0 &&
          typeof l.text === 'string' &&
          l.text.includes(c.proof.contains),
      )
      if (hit) entry.line = hit.number
    }
    if (!entry.complete || full(value)) {
      entry.complete = full(value)
      entry.matches = this.limits.map((m) =>
        !m.path || sameFile(m.path, name) ? lookup(value, m.field) : null,
      )
    }
    if (c.archivePath && sameFile(name, c.archivePath) && full(value)) {
      const text = value.lines.map((l) => l.text).join('\n')
      if (Buffer.byteLength(text, 'utf8') <= 65536) entry.text = text
    }
    this.files.set(name, entry)
  }
  async current(fs, signal) {
    if (this.problem) return this.problem
    if (!this.files.size) return ''
    try {
      const root = await fs.resolve(this.cwd, { signal })
      for (const f of this.files.values()) {
        signal.throwIfAborted()
        const target = await fs.resolve(f.name, { cwd: this.cwd, signal })
        if (!fs.contains(root, target) || !sameFile(fs.processPath(target), path.resolve(this.cwd, f.name)))
          return f.name + ' 已不在原工作区内，请重新检查。'
        const info = await fs.stat(target, signal)
        if (!f.version || info?.type !== 'file' || info.version !== f.version)
          return f.name + ' 已变化或无法确认版本，请重新读取当前文件后再验收。'
      }
    } catch {
      signal.throwIfAborted()
      return '当前宿主无法核对文件版本，请检查工作目录或文件服务。'
    }
    return ''
  }
  async verify(fs, signal, round = 1) {
    signal.throwIfAborted()
    const stale = await this.current(fs, signal)
    if (stale) return fail(stale)
    const files = [...this.files.values()]
    const c = this.config
    const matchedLine = c.proof ? files.find((f) => sameFile(f.name, c.proof.path))?.line : undefined
    if (c.proof && !matchedLine)
      return fail('验收未在指定文件的原生 read 结果中找到要求的文本，请检查并重新读取 ' + c.proof.path + '。')
    const rows = []
    for (const [i, m] of this.limits.entries()) {
      const found = files.filter((f) => f.matches?.[i])
      if (found.length !== 1)
        return fail(
          (m.path ? m.path + ' · ' : '') +
            m.field +
            (found.length
              ? ' 出现在多个报告中，请明确核验路径。'
              : ' 没有唯一读数，请用 read 完整读取对应文件。'),
          rows,
        )
      const f = found[0],
        hit = f.matches[i]
      if (hit.error) return fail(f.name + ' · ' + m.field + ' ' + hit.error + '。', rows)
      rows.push({ ...m, ...hit, path: f.name, passed: delta(m, hit.value) === 0 })
    }
    const failed = rows.filter((m) => !m.passed)
    const result = { ok: !failed.length, rows, matchedLine, message: failed.map(describeRow).join('。') }
    if (c.archivePath) {
      const f = files.find((f) => sameFile(f.name, c.archivePath))
      if (!f || f.text === undefined)
        return fail('留存文件须通过一次 read 完整读取，且为 64 KiB 以内的文本。', rows)
      result.snapshot = {
        text: f.text,
        path: f.name,
        at: Date.now(),
        round,
        passed: false,
        distance: rows.reduce((s, m) => s + delta(m, m.value), 0),
      }
    }
    return result
  }
}
