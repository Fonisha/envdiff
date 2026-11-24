'use strict'

const { hasDrift } = require('./compare.js')

function describe(value, showValues) {
  if (showValues) return JSON.stringify(value)
  if (value === '') return '<empty>'
  return `${'*'.repeat(Math.min(value.length, 10))} (${value.length} chars)`
}

function section(title, lines) {
  if (lines.length === 0) return []
  return [`${title} (${lines.length})`, ...lines.map((line) => `  ${line}`), '']
}

function formatText(result, reference, actual, options = {}) {
  const showValues = Boolean(options.showValues)
  const output = [`${reference.source} -> ${actual.source}`, '']

  output.push(
    ...section(`Missing in ${actual.source}`, result.missing.map((item) => item.key))
  )

  output.push(
    ...section(`Only in ${actual.source}`, result.extra.map((item) => item.key))
  )

  output.push(
    ...section(
      'Values differ',
      result.changed.map((item) => {
        const left = describe(item.reference.value, showValues)
        const right = describe(item.actual.value, showValues)
        return `${item.key}: ${left} -> ${right}`
      })
    )
  )

  output.push(
    ...section(
      `Empty in ${actual.source}`,
      result.empty.map((item) => `${item.key} (line ${item.line})`)
    )
  )

  output.push(
    ...section(
      'Duplicates',
      result.duplicates.map((item) => `${item.source}:${item.line}  ${item.text} — ${item.reason}`)
    )
  )

  output.push(
    ...section(
      'Warnings',
      result.issues.map((item) => `${item.source}:${item.line}  ${item.reason}: ${item.text}`)
    )
  )

  if (!hasDrift(result)) output.push('No drift found.')

  return output.join('\n').trimEnd() + '\n'
}

function formatJson(result, reference, actual, options = {}) {
  const showValues = Boolean(options.showValues)
  const extra = (entry) => ({ key: entry.key, line: entry.line })
  const changed = (item) => ({
    key: item.key,
    reference: { value: describe(item.reference.value, showValues), line: item.reference.line },
    actual: { value: describe(item.actual.value, showValues), line: item.actual.line },
  })

  return JSON.stringify(
    {
      reference: reference.source,
      actual: actual.source,
      drift: hasDrift(result),
      counts: {
        missing: result.missing.length,
        extra: result.extra.length,
        changed: result.changed.length,
        empty: result.empty.length,
        duplicates: result.duplicates.length,
        warnings: result.issues.length,
      },
      missing: result.missing.map(extra),
      extra: result.extra.map(extra),
      changed: result.changed.map(changed),
      empty: result.empty.map(extra),
      duplicates: result.duplicates,
      warnings: result.issues,
    },
    null,
    2
  ) + '\n'
}

module.exports = { describe, formatText, formatJson }
