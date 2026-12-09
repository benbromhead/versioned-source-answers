# versioned-source-answers

Answer dependency questions from the exact library version pinned in a project's lockfile, with verified source-span receipts — instead of quoting newer v2 docs when v1 is installed.

**Live Demo:** [benbromhead.github.io/versioned-source-answers/](https://benbromhead.github.io/versioned-source-answers/) — interactive static web UI displaying the archived live `osp-gen1` run (`2026-12-09`) by default, with a one-click toggle to the offline synthetic fixture replay.

## How `osp-gen1` is used

`osp-gen1` serves as the pinned-version evidence selector: it extracts verbatim answers and supporting quotes strictly from the library files chosen by each retrieval arm, without guessing from training memory.

1. **Input (`POST /v1/extract`)**: After reading `deps.lock.json` to resolve installed versions (or skipping the lockfile in the unpinned `docs-only` baseline), the harness sends the developer question and the selected source/doc files to `POST /v1/extract` with `model="osp-gen1"`, `effort="auto"`, and `return_evidence=true`.
2. **Exact spans or abstention**: `osp-gen1` returns exact Unicode code-point offsets (`[start, end)`) for both short answer spans and supporting evidence spans — or returns `insufficient` (abstain) when an option does not exist in the pinned version (such as v2-only `jitter_ratio` in v1.2.0).
3. **Verified versioned receipts**: The client verifies every returned slice against the exact normalized file text and SHA-256 digest (`repo@tag`, commit, path, 1-based line numbers), proving whether the answer came from the installed version or drifted to a newer release.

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

## Measured `osp-gen1` performance (2026-12-09)

Measured directly from [`examples/live_osp_gen1_report.json`](examples/live_osp_gen1_report.json) and [`examples/live_osp_gen1_output.txt`](examples/live_osp_gen1_output.txt) (characters searched/extracted are reported separately from measured `osp-gen1` input tokens; no downstream answering LLM was run).

| Metric | Measured Result (`2026-12-09`) |
| --- | --- |
| Endpoint & calls | `POST /v1/extract` (`model=osp-gen1`, `effort=auto`, `return_evidence=true`) · `18` sequential calls (`6` per arm) |
| Live scores | **`5/6` pass** on both pinned arms (`code-only`, `pinned-docs-and-source`; `0` wrong-version) vs **`1/6` pass** on unpinned `docs-only` (`3` wrong-version + `1` false answer on absent v2-only option) |
| Honest miss | On `case-03-ledgerkit-csv-bom-guarantee`, `osp-gen1` falsely abstained across all three arms, leaving `pinned-docs-and-source` tied with the cheaper `code-only` baseline (`5/6` vs `5/6`) |
| Valid-span rate | **`10/10` (100%)** verified exact Unicode slices (`4/4` docs-only, `3/3` code-only, `3/3` pinned-docs-and-source) |
| Input tokens | **`7,326` tokens** total (`1,376` docs-only · `2,390` code-only · `3,560` pinned-docs-and-source; `code-only` used `33%` fewer input tokens than `pinned-docs-and-source`) |
| Measured USD cost | **`$0.000220`** total (`$0.000041` docs-only · `$0.000072` code-only · `$0.000107` pinned-docs-and-source) |
| Latency (provider vs e2e) | Avg **`71.7 ms`** provider compute (`19.4–119.6 ms`) vs avg **`1.07 s`** (`1,071.8 ms`) end-to-end client latency |
| Context-char reduction | `code-only`: `7,773 → 132` span chars (`98.3%` fewer chars; `554` evidence chars) · `pinned-docs-and-source`: `11,313 → 132` span chars (`98.8%` fewer chars; `909` evidence chars; chars ≠ downstream LLM tokens) |

### Per-Arm Breakdown (Live Run)

| Arm | Pass | Valid Spans | Right Evidence | Abstain | Wrong-Version | Searched Chars | Input Tokens | Measured Cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `docs-only` (unpinned v2) | 1/6 | 4/4 | 0/4 | 1/2 | 3 (+1 absent) | 3,663 | 1,376 | $0.000041 |
| `code-only` (pinned v1) | 5/6 | 3/3 | 3/4 | 2/2 | 0 | 7,773 | 2,390 | $0.000072 |
| `pinned-docs-and-source` (pinned v1) | 5/6 | 3/3 | 3/4 | 2/2 | 0 | 11,313 | 3,560 | $0.000107 |

**Takeaways:**
- Pinning to the lockfile eliminated every wrong-version citation (`0` vs `3` wrong-version + `1` false answer on v2.1.0-only `jitter_ratio`) and achieved `2/2` abstention accuracy.
- Because `osp-gen1` abstained on `case-03-ledgerkit-csv-bom-guarantee` in every arm, `code-only` matched `pinned-docs-and-source` (`5/6`) while using `33%` fewer `osp-gen1` input tokens (`2,390` vs `3,560`).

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
