'use strict'

const element = id => document.getElementById(id)
const frame = element('window')
const preview = element('preview')
const draft = element('draft')
const finder = element('finder')
const menu = element('menu')
const grip = element('grip')
const narrow = matchMedia('(max-width: 800px)')
const compact = matchMedia('(max-width: 1040px)')
const symbols = {
  left: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM9 4v16',
  right: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM15 4v16',
  new: 'M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6M17 3.8a2.2 2.2 0 0 1 3.2 3.1L12 15l-4 1 1-4Z',
  search: 'M17 10.5a6.8 6.8 0 1 1-13.6 0 6.8 6.8 0 1 1 13.6 0M15 15.5l5.6 5.5',
  folder: 'M3 7V5.8A1.8 1.8 0 0 1 4.8 4H10l2.5 3h6.7A1.8 1.8 0 0 1 21 8.8v9.4A1.8 1.8 0 0 1 19.2 20H4.8A1.8 1.8 0 0 1 3 18.2ZM3.5 10h17',
  folderPlus: 'M3 7V5.8A1.8 1.8 0 0 1 4.8 4H10l2.5 3h6.7A1.8 1.8 0 0 1 21 8.8v9.4A1.8 1.8 0 0 1 19.2 20H4.8A1.8 1.8 0 0 1 3 18.2ZM12 11v6m-3-3h6',
  clock: 'M3 5v5h5M3.2 10a9 9 0 1 1 1 7M12 7v5l3.5 2',
  settings: 'M10 3h4l.6 2.1 2.2 1.3 2.1-.5 2 3.5-1.5 1.5v2.3l1.5 1.5-2 3.5-2.1-.5-2.2 1.3L14 21h-4l-.6-2-2.2-1.3-2.1.5-2-3.5 1.5-1.5v-2.3L3 9.4l2-3.5 2.1.5 2.2-1.3ZM15.2 12a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 1 1 6.4 0',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20.5 14a8.9 8.9 0 0 1-10.6-10.6A9 9 0 1 0 20.5 14Z',
  think: 'M9.5 17c0-3-4-4-4-8a6.5 6.5 0 0 1 13 0c0 4-4 5-4 8ZM10 21h4m-2-4v-6m-2-2 2 2 2-2',
  pen: 'M4 20l6-1 10-11-4-4L5 15Zm10-14 4 4M13 20h7',
  list: 'M9 5h11M9 12h11M9 19h9M3 5l1 1 2-2M3 12l1 1 2-2M3 19l1 1 2-2',
  chat: 'M19 4q2 0 2 2v9q0 2-2 2H9l-5 4V6q0-2 2-2Z',
  file: 'M13 3H6q-1 0-1 1v16q0 1 1 1h12q1 0 1-1V9Zm0 0v6h6M9 13h6m-6 4h4',
  image: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l6-6 5 5 3-3 4 4M16 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  review: 'M6.5 8a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5ZM17.5 21a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5ZM6.5 8v10M17.5 16v-5q0-5-5-5H12m3-3-3 3 3 3',
  fileTree: 'M3 4h6v5H3zM6 9v9h7m0-4h7v7h-7ZM15 4h6v5h-6zM9 6.5h6',
  reference: 'M10 14a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 4a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
  plus: 'M12 4v16M4 12h16', up: 'M12 20V4M5 11l7-7 7 7', down: 'M6 9l6 6 6-6',
  close: 'M5 5l14 14M5 19 19 5', check: 'M4.5 12.5l5 5 10-11', next: 'M9 6l6 6-6 6',
  expand: 'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5',
  shrink: 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
  min: 'M4 12h16', max: 'M5 5h14v14H5z', restore: 'M4 8h12v12H4zM8 8V4h12v12h-4',
}

