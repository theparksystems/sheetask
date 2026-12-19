# PARKS Sheet Ask 1.01

Status: beta, self tested. Built in function tests passed Dec 15, 2026 and again Dec 16, 2026. Not yet graded by Ian on his laptop.

Exact answers from a CSV, on your own machine. Paste a CSV, pick a number column, get count, sum, mean, median, min, and max, plus the same numbers grouped by another column. Text columns show their most common values. The algorithm does the math. No model touches the numbers.

## Requirements
Node.js. No packages. One file.

## Run
```text
node sheet-ask/sheet-ask.js
```
Then open http://localhost:4317. Test: `node sheet-ask/sheet-ask.js --test`

Handles quoted fields, commas inside quotes, dollar signs, thousands separators, percent signs, and blank cells. Blank and non numeric cells are skipped in numeric stats.

MIT. See ../LICENSE.
