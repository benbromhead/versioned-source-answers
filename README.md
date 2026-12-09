# versioned-source-answers

Answer dependency questions from the exact library version pinned in a project's lockfile, with verified source-span receipts — instead of quoting newer v2 docs when v1 is installed.

**Live Demo:** [benbromhead.github.io/versioned-source-answers/](https://benbromhead.github.io/versioned-source-answers/) — interactive static web UI running the offline synthetic fixture replay in your browser (no backend, no live API calls).

## What it compares

Using a sample lockfile (`fixtures/project/deps.lock.json`) pinning two synthetic libraries at v1 (`ledgerkit@v1.4.0`, `retrypolicy@v1.2.0`) alongside breaking v2 releases (`v2.0.0`, `v2.1.0`), the demo compares three approaches over 6 questions (4 answerable, 2 absent in v1):
- `docs-only`: searches latest docs (`v2`) without checking the lockfile — produces valid verbatim quotes (`5/5`) from the wrong version (`0/4` right evidence).
- `code-only`: resolves the lockfile first and searches pinned v1 source code (`5/6` pass, smaller `7,773`-char footprint).
- `pinned-docs-and-source`: searches both pinned v1 source and pinned v1 docs (`6/6` pass, `11,313`-char footprint), emitting verified receipts (`repo@tag`, commit, path, 1-based lines, Unicode code-point offsets, SHA-256).

## Quickstart

Requires Python 3.11+ (zero runtime dependencies).

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"

# Run the offline synthetic fixture replay
python -m demo versioned --mode fixture

# Run tests
python -m pytest -q
```

Add `--json` or `--output results.json` to inspect structured receipts and metrics.

### Interactive Web UI

```bash
# Serve the prebuilt static bundle
python3 -m http.server 8000 --directory web/dist

# Or rebuild from source (Node.js 22+)
cd web && npm ci && npm run build
```

### Optional Live Mode (Lanius API)

To run extraction live against the [Lanius API](https://api.lanius.ai/docs) (`POST /v1/extract`):

```bash
export LANIUS_API_KEY="your-key-here"
python -m demo versioned --mode live --arms pinned-docs-and-source --max-calls 6
```

Missing `LANIUS_API_KEY` exits non-zero rather than falling back to fixture mode.

## Sample Output (Offline Synthetic Fixture Replay)

Captured from `python -m demo versioned --mode fixture` (offline synthetic fixture replay; live API not run; no live accuracy, latency, or cost claim is made). Full output: [`examples/fixture_replay_transcript.txt`](examples/fixture_replay_transcript.txt).

```text
Arm                        Pass  ValidSpan  RightEvid  Abstain  WrongVer  CtxChars
----------------------------------------------------------------------------------
docs-only                   1/6        5/5        0/4      1/2         4      3663
code-only                   5/6        3/3        3/4      2/2         0      7773
pinned-docs-and-source      6/6        4/4        4/4      2/2         0     11313
```

## License

- Code: [MIT](LICENSE)
- Sample fixtures & captured outputs: [CC0 1.0](DATA_LICENSE.md)
