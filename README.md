# Company Search

A FileSure internship demo for comparing fictional Indian companies. The supplied CSV has 600 distinct CINs, 424 distinct registered names and 90 rows with a previous name. Nothing here is a live company record.

## Run

From the project directory, run `python3 -m http.server 8000` and visit http://localhost:8000. The page loads its modules and CSV over HTTP. No build, API key, account or package installation is needed for the app.

## Try it

| Query | Check |
|---|---|
| Manthan Logistics Pvt Ltd | Five identically named records appear first. Compare CIN, state, date, capital and status. |
| Manthan Logistcs Pvt Ltd | The same five should still lead, labelled as close matches. |
| Manthna Logistics | Filter to Telangana and Active. Compare the two remaining records. |
| Everline Foodz | The current name is Quillon Agro India Private Limited. Its former name explains the match. |
| U63241UP2023PTC10000X | Check the last character against the displayed CIN. A close result is only a suggestion. |
| Everline Foods with Karnataka | Clear filters without losing the query. |

## Trace a search

1. The browser fetches companies.csv once. parseCSV in search.mjs validates the fixed schema and unique CINs, then prepares normalized current and previous names.
2. An input or filter change calls update in app.mjs. State and status must both match when selected. Empty input browses the filtered list.
3. Numeric input, a U or L followed by a digit, or two or more digits trigger CIN matching. A single digit inside a name can still be a typo. It accepts substrings or a full number within one edit. Names ignore case and punctuation and expand Pvt and Ltd. Exact names outrank prefixes, substrings, reordered terms and typo matches. The lower score of the two names wins, with a small penalty for former names.
4. For misspellings, distance counts insertions, deletions, substitutions and adjacent swaps. Short tokens get fewer edits. Each token consumes one candidate word. Extra unmatched words break fuzzy ties. The scores are ordering rules, not probabilities.
5. render shows 15 records at a time using textContent. Dates use UTC to avoid calendar shifts. Indian grouping keeps capital amounts comparable. Narrow screens move fields below each identity.

## Verification

Run `node --test` with Node 22 or newer. For browser checks, keep the local server running, install Playwright with `python3 -m pip install playwright` and `python3 -m playwright install chromium`, then run `python3 browser_test.py`. Set CHROMIUM to a specific browser executable if needed. The test checks five widths, paging, combined filters, alias search, copying, long input, keyboard focus and failed CSV recovery.

## Trade-offs

Scanning 600 rows keeps ranking deterministic and easy to inspect. The file uses no quoted fields. Switch to a full CSV parser for arbitrary uploads. Names with digits would need mixed routing. Fuzzy matching can overmatch short words or miss combined errors. Greedy token pairing is not globally optimal. Always verify the CIN. For a much larger registry, move filtering and indexed candidate retrieval to a server before reranking a small set.

## Deployment

Serve the repository root on GitHub Pages from main, or copy index.html, style.css, city.svg, app.mjs, search.mjs and companies.csv together to a static host. All paths are relative. Check in a signed-out browser that the initial count is 600 and try a former name. The ai-chats directory is reserved for original Markdown exports.