const pages = {
  brand: { title: '品牌手册', icon: 'file', file: '品牌手册.md', path: '设计 / 品牌手册.md' },
  review: { title: '审查变更', icon: 'review', file: '审查变更', path: '工作区变更 · 示例' },
  spec: { title: '布局说明', icon: 'file', file: '布局说明.md', path: '设计 / 布局说明.md' },
  original: { title: '标识初稿', icon: 'image', file: 'mark-v1.svg', path: '图形 / mark-v1.svg', size: '36 × 36' },
  refined: { title: '砚山', icon: 'image', file: 'mark-v2.svg', path: '图形 / mark-v2.svg', size: '96 × 96' },
  birds: { title: '落日飞鸟', icon: 'image', file: 'sunset-birds.svg', path: '图形 / sunset-birds.svg', size: '320 × 112' },
}
const changes = [
  { key: 'brand', label: '品牌手册.md', lines: ['  ## 应用标识', '− 使用标识初稿，保留朱砂色日轮。', '+ 两笔墨色之间留出清晰的水道。', '+ 小尺寸下保留完整的朱砂色日轮。'] },
  { key: 'spec', label: '布局说明.md', lines: ['  ## 窗口布局', '− 顶部设置独立窗口操作栏。', '+ 让窗口按钮跟随最右侧可见区域。', '+ 收起预览时，保留标签和阅读位置。'] },
]
const examples = {
  writing: ['用一句话介绍 Inkstone 这款个人 AI 工作台。', '一个从对话开始的个人工作台：需要时，把手边的文件和改动放到对话旁边。', 'brand'],
  review: ['帮我检查这次工作台设计有哪些改动。', '有两处变更值得对照：小尺寸标识的留白，以及收起预览时窗口按钮的位置。可以在审查页逐项查看。', 'review'],
  brief: ['整理这次布局讨论的重点。', '保留中间的对话底板，侧栏和预览分别做成卡片。用顶部标签切换内容，文件树按需出现。', 'spec'],
}
const projects = ['Inkstone', '个人空间', '阅读与写作']
const threads = [
  { title: '工作台布局讨论', project: 0, time: '今天', turns: [examples.brief] },
  { title: '标识与首页插画', project: 0, time: '今天', turns: [['想看一下新标识和原稿的差别。', '精修稿保留两笔墨与一轮朱日，放宽了两笔之间的留白。可以在品牌手册里切换两个版本。', 'brand']] },
  { title: '周报提纲', project: 1, time: '昨天', turns: [['这周的项目进展怎么写？', '先写完成了什么：确认工作台的三栏布局。再写待验证的细节：小窗口切换、标签恢复以及标识的小尺寸辨识度。', 'spec']] },
  { title: '读书札记', project: 2, time: '昨天', turns: [['用山水插图给随笔起个题目。', '《群山收住最后一束光》。题目留出一点余地，让读者自己发现那三只鸟和湖上的小舟。', 'birds']] },
]
const state = {
  rail: compact.matches, preview: !narrow.matches, full: false, tree: false,
  tabs: ['brand','review'], active: 'brand', logo: 'refined', model: 'V4 Pro',
  project: 0, thread: null, drafts: new Map(), reviewed: new Set(), collapsed: new Set(),
}

function icon(name, extra = '') {
  return `<svg aria-hidden="true" class="${extra}" viewBox="0 0 24 24"><path d="${symbols[name]}"/></svg>`
}

function text(value) {
  const span = document.createElement('span')
  span.textContent = value
  return span.innerHTML
}

function option(action, key, symbol, label, checked = false) {
  const check = checked ? icon('check','tiny') : ''
  return `<button data-do="${action}" data-key="${key}">${icon(symbol)}<span class="cut">${text(label)}</span>${check}</button>`
}

function setIcon(action, symbol, label) {
  const control = document.querySelector(`button[data-do="${action}"]`)
  control.innerHTML = icon(symbol)
  control.title = label
  control.setAttribute('aria-label', label)
}

function themedImages() {
  const dark = document.body.classList.contains('dark')
  for (const image of document.images) {
    const night = dark !== image.classList.contains('inverse')
    const filename = image.classList.contains('mark') ? pages[state.logo].file : image.dataset.file
    const path = 'files/' + (filename || pages.birds.file) + (night ? '#night' : '')
    if (image.getAttribute('src') !== path) image.setAttribute('src', path)
  }
  setIcon('theme', dark ? 'sun' : 'moon', '切换深浅色')
}

let noticeTimer
function notify(message) {
  clearTimeout(noticeTimer)
  element('notice').textContent = message
  element('notice').hidden = false
  noticeTimer = setTimeout(() => { element('notice').hidden = true }, 2000)
}

function overlaySidebar() {
  return narrow.matches || (compact.matches && state.preview)
}

