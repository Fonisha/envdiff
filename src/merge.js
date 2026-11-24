'use strict'

function encodeValue(value) {
  if (/[\r\n"#\s]/.test(value) || value !== value.trim()) {
    const escaped = value
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replace(/\t/g, '\\t')
    return `"${escaped}"`
  }
  return value
}

function mergeFiles(parsedFiles, options = {}) {
  const values = new Map()

  for (const parsed of parsedFiles) {
    for (const entry of parsed.entries) {
      values.set(entry.key, entry.value)
    }
  }

  const sources = parsedFiles.map((parsed) => parsed.source).join(', ')
  const lines = [`# merged from: ${sources}`, '']

  for (const key of [...values.keys()].sort()) {
    const value = options.showValues ? encodeValue(values.get(key)) : ''
    lines.push(`${key}=${value}`)
  }

  return lines.join('\n') + '\n'
}

module.exports = { encodeValue, mergeFiles }
