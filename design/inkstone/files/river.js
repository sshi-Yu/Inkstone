const find = selector => document.querySelector(selector)
const all = selector => document.querySelectorAll(selector)
const body = document.body
const artwork = find('#art')
const landscape = find('canvas')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const narrow = matchMedia('(max-width: 920px)')
const dialog = find('dialog')
const playButton = find('#toggle')
const steps = [['工作区与会话', 12], ['对话与工具', 18], ['文件预览', 6], ['Git 审查', 1], ['编辑器与外观', 21]]
const total = steps.reduce((sum, entry) => sum + entry[1], 0)
const duration = { normal: 9000, fast: 2400, slow: 22000, error: 9000 }
const start = .23
const crossing = .6
const checkpoint = start + crossing * 36 / total
const clamp = value => Math.max(0, Math.min(1, value))
const ease = value => 1 - (1 - clamp(value)) ** 3
let position = checkpoint
let mode = 'normal'
let playing = false
let previous = 0
let frame = 0
let recovery = ''
let transfer

function theme(color) {
  body.dataset.theme = color
  for (const button of all('[data-color]')) button.setAttribute('aria-pressed', button.dataset.color === color)
  paintRiver(landscape, color === 'night')
  renderFile()
}

function show(page, entering = false) {
  pause()
  transfer?.cancel()
  const from = artwork.getBoundingClientRect()
  body.dataset.page = page
  for (const section of all('main > section')) section.hidden = section.id !== page
  for (const button of all('[data-view]')) {
    if (page === button.dataset.view) button.setAttribute('aria-current', 'page')
    else button.removeAttribute('aria-current')
  }
  if (page === 'marks') return
  if (page === 'boot') {
    find('#artSlot').append(artwork)
    position = checkpoint
    recovery = ''
    render()
    return
  }
  if (entering) conversation(false)
  find('#miniature').append(artwork)
  draw(1)
  if (entering && !reduced.matches) {
    const end = artwork.getBoundingClientRect()
    const move = `translate(${from.x - end.x}px, ${from.y - end.y}px) scale(${from.width / end.width})`
    transfer = artwork.animate([{ transform: move }, { transform: 'none' }], {
      duration: 680, easing: 'cubic-bezier(.22,1,.36,1)',
    })
    find('.workspace').animate([{ opacity: .65 }, { opacity: 1 }], { duration: 280 })
  }
}

const shapes = [...all('#riverMark path')].map(path => path.getAttribute('d'))
const banks = [
  [70, 312, 148, 285, 230, 97, 355, 77, 429, 125, 502, 263, 662, 299, 551, 303, 453, 268, 404, 302, 341, 321, 178, 329, 70, 312],
  [588, 316, 729, 278, 806, 177, 897, 132, 976, 102, 1035, 236, 1098, 261, 1123, 278, 1131, 298, 1134, 316, 963, 332, 748, 316, 588, 316],
]
const strokes = all('#opening path')
const orb = find('#opening circle')
const boat = find('#boat')
const wings = find('#wings')
const opening = find('#opening')

function draw(time) {
  const unfold = reduced.matches ? 1 : ease((time - .082) / .165)
  const reveal = clamp((unfold - .4) / .6)
  landscape.style.opacity = reveal
  opening.style.opacity = 1 - reveal
  if (unfold < 1) {
    for (const [index, pattern] of shapes.entries()) {
      let point = 0
      const path = pattern.replace(/\d+/g, number => {
        const origin = (point % 2 ? 135 : 504) + 2 * Number(number)
        return origin + (banks[index][point++] - origin) * unfold
      })
      strokes[index].setAttribute('d', path)
      strokes[index].style.opacity = ease((time - .024 * index) / .044)
    }
    orb.setAttribute('cx', 650 + 62 * unfold)
    orb.setAttribute('cy', 177 - 34 * unfold)
    orb.setAttribute('r', 22 * ease((time - .03) / .05) + 31 * unfold)
  }
  const progress = clamp((time - start) / crossing)
  const drift = reduced.matches ? 0 : Math.sin(time * 38)
  boat.setAttribute('transform', `translate(${266 + 664 * progress} ${380 + 1.7 * drift})`)
  boat.style.opacity = reveal
  wings.style.opacity = reveal * .86
  wings.setAttribute('transform', reduced.matches ? '' : `translate(${(time - .6) * 126} ${8 * drift})`)
  find('.wake').style.opacity = .44 + .2 * drift
}