function arrange() {
  frame.classList.toggle('noPreview', !state.preview)
  frame.classList.toggle('rail', state.rail)
  frame.classList.toggle('full', state.full)
  element('shade').hidden = state.rail || !overlaySidebar() || state.full
  const target = state.preview ? 'previewCaption' : 'chatCaption'
  if (element('caption').parentElement.id !== target) element(target).append(element('caption'))
  setIcon('expand', state.full ? 'shrink' : 'expand', state.full ? '还原预览' : '放大预览')
  const maximized = document.body.classList.contains('maximized')
  setIcon('maximize', maximized ? 'restore' : 'max', maximized ? '还原窗口' : '最大化窗口')
  document.querySelector('[data-do=tree]').setAttribute('aria-expanded', state.tree)
  element('tree').hidden = element('treeShade').hidden = !state.tree
  const activeTab = element('tabs').querySelector('[aria-selected=true]')
  activeTab?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function renderSidebar() {
  element('projects').innerHTML = projects.map((project,index) =>
    `<button data-do="project" data-key="${index}" aria-current="${state.project === index}">${icon('folder')}<span class="cut">${text(project)}</span></button>`
  ).join('')
  element('histories').innerHTML = threads.map((thread,index) =>
    `<button data-do="thread" data-key="${index}" aria-current="${state.thread === index}"><span class="cut">${text(thread.title)}</span><time>${thread.time}</time></button>`
  ).join('')
  element('projectName').innerHTML = icon('folder') + `<span class="cut">${text(projects[state.project])}</span>` + icon('down','tiny')
  element('threadTitle').textContent = threads[state.thread]?.title ?? '新对话'
}

function brandSheet() {
  return `<article>
    <div class="folio">Inkstone / Identity</div>
    <div class="heading"><h2>品牌手册</h2><div class="switch" role="group" aria-label="标识版本">
      <button data-do="logo" data-key="original">初稿</button><button data-do="logo" data-key="refined">精修稿</button>
    </div></div>
    <div class="proof">
      <div class="lockup"><img class="mark" alt="墨色标识"><span class="word">Inkstone</span></div>
      <div class="specimens">${[16,24,32].map(size => `<span><img class="mark inverse" width="${size}" height="${size}" alt="反白标识">${size}px</span>`).join('')}</div>
    </div>
    <p id="markNote"></p>
    <div class="swatches"></div>
    <h3>落日飞鸟</h3>
    <button data-do="open" data-key="birds" class="artLink" title="打开插画原图"><img alt="打开落日飞鸟" width="260" height="91"></button>
    <p>三只飞鸟、一轮朱日、一叶小舟。只在新对话的输入框上方展示，开始交谈后收起。</p>
  </article>`
}

function syncLogo() {
  themedImages()
  if (!element('markNote')) return
  const refined = state.logo === 'refined'
  document.querySelectorAll('[data-do=logo]').forEach(button => button.setAttribute('aria-pressed', button.dataset.key === state.logo))
  element('markNote').textContent = refined ? '砚山 · 两笔之间留出一道水光，让朱日在小尺寸下依然清晰。' : '初稿 · 两块墨石错落相叠，右上方点一轮朱日。'
  const palette = [['墨色',refined ? '#202824' : '#222523'],['朱砂',refined ? '#C34B32' : '#BD4932'],['底色','#F6F6F2']]
  document.querySelector('.swatches').innerHTML = palette.map(([name,color]) => `<div><i style="background:${color}"></i>${name}<code>${color}</code></div>`).join('')
}

function reviewSheet() {
  const diffs = changes.map(change => {
    const lines = change.lines.map((line,index) => {
      let tone = ''
      if (line.startsWith('+')) tone = 'plus'
      if (line.startsWith('−')) tone = 'minus'
      return `<pre data-line="${index+1}" class="${tone}">${line}</pre>`
    }).join('')
    return `<section class="diff"><div class="fileBar">${option('diff', change.key, 'down', change.label)}
      <button data-do="open" data-key="${change.key}" aria-label="预览${change.label}" title="打开文件">${icon('file')}</button>
      <button data-do="checked" data-key="${change.key}"></button></div><div id="diff-${change.key}">${lines}</div></section>`
  }).join('')
  return `<article class="review"><div class="folio">Inkstone / Review</div><h2>审查变更</h2>
    <div class="stats"><span>2 个文件　<span class="plus">+4</span>　<span class="minus">−2</span></span><span id="reviewCount"></span></div>
    ${diffs}<p>示例变更，仅在此原型中标记，不修改项目文件。</p></article>`
}

function syncReview() {
  if (!element('reviewCount')) return
  element('reviewCount').textContent = `已审查 ${state.reviewed.size} / ${changes.length}`
  for (const button of document.querySelectorAll('[data-do=checked]')) {
    const reviewed = state.reviewed.has(button.dataset.key)
    button.setAttribute('aria-pressed', reviewed)
    button.innerHTML = icon('check','tiny') + (reviewed ? '已审查' : '标记已读')
  }
}

function sheetContent(key) {
  if (key === 'brand') return brandSheet()
  if (key === 'review') return reviewSheet()
  if (key === 'spec') return `<article><div class="folio">Inkstone / Workspace</div><h2>布局说明</h2>
    <h3>左侧 · 项目与会话</h3><p>在项目之间切换，或打开最近的对话。侧栏收起后，常用操作仍留在窄栏。</p>
    <h3>中间 · 对话</h3><p>聊天内容与窗口底色相连。新对话留出安静的输入区域，发送后输入框落在底部。</p>
    <h3>右侧 · 预览</h3><p>在同一排标签中查看文档、图形和变更。打开文件树可以连续浏览，不必离开对话。</p>
    <h3>窗口操作</h3><p>只保留一组窗口按钮。收起预览后，它们回到对话区右上角；再次展开时回到预览卡片。</p></article>`
  const page = pages[key]
  return `<article><div class="folio">Inkstone / Artwork</div><h2>${page.title}</h2><p>${page.file} · SVG · ${page.size}</p>
    <figure><img class="${key === 'birds' ? 'wide' : ''}" data-file="${page.file}" alt="${page.title}"></figure>
    <div class="row">${option('cite',key,'reference','引用到对话')}${option('open','brand','file','品牌手册')}</div></article>`
}

function renderTree() {
  function branch(key, title, depth, rows) {
    const opened = !state.collapsed.has(key)
    return `<button class="branch" aria-expanded="${opened}" data-do="branch" data-key="${key}" style="--level:${depth}">${icon('down','tiny')}${icon('folder')}<span class="cut">${text(title)}</span></button>${opened ? rows : ''}`
  }
  function leaves(keys) {
    return keys.map(key => {
      const page = pages[key]
      const changed = changes.some(change => change.key === key)
      return `<button data-do="open" data-key="${key}" aria-current="${state.active === key}" style="--level:2" title="${page.file}">${icon(page.icon)}<span class="cut">${page.file}</span>${changed ? '<span class="changed">M</span>' : ''}</button>`
    }).join('')
  }
  const folders = branch('docs','设计',1,leaves(['brand','spec'])) + branch('images','图形',1,leaves(['original','refined','birds']))
  element('tree').innerHTML = branch('project',projects[state.project],0,folders)
}

function renderTabs() {
  const current = state.tabs.indexOf(state.active)
  element('tabs').innerHTML = state.tabs.map((key,index) => {
    const page = pages[key]
    const selected = key === state.active
    const classes = ['tab']
    for (const [count, name] of [[2,'nearTwo'],[3,'nearThree'],[4,'nearFour']]) {
      const start = Math.max(0, current - count + 1)
      if (index >= start && index < start + count) classes.push(name)
    }
    return `<div class="${classes.join(' ')}" role="presentation">
      <button id="tab-${key}" role="tab" data-do="open" data-key="${key}" title="${page.file}" aria-selected="${selected}" aria-controls="sheet-${key}" tabindex="${selected ? 0 : -1}">${icon(page.icon)}<span class="cut">${page.title}</span></button>
      <button class="icon" data-do="closeTab" data-key="${key}" aria-label="关闭${page.title}" title="关闭标签">${icon('close')}</button>
    </div>`
  }).join('')
  for (const key of state.tabs) {
    let sheet = element('sheet-'+key)
    if (!sheet) {
      sheet = document.createElement('section')
      sheet.id = 'sheet-'+key
      sheet.className = 'sheet scroll'
      sheet.setAttribute('role','tabpanel')
      sheet.setAttribute('aria-labelledby','tab-'+key)
      sheet.innerHTML = sheetContent(key)
      element('sheets').append(sheet)
    }
    sheet.hidden = state.active !== key
  }
  element('path').textContent = pages[state.active]?.path ?? ''
  element('path').title = element('path').textContent
  syncLogo()
  syncReview()
  renderTree()
  arrange()
}

function openPage(key) {
  if (!state.tabs.includes(key)) state.tabs.push(key)
  state.active = key
  state.preview = true
  if (overlaySidebar()) state.rail = true
  if (preview.clientWidth <= 582) state.tree = false
  renderTabs()
}

function showPreview(visible) {
  state.preview = visible
  state.full = false
  if (overlaySidebar()) state.rail = true
  if (visible && !state.tabs.length) return openPage('brand')
  arrange()
}

function closeTab(key) {
  const index = state.tabs.indexOf(key)
  state.tabs.splice(index,1)
  element('sheet-'+key).remove()
  if (state.active === key) state.active = state.tabs[index] ?? state.tabs.at(-1)
  if (!state.tabs.length) showPreview(false)
  renderTabs()
  if (state.active) element('tab-'+state.active).focus()
  else element('openPreview').focus()
}

function currentDraft() {
  const key = threads[state.thread] ?? state.project
  if (!state.drafts.has(key)) state.drafts.set(key, { text: '', refs: new Set() })
  return state.drafts.get(key)
}

function inputView() {
  const entry = currentDraft()
  if (draft.value !== entry.text) draft.value = entry.text
  element('send').disabled = !entry.text.trim()
  element('references').hidden = !entry.refs.size
  element('references').innerHTML = Array.from(entry.refs, key =>
    `<button type="button" data-do="remove" data-key="${key}" title="移除引用">${icon(pages[key].icon,'tiny')}<span class="cut">${pages[key].file}</span>${icon('close','tiny')}</button>`
  ).join('')
  element('model').innerHTML = `<span><span class="long">DeepSeek </span>${state.model}</span>` + icon('down','tiny')
}

function renderChat() {
  const thread = threads[state.thread]
  element('conversation').classList.toggle('empty', !thread)
  element('welcome').hidden = element('prompts').hidden = Boolean(thread)
  element('messages').hidden = !thread
  draft.placeholder = thread ? '继续对话…' : '把想法交给 Inkstone…'
  element('turns').innerHTML = (thread?.turns ?? []).map(([prompt,answer,key,refs = []]) => {
    const references = refs.map(ref => `<small>${pages[ref].file}</small>`).join('')
    const link = key ? option('open',key,pages[key].icon,pages[key].title) : ''
    return `<div class="ask">${references}${text(prompt)}</div><div class="answer"><div class="answerTitle"><img class="mark" alt="" width="24" height="24"><span class="word">Inkstone</span></div><p>${answer}</p>${link}</div>`
  }).join('')
  renderSidebar()
  themedImages()
  inputView()
  element('messages').scrollTop = element('messages').scrollHeight
}

function chooseThread(index, project) {
  state.thread = index
  state.project = project
  if (overlaySidebar()) state.rail = true
  if (narrow.matches || state.full) showPreview(false)
  arrange()
  renderTree()
  renderChat()
}

function send() {
  const entry = currentDraft()
  const prompt = entry.text.trim()
  if (!prompt) return
  const example = Object.values(examples).find(item => item[0] === prompt)
  const key = example?.[2] ?? Array.from(entry.refs)[0]
  const answer = example?.[1] ?? '这是本地交互稿，未连接模型。你可以切换到右侧预览，对照文档和改动，或继续试用文件引用。'
  const turn = [prompt,answer,key,Array.from(entry.refs)]
  entry.text = ''
  entry.refs.clear()
  if (state.thread === null) {
    threads.unshift({ title: prompt.slice(0,28), time: '刚刚', project: state.project, turns: [] })
    state.thread = 0
  }
  threads[state.thread].turns.push(turn)
  renderChat()
  draft.focus()
}

function pageChoices(keys,action = 'open') {
  return keys.map(key => {
    const page = pages[key]
    const label = page.icon === 'image' ? page.file : page.title
    let checked = state.tabs.includes(key)
    if (action === 'cite') checked = currentDraft().refs.has(key)
    if (action === 'selectTab') checked = key === state.active
    return option(action,key,page.icon,label,checked)
  }).join('')
}

function projectChoices() {
  return projects.map((label,index) => option('project',index,'folder',label,index === state.project)).join('')
}

function popup(anchor,title,items) {
  menu.innerHTML = `<div class="sub">${title}</div>${items}`
  menu.showPopover()
  const rect = anchor.getBoundingClientRect()
  const left = Math.min(rect.left, innerWidth - menu.offsetWidth - 12)
  const below = rect.bottom + 6
  const top = below + menu.offsetHeight < innerHeight ? below : rect.top - menu.offsetHeight - 6
  menu.style.left = Math.max(10,left)+'px'
  menu.style.top = Math.max(10,top)+'px'
  menu.querySelector('button')?.focus({preventScroll:true})
}

function searchResults() {
  const phrase = element('query').value.trim().toLowerCase()
  const items = []
  if (finder.dataset.mode === 'create') {
    element('matches').innerHTML = option('save','','folderPlus',phrase ? '创建此项目' : '输入项目名称')
    element('matches').querySelector('button').disabled = !phrase
    return
  }
  if (finder.dataset.mode !== 'history') {
    for (const [index,name] of projects.entries()) {
      if (name.toLowerCase().includes(phrase)) items.push(option('project',index,'folder',name))
    }
    for (const [key,page] of Object.entries(pages)) {
      if ((page.title+page.file).toLowerCase().includes(phrase)) items.push(option('open',key,page.icon,page.file))
    }
  }
  for (const [index,thread] of threads.entries()) {
    if (thread.title.toLowerCase().includes(phrase)) items.push(option('thread',index,'chat',thread.title))
  }
  element('matches').innerHTML = items.join('') || '<div class="sub">没有匹配项</div>'
}

function find(mode) {
  const prompt = { search:'搜索项目、对话和文件', history:'搜索最近对话', create:'新项目名称' }[mode]
  finder.dataset.mode = mode
  element('query').value = ''
  element('query').placeholder = prompt
  element('query').setAttribute('aria-label',prompt)
  searchResults()
  finder.showModal()
  element('query').focus()
}

function flip(collection,key) {
  if (collection.has(key)) collection.delete(key)
  else collection.add(key)
}

function action(kind,key,trigger) {
  switch (kind) {
    case 'sidebar':
      state.rail = !state.rail
      arrange()
      break
    case 'brand': openPage('brand'); break
    case 'new': chooseThread(null,state.project); draft.focus(); break
    case 'thread': chooseThread(Number(key),threads[key].project); break
    case 'project': chooseThread(null,Number(key)); break
    case 'projectMenu': popup(trigger,'切换项目',projectChoices() + option('create','','folderPlus','新建示例项目')); break
    case 'search': case 'history': case 'create': find(kind); break
    case 'save': {
      const name = element('query').value.trim()
      if (!name) break
      if (!projects.includes(name)) projects.push(name)
      chooseThread(null,projects.indexOf(name))
      break
    }
    case 'dismiss': break
    case 'theme': document.body.classList.toggle('dark'); themedImages(); break
    case 'settings': popup(trigger,'偏好设置 · 仅本页',option('theme','','moon','切换深浅色') + option('sidebar','','left','切换侧栏宽度') + option('brand','','image','打开品牌手册')); break
    case 'preview': showPreview(!state.preview); break
    case 'expand': state.full = !state.full; arrange(); break
    case 'tree': state.tree = !state.tree; arrange(); break
    case 'branch': flip(state.collapsed,key); renderTree(); break
    case 'open': case 'selectTab': openPage(key); break
    case 'closeTab': closeTab(key); break
    case 'allTabs': popup(trigger,'打开的标签页',pageChoices(state.tabs,'selectTab')); break
    case 'addTab': popup(trigger,'打开内容',pageChoices(Object.keys(pages))); break
    case 'logo': state.logo = key; syncLogo(); break
    case 'diff': {
      const lines = element('diff-'+key)
      lines.hidden = !lines.hidden
      trigger.setAttribute('aria-expanded', !lines.hidden)
      trigger.querySelector('svg').style.transform = lines.hidden ? 'rotate(-90deg)' : ''
      break
    }
    case 'checked': flip(state.reviewed,key); syncReview(); break
    case 'attachments': popup(trigger,'引用到对话',pageChoices(Object.keys(pages),'cite')); break
    case 'cite':
      currentDraft().refs.add(key || state.active)
      if (narrow.matches || state.full) showPreview(false)
      inputView()
      draft.focus()
      break
    case 'remove': currentDraft().refs.delete(key); inputView(); break
    case 'think': trigger.setAttribute('aria-pressed',trigger.getAttribute('aria-pressed') !== 'true'); break
    case 'model': popup(trigger,'模型 · 仅预览',['V4 Pro','V4 Flash'].map(name => option('chooseModel',name,'chat','DeepSeek '+name,state.model===name)).join('')); break
    case 'chooseModel': state.model = key; inputView(); break
    case 'prompt': currentDraft().text = examples[key][0]; inputView(); draft.focus(); break
    case 'maximize': document.body.classList.toggle('maximized'); arrange(); notify('已切换模拟窗口边距'); break
    case 'minimize': case 'close':
      frame.hidden = true
      element('restTitle').textContent = kind === 'close' ? 'Inkstone 已隐藏到托盘' : 'Inkstone 已最小化到任务栏'
      element('rest').hidden = false
      element('rest').querySelector('button').focus()
      break
    case 'restore': frame.hidden = false; element('rest').hidden = true; arrange(); break
  }
}

document.querySelectorAll('[data-symbol]').forEach(control => control.insertAdjacentHTML('afterbegin', icon(control.dataset.symbol)))
document.addEventListener('click', event => {
  const trigger = event.target.closest('button[data-do]')
  if (!trigger) return
  if (menu.matches(':popover-open')) menu.hidePopover()
  if (finder.open) finder.close()
  action(trigger.dataset.do,trigger.dataset.key,trigger)
})
element('query').addEventListener('input',searchResults)
element('finderForm').addEventListener('submit',event => {
  event.preventDefault()
  element('matches').querySelector('button')?.click()
})
draft.addEventListener('input',() => {
  currentDraft().text = draft.value
  element('send').disabled = !draft.value.trim()
})
element('composer').addEventListener('submit',event => {event.preventDefault();send()})
document.addEventListener('keydown',event => {
  if (event.isComposing || finder.open || frame.hidden) return
  if (menu.matches(':popover-open')) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const options = Array.from(menu.querySelectorAll('button'))
      const delta = event.key === 'ArrowDown' ? 1 : -1
      options[(options.indexOf(document.activeElement)+delta+options.length)%options.length].focus()
    }
    return
  }
  if (event.key === 'Escape') {
    if (state.preview && state.tree) state.tree = false
    else if (state.full) state.full = false
    else if (overlaySidebar() && !state.rail) state.rail = true
    else if (state.preview) showPreview(false)
    else draft.blur()
    arrange()
    return
  }
  if ((event.metaKey || event.ctrlKey) && ['b','k'].includes(event.key.toLowerCase())) {
    event.preventDefault()
    if (event.key.toLowerCase() === 'k') find('search')
    else if (!state.full && !(narrow.matches && state.preview)) action('sidebar')
    return
  }
  if (event.target === draft && event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    send()
  }
  if (event.target.getAttribute('role') === 'tab') {
    if (event.key === 'Delete') return closeTab(state.active)
    if (!['ArrowRight','ArrowLeft'].includes(event.key)) return
    event.preventDefault()
    const delta = event.key === 'ArrowRight' ? 1 : -1
    openPage(state.tabs[(state.tabs.indexOf(state.active)+delta+state.tabs.length)%state.tabs.length])
    element('tab-'+state.active).focus()
  }
})

