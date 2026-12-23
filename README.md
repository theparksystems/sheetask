# SheetAsk

One local research tool, two modes. Numbers mode computes over CSV
rows with plain algorithms, so no model ever touches the arithmetic.
Documents mode retrieves passages from your own files and shows the
sources with every answer, so you can check the work. Everything
runs on your machine.

Status: beta. The two modes keep their own honest labels below,
because they were tested differently.

## Numbers: Sheet Ask 1.03

Exact answers from a CSV. Paste one, pick a number column, get count,
sum, mean, median, min, and max, plus the same numbers grouped by
another column. Text columns show their most common values. Handles
quoted fields, dollar signs, thousands separators, percents, and
blank cells.

    node sheet-ask/sheet-ask.js

Then open http://localhost:4317. Test: `node sheet-ask/sheet-ask.js --test`

Beta, self tested Dec 15 and 16, 2026, again Dec 19, 2026 (1.02: empty CSV no longer kills the server, duplicate headers and accounting negatives handled, localhost only), and again Dec 23, 2026 (1.03: a renamed duplicate header can no longer collide with a real column and silently drop its values). Not yet graded by Ian on his laptop. Details in `sheet-ask/README.md`.

## Documents: PARKS Vault 1.02

Chat with your own files, local only. Keyword retrieval, no embedding
model and no database to install. Answers cite passages, and the
source passages are shown, because the sources are the ground truth.

    node vault/vault.js

Browser opens at http://127.0.0.1:8769. Ollama optional but
recommended. Documents live in `vault/data/vault.json`; delete that
file to wipe the vault.

Beta. Smoke checked Dec 16, 2026, run end to end Dec 19, 2026 against a mock Ollama (1.01: OLLAMA_HOST host:port form works, document names cannot inject markup, cross site writes refused), and checked again Dec 23, 2026 against a mock Ollama (1.02: a document body that is not text is refused instead of being stored as junk). Real Ollama still untested.
Details in `vault/README.md`.

## Why they're together

Research is usually both jobs at once: what do the numbers say, and
what did the documents actually claim. The rule in both modes is the
same. Deterministic code owns the facts, and a model, when one is
involved at all, only talks about them. The codebases stay separate
folders because each tool works on its own and neither needs the
other installed.

Requirements: Node.js, no packages. Ollama only for documents mode.

MIT. See LICENSE.

Part of the free PARKS tools: https://www.thisiskira.online/shop/sheetask/
