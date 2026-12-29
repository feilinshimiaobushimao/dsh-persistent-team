window.__ModuleLoader__.load({
  id: 'dsh-persistent-team',
  factory(require) {
    const { createElement: h, useState, useEffect, useLayoutEffect, useRef } = require('react')
    const { createPortal } = require('react-dom')
    const { createRoot } = require('react-dom/client')
    const css = `
.pt-open,.pt-box{font:13px/1.55 system-ui,"Microsoft YaHei",sans-serif;color:inherit}
.pt-open{display:inline-flex;align-items:center;gap:5px;background:transparent;white-space:nowrap;padding:4px 7px;border:0;border-radius:8px;cursor:pointer}
.pt-open:hover{background:#8296aa22}.pt-open svg{width:16px;height:16px}.pt-open .pt-dot{width:7px;height:7px;background:#0bb28a;border-radius:50%}
dialog.pt-box{--fg:#192932;--sub:#526575;--line:#d9e2e7;--bg:#fff;--alt:#f4f7f9;--tint:#e5f6f0;--brand:#096854;--bad:#a53723;--warn:#fff3e8;position:fixed;inset:0;margin:auto;padding:0;box-sizing:border-box;width:min(674px,95vw);max-height:91dvh;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:18px;box-shadow:0 24px 80px #00182340;overflow:hidden;text-align:left;white-space:normal}
dialog.pt-box[open]{display:flex;flex-direction:column}.pt-box::backdrop{background:#07182660}
@media(prefers-color-scheme:dark){dialog.pt-box{color-scheme:dark;--fg:#e6eff4;--sub:#acbdca;--line:#394952;--bg:#192228;--alt:#222e35;--tint:#163e37;--brand:#8be2c8;--bad:#ffb39f;--warn:#46291e}}
.pt-box *{box-sizing:border-box}.pt-box button,.pt-box select,.pt-box textarea,.pt-box input{font:inherit;color:inherit}
.pt-box button{display:inline-flex;align-items:center;justify-content:center;cursor:pointer;line-height:1.5;white-space:nowrap;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:6px 11px}
.pt-box button:hover{border-color:var(--brand)}.pt-box button.pt-action{background:#087660;border-color:#087660;color:white;font-weight:600}
.pt-box button.pt-red{color:var(--bad)}.pt-box button:disabled{opacity:.5;cursor:not-allowed}
.pt-box .pt-head,.pt-box .pt-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:15px 22px;flex-shrink:0}
.pt-box .pt-head{border-bottom:1px solid var(--line)}.pt-box .pt-foot{border-top:1px solid var(--line)}
.pt-box .pt-body{padding:18px 22px;overflow-y:auto;overscroll-behavior:contain;min-height:0;display:block}
.pt-box .pt-head strong{font-size:18px;letter-spacing:.3px}
.pt-box .pt-grow{flex:1}.pt-box .pt-dim{font-size:12px;color:var(--sub);overflow-wrap:anywhere}
.pt-box .pt-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pt-box .pt-pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.pt-box .pt-field{display:flex;gap:5px;flex-direction:column;min-width:0;margin-bottom:12px;font-weight:600}
.pt-box .pt-field select,.pt-box textarea,.pt-box input:not([type=checkbox]){width:100%;padding:8px 10px;line-height:1.5;border:1px solid var(--line);border-radius:8px;background:var(--bg);font-weight:400;min-width:0;display:block;appearance:auto}
.pt-box textarea{min-height:58px;resize:vertical;white-space:pre-wrap}
.pt-box :focus-visible{outline:2px solid #309f8c;outline-offset:1px}
.pt-box .pt-task{border-radius:10px;background:var(--alt);padding:11px 13px 1px;margin:10px 0}
.pt-box .pt-task .pt-row{margin-bottom:8px}.pt-box .pt-task button{padding:2px 8px}
.pt-box .pt-notice{padding:10px 13px;border-radius:9px;margin-bottom:12px;background:var(--tint);color:var(--brand);overflow-wrap:anywhere}
.pt-box .pt-warn{background:var(--warn);color:var(--bad)}
.pt-box .pt-log{border-left:2px solid var(--line);padding:5px 0 5px 14px;margin-top:8px}
.pt-box details>summary{cursor:pointer;overflow-wrap:anywhere;font-weight:600}
.pt-box .pt-text{white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;margin:6px 0}
.pt-box .pt-line{margin:16px 0;border-top:1px solid var(--line)}
.pt-box .pt-error{color:var(--bad);padding:8px 22px;background:var(--warn);overflow-wrap:anywhere}
.pt-box .pt-badge{font-size:12px;color:var(--brand);background:var(--tint);border-radius:20px;padding:3px 9px}
.pt-box input[type=checkbox]{accent-color:#087660;vertical-align:middle;margin:0 6px 0 0}
.pt-box button.pt-select{display:flex;gap:10px;justify-content:space-between;text-align:left;font-weight:400;min-height:47px;white-space:normal;width:100%}
.pt-box .pt-name{display:block;min-width:0;overflow-wrap:anywhere}
.pt-box .pt-list{display:flex;flex-direction:column;gap:5px;margin:10px 0 15px;max-height:37dvh;overflow-y:auto}
.pt-box button.pt-choice{display:flex;align-items:center;justify-content:space-between;text-align:left;white-space:normal;gap:10px;min-height:56px;flex-shrink:0}
.pt-box button.pt-choice[aria-pressed=true]{border-color:var(--brand);background:var(--tint)}
.pt-box .pt-choice small,.pt-box .pt-select small{display:block;font-weight:400;color:var(--sub);font-size:12px}
.pt-box .pt-count{font-variant-numeric:tabular-nums;white-space:nowrap;font-size:12px;color:var(--sub)}
.pt-box .pt-choice.pt-locked{background:var(--alt);color:var(--sub)}
.pt-box .pt-link{color:var(--brand);font-weight:600;text-decoration:underline;text-underline-offset:3px}
dialog.pt-box.pt-guide{width:min(544px,94vw);max-height:87dvh}
.pt-guide ol{display:block;list-style:decimal;margin:14px 0;padding-left:22px}
.pt-guide li{display:list-item;margin:9px 0;line-height:1.7}
.pt-guide .pt-target{display:grid;grid-template-columns:70px 1fr;gap:6px 12px;background:var(--alt);border-radius:9px;padding:12px;margin-bottom:12px}
.pt-guide .pt-target strong{user-select:all;overflow-wrap:anywhere}
.pt-box .pt-tabs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px}
.pt-box .pt-tabs button{display:flex;align-items:flex-start;flex-direction:column;padding:10px 13px;gap:3px;white-space:normal;text-align:left;border-radius:12px}
.pt-box .pt-tabs button strong{font-size:14px;display:flex;gap:7px;align-items:center}
.pt-box .pt-tabs button strong::before{content:"";display:inline-block;border:1px solid var(--sub);width:10px;height:10px;border-radius:50%}
.pt-box .pt-tabs button[aria-pressed=true]{color:var(--brand);background:var(--tint);border-color:var(--brand)}
.pt-box .pt-tabs button[aria-pressed=true] strong::before{background:var(--brand);border-color:var(--brand);box-shadow:inset 0 0 0 2px var(--tint)}
.pt-box .pt-tabs small{color:var(--sub);font-size:12px}
.pt-box .pt-opts{display:flex;flex-wrap:wrap;gap:6px 20px;margin:10px 0}
.pt-box .pt-num{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1.3fr) minmax(88px,1fr) minmax(60px,.8fr) auto;align-items:end;gap:8px;margin:8px 0}
.pt-box .pt-num .pt-field{margin:0}
.pt-box .pt-num button{min-height:37px}
.pt-box .pt-report{padding:12px;border:1px solid var(--line);border-radius:12px;margin:6px 0 14px;overflow-wrap:anywhere}
.pt-box .pt-results{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.pt-box .pt-results>div{margin:0}
.pt-box .pt-block{margin:8px 0}
.pt-box .pt-checks{padding-top:6px}
.pt-box .pt-dim code{font-size:12px;color:var(--brand)}
.pt-box .pt-split{margin:14px 0 10px;border-top:1px solid var(--line);padding-top:14px}
.pt-box .pt-foot .pt-dim{max-width:265px}
.pt-box .pt-body strong{font-weight:620}
@media(max-width:625px){.pt-box .pt-num{grid-template-columns:minmax(70px,1fr) minmax(70px,1fr) auto}.pt-box .pt-num .pt-field:first-child{grid-column:span 3}.pt-box .pt-num .pt-field:nth-child(2){grid-column:span 3}.pt-box .pt-tabs button{padding:8px}.pt-box .pt-tabs small{display:none}}
@media(max-width:540px){.pt-box .pt-pair{grid-template-columns:1fr;gap:0}.pt-box .pt-body,.pt-box .pt-head,.pt-box .pt-foot{padding:12px}.pt-box .pt-foot{gap:5px}.pt-box button{padding:6px 8px}}
`
    const blank = () => ({
      goal: '',
      acceptance: '',
      planner: null,
      reviewer: null,
      tasks: [{ title: '按计划实现目标，运行相关测试并记录结果', route: null }],
      minutes: 30,
      rounds: 3,
      blind: true,
      requireTool: true,
    })
    const key = (r) => (r ? JSON.stringify([r.provider, r.model]) : '')
    const plain = (m) => ({ provider: m.provider, model: m.model })
    const modelName = (r) => r.model + (r.reasoningEffort ? ' · ' + r.reasoningEffort : '')
    const label = { running: '运行中', done: '已通过', stopped: '已停止', paused: '已暂停' }
    const status = { ready: '完成', blocked: '阻塞', pass: '通过', retry: '需修复' }
    const div = (cls, ...kids) => h('div', { className: 'pt-' + cls }, ...kids)
    const gap = () => div('grow')
    const btn = (title, fn, disabled = false, cls = '') =>
      h('button', { type: 'button', disabled, onClick: fn, className: cls }, title)
    const stage = (s, c) => (s === 0 ? '规划' : s > c.tasks.length ? '验收' : '执行 ' + s)
    function exportJob(j) {
      const a = document.createElement('a')
      const summary = j.best ? { ...j, best: { ...j.best, text: undefined } } : j
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' }),
      )
      a.href = url
      a.download = 'persistent-' + j.id + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 15000)
    }
    async function request(sessionId, action, extra = {}, signal = AbortSignal.timeout(30000)) {
      const res = await fetch('/persistent-team/v1', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-DSH-Persistent-Team': '1' },
        body: JSON.stringify({ action, sessionId, ...extra }),
        signal,
      })
      const data = await res.json()
      if (!res.ok) throw Error(data.error || '操作失败')
      return data
    }
    const drafts = new Map()
    function keepDraft(sid, draft) {
      drafts.delete(sid)
      drafts.set(sid, draft)
      if (drafts.size > 12) drafts.delete(drafts.keys().next().value)
    }
    function LinkSession({ access, workspace, preset, ctx, sessionId, locked, onLinked, alreadyLinked }) {
      const ok = access(workspace.workspaceId, 'session/create')
      const creating = useRef(false)
      const [phase, setPhase] = useState('')
      const [created, setCreated] = useState('')
      async function openNew() {
        if (!ok || creating.current) return
        creating.current = true
        setPhase('创建中…')
        try {
          const id = await ctx.sessions.create({
            workspaceId: workspace.workspaceId,
            ...(typeof preset === 'string' ? { agentPreset: preset } : {}),
          })
          setCreated(id)
          const result = await request(sessionId, 'link', { targetId: id, route: plain(locked) })
          onLinked(result.catalog)
        } catch (e) {
          setPhase((e.message || '无法确认关联结果') + ' 请先返回并刷新，避免重复创建。')
        }
      }
      return h(
        'section',
        null,
        h('strong', null, '继续使用当前会话'),
        div(
          'text',
          '在「' +
            (workspace.title || workspace.path || workspace.workspaceId) +
            '」中创建一个配套会话承接新增授权。之后复用关联，不切换窗口、不复制聊天、不启动任务。',
        ),
        alreadyLinked && div('dim', '将替换旧关联，保留原会话和记录。'),
        !ok && div('dim', '当前账号没有在此工作区创建会话的权限。'),
        phase && div('text', phase),
        created
          ? div('dim', '配套会话 ' + created)
          : btn('关联并留在当前会话', openNew, !ok || !!phase || preset === undefined, 'pt-action'),
      )
    }
    function Guide({
      target,
      sessionId,
      ctx,
      back,
      go,
      workspace,
      access,
      preset,
      onLinked,
      alreadyLinked,
      liveAuthorization,
      policyAvailable,
    }) {
      const modal = useRef(null)
      const [state, setState] = useState('loading'),
        [copy, setCopy] = useState('')
      const pending = useRef(0)
      async function check() {
        const token = ++pending.current
        setState('loading')
        try {
          const result = await request(sessionId, 'authorization', { route: plain(target) })
          if (token !== pending.current) return
          if (result.authorization === 'allowed') {
            const { catalog } = await request(sessionId, 'catalog')
            if (token !== pending.current) return
            if (catalog.models.some((m) => m.allowed && key(m) === key(target))) return onLinked(catalog)
          }
          setState(result.authorization)
        } catch {
          if (token === pending.current) setState('unknown')
        }
      }
      useEffect(() => {
        modal.current.showModal()
        check()
        return () => {
          pending.current++
        }
      }, [])
      const notes = {
        loading: '正在检查当前授权…',
        disabled: '当前会话不能使用此型号。原生子智能体模型选择开关尚未开启。',
        missing: '供应商已列出此型号，子智能体的允许列表尚未包含它。',
        'new-session': '此型号已在原生设置中获准，当前会话仍使用旧授权。关联一次即可在这里分配任务。',
        unknown: '当前会话未授权。无法确认授权设置，请按下方步骤核对。',
        allowed: '当前会话已获授权，请关闭本窗口并刷新模型列表。',
      }
      async function copyId() {
        try {
          await navigator.clipboard.writeText(target.model)
          setCopy('已复制型号')
        } catch {
          setCopy('请选中上方型号手动复制')
        }
      }
      return h(
        'dialog',
        {
          ref: modal,
          className: 'pt-box pt-guide',
          'aria-label': '如何添加模型授权',
          onCancel: (e) => {
            e.preventDefault()
            e.stopPropagation()
            back()
          },
          onClose: (e) => e.stopPropagation(),
        },
        div('head', h('strong', null, '如何添加模型授权'), gap(), btn('返回模型列表', back)),
        div(
          'body',
          div('notice', notes[state]),
          div(
            'target',
            h('span', null, '供应商'),
            h('strong', null, target.providerName + ' · ' + target.provider),
            h('span', null, '模型 ID'),
            h('strong', null, target.model),
          ),
          div('row', btn('复制型号', copyId), btn('重新检查', check, state === 'loading'), div('dim', copy)),
          !['new-session', 'allowed'].includes(state) &&
            h(
              'ol',
              null,
              h('li', null, '打开左侧「插件」→「已安装」，在「内置插件配置」中点「子智能体」。'),
              h('li', null, '找到「模型选择」，开启「允许 Agent 为子智能体选择模型」。'),
              h(
                'li',
                null,
                '在「Agent 可选择的模型」中找到 ',
                h('strong', null, target.providerName),
                '，勾选 ',
                h('strong', null, target.model),
                '，保留其他需要的型号，点击「保存」。',
              ),
              h(
                'li',
                null,
                !policyAvailable
                  ? '当前未检测到模型授权服务。请确认内置子智能体插件已启用并刷新列表。'
                  : liveAuthorization
                    ? '保存后回到原会话，重新打开「持续任务」或点击「重新检查」，即可选用已授权型号。'
                    : '按提示应用或重启。回到原会话再点「如何授权」，重新检查后选择「关联并留在当前会话」。',
              ),
            ),
          state !== 'new-session' &&
            div('dim', '列表里找不到时，先在 Harness 中配置并登录该供应商。模型仍需供应商账号具有调用权限。'),
          div('line'),
          state === 'new-session' && workspace && access
            ? h(LinkSession, {
                access,
                workspace,
                preset,
                ctx,
                sessionId,
                locked: target,
                onLinked,
                alreadyLinked,
              })
            : div(
                'dim',
                state === 'new-session'
                  ? '请先将原会话加入工作区，或在已授权的会话中使用。'
                  : '已获准的其他型号仍可直接使用，不需要切换会话。',
              ),
        ),
        div('foot', div('dim', '本窗口不会修改授权。'), gap(), btn('打开插件页', go, false, 'pt-action')),
      )
    }
    function ModelPicker({ sessionId, items, current, title, choose, cancel, guide }) {
      const [locked, setLocked] = useState(
        () => items.find((m) => !m.allowed && key(m) === key(current)) || null,
      )
      const [provider, setProvider] = useState(''),
        [query, setQuery] = useState('')
      const [model, setModel] = useState(items.find((m) => m.allowed && key(m) === key(current)) || null)
      const [meta, setMeta] = useState(null),
        [error, setError] = useState('')
      const [effort, setEffort] = useState(current?.reasoningEffort || '')
      const providers = new Map(items.map((m) => [m.provider, m.providerName]))
      const visible = items.filter(
        (m) =>
          (!provider || provider === m.provider) &&
          [m.provider, m.providerName, m.label, m.model]
            .join(' ')
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
      )
      const selected = model && visible.some((m) => m.allowed && key(m) === key(model))
      useEffect(() => {
        if (!model) return
        const abort = new AbortController()
        request(
          sessionId,
          'details',
          { route: plain(model) },
          AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]),
        )
          .then((data) => {
            if (!abort.signal.aborted) setMeta(data.details)
          })
          .catch((e) => {
            if (!abort.signal.aborted) setError(e.message)
          })
        return () => abort.abort()
      }, [model, sessionId])
      function pick(m) {
        if (model === m) return
        setMeta(null)
        setError('')
        setEffort('')
        setModel(m)
      }
      const allowed = visible.filter((m) => m.allowed).length
      return h(
        'section',
        { 'aria-label': '模型选择器' },
        div(
          'pair',
          h(
            'label',
            { className: 'pt-field' },
            '供应商',
            h(
              'select',
              { value: provider, onChange: (e) => setProvider(e.target.value) },
              h('option', { value: '' }, '全部供应商'),
              ...[...providers].map(([id, n]) =>
                h('option', { key: id, value: id }, n === id ? id : n + ' · ' + id),
              ),
            ),
          ),
          h(
            'label',
            { className: 'pt-field' },
            '搜索型号',
            h('input', {
              type: 'search',
              placeholder: '按名称或模型 ID 查找',
              value: query,
              onChange: (e) => setQuery(e.target.value),
            }),
          ),
        ),
        div(
          'row',
          h('strong', null, title),
          gap(),
          div('count', allowed + ' 个可选 / ' + visible.length + ' 个匹配'),
        ),
        div(
          'list',
          ...visible.map((m) =>
            h(
              'button',
              {
                type: 'button',
                key: key(m),
                'aria-pressed': model === m,
                onClick: () => (m.allowed ? pick(m) : setLocked(m)),
                className: 'pt-choice' + (m.allowed ? '' : ' pt-locked'),
                'aria-haspopup': m.allowed ? undefined : 'dialog',
              },
              h(
                'span',
                { className: 'pt-name' },
                h('strong', null, m.label),
                h('small', null, m.provider + ' / ' + m.model),
              ),
              h(
                'span',
                { className: 'pt-count' },
                !m.allowed
                  ? h('span', null, '未授权 · ', h('span', { className: 'pt-link' }, '如何授权'))
                  : model === m
                    ? '✓ 已选'
                    : m.linked
                      ? '已关联'
                      : m.listed
                        ? '可选'
                        : '待校验',
              ),
            ),
          ),
          !visible.length && div('dim', '没有匹配的型号。请更换筛选条件。'),
        ),
        visible.length > allowed &&
          div(
            'dim',
            !guide.policyAvailable
              ? '点击灰色型号查看授权步骤。'
              : guide.liveAuthorization
                ? '点击灰色型号查看授权步骤。保存授权后，原会话可直接使用。'
                : '点击灰色型号查看授权步骤。旧会话不会自动获得新权限。',
          ),
        locked &&
          h(Guide, {
            ...guide,
            target: locked,
            sessionId,
            back: () => setLocked(null),
            onLinked: (catalog) => {
              guide.accept(catalog)
              setLocked(null)
              const choice = catalog.models.find((m) => m.allowed && key(m) === key(locked))
              if (choice) pick(choice)
            },
          }),
        selected &&
          div(
            'notice',
            h('strong', null, model.provider + ' / ' + model.model),
            !model.listed && div('dim', '此型号在允许列表中，供应商未列出，将在启动时校验。'),
            meta?.contextWindow &&
              div('dim', '上下文窗口 ' + meta.contextWindow.toLocaleString() + ' tokens'),
            !meta && !error && div('dim', '正在读取模型能力…'),
            error && div('text', error),
            meta &&
              (!meta.efforts.length
                ? div('dim', '此型号不提供推理强度选项。')
                : h(
                    'label',
                    { className: 'pt-field' },
                    '推理强度',
                    h(
                      'select',
                      { value: effort, onChange: (e) => setEffort(e.target.value) },
                      h('option', { value: '' }, '自动（继承或使用模型默认值）'),
                      ...meta.efforts.map((e) =>
                        h(
                          'option',
                          { key: e.id, value: e.id },
                          e.name + (e.id === meta.defaultEffort ? ' · 默认' : ''),
                        ),
                      ),
                    ),
                  )),
          ),
        div(
          'row',
          btn('返回分工', cancel),
          gap(),
          btn(
            '使用此模型',
            () => choose({ ...plain(model), ...(effort ? { reasoningEffort: effort } : {}) }),
            !selected || !meta || (!!effort && !meta.efforts.some((e) => e.id === effort)),
            'pt-action',
          ),
        ),
      )
    }
    const signs = { gte: '≥', lte: '≤', eq: '=' }
    function downloadVersion(item) {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([item.text], { type: 'text/plain;charset=utf-8' }))
      a.download = 'candidate-r' + item.round + '-' + item.path.split(/[\\/]/).at(-1) + '.txt'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 15000)
    }
    function rows(values) {
      return values?.length
        ? div(
            'results',
            ...values.map((v, i) =>
              h(
                'div',
                { key: i, className: 'pt-notice' + (v.passed ? '' : ' pt-warn') },
                div(
                  'row',
                  h('strong', null, v.passed ? '通过' : '未通过'),
                  v.field + ' ' + signs[v.op] + ' ' + v.target,
                  gap(),
                  h('strong', null, '实际 ' + v.value),
                ),
                div('dim', v.path + (v.line ? ' · 第 ' + v.line + ' 行' : '')),
              ),
            ),
          )
        : null
    }
    function MetricForm({ draft, patch, locked }) {
      const list = draft.metrics || []
      const change = (i, v) => patch({ metrics: list.map((row, n) => (i === n ? { ...row, ...v } : row)) })
      return div(
        'checks',
        div(
          'row',
          h('strong', null, '数值验收'),
          gap(),
          btn(
            '＋ 添加指标',
            () => patch({ metrics: [...list, { path: '', field: '', op: 'gte', target: '' }] }),
            locked || list.length >= 6,
          ),
        ),
        div('dim', '使用完整读取的报告值。支持顶层 JSON 数字，或独占一行的字段和数值。'),
        ...list.map((m, i) =>
          h(
            'div',
            { key: i, className: 'pt-num' },
            ...[
              ['path', '报告文件', 'result.json', 400],
              ['field', '字段名', 'sampleCount', 80],
              ['op', '要求'],
              ['target', '目标值', '60'],
            ].map(([k, label, placeholder, maxLength]) => {
              const props = {
                'aria-label': label + ' ' + (i + 1),
                disabled: locked,
                value: m[k],
                onChange: (e) =>
                  change(i, {
                    [k]: k === 'target' && e.target.value !== '' ? Number(e.target.value) : e.target.value,
                  }),
              }
              return h(
                'label',
                { className: 'pt-field', key: k },
                label,
                k === 'op'
                  ? h(
                      'select',
                      props,
                      ...Object.entries(signs).map(([op, sign]) =>
                        h(
                          'option',
                          { value: op, key: op },
                          sign + ' ' + { gte: '至少', lte: '至多', eq: '等于' }[op],
                        ),
                      ),
                    )
                  : h('input', {
                      ...props,
                      placeholder,
                      type: k === 'target' ? 'number' : 'text',
                      maxLength,
                      step: k === 'target' ? 'any' : undefined,
                    }),
              )
            }),
            btn('移除', () => patch({ metrics: list.filter((_, n) => n !== i) }), locked),
          ),
        ),
        h(
          'label',
          { className: 'pt-row', style: { marginTop: 12 } },
          h('input', {
            type: 'checkbox',
            checked: draft.archivePath !== undefined,
            disabled: locked,
            onChange: (e) => patch({ archivePath: e.target.checked ? '' : undefined }),
          }),
          '留存一份候选文本',
        ),
        draft.archivePath !== undefined &&
          div(
            'block',
            h(
              'label',
              { className: 'pt-field' },
              '留存文件',
              h('input', {
                disabled: locked,
                value: draft.archivePath,
                placeholder: 'src/example.js',
                maxLength: 400,
                onChange: (e) => patch({ archivePath: e.target.value }),
              }),
            ),
            div(
              'dim',
              '只保存验收时一次读全的文本，最多 64 KiB。按是否通过和数值差距择优。正文单独下载，请避开敏感文件。',
            ),
          ),
      )
    }
    function Timeline({ job }) {
      const c = job.config
      return h(
        'section',
        null,
        div(
          'notice',
          h(
            'strong',
            null,
            '第 ' +
              job.round +
              ' / ' +
              c.rounds +
              ' 轮 · ' +
              (job.dialog
                ? job.dialog.waiting
                  ? '等待任务'
                  : '对话续跑 · ' + job.dialog.steps + ' 步'
                : stage(job.step, c)) +
              ' · ' +
              job.calls +
              ' 次派发',
          ),
          div('text', job.message),
          job.state === 'running' && job.activeChildren?.length > 1 && div('dim', '两项只读调查并行中'),
          job.state === 'running' &&
            div('dim', '本次截止 ' + new Date(job.deadline).toLocaleString() + ' · 关闭面板仍会运行'),
        ),
        job.dialog?.conclusion &&
          div(
            'report',
            h('strong', null, '主会话提交记录'),
            div('text', job.dialog.conclusion),
            job.dialog.evidence && div('dim', job.dialog.evidence),
            rows(job.dialog.rows),
          ),
        job.best &&
          div(
            'report',
            div(
              'row',
              h('strong', null, '留存候选 · 第 ' + job.best.round + ' 轮'),
              gap(),
              btn('下载文本', () => downloadVersion(job.best)),
            ),
            div(
              'dim',
              job.best.path +
                ' · ' +
                (job.best.passed ? '已通过' : '尚未通过，仅供比对') +
                ' · 不会覆盖工作区',
            ),
          ),
        h(
          'details',
          null,
          h('summary', null, '任务目标与分工'),
          div('text', job.dialog?.request || c.goal || '等待下一条任务'),
          job.dialog?.changes && div('text', '后续要求 ' + job.dialog.changes),
          div('text', '验收条件：' + (c.acceptance || job.dialog?.inline || '按本次对话要求核对')),
          ...(c.metrics || []).map((m, i) =>
            h('div', { key: 'met' + i }, m.path + ' · ' + m.field + ' ' + signs[m.op] + ' ' + m.target),
          ),
          c.proof && div('text', '核验文件：' + c.proof.path + ' · 包含「' + c.proof.contains + '」'),
          job.directory && div('dim', '目录 ' + job.directory),
          ...[c.planner, ...c.tasks.map((t) => t.route), c.reviewer].map(
            (r, i) =>
              r &&
              h(
                'div',
                { key: i, className: 'pt-text' },
                stage(i, c) +
                  ' · ' +
                  r.provider +
                  ' / ' +
                  modelName(r) +
                  (c.tasks[i - 1] ? '\n' + c.tasks[i - 1].title : ''),
              ),
          ),
        ),
        job.activeChild && div('dim', '当前或中断的子会话 ' + job.activeChild),
        ...job.history
          .slice()
          .reverse()
          .map((item, i) =>
            h(
              'details',
              { className: 'pt-log', key: item.child, open: i === 0 },
              h(
                'summary',
                null,
                '第 ' +
                  item.round +
                  ' 轮 · ' +
                  stage(item.step, c) +
                  ' · ' +
                  status[item.report.status] +
                  ' · ' +
                  modelName(item.route),
              ),
              div(
                'dim',
                new Date(item.at).toLocaleString() +
                  ' · ' +
                  item.route.provider +
                  ' · ' +
                  (item.tools.join(' / ') || '无检查工具记录'),
              ),
              div('text', item.report.summary),
              item.report.evidence && div('text', '证据：' + item.report.evidence),
              rows(item.rows),
              item.matchedLine &&
                div('notice', '文件匹配 · ' + c.proof?.path + ' 第 ' + item.matchedLine + ' 行'),
              item.report.next && div('text', '后续：' + item.report.next),
              div('dim', '子会话 ' + item.child),
            ),
          ),
        div('line'),
      )
    }
    // The host may replace its input slot while editing or applying settings.
    // Keep the dialog in a separate root. Only the launcher belongs to the slot.
    // A brief handoff is keyed strictly by the original session, never workspace.
    const views = new Set()
    function release(view) {
      if (!views.delete(view)) return
      clearTimeout(view.timer)
      view.root.unmount()
      view.node.remove()
    }
    function Launcher({ sessionId, ctx, useWorkspaces, useWorkspaceAccess, useProjection }) {
      const anchor = useRef(null)
      const current = useRef(null)
      const workspace = useWorkspaces((value) =>
        value.phase === 'ready' && value.state !== 'loading'
          ? value.items.find((w) => w.sessionIds.includes(sessionId))
          : undefined,
      )
      const preset = useProjection('agentPreset')
      useLayoutEffect(() => {
        if (!sessionId) return
        let view = [...views].find((v) => v.detached && v.sessionId === sessionId && v.ctx === ctx)
        if (!view) {
          const node = document.createElement('div')
          document.body.appendChild(node)
          view = { sessionId, ctx, node, root: createRoot(node) }
          views.add(view)
        }
        clearTimeout(view.timer)
        view.detached = false
        for (const modal of view.node.querySelectorAll('dialog')) modal.inert = false
        current.current = view
        return () => {
          current.current = null
          if (!views.has(view)) return
          view.detached = true
          for (const modal of view.node.querySelectorAll('dialog')) modal.inert = true
          view.timer = setTimeout(() => release(view), 600)
        }
      }, [sessionId, ctx])
      useLayoutEffect(() => {
        current.current?.root.render(
          h(Panel, {
            sessionId,
            ctx,
            workspace,
            preset,
            useWorkspaceAccess,
            anchor: anchor.current,
          }),
        )
      })
      return h('div', { ref: anchor })
    }
    function Panel({ sessionId, ctx, workspace, preset, useWorkspaceAccess, anchor }) {
      const ref = useRef(null),
        serial = useRef(0),
        last = useRef(null)
      const [open, setOpen] = useState(false),
        [catalog, setCatalog] = useState(null),
        [job, setJob] = useState(null)
      const [draft, setDraft] = useState(() => drafts.get(sessionId) || blank()),
        [busy, setBusy] = useState(false),
        [err, setErr] = useState(''),
        [note, setNote] = useState('')
      const [confirm, setConfirm] = useState(''),
        [agree, setAgree] = useState(false)
      const [selecting, setSelecting] = useState(null)
      const paused = job?.state === 'paused',
        running = job?.state === 'running',
        editing = !job || paused
      const chat = draft.mode === 'chat'
      const participation = chat
        ? draft.assist || (draft.planner ? 'team' : draft.reviewer ? 'review' : 'solo')
        : 'team'
      const useTeam = participation === 'team',
        reviewing = participation !== 'solo'
      const toggleMode = (type) =>
        patch({ mode: type, assist: type === 'chat' ? 'solo' : 'team', requireTool: type !== 'chat' })
      const items = catalog?.models || [],
        models = items.filter((m) => m.allowed)
      const patch = (changes) => {
        setDraft((d) => ({ ...d, ...changes }))
        setAgree(false)
      }
      const updateTask = (i, changes) =>
        patch({ tasks: draft.tasks.map((t, n) => (i === n ? { ...t, ...changes } : t)) })
      async function load(action, extra = {}, silent = false, template = null) {
        const id = ++serial.current
        if (!silent) {
          setBusy(true)
          setErr('')
          setConfirm('')
        }
        try {
          const data = await request(sessionId, action, extra)
          if (id !== serial.current) return
          const j = data.job
          const refreshAccess =
            open && !data.catalog && last.current?.state === 'running' && j?.state === 'paused'
          if (data.catalog) setCatalog(data.catalog)
          if (j || action === 'clear') drafts.delete(sessionId)
          if ((action === 'start' || action === 'resume') && j?.dialog?.waiting) ref.current?.close()
          if (j && j.rev !== last.current?.rev) {
            setDraft(j.config)
            setNote(j.note)
            setAgree(false)
          }
          if (!j && last.current) {
            setDraft(template || blank())
            setNote('')
            setAgree(false)
          }
          last.current = j
          setJob(j)
          setErr('')
          if (refreshAccess) await load('catalog')
        } catch (e) {
          if (id === serial.current)
            setErr(
              e.name === 'TimeoutError'
                ? '响应超时，任务可能已启动。请刷新确认。'
                : e.message || '请求失败，请刷新。',
            )
        } finally {
          if (!silent && id === serial.current) setBusy(false)
        }
      }
      useEffect(() => {
        if (!sessionId) return
        load('status', {}, true)
        return () => {
          serial.current++
        }
      }, [sessionId])
      useEffect(() => {
        if (busy || !sessionId || (!running && !open && !job?.dialog)) return
        let timer,
          disposed = false
        function schedule() {
          if (!disposed)
            timer = setTimeout(
              async () => {
                await load('status', {}, true)
                schedule()
              },
              running ? (open || job?.dialog?.waiting ? 1400 : 4400) : 12000,
            )
        }
        schedule()
        return () => {
          disposed = true
          clearTimeout(timer)
        }
      }, [running, open, busy, sessionId, job?.dialog?.waiting])
      const show = () => {
        ref.current.showModal()
        setOpen(true)
        setAgree(false)
        load('catalog')
      }
      const guide = {
        ctx,
        workspace,
        access: useWorkspaceAccess,
        preset,
        alreadyLinked: !!catalog?.linkId,
        liveAuthorization: !!catalog?.liveAuthorization,
        policyAvailable: catalog?.policyAvailable !== false,
        accept: (data) => {
          setCatalog(data)
          setAgree(false)
        },
        go: () => {
          const nav = ctx.get('pluginNavigation')
          if (!job) keepDraft(sessionId, draft)
          if (nav?.openList) {
            ref.current.close()
            nav.openList()
          } else {
            ref.current.close()
            setErr('请点击左侧「插件」。')
          }
        },
      }
      function picker(title, v, onChange) {
        const selected = models.find((m) => key(m) === key(v))
        return div(
          'field',
          title,
          h(
            'button',
            {
              className: 'pt-select',
              type: 'button',
              disabled: busy || !items.length,
              'aria-label': title,
              onClick: () => setSelecting({ title, v, onChange }),
            },
            h(
              'span',
              { className: 'pt-name' },
              v ? h('strong', null, modelName(v)) : '选择模型',
              v &&
                h(
                  'small',
                  null,
                  v.provider +
                    (selected
                      ? selected.linked
                        ? ' · 关联执行'
                        : ''
                      : items.some((m) => key(m) === key(v))
                        ? ' · 未授权，点击查看授权步骤'
                        : ' · 原模型不可用，请重选'),
                ),
            ),
            h('span', { 'aria-hidden': true }, '⌄'),
          ),
        )
      }
      const field = (name, title, max, rows = 2) =>
        h(
          'label',
          { className: 'pt-field' },
          title,
          h('textarea', {
            rows,
            maxLength: max,
            value: draft[name],
            disabled: busy,
            placeholder:
              name === 'goal'
                ? chat
                  ? '留空后启用，再回原对话发送任务。也可以直接在这里填写。'
                  : '例如：修复导入空表时崩溃的问题'
                : chat
                  ? '可留空。示例：report.txt#sampleCount ≥ 60'
                  : '例如：边界测试通过，原有导入结果不变。',
            onChange: (e) => patch({ [name]: e.target.value }),
          }),
        )
      const number = (name, title, max) =>
        h(
          'label',
          { className: 'pt-field' },
          title,
          h('input', {
            type: 'number',
            value: draft[name],
            min: 1,
            max,
            disabled: busy,
            onChange: (e) => patch({ [name]: e.target.value === '' ? '' : Number(e.target.value) }),
          }),
        )
      const routeList = [
        ...(useTeam ? [draft.planner, ...draft.tasks.map((t) => t.route)] : []),
        ...(reviewing ? [draft.reviewer] : []),
      ]
      const valid =
        !!catalog &&
        (!chat || !catalog.conversation) &&
        (!reviewing || catalog.compatible) &&
        (chat || (draft.goal.trim() && draft.acceptance.trim())) &&
        (!draft.proof || (draft.proof.path.trim() && draft.proof.contains.trim())) &&
        (draft.archivePath === undefined || draft.archivePath.trim()) &&
        (draft.metrics || []).every((m) => m.path.trim() && m.field.trim() && Number.isFinite(m.target)) &&
        (!useTeam || (draft.tasks.length > 0 && draft.tasks.every((t) => t.title.trim()))) &&
        routeList.every((r) => models.some((m) => key(m) === key(r))) &&
        Number.isInteger(draft.minutes) &&
        draft.minutes >= 1 &&
        draft.minutes <= 1440 &&
        Number.isInteger(draft.rounds) &&
        draft.rounds >= (job?.round || 1) &&
        draft.rounds <= 30
      const form = () =>
        h(
          'section',
          null,
          !job &&
            div(
              'tabs',
              ...[
                [undefined, '分工执行', '按阶段指派多个模型'],
                ['chat', '对话续跑', '沿用原会话，可随时追问'],
              ].map(([type, name, caption]) =>
                h(
                  'button',
                  {
                    type: 'button',
                    key: name,
                    'aria-label': name,
                    'aria-pressed': draft.mode === type,
                    disabled: busy,
                    onClick: () => {
                      if (draft.mode !== type) toggleMode(type)
                    },
                  },
                  h('strong', null, name),
                  h('small', null, caption),
                ),
              ),
            ),
          chat && catalog?.conversation && div('notice pt-warn', catalog.conversation),
          chat &&
            div(
              'notice',
              div(
                'row',
                h('strong', null, '原会话主模型'),
                gap(),
                catalog?.main?.model ? catalog.main.provider + ' / ' + modelName(catalog.main) : '随会话设置',
              ),
              div('dim', '主模型保留当前对话。中途可问进度或追加要求，完成一次任务后自动结束。'),
            ),
          chat &&
            !job &&
            h(
              'label',
              { className: 'pt-field' },
              '协作方式',
              h(
                'select',
                {
                  value: participation,
                  onChange: (e) => patch({ assist: e.target.value, requireTool: e.target.value !== 'solo' }),
                },
                h('option', { value: 'solo' }, '仅主模型 · 自行执行和复核'),
                h('option', { value: 'review' }, '主模型执行 · 指定独立验收模型'),
                h('option', { value: 'team' }, '主模型统筹 · 指定规划、分工和验收模型'),
              ),
            ),
          reviewing &&
            catalog?.policyAvailable === false &&
            div(
              'notice pt-warn',
              '未检测到模型授权服务。请检查内置子智能体插件，当前只会尝试使用已选主模型。',
            ),
          reviewing &&
            catalog?.policyAvailable &&
            catalog.parentOnly &&
            !catalog.linkActive &&
            div('notice', '可沿用已选主模型。其他型号请在选择器里点击「如何授权」。'),
          catalog?.linkId &&
            div(
              'notice',
              div(
                'row',
                h(
                  'strong',
                  null,
                  catalog.linkActive ? '已关联 · 留在当前会话' : '关联不可用，请核对权限、预设和工作目录',
                ),
                gap(),
                btn('解除关联', () => load('unlink'), busy),
              ),
              div('dim', '仅新增型号通过配套会话执行。解除不会删除会话。 ' + catalog.linkId),
            ),
          reviewing &&
            catalog &&
            !catalog.compatible &&
            div('notice pt-warn', '当前预设不支持原生子代理模型选择，请使用标准预设。'),
          reviewing &&
            catalog &&
            !models.length &&
            div('notice pt-warn', '没有可选型号。请先配置并登录供应商，检查子代理授权。'),
          !!catalog?.unavailable && div('dim', catalog.unavailable + ' 条已授权路由的供应商未就绪。'),
          !job && field('goal', chat ? '任务目标（可在对话中发送）' : '任务目标', 4000),
          !job && field('acceptance', chat ? '验收条件（选填）' : '验收条件', 2000),
          !job &&
            draft.acceptance.trim() &&
            div(
              'dim',
              '独占一行的 sampleCount ≥ 60 等简单数值条件会自动核验。建议在下方添加指标并指定文件。',
            ),
          paused &&
            h(
              'label',
              { className: 'pt-field' },
              '补充说明（继续后生效）',
              h('textarea', {
                rows: 2,
                value: note,
                maxLength: 1200,
                onChange: (e) => {
                  setNote(e.target.value)
                  setAgree(false)
                },
              }),
            ),
          reviewing &&
            div(
              useTeam ? 'pair' : 'block',
              useTeam && picker('规划模型', draft.planner, (v) => patch({ planner: v })),
              picker('验收模型', draft.reviewer, (v) => patch({ reviewer: v })),
            ),
          useTeam &&
            div(
              'row',
              h('strong', null, '执行分工'),
              div('dim', '可写任务依次执行'),
              gap(),
              btn(
                '全部用规划模型',
                () =>
                  patch({
                    tasks: draft.tasks.map((t) => ({ ...t, route: draft.planner })),
                    reviewer: draft.planner,
                  }),
                !draft.planner || busy,
              ),
            ),
          ...(useTeam ? draft.tasks : []).map((t, i) =>
            h(
              'div',
              { className: 'pt-task', key: i },
              div(
                'row',
                h('strong', null, '任务 ' + (i + 1)),
                h(
                  'label',
                  null,
                  h('input', {
                    type: 'checkbox',
                    checked: !!t.readOnly,
                    disabled: !!job || busy,
                    onChange: (e) => updateTask(i, { readOnly: e.target.checked }),
                  }),
                  '只读调查',
                ),
                gap(),
                !job &&
                  draft.tasks.length > 1 &&
                  btn('移除', () => patch({ tasks: draft.tasks.filter((_, n) => i !== n) }), busy),
              ),
              div(
                'pair',
                h(
                  'label',
                  { className: 'pt-field' },
                  '任务说明',
                  h('textarea', {
                    rows: 2,
                    'aria-label': '任务说明 ' + (i + 1),
                    value: t.title,
                    disabled: !!job || busy,
                    maxLength: 600,
                    onChange: (e) => updateTask(i, { title: e.target.value }),
                  }),
                ),
                picker('执行模型 ' + (i + 1), t.route, (v) => updateTask(i, { route: v })),
              ),
            ),
          ),
          useTeam &&
            !job &&
            btn(
              '＋ 添加任务',
              () => patch({ tasks: [...draft.tasks, { title: '', route: null }] }),
              busy || draft.tasks.length >= 8,
            ),
          reviewing &&
            div(
              'opts',
              h(
                'label',
                null,
                h('input', {
                  type: 'checkbox',
                  disabled: !!job || busy,
                  checked: !!draft.blind,
                  onChange: (e) => patch({ blind: e.target.checked }),
                }),
                '盲审 · 不展示前序结论',
              ),
              useTeam &&
                h(
                  'label',
                  null,
                  h('input', {
                    type: 'checkbox',
                    disabled: !!job || busy,
                    checked: !!draft.parallel,
                    onChange: (e) => patch({ parallel: e.target.checked }),
                  }),
                  '相邻只读调查可并行',
                ),
            ),
          useTeam &&
            draft.parallel &&
            div(
              'dim',
              catalog?.parallelAvailable
                ? '每组最多两项。写入任务仍按顺序执行。'
                : '宿主暂无两个可用名额，将按实际容量调度。',
            ),
          div('line'),
          div(
            'pair',
            number('rounds', '总轮次上限（1–30）', 30),
            number('minutes', '本次运行分钟数（1–1440）', 1440),
          ),
          h(
            'label',
            null,
            h('input', {
              type: 'checkbox',
              checked: draft.requireTool,
              disabled: !!job || busy,
              onChange: (e) => patch({ requireTool: e.target.checked }),
            }),
            '验收通过前须成功读取文件或搜索工作区',
          ),
          div(
            'dim',
            reviewing
              ? '独立验收只能读取和搜索。请先运行必要测试并保存结果。'
              : '主模型须提交证据和反例检查。纯文本任务可不勾选。',
          ),
          h(
            'label',
            { className: 'pt-row', style: { marginTop: 8 } },
            h('input', {
              type: 'checkbox',
              checked: !!draft.proof,
              disabled: !!job || busy,
              onChange: (e) => patch({ proof: e.target.checked ? { path: '', contains: '' } : undefined }),
            }),
            '额外核对文件中的指定文本',
          ),
          draft.proof &&
            div(
              'pair',
              ...[
                ['path', '工作区相对路径', 'reports/test.txt', 400],
                ['contains', '必须包含的文本', '0 failed', 240],
              ].map(([k, t, p, n]) =>
                h(
                  'label',
                  { className: 'pt-field', key: k },
                  t,
                  h('input', {
                    type: 'text',
                    placeholder: p,
                    disabled: !!job || busy,
                    maxLength: n,
                    value: draft.proof[k],
                    onChange: (e) => patch({ proof: { ...draft.proof, [k]: e.target.value } }),
                  }),
                ),
              ),
            ),
          div('split', h(MetricForm, { draft, patch, locked: !!job || busy })),
          div('line'),
          div(
            'dim',
            reviewing
              ? '将向所选模型提供目标、相关分工和必要说明。每轮最多派发 ' +
                  routeList.length +
                  ' 次，可能产生多次模型调用。主会话及可写任务可按原生权限修改文件。'
              : '仅使用主模型，使用当前会话工具与权限。' +
                  (draft.goal.trim() ? '点击后立即执行。' : '启用后请发送任务，时间从启用时开始计算。'),
            '时间和轮次不等于费用上限。',
          ),
          h(
            'label',
            { className: 'pt-row', style: { marginTop: 8 } },
            h('input', {
              type: 'checkbox',
              checked: agree,
              disabled: busy,
              onChange: (e) => setAgree(e.target.checked),
            }),
            '我已核对模型、权限与预算，允许本次运行',
          ),
        )
      const run = () => {
        const { assist, ...config } = draft
        if (!useTeam) {
          delete config.planner
          config.tasks = []
          delete config.parallel
        }
        if (!reviewing) {
          delete config.reviewer
          delete config.blind
        }
        return load(job ? 'resume' : 'start', { config, rev: job?.rev ?? null, note })
      }
      const action = (a) =>
        a === 'reuse'
          ? load('clear', { rev: job.rev, id: job.id }, false, {
              ...blank(),
              planner: job.config.planner,
              reviewer: job.config.reviewer,
              mode: job.config.mode,
              requireTool: job.config.requireTool,
              blind: job.config.blind ?? true,
              parallel: job.config.parallel,
              tasks: job.config.tasks.length
                ? job.config.tasks.map((t) => ({ title: '', route: t.route, readOnly: t.readOnly }))
                : blank().tasks,
            })
          : load(a, { rev: job.rev, id: job.id })
      return h(
        'div',
        null,
        h('style', null, css),
        createPortal(
          h(
            'button',
            {
              className: 'pt-open',
              type: 'button',
              onClick: show,
              title: '持续任务',
              'aria-label': '持续任务',
              'aria-haspopup': 'dialog',
              disabled: !sessionId,
            },
            h(
              'svg',
              { viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
              h('path', {
                d: 'M12 12C8 5 2 5 2 12s6 7 10 0 10-7 10 0-6 7-10 0Z',
                stroke: 'currentColor',
                strokeWidth: 2,
              }),
            ),
            '持续任务',
            running && h('span', { className: 'pt-dot' }),
            job && ' · ' + (running && job.dialog?.waiting ? '等待任务' : label[job.state]),
          ),
          anchor,
        ),
        h(
          'dialog',
          {
            ref,
            className: 'pt-box',
            'aria-label': '持续任务',
            onKeyDown: (e) => e.stopPropagation(),
            onCancel: (e) => {
              if (selecting) {
                e.preventDefault()
                setSelecting(null)
              }
            },
            onClose: () => {
              setOpen(false)
              setConfirm('')
              setSelecting(null)
            },
          },
          div(
            'head',
            h('strong', null, selecting ? '选择模型' : '持续任务'),
            h(
              'span',
              { className: 'pt-badge' },
              selecting
                ? selecting.title
                : job
                  ? label[job.state]
                  : chat
                    ? '对话续跑'
                    : models.length + ' 个可选模型',
            ),
            gap(),
            !selecting && btn('刷新', () => load('catalog'), busy),
            btn('关闭', () => ref.current.close()),
          ),
          selecting
            ? h(
                'div',
                { className: 'pt-body', key: 'choose' },
                h(ModelPicker, {
                  sessionId,
                  items,
                  title: selecting.title,
                  current: selecting.v,
                  guide,
                  cancel: () => setSelecting(null),
                  choose: (r) => {
                    selecting.onChange(r)
                    setSelecting(null)
                  },
                }),
              )
            : div('body', job && h(Timeline, { job }), editing && form()),
          err && h('div', { role: 'alert', className: 'pt-error' }, err),
          selecting
            ? null
            : confirm
              ? div(
                  'foot',
                  h(
                    'strong',
                    null,
                    confirm === 'stop'
                      ? '停止后不能继续，已改文件将保留。'
                      : confirm === 'reuse'
                        ? '清除本次报告并保留模型分配？需要留档请先导出。'
                        : '清除本插件记录？已有文件与原生日志将保留。',
                  ),
                  gap(),
                  btn('返回', () => setConfirm('')),
                  btn('确认', () => action(confirm), busy, 'pt-red'),
                )
              : div(
                  'foot',
                  job && btn('导出报告', () => exportJob(job), busy),
                  (running || paused) && btn('停止', () => setConfirm('stop'), busy, 'pt-red'),
                  job && !running && btn('清除记录', () => setConfirm('clear'), busy, 'pt-red'),
                  gap(),
                  job &&
                    !editing &&
                    !running &&
                    btn('沿用模型新建任务', () => setConfirm('reuse'), busy, 'pt-action'),
                  running && btn('暂停', () => action('pause'), busy, 'pt-action'),
                  editing &&
                    btn(
                      busy
                        ? '处理中…'
                        : job
                          ? '继续运行'
                          : chat
                            ? draft.goal.trim()
                              ? '开始续跑'
                              : '启用续跑'
                            : '开始运行',
                      run,
                      busy || !valid || !agree,
                      'pt-action',
                    ),
                ),
        ),
      )
    }
    return {
      inject: ['slots', 'sessions', 'uiWorkspace'],
      apply(ctx) {
        ctx.effect(() => () => {
          drafts.clear()
          for (const view of views) if (view.ctx === ctx) release(view)
        })
        ctx.slots.inject('conversation.input.right', () =>
          ctx.slots.register(
            {
              name: 'conversation.input.right',
              id: 'persistent-team',
              order: 31,
              label: () => '持续任务',
            },
            (props) => h(Launcher, { ...props, key: props.sessionId, ctx }),
          ),
        )
      },
    }
  },
})