function resizePanel(width) {
  const sidebar = element('sidebar').getBoundingClientRect()
  const maximum = innerWidth - Math.max(0,sidebar.width) - 420
  frame.style.setProperty('--preview',Math.max(374,Math.min(width,maximum))+'px')
}
grip.addEventListener('pointerdown',event => {
  if (event.button !== 0) return
  grip.setPointerCapture(event.pointerId)
  frame.classList.add('dragging')
})
grip.addEventListener('pointermove',event => {
  if (grip.hasPointerCapture(event.pointerId)) resizePanel(innerWidth-event.clientX-15)
})
grip.addEventListener('lostpointercapture',() => frame.classList.remove('dragging'))
grip.addEventListener('dblclick',() => frame.style.removeProperty('--preview'))
grip.addEventListener('keydown',event => {
  if (!['ArrowRight','ArrowLeft'].includes(event.key)) return
  event.preventDefault()
  resizePanel(preview.clientWidth + (event.key === 'ArrowRight' ? -32 : 32))
})
compact.addEventListener('change',() => { state.rail = compact.matches; arrange() })
narrow.addEventListener('change',() => {state.rail = true; showPreview(!narrow.matches)})
window.addEventListener('resize',() => {if (menu.matches(':popover-open')) menu.hidePopover()})
renderChat()
renderTabs()
