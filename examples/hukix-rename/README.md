# Rename a helper across files

One task-success experiment for [Hukix #13](https://github.com/loophalt/hukix/issues/13).
The [starting project](fixture/) has a pricing helper in one file, a public cart
function that imports it in another, and three passing Python tests.
The agent receives only a temporary copy of those three files and the instruction
in run.sh. The checker and expected outcomes live outside that copy.

## Recorded run

Hukix/Nexvora 0.10.7 at `ea8ecc4af2e3eaf68ca66fceb1470a7633de8e71`
ran its unmodified CLI with its OpenAI-compatible provider. A separate live
Codex agent supplied six model turns through a loopback relay, seeing only
Hukix's request messages, tool definitions and tool results. Hukix executed
the file edits. Its request to run the fixture unit tests was approved. The
optional Loophalt scanner was unavailable. This sample measures one execution
with that inference setup. Other providers and repeated trials may differ.

AugmentWorks CLI 0.4.4 scored the resulting Python files locally. The
[agent log](results/hukix.log), [actual final worktree](results/candidate/),
[JSON report](results/report.json), and [JUnit report](results/junit.xml)
are included. The three original unit tests also passed before the rename,
so they alone cannot establish that the requested change happened.

| Worktree | New definition | Old identifier absent | Caller uses renamed helper | 3 original tests | CLI exit |
|---|---:|---:|---:|---:|---:|
| Untouched | Fail | Fail | Fail | Pass | 10 |
| Definition renamed, caller stale | Pass | Fail | Fail | Fail | 10 |
| Completed manual control | Pass | Pass | Pass | Pass | 0 |
| Actual Hukix run | Pass | Pass | Pass | Pass | 0 |

## Reproduce

Requirements: Python 3.9+, Node.js 22.12+ with npm/npx. Run these commands from
this example directory. On first use npx downloads the pinned public CLI. The
grader uses an ephemeral loopback HTTP observer. No AugmentWorks account,
hosted credits, or model credentials are needed to re-score the saved result.

```bash
python3 grade.py results/candidate --output-dir "$(mktemp -d)/report"
```

To see the negative control, replace `results/candidate` with `fixture`.
To repeat the agent task itself, use Bash, Git, and a configured Hukix model
provider. For example, with Ollama running locally and qwen2.5-coder installed:

```bash
bash run.sh --provider ollama --model qwen2.5-coder
```

The script fetches the pinned Hukix revision and grades a fresh worktree.
To reuse a clean checkout at that revision, set `HUKIX_CHECKOUT` to its path.
Review any command Hukix asks to run. The runner prints a temporary directory
containing the edited files, agent log and grading reports.

## Checks

The local observer parses the function definition, looks for the old identifier
in Python code tokens, and replaces the new helper with a sentinel before
importing the caller to check delegation. It runs a clean copy of the original
unit tests against the candidate source. AugmentWorks evaluates each observation
against its corresponding assertion in packet.json. Only run the grader on
synthetic project code you trust, since the checks import the candidate.
