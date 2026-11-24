'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { version } = require('../package.json')
const { parseEnv } = require('./parse.js')
const { compare, hasDrift } = require('./compare.js')
const { formatText, formatJson } = require('./format.js')
const { mergeFiles } = require('./merge.js')

const HELP = `envdiff ${version} - compare .env files and catch configuration drift

Usage:
  envdiff check <reference> <actual> [options]
  envdiff merge <file>... [-o output] [options]
  envdiff <reference> <actual> [options]        shorthand for check

Options:
  --json              machine-readable output
  --show-values       print real values instead of masked ones
  --strict            exit 1 when drift is found
  --quiet             print nothing when there is no drift
  --ignore KEY        skip a key, repeatable
  --ignore-pattern RE skip keys matching a regular expression, repeatable
  --no-ignore-file    ignore .envdiffignore in the current directory
  -o, --output FILE   write the merge result to a file
  -h, --help          show this help
  -v, --version       print the version

Exit codes:
  0  no drift, or drift without --strict
  1  drift found and --strict was set
  2  bad arguments or an unreadable file
`

function parseArgs(argv) {
  const options = {
    command: null,
    positionals: [],
    ignore: [],
    ignorePatterns: [],
    json: false,
    showValues: false,
    strict: false,
    quiet: false,
    noIgnoreFile: false,
    output: null,
    help: false,
    version: false,
  }

  let index = 0
  while (index < argv.length) {
    const arg = argv[index]

    if (!options.command && options.positionals.length === 0 && (arg === 'check' || arg === 'merge')) {
      options.command = arg
      index++
      continue
    }

    if (arg === '--json') { options.json = true; index++; continue }
    if (arg === '--show-values') { options.showValues = true; index++; continue }
    if (arg === '--strict') { options.strict = true; index++; continue }
    if (arg === '--quiet') { options.quiet = true; index++; continue }
    if (arg === '--no-ignore-file') { options.noIgnoreFile = true; index++; continue }
    if (arg === '-h' || arg === '--help') { options.help = true; index++; continue }
    if (arg === '-v' || arg === '--version') { options.version = true; index++; continue }

    if (arg === '--ignore' || arg === '--ignore-pattern' || arg === '-o' || arg === '--output') {
      const value = argv[index + 1]
      if (value === undefined || value.startsWith('-')) {
        throw new Error(`${arg} needs a value`)
      }
      if (arg === '--ignore') options.ignore.push(value)
      else if (arg === '--ignore-pattern') options.ignorePatterns.push(value)
      else options.output = value
      index += 2
      continue
    }

    if (arg.startsWith('-')) throw new Error(`unknown option: ${arg}`)
    options.positionals.push(arg)
    index++
  }

  if (!options.command) options.command = 'check'
  return options
}

function loadIgnoreFile(options) {
  if (options.noIgnoreFile) return

  const file = path.join(process.cwd(), '.envdiffignore')
  if (!fs.existsSync(file)) return

  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const text = line.trim()
    if (!text || text.startsWith('#')) continue

    if (text.startsWith('re:')) {
      options.ignorePatterns.push(text.slice(3))
      continue
    }

    if (text.includes('*')) {
      const escaped = text.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
      options.ignorePatterns.push(`^${escaped}$`)
      continue
    }

    options.ignore.push(text)
  }
}

function readFiles(files) {
  return files.map((file) => parseEnv(fs.readFileSync(file, 'utf8'), file))
}

function main(argv) {
  let options

  try {
    options = parseArgs(argv)
  } catch (error) {
    console.error(`error: ${error.message}`)
    console.error(HELP)
    return 2
  }

  if (options.version) {
    console.log(`envdiff ${version}`)
    return 0
  }
  if (options.help) {
    console.log(HELP)
    return 0
  }

  try {
    loadIgnoreFile(options)

    if (options.command === 'merge') {
      if (options.positionals.length === 0) throw new Error('merge needs at least one file')

      const output = mergeFiles(readFiles(options.positionals), options)
      if (options.output) fs.writeFileSync(options.output, output, 'utf8')
      else process.stdout.write(output)
      return 0
    }

    if (options.positionals.length !== 2) {
      throw new Error('check needs a reference file and an actual file')
    }

    const reference = readFiles([options.positionals[0]])[0]
    const actual = readFiles([options.positionals[1]])[0]
    const result = compare(reference, actual, options)
    const drift = hasDrift(result)

    if (!options.quiet || drift || options.json) {
      process.stdout.write(
        options.json
          ? formatJson(result, reference, actual, options)
          : formatText(result, reference, actual, options)
      )
    }

    return options.strict && drift ? 1 : 0
  } catch (error) {
    console.error(`error: ${error.message}`)
    return 2
  }
}

module.exports = { main, parseArgs, HELP }
