import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { search, parseCSV } from './search.mjs'
const rows = parseCSV(
  readFileSync(new URL('./companies.csv', import.meta.url), 'utf8'),
)
test('complete directory and filters', () => {
  assert.equal(search(rows, '  ').length, 600)
  assert.equal(search(rows, '', '', 'Active').length, 339)
  assert.equal(
    search(rows, 'Manthan logistics', 'Telangana', 'Active').length,
    2,
  )
  assert.equal(search(rows, 'everline foods', 'Karnataka').length, 0)
})
test('every current and former name returns its company', () => {
  for (const row of rows)
    for (const q of [row.name, row.old].filter(Boolean))
      assert.ok(
        search(rows, q).some((hit) => hit.id === row.id),
        q,
      )
})
test('every exact CIN ranks first', () => {
  for (const row of rows)
    assert.equal(search(rows, row.id.toLowerCase())[0].id, row.id)
})
test('spaced CIN, typo and last digits', () => {
  for (const q of [
    'U63241 UP 2023PTC100000',
    'U63241UP2023PTC10000X',
    '100000',
  ])
    assert.equal(search(rows, q)[0].id, rows[0].id)
})
test('near twins stay separate and rank ahead of longer variants', () => {
  for (const q of ['Manthan Logistics Pvt. Ltd.', 'manthan logistcs pvt ltd']) {
    const top = search(rows, q).slice(0, 5)
    assert.equal(new Set(top.map((r) => r.id)).size, 5)
    assert.ok(top.every((r) => r.name === 'Manthan Logistics Private Limited'))
  }
})
test('transposed letters, incomplete words and old name typo', () => {
  assert.ok(search(rows, 'manthna logstics').length >= 5)
  assert.ok(search(rows, 'manthan logisit').length >= 5)
  const hit = search(rows, 'everline foodz pvt ltd')[0]
  assert.ok(hit.former && hit.close && hit.name.startsWith('Quillon Agro'))
})
test('nonsense, markup and oversized input', () => {
  for (const q of [
    '?!',
    '<script>alert(1)</script>',
    'zzzzzz',
    'a'.repeat(10000),
  ])
    assert.equal(search(rows, q).length, 0)
})
test('reject duplicate IDs', () => {
  const [header, line] = readFileSync('companies.csv', 'utf8').split('\n')
  assert.throws(() => parseCSV([header, line, line].join('\n')))
})
test('digit slips, joined names and swapped suffix letters', () => {
  for (const q of ['Manthan L0gistics', 'ManthanLogistcs', 'Manthan Logistics Ptv Ltd', 'Manthan Logistics Pvt Ldt']) {
    const twins = search(rows, q).filter(hit => hit.name === 'Manthan Logistics Private Limited')
    assert.equal(twins.length, 5, q)
    assert.ok(twins.every(hit => hit.close))
  }
  assert.ok(search(rows, 'EverlineFoodz')[0].former)
})

test('documented former-name example shows the correct identity and reason', () => {
  const hits = search(rows, 'Everline Foodz')
  assert.equal(hits.length, 1)
  const [hit] = hits
  assert.equal(hit.id, 'U91543WB1991PTC100411')
  assert.equal(hit.old, 'Everline Foods Pvt Ltd')
  assert.equal(hit.name, 'Quillon Agro India Private Limited')
  assert.ok(hit.close && hit.former)
  assert.equal(search(rows, 'Everline Foods')[0].close, false)
})

test('all state and status intersections preserve each eligible CIN exactly once', () => {
  const states = new Set(rows.map(row => row.state))
  const statuses = new Set(rows.map(row => row.status))
  assert.equal(states.size, 10)
  assert.equal(statuses.size, 4)
  for (const state of states) {
    for (const status of statuses) {
      const expected = rows.filter(row => row.state === state && row.status === status)
      const hits = search(rows, '', state, status)
      assert.deepEqual(hits.map(row => row.id).sort(), expected.map(row => row.id).sort())
    }
  }
})

test('reordered terms and combined filters keep both Telangana companies', () => {
  const ids = ['U16488TG1997PTC100685', 'U98736TG2000PTC157129']
  for (const q of ['Logistics Manthan', 'Manthna Logistics', 'Manthan L0gistics']) {
    const hits = search(rows, q, 'Telangana', 'Active')
    assert.deepEqual(hits.map(row => row.id), ids)
  }
})

test('CIN suggestions distinguish a transposition from an exact match', () => {
  const id = 'U63241UP2023PTC100000'
  for (const q of ['U62341UP2023PTC100000', 'U63241UP203PTC100000', 'U63241UP2023PTC10000X']) {
    const [hit] = search(rows, q)
    assert.equal(hit.id, id)
    assert.ok(hit.close)
  }
  assert.equal(search(rows, id)[0].close, false)
})

test('input limit includes spaces and accepts exactly 100 characters', () => {
  const q = 'Everline Foods'.padEnd(100)
  assert.equal(search(rows, q).length, 1)
  assert.equal(search(rows, q + ' ').length, 0)
})
