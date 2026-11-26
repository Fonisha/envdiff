'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { parseEnv } = require('../src/parse.js')
const { compare, hasDrift } = require('../src/compare.js')

const reference = parseEnv(
  ['APP_ENV=production', 'DATABASE_URL=postgres://db', 'API_TOKEN=secret', 'DEBUG=false'].join('\n'),
  '.env.example'
)
const actual = parseEnv(
  ['APP_ENV=development', 'API_TOKEN=', 'EXTRA_KEY=hello', 'DEBUG=false'].join('\n'),
  '.env.local'
)

test('finds missing, extra, changed and empty keys', () => {
  const result = compare(reference, actual)

  assert.deepEqual(result.missing.map((item) => item.key), ['DATABASE_URL'])
  assert.deepEqual(result.extra.map((item) => item.key), ['EXTRA_KEY'])
  assert.deepEqual(result.changed.map((item) => item.key), ['APP_ENV'])
  assert.deepEqual(result.empty.map((item) => item.key), ['API_TOKEN'])
  assert.equal(hasDrift(result), true)
})

test('exact and pattern ignores remove matching keys', () => {
  const result = compare(reference, actual, {
    ignore: ['DATABASE_URL', 'EXTRA_KEY'],
    ignorePatterns: ['^APP_'],
  })

  assert.equal(result.missing.length, 0)
  assert.equal(result.extra.length, 0)
  assert.equal(result.changed.length, 0)
  assert.deepEqual(result.empty.map((item) => item.key), ['API_TOKEN'])
})

test('a matching pair produces no drift', () => {
  const result = compare(reference, reference)
  assert.equal(hasDrift(result), false)
})

test('parser warnings are separated from duplicates', () => {
  const broken = parseEnv('A=1\nA=2\nwhatever\n', '.env')
  const result = compare(reference, broken)

  assert.equal(result.duplicates.length, 1)
  assert.equal(result.issues.length, 1)
  assert.equal(result.issues[0].reason, 'expected KEY=value')
})