const blocked = () => mode === 'error' && !recovery && position >= checkpoint
const loaded = () => Math.round(total * clamp((position - start) / crossing))

function render() {
  draw(position)
  const failed = blocked()
  let label = '正在加载插件'
  if (failed) label = 'Git 审查插件加载失败'
  else if (position < start) label = '正在准备工作环境'
  else if (position >= .92) label = '正在恢复工作区'
  else if (position >= start + crossing) label = '正在读取个人设置'
  find('#phase').textContent = label
  const active = position >= start && position < start + crossing
  find('#count').textContent = active ? `${loaded()} / ${total}` : ''
  find('#status').classList.toggle('error', failed)
  find('#recovery').hidden = !failed
  playButton.disabled = failed
}

function pause() {
  cancelAnimationFrame(frame)
  playing = false
  playButton.setAttribute('aria-label', '继续播放')
  playButton.title = '继续播放 · 空格'
  find('#toggle use').setAttribute('href', '#play')
}

function tick(now) {
  position = Math.min(1, position + (now - previous) / duration[mode])
  previous = now
  if (blocked()) {
    position = checkpoint
    pause()
  }
  render()
  if (position === 1) show('desk', true)
  else if (playing) frame = requestAnimationFrame(tick)
}

function play() {
  if (playing || blocked()) return
  playing = true
  playButton.setAttribute('aria-label', '暂停播放')
  playButton.title = '暂停播放 · 空格'
  find('#toggle use').setAttribute('href', '#pause')
  previous = performance.now()
  frame = requestAnimationFrame(tick)
}

function restart(next = mode) {
  pause()
  mode = next
  for (const button of all('[data-mode]')) button.setAttribute('aria-pressed', button.dataset.mode === mode)
  recovery = ''
  position = 0
  render()
  play()
}

function details() {
  const resume = playing
  pause()
  const count = loaded()
  find('#detailSummary').textContent = `模拟启动 · 已处理 ${count} / ${total} 个插件 · ${(position * duration[mode] / 1000).toFixed(1)} 秒`
  find('ol').replaceChildren()
  let offset = 0
  for (const [title, size] of steps) {
    const item = document.createElement('li')
    const info = document.createElement('span')
    const done = Math.max(0, Math.min(size, count - offset))
    const active = offset <= count && done < size && position >= start
    item.classList.toggle('active', active)
    info.textContent = `${done} / ${size}`
    if (active && blocked()) info.textContent = '连接超时'
    if (offset === 36 && recovery === 'skip') info.textContent = '已跳过'
    item.append(title, info)
    find('ol').append(item)
    offset += size
  }
  find('#detailFoot').textContent = blocked() ? '关闭后可重试或跳过，跳过后本次预览不提供 Git 审查。' : '仅模拟启动状态，未连接实际插件。'
  dialog.onclose = () => { if (resume) play() }
  dialog.showModal()
}

for (const button of all('[data-view]')) button.onclick = () => show(button.dataset.view)
for (const button of all('[data-color]')) button.onclick = () => theme(button.dataset.color)
for (const button of all('[data-mode]')) button.onclick = () => restart(button.dataset.mode)
playButton.onclick = () => playing ? pause() : play()
find('#restart').onclick = () => restart()
find('#status').onclick = details
find('#dismiss').onclick = () => dialog.close()
for (const button of all('#recovery button')) {
  button.onclick = () => {
    recovery = button.id
    render()
    play()
  }
}
find('#expand').onclick = () => {
  const expanded = body.classList.toggle('immersive')
  const title = expanded ? '退出沉浸预览' : '沉浸预览'
  find('#expand').title = title
  find('#expand').setAttribute('aria-label', title)
  find('#expand use').setAttribute('href', expanded ? '#small' : '#full')
}
document.addEventListener('keydown', event => {
  if (dialog.open || event.target.matches('textarea') || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key === 'Escape' && body.classList.contains('immersive')) find('#expand').click()
  if (body.dataset.page !== 'boot') return
  if (event.key.toLowerCase() === 'r') restart()
  if (event.code === 'Space' && !event.target.closest('button')) {
    event.preventDefault()
    playButton.click()
  }
})

