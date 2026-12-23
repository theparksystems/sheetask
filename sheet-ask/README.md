# PARKS Sheet Ask 1.03

Status: beta, self tested. Built in tests passed Dec 15 and 16, 2026, 1.02 passed Dec 19, 2026, and 1.03 passed Dec 23, 2026. Not yet graded by Ian on his laptop.

Exact answers from a CSV, on your own machine. Paste a CSV, pick a number column, get count, sum, mean, median, min, and max, plus the same numbers grouped by another column. Text columns show their most common values. The algorithm does the math. No model touches the numbers.

## Requirements
Node.js. No packages. One file.

## Run
```text
node sheet-ask/sheet-ask.js
```
Then open http://localhost:4317. Test: `node sheet-ask/sheet-ask.js --test`

Handles quoted fields, commas inside quotes, dollar signs, thousands separators, percent signs, accounting negatives like (1,200), duplicate column names (a renamed duplicate never collides with a real column of that name), and blank cells. Binds localhost only. Blank and non numeric cells are skipped in numeric stats.

MIT. See ../LICENSE.
