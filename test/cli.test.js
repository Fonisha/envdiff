'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const cli = path.join(__dirname, '..', 'bin', 'envdiff.js')

function run(args, cwd) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd })
}

function withFiles(files, callback) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'envdiff-test-'))
  try {
    for (const [name, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(directory, name), content, 'utf8')
    }
    return callback(directory)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
}

test('check reports no drift and exits zero', () => {
  withFiles(
    {
      '.env.example': 'APP_ENV=production\nPORT=8080\n',
      '.env.local': 'APP_ENV=production\nPORT=8080\n',
    },
    (directory) => {
      const result = run(['check', '.env.example', '.env.local'], directory)
      assert.equal(result.status, 0)
      assert.match(result.stdout, /No drift found/)
    }
  )
})

test('check masks values by default and fails with --strict', () => {
  withFiles(
    {
      '.env.example': 'API_TOKEN=abcdefghijklmnop\nAPP_ENV=production\n',
      '.env.local': 'API_TOKEN=different-long-value\nAPP_ENV=development\n',
    },
    (directory) => {
      const result = run(['check', '.env.example', '.env.local', '--strict'], directory)
      assert.equal(result.status, 1)
      assert.doesNotMatch(result.stdout, /abcdefghijklmnop/)
      assert.match(result.stdout, /16 chars/)

      const shown = run(['check', '.env.example', '.env.local', '--show-values'], directory)
      assert.match(shown.stdout, /"abcdefghijklmnop"/)
    }
  )
})

test('JSON output is parseable and quiet mode stays silent without drift', () => {
  withFiles(
    {
      'a.env': 'A=1\n',
      'b.env': 'A=1\nB=2\n',
    },
    (directory) => {
      const json = run(['check', 'a.env', 'b.env', '--json'], directory)
      assert.equal(json.status, 0)
      const parsed = JSON.parse(json.stdout)
      assert.equal(parsed.drift, true)
      assert.equal(parsed.counts.extra, 1)

      const quiet = run(['check', 'a.env', 'a.env', '--quiet'], directory)
      assert.equal(quiet.status, 0)
      assert.equal(quiet.stdout, '')
    }
  )
})

test('ignore file is applied unless disabled', () => {
  withFiles(
    {
      '.envdiffignore': '# optional in every environment\nPORT\n',
      'a.env': 'PORT=8080\nAPP_ENV=production\n',
      'b.env': 'PORT=9090\nAPP_ENV=production\n',
    },
    (directory) => {
      const ignored = run(['check', 'a.env', 'b.env', '--strict'], directory)
      assert.equal(ignored.status, 0)

      const disabled = run(['check', 'a.env', 'b.env', '--strict', '--no-ignore-file'], directory)
      assert.equal(disabled.status, 1)
    }
  )
})

test('merge masks values by default and keeps them with --show-values', () => {
  withFiles(
    {
      'base.env': 'A=1\nSHARED=from-base\n',
      'override.env': 'B=two words\nSHARED=from-override\n',
    },
    (directory) => {
      const masked = run(['merge', 'base.env', 'override.env'], directory)
      assert.equal(masked.status, 0)
      assert.match(masked.stdout, /^A=$/m)
      assert.doesNotMatch(masked.stdout, /from-override/)

      const explicit = run(['merge', 'base.env', 'override.env', '--show-values'], directory)
      assert.match(explicit.stdout, /B="two words"/)
      assert.match(explicit.stdout, /SHARED=from-override/)
    }
  )
})

test('missing file and unknown option return exit code 2', () => {
  const missing = run(['check', 'missing.env', 'also-missing.env'])
  assert.equal(missing.status, 2)
  assert.match(missing.stderr, /error:/)

  const unknown = run(['--nope'])
  assert.equal(unknown.status, 2)
  assert.match(unknown.stderr, /unknown option/)
})

test('help and version work without files', () => {
  assert.equal(run(['--help']).status, 0)
  assert.match(run(['--version']).stdout, /envdiff 1\.0\.0/)
})
