'use strict'

function firstValues(parsed) {
  const values = new Map()
  for (const entry of parsed.entries) {
    if (!values.has(entry.key)) values.set(entry.key, entry)
  }
  return values
}

function isIgnored(key, options) {
  for (const ignored of options.ignore || []) {
    if (key === ignored) return true
  }

  for (const pattern of options.ignorePatterns || []) {
    try {
      if (new RegExp(pattern).test(key)) return true
    } catch {
      // An invalid pattern should not silently skip real differences.
    }
  }

  return false
}

function compare(reference, actual, options = {}) {
  const expected = firstValues(reference)
  const present = firstValues(actual)
  const result = {
    missing: [],
    extra: [],
    changed: [],
    empty: [],
    duplicates: [],
    issues: [],
  }

  for (const [key, entry] of expected) {
    if (isIgnored(key, options)) continue

    if (!present.has(key)) {
      result.missing.push({ key, line: entry.line })
      continue
    }

    const other = present.get(key)
    if (other.value === '') {
      result.empty.push({ key, line: other.line })
    } else if (entry.value !== other.value) {
      result.changed.push({ key, reference: entry, actual: other })
    }
  }

  for (const [key, entry] of present) {
    if (isIgnored(key, options)) continue
    if (!expected.has(key)) result.extra.push({ key, line: entry.line })
  }

  const allIssues = [...reference.issues, ...actual.issues]
  result.duplicates = allIssues.filter((issue) => issue.reason.startsWith('duplicate'))
  result.issues = allIssues.filter((issue) => !issue.reason.startsWith('duplicate'))

  return result
}

function hasDrift(result) {
  return (
    result.missing.length > 0 ||
    result.extra.length > 0 ||
    result.changed.length > 0 ||
    result.empty.length > 0 ||
    result.duplicates.length > 0 ||
    result.issues.length > 0
  )
}

module.exports = { compare, hasDrift }
