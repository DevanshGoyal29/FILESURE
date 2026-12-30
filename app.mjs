import { parseCSV, search } from './search.mjs'
const $ = (selector) => document.querySelector(selector)
const query = $('#query'),
  state = $('#state'),
  status = $('#status'),
  results = $('#results')
const size = 15
let rows = [],
  hits = [],
  page = 0,
  ready = false,
  timer
const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
const date = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

function element(tag, text, cls = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = cls
  return node
}

function record(row) {
  const item = element('article', '', 'grid')
  const identity = element('div', '')
  identity.append(element('h3', row.name))
  if (row.old)
    identity.append(
      element('small', 'Formerly ' + row.old, row.former ? 'matched' : ''),
    )
  const copy = element('button', row.id, 'cin')
  copy.title = 'Copy company number'
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(row.id)
      $('#toast').textContent = 'CIN copied'
    } catch {
      $('#toast').textContent = 'Select the number to copy manually'
    }
    clearTimeout(timer)
    timer = setTimeout(() => ($('#toast').textContent = ''), 2300)
  }
  identity.append(copy)
  if (row.close) identity.append(element('small', 'Close match', 'matched'))
  item.append(
    identity,
    element('span', row.state, 'location'),
    element('span', date.format(new Date(row.date)), 'date'),
    element('span', money.format(row.capital), 'capital'),
    element('span', row.status, 'badge ' + row.status.split(' ')[0]),
  )
  return item
}

function message(title, detail, label, action) {
  const box = element('div', '', 'empty'),
    button = element('button', label)
  button.onclick = action
  box.append(element('h3', title), element('p', detail), button)
  results.replaceChildren(box)
}

function render() {
  const start = page * size,
    end = Math.min(start + size, hits.length)
  $('#head').hidden = !hits.length
  $('nav').hidden = hits.length <= size
  $('#range').textContent = start + 1 + '–' + end + ' of ' + hits.length
  $('#prev').disabled = !page
  $('#next').disabled = end === hits.length
  results.replaceChildren(...hits.slice(start, end).map(record))
}

function reset() {
  state.value = status.value = query.value = ''
  update()
  query.focus()
}
function update() {
  if (!ready) return
  page = 0
  hits = search(rows, query.value, state.value, status.value)
  $('#count').textContent =
    hits.length + (hits.length === 1 ? ' company' : ' companies')
  $('#reset').hidden = !(query.value || state.value || status.value)
  render()
  if (hits.length) return
  const filtered =
    (state.value || status.value) && search(rows, query.value).length
  if (filtered)
    message(
      'No companies match these filters',
      filtered +
        ' found without filters. Keep your search and widen the results.',
      'Clear filters',
      () => {
        state.value = status.value = ''
        update()
      },
    )
  else
    message(
      query.value.length > 100 ? 'Search is too long' : 'No companies found',
      query.value.length > 100
        ? 'Use 100 characters or fewer.'
        : 'Try a shorter name, check the spelling or paste the company number.',
      'Start over',
      reset,
    )
}

$('#reset').onclick = reset
$('#help').onclick = () => $('dialog').showModal()
$('form').onsubmit = (e) => {
  e.preventDefault()
  update()
}
query.oninput = state.onchange = status.onchange = update
document.onkeydown = (e) => {
  if (
    e.key === '/' &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    document.activeElement !== query &&
    !$('dialog').open
  ) {
    e.preventDefault()
    query.focus()
  }
}
for (const button of document.querySelectorAll('.examples button')) {
  button.onclick = () => {
    reset()
    query.value = button.textContent
    update()
  }
}
for (const button of document.querySelectorAll('nav button')) {
  button.onclick = () => {
    page += button.id === 'next' ? 1 : -1
    render()
    $('.summary').scrollIntoView()
    $('#count').tabIndex = -1
    $('#count').focus({ preventScroll: true })
  }
}
try {
  const response = await fetch('./companies.csv')
  if (!response.ok) throw Error('CSV unavailable')
  rows = parseCSV(await response.text())
  if (rows.length !== 600) throw Error('Incomplete directory')
  for (const select of [state, status]) {
    const values = new Set(rows.map((row) => row[select.id]))
    for (const value of [...values].sort()) select.add(new Option(value, value))
  }
  ready = true
  update()
} catch (error) {
  console.error(error)
  $('#count').textContent = 'Directory unavailable'
  message(
    'Couldn’t load the company list',
    'Check your connection and try again.',
    'Retry',
    () => location.reload(),
  )
}
