// This fixed CSV contains plain, unquoted fields. Fail loudly if its format changes.
export function parseCSV(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/)
  if (
    header !==
      'company_number,name,old_name,state,incorporated,status,paid_up_capital_inr' ||
    text.includes('"')
  )
    throw Error('Unexpected CSV format')
  const ids = new Set()
  return lines.map((line) => {
    const [id, name, old, state, date, status, capital, ...extra] =
      line.split(',')
    if (
      !id ||
      !name ||
      !state ||
      !date ||
      !status ||
      !capital ||
      !Number.isFinite(+capital) ||
      extra.length ||
      ids.has(id)
    )
      throw Error('Invalid or duplicate record')
    ids.add(id)
    return {
      id,
      name,
      old,
      state,
      date,
      status,
      capital: +capital,
      current: normalize(name),
      former: normalize(old),
    }
  })
}

function normalize(s) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\bpvt\b/g, 'private')
    .replace(/\bltd\b/g, 'limited')
}

// Edit distance with adjacent swaps. Keep only the last two rows.
function distance(a, b) {
  let previous,
    row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(
        row[j] + 1,
        next[j - 1] + 1,
        row[j - 1] + Number(a[i - 1] !== b[j - 1]),
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        next[j] = Math.min(next[j], previous[j - 2] + 1)
    }
    previous = row
    row = next
  }
  return row[b.length]
}

function nameScore(name, q, words) {
  if (!name) return Infinity
  if (name === q) return 0
  if (name.startsWith(q)) return 2
  if (name.includes(q)) return 4
  if (name.replaceAll(' ', '').includes(words.join(''))) return 5
  // A joined query can span two words and still contain a typo.
  if (words.length === 1 && q.length >= 8) {
    const compact = name.replaceAll(' ', '')
    if (q.length > name.split(' ')[0].length &&
        [-1, 0, 1].some(delta => distance(q, compact.slice(0, q.length + delta)) <= 1)) return 11
  }
  const available = name.split(' ')
  let cost = 0
  for (const word of words) {
    let best = Infinity,
      index = -1
    const limit = word.length >= 8 ? 2 : word.length >= 3 ? 1 : 0
    for (const [i, candidate] of available.entries()) {
      let d = candidate.startsWith(word)
        ? 0
        : Math.abs(candidate.length - word.length) <= limit
          ? distance(word, candidate)
          : Infinity
      if (word.length >= 5 && candidate.length > word.length && d > 1)
        d = distance(word, candidate.slice(0, word.length))
      if (word.length === 3 && (candidate === 'private' || candidate === 'limited'))
        d = Math.min(d, distance(word, candidate === 'private' ? 'pvt' : 'ltd'))
      if (d <= limit && d < best) {
        best = d
        index = i
      }
    }
    if (index < 0) return Infinity
    available.splice(index, 1)
    cost += best
  }
  return cost ? 10 + cost + available.length / 10 : 6
}

export function search(rows, raw = '', state = '', status = '') {
  if (raw.length > 100) return []
  const q = normalize(raw),
    words = q.split(' '),
    number = words.join('').toUpperCase()
  if (raw.trim() && !q) return []
  // A lone digit in a word is often a mistyped letter.
  const byNumber = /^\d+$/.test(number) || /\d.*\d/.test(number) || /^[UL]\d/i.test(number)
  const hits = []
  for (const row of rows) {
    if ((state && state !== row.state) || (status && status !== row.status))
      continue
    let score = 0,
      former = false
    if (q && byNumber) {
      if (!row.id.includes(number)) {
        if (
          Math.abs(number.length - row.id.length) > 1 ||
          distance(number, row.id) > 1
        )
          continue
        score = 11
      }
    } else if (q) {
      const current = nameScore(row.current, q, words)
      const old = nameScore(row.former, q, words)
      former = old < current
      score = former ? old + 0.5 : current
      if (!Number.isFinite(score)) continue
    }
    hits.push({ ...row, score, former, close: score >= 10 })
  }
  return hits.sort(
    (a, b) =>
      a.score - b.score ||
      a.name.localeCompare(b.name) ||
      a.state.localeCompare(b.state) ||
      a.id.localeCompare(b.id),
  )
}
