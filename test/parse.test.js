'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { parseEnv } = require('../src/parse.js')

test('parses comments, export, quoted values and inline comments', () => {
  const content = [
    '# database settings',
    '',
    'export APP_ENV=production',
    'NAME="Ada Lovelace"',
    "TOKEN='raw # value'",
    'PORT=8080 # not part of the value',
    'EMPTY=',
  ].join('\n')

  const parsed = parseEnv(content, '.env')
  const values = Object.fromEntries(parsed.entries.map((entry) => [entry.key, entry.value]))

  assert.deepEqual(values, {
    APP_ENV: 'production',
    NAME: 'Ada Lovelace',
    TOKEN: 'raw # value',
    PORT: '8080',
    EMPTY: '',
  })
  assert.equal(parsed.issues.length, 0)
  assert.equal(parsed.entries[0].line, 3)
})

test('expands escapes only inside double quotes', () => {
  const parsed = parseEnv('DOUBLE="first\\nsecond"\nSINGLE=\'first\\nsecond\'\n', '.env')
  assert.equal(parsed.entries[0].value, 'first\nsecond')
  assert.equal(parsed.entries[1].value, 'first\\nsecond')
})

test('reports malformed lines, unterminated quotes and duplicates', () => {
  const parsed = parseEnv(
    ['GOOD=1', 'not a variable', 'BROKEN="oops', 'GOOD=2'].join('\n'),
    '.env'
  )

  assert.equal(parsed.entries.length, 2)
  assert.deepEqual(
    parsed.issues.map((issue) => issue.reason),
    ['expected KEY=value', 'unterminated double quote', 'duplicate key, first defined on line 1']
  )
  assert.equal(parsed.issues[2].line, 4)
})

test('accepts Windows line endings', () => {
  const parsed = parseEnv('A=1\r\nB=2\r\n', '.env')
  assert.equal(parsed.entries.length, 2)
  assert.equal(parsed.entries[1].value, '2')
})
