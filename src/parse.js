'use strict'

function readQuoted(rest, quote) {
  let value = ''

  for (let index = 1; index < rest.length; index++) {
    const char = rest[index]

    if (char === quote) {
      return { value, ok: true }
    }

    if (char === '\\' && quote === '"') {
      const next = rest[++index]
      if (next === 'n') value += '\n'
      else if (next === 't') value += '\t'
      else if (next === 'r') value += '\r'
      else if (next === '"' || next === '\\') value += next
      else if (next !== undefined) value += '\\' + next
      continue
    }

    value += char
  }

  return { ok: false }
}

function parseEnv(content, source = '<input>') {
  const entries = []
  const issues = []
  const lines = String(content).split(/\r?\n/)

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    const lineNumber = index + 1
    let text = line.trim()

    if (!text || text.startsWith('#')) continue
    if (text.startsWith('export ')) text = text.slice(7).trimStart()

    const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(text)
    if (!match) {
      issues.push({ source, line: lineNumber, text: line.trim(), reason: 'expected KEY=value' })
      continue
    }

    const key = match[1]
    const rest = match[2]
    let value

    if (rest.startsWith('"')) {
      const quoted = readQuoted(rest, '"')
      if (!quoted.ok) {
        issues.push({ source, line: lineNumber, text: line.trim(), reason: 'unterminated double quote' })
        continue
      }
      value = quoted.value
    } else if (rest.startsWith("'")) {
      const quoted = readQuoted(rest, "'")
      if (!quoted.ok) {
        issues.push({ source, line: lineNumber, text: line.trim(), reason: 'unterminated single quote' })
        continue
      }
      value = quoted.value
    } else {
      value = rest.replace(/\s+#.*$/, '').trimEnd()
    }

    entries.push({ key, value, line: lineNumber, source })
  }

  const firstSeen = new Map()
  for (const entry of entries) {
    if (firstSeen.has(entry.key)) {
      issues.push({
        source,
        line: entry.line,
        text: entry.key,
        reason: `duplicate key, first defined on line ${firstSeen.get(entry.key)}`,
      })
    } else {
      firstSeen.set(entry.key, entry.line)
    }
  }

  return { source, entries, issues }
}

module.exports = { parseEnv }