function logo(mark, size, className = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const use = document.createElementNS(svg.namespaceURI, 'use')
  use.setAttribute('href', '#' + mark)
  svg.setAttribute('width', size)
  svg.setAttribute('height', size)
  svg.setAttribute('class', className)
  svg.append(use)
  return svg
}
for (const sample of all('[data-mark]')) {
  const mark = sample.dataset.mark
  sample.append(logo(mark, 160, 'large-logo'))
  for (const [size, label] of [[16, '托盘'], [32, '任务栏'], [64, '桌面']]) {
    const cell = document.createElement('div')
    cell.className = 'actual'
    cell.append(logo(mark, size, size === 16 ? '' : 'tile'), `${label} ${size}px`)
    sample.append(cell)
  }
}
find('#mono').onclick = () => find('#mono').setAttribute('aria-pressed', find('#marks').classList.toggle('mono'))

const pane = find('.preview')
const input = find('textarea')
const fileButtons = [...all('.filelist button')]
let tabs = []
let selected = 0
function renderFile() {
  const target = find('#document')
  if (selected === 1) {
    target.replaceChildren(logo('riverMark', 120))
    return
  }
  const ink = getComputedStyle(body).getPropertyValue('--ink').trim()
  const sheet = getComputedStyle(body).getPropertyValue('--sheet').trim()
  if (selected === 0) {
    target.textContent = `:root {\n  --ink: ${ink};\n  --sheet: ${sheet};\n}`
    return
  }
  const removed = document.createElement('span')
  const added = document.createElement('span')
  removed.textContent = '− --ink: #202824;'
  added.textContent = `+ --ink: ${ink};`
  added.className = 'added'
  target.replaceChildren('theme.css\n', removed, added)
}

function openFile(index, pin = false) {
  selected = index
  pane.hidden = false
  let current = tabs.find(tab => tab.index === index)
  if (!current) {
    tabs = tabs.filter(tab => tab.fixed)
    current = { index, fixed: false }
    tabs.push(current)
  }
  if (pin) current.fixed = true
  for (const [number, file] of fileButtons.entries()) file.classList.toggle('selected', number === index)
  const strip = find('.tabs')
  const close = document.createElement('button')
  close.className = 'icon'
  close.setAttribute('aria-label', '关闭预览')
  close.append(logo('close', 16))
  close.onclick = () => { pane.hidden = true }
  strip.replaceChildren(close)
  for (const tab of tabs) {
    const button = document.createElement('button')
    button.textContent = fileButtons[tab.index].textContent
    button.classList.toggle('temp', !tab.fixed)
    button.classList.toggle('selected', tab === current)
    button.onclick = () => { if (selected !== tab.index) openFile(tab.index) }
    button.ondblclick = () => openFile(tab.index, true)
    button.onkeydown = event => { if (event.key === 'Enter') openFile(tab.index, true) }
    strip.insertBefore(button, close)
  }
  renderFile()
}
for (const [index, button] of fileButtons.entries()) {
  button.onclick = () => openFile(index)
  button.ondblclick = () => openFile(index, true)
  button.onkeydown = event => { if (event.key === 'Enter') openFile(index, true) }
}

function conversation(review) {
  find('#thread').hidden = !review
  find('#greeting').hidden = review
  find('#review').classList.toggle('selected', review)
  find('#draft').classList.toggle('selected', !review)
  if (narrow.matches) find('aside').hidden = true
  fileButtons[2].disabled = recovery === 'skip'
  if (fileButtons[2].disabled) {
    tabs = tabs.filter(tab => tab.index !== 2)
    if (selected === 2) selected = 0
  }
  if (review && !narrow.matches) openFile(selected)
  else pane.hidden = true
}
find('#files').onclick = () => openFile(selected)
find('#review').onclick = () => {
  find('#question').textContent = '帮我对比工作台的主题变更。'
  conversation(true)
}
find('#draft').onclick = find('#fresh').onclick = () => conversation(false)
find('#fold').onclick = () => { find('aside').hidden = !find('aside').hidden }
narrow.onchange = () => { find('aside').hidden = narrow.matches }
find('aside').hidden = narrow.matches
input.oninput = () => { find('form button').disabled = !input.value.trim() }
find('form').onsubmit = event => {
  event.preventDefault()
  find('#question').textContent = input.value.trim()
  input.value = ''
  input.oninput()
  conversation(true)
}

theme('day')
conversation(false)
render()
