# envdiff

`envdiff` compares two dotenv files and tells you exactly how your environments have drifted apart. It is a single zero-dependency CLI that works on Node 18+ and is small enough to run on every CI job.

## The problem

A project starts with a tidy `.env.example`. Three months later production has two variables that nobody documented, staging is still using an old database URL, and one token is empty because a rotation half-finished. None of that shows up until something breaks at deploy time.

`envdiff` turns that check into a one-line command. It reports missing and extra keys, values that no longer match, empty values, duplicate definitions and malformed lines. Values are masked in the output by default, so the report can be pasted into a pull request without leaking secrets.

## Install

From GitHub, without publishing to npm:

```sh
npm install -g github:Fonisha/envdiff
```

Or from a local clone:

```sh
git clone https://github.com/Fonisha/envdiff.git
cd envdiff
npm install -g .
```

You can also run it directly with `node bin/envdiff.js` — there are no dependencies to install.

## Check for drift

```sh
envdiff check .env.example .env.local
```

The `check` keyword is optional, so `envdiff .env.example .env.local` does the same thing.

A typical report looks like this:

```text
.env.example -> .env.local

Missing in .env.local (1)
  DATABASE_URL

Only in .env.local (1)
  LOCAL_FLAG

Values differ (1)
  APP_ENV: ********** (10 chars) -> *********** (11 chars)

Empty in .env.local (1)
  API_TOKEN (line 4)
```

Add `--show-values` when you are reading the files locally and want the actual values. In CI, leave it off.

For scripts, `--json` gives you stable machine-readable output, and `--strict` makes the command exit with code 1 when there is any drift:

```sh
envdiff check .env.example .env.production --json --strict
```

```json
{
  "reference": ".env.example",
  "actual": ".env.production",
  "drift": true,
  "counts": {
    "missing": 1,
    "extra": 0,
    "changed": 1,
    "empty": 0,
    "duplicates": 0,
    "warnings": 0
  },
  "missing": [{ "key": "DATABASE_URL", "line": 2 }],
  "extra": [],
  "changed": [
    {
      "key": "APP_ENV",
      "reference": { "value": "********** (10 chars)", "line": 1 },
      "actual": { "value": "*********** (11 chars)", "line": 1 }
    }
  ],
  "empty": [],
  "duplicates": [],
  "warnings": []
}
```

## Options

| Option | Meaning |
| --- | --- |
| `--json` | Emit JSON instead of a text report. |
| `--show-values` | Print real values instead of masked ones. |
| `--strict` | Exit 1 when drift is found. |
| `--quiet` | Print nothing when there is no drift. |
| `--ignore KEY` | Skip a key. Can be repeated. |
| `--ignore-pattern RE` | Skip keys matching a JavaScript regular expression. Can be repeated. |
| `--no-ignore-file` | Do not read `.envdiffignore` from the current directory. |
| `-o`, `--output FILE` | Write a `merge` result to a file instead of stdout. |
| `-h`, `--help` | Show help. |
| `-v`, `--version` | Show the version. |

## Ignoring keys

Some variables are expected to differ per environment. Put them in `.envdiffignore` next to the files you check:

```text
# safe to differ between machines
PORT
DEBUG
SESSION_*
re:^TEMP_[0-9]+$
```

A plain line matches a key exactly. A line containing `*` becomes a wildcard, and a line prefixed with `re:` is treated as a regular expression. Use `--no-ignore-file` when you want a check that cannot be weakened by a local file.

## Generate an example file

`merge` combines several dotenv files into one. Later files override earlier ones. Values are emptied by default, which makes the result safe to commit as `.env.example`:

```sh
envdiff merge .env.local .env.production -o .env.example
```

The output is sorted by key and starts with a comment listing the sources. Pass `--show-values` if you actually want to keep the values.

## Use it in CI

```yaml
name: env check
on: [push, pull_request]

jobs:
  drift:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm install -g github:Fonisha/envdiff
      - run: envdiff check .env.example .env.ci --strict
```

For a private repository, `github:Fonisha/envdiff` needs a token with read access. Installing from a clone avoids that.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | No drift, or drift found without `--strict`. |
| 1 | Drift found and `--strict` was set. |
| 2 | Bad arguments, unknown option or unreadable file. |

## Parser behaviour

The parser handles blank lines, `#` comments, `export KEY=value`, single and double quotes, inline comments after unquoted values, and `\n`, `\r` and `\t` escapes inside double quotes. Windows line endings are accepted. Malformed lines and duplicate keys are reported instead of being silently dropped.

Multiline quoted values are not supported. If you need them, keep them in a separate file and exclude the key with `--ignore`.

## As a library

The same helpers used by the CLI are exported from `src/index.js`:

```js
const { parseEnv, compare, formatText } = require('envdiff')

const reference = parseEnv(fs.readFileSync('.env.example', 'utf8'), '.env.example')
const actual = parseEnv(fs.readFileSync('.env.local', 'utf8'), '.env.local')
const result = compare(reference, actual)

console.log(formatText(result, reference, actual))
```

## Development

```sh
npm test
```

Tests use the built-in `node:test` runner, so there is nothing else to install.

## License

MIT. See [LICENSE](LICENSE).
