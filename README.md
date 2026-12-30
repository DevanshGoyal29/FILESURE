# Company Search • FileSure

[Open the live demo](https://company-search-dg-600.gentlesparrow128.chatgpt.site/) · [Explore the dataset](companies.csv) · [Read the search code](search.mjs) · [Run the tests](#verification)

Find a company when you have an approximate name, a former name or part of a Corporate Identity Number (CIN). The directory contains **600 fictional Indian companies** from the [FileSure assignment CSV](https://careers.filesure.in/public/data/companies.csv). All results are examples for this project.

## Try it in a minute

1. Search for **Manthna Logistics**. The adjacent letters are swapped. Seven records match.
2. Choose **Telangana** and **Active**. Two records remain, both called **Manthan Logistics Private Limited**.
3. Compare their incorporation dates and capital. Click the CIN to copy the identifier for the right record.

| CIN | Former name | Incorporated | Paid-up capital |
| --- | --- | --- | ---: |
| `U16488TG1997PTC100685` | Harbourly Electricals Private Limited | 23 Oct 1997 | ₹4,29,00,000 |
| `U98736TG2000PTC157129` | Harbourly Trading Pvt Ltd | 5 Dec 2000 | ₹3,28,00,000 |

The file contains **424 distinct current names**. Of these, **132 occur more than once**. Each CIN is unique, so the search keeps each record separate even when the name, state and status match.

### More searches to try

Use **Clear all** between examples. Press `/` to focus the search field or open **Search tips** for examples.

| Input | Expected result |
| --- | --- |
| Empty search | Browse all 600 records, 15 per page. Active alone gives 339. |
| `Manthan Logistics Pvt. Ltd.` | Five exact names lead the six results. The longer India variant follows. |
| `Manthan Logistcs Pvt Ltd` | The same five records lead, marked **Close match**. |
| `ManthanLogistcs` | Seven results despite a missing space and a missing letter. |
| `Everline Foodz` | One result under its current name, Quillon Agro India Private Limited. |
| `Everline Foods` with Karnataka selected | **Clear filters** keeps the query and reveals the West Bengal record. |
| `U63241UP2023PTC10000X` | Suggests Chandika Textiles Private Limited. Check the final character against `U63241UP2023PTC100000`. |
| `100000` | The same record by a partial CIN. A fragment can match multiple records. |
| `zzzzzz` | No companies found, spelling guidance and a **Start over** button. |
| 101 or more characters | A prompt to shorten the query. The limit includes spaces. |

## Run locally

The app uses HTML, CSS and JavaScript modules. Python 3 provides a local HTTP server. The app needs no build step, package installation, database or API key.

```sh
git clone https://github.com/DevanshGoyal29/FILESURE.git
cd FILESURE
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). Keep the terminal open. Loading `index.html` directly from disk can block the module imports and CSV request.

## How the parts connect

```mermaid
flowchart TD
  A["Fetch companies.csv"] --> B{"Valid data and 600 rows?"}
  B -->|No| C["Show Retry"]
  C -->|Reload| A
  B -->|Yes| D["Prepare names and filters"]
  D --> E["Apply state and status"]
  F["Search or filter change"] --> E
  E --> G{"Input type"}
  G -->|Name| H["Score current and former names"]
  G -->|CIN| I["Check fragments and one edit"]
  G -->|Empty| J["Browse eligible records"]
  H --> K["Rank and show one page"]
  I --> K
  J --> K
```

| File | Responsibility |
| --- | --- |
| [index.html](index.html) | Search field, labelled filters, example buttons, result count, navigation and help dialog |
| [style.css](style.css) and [city.svg](city.svg) | Responsive layout, status labels, spacing and decorative skyline |
| [companies.csv](companies.csv) | Fixed data snapshot with seven columns |
| [search.mjs](search.mjs) | CSV validation, normalization, edit distance, filtering and ranking. Independent of the browser UI. |
| [app.mjs](app.mjs) | Fetching, UI events, rendering, pagination, clipboard feedback and recovery |
| [search.test.mjs](search.test.mjs) | Node tests for search behaviour and data integrity |
| [browser_test.py](browser_test.py) | Playwright checks for interactions and layout |
| [ai-chats/](ai-chats/) | Reserved for original Markdown chat exports. The placeholder only keeps the directory in Git. |

### Data and loading

The browser fetches the CSV once per page load. The search runs locally on each input or filter change. The application sends no query to a search service.

| CSV field | Use |
| --- | --- |
| `company_number` | Unique CIN used for lookup, tie-breaking and copying |
| `name`, `old_name` | Registered name and optional previous name. 90 records have a previous name. |
| `state`, `status` | Dropdown options derived from the data. Both conditions must hold when selected. |
| `incorporated` | Date formatted in UTC to prevent a one-day shift across time zones |
| `paid_up_capital_inr` | Numeric rupee amount displayed with Indian digit grouping |

The file has 10 state values and four statuses. Active accounts for 339 records, Amalgamated for 91, Strike Off for 85 and Under Liquidation for 85.

The parser checks the header, column count, required values, numeric capital and duplicate CINs. The UI checks the row count. A failed download or rejected file produces **Retry**, which reloads the page. This parser assumes plain, unquoted fields. A new CSV format would need a general CSV parser and stricter date and CIN validation.

### Trace one search from input to result

Take `Everline Foodz` with both filters cleared.

1. The input event calls `update()` in [app.mjs](app.mjs). It resets pagination and passes the query and both filter values to `search()`.
2. Normalization gives `everline foodz`. The query follows the name path. Each eligible row has a normalized current and former name prepared at load time.
3. The current name `Quillon Agro India Private Limited` cannot explain the query. Its former name `Everline Foods Pvt Ltd` becomes `everline foods private limited`.
4. `everline` matches exactly. Replacing the final **z** with **s** costs one edit. Two unused words add 0.2. The fuzzy base of 10 and former-name adjustment of 0.5 give **11.7**.
5. The result shows the current name, highlighted former name, **Close match** and CIN `U91543WB1991PTC100411`. The label tells the reader to verify the suggested identity.
6. Select Karnataka. The result disappears because the record is in West Bengal. The UI repeats the search without filters to determine whether **Clear filters** will help.

### Ranking rules

Lower scores rank first. They describe ordering, not confidence percentages.

| Name match | Score |
| --- | ---: |
| Exact normalized name | 0 |
| Starts with the query | 2 |
| Contains the query | 4 |
| Contains the query after spaces are removed | 5 |
| Separate words or prefixes in any order with no edits | 6 |
| Joined prefix with one edit for eligible single-word queries | 11 |
| Fuzzy word matching | 10 + edits + 0.1 per unused word |

- **Normalization** lowercases text, replaces punctuation with spaces and expands whole-word `pvt` and `ltd`. The UI retains the original CSV spelling.
- **Word matching** greedily pairs each query word with an unused candidate word. Words of one or two characters allow no edits, three to seven allow one, and eight or more allow two. An insertion, deletion, substitution or adjacent swap counts as one edit. A partial word can match a prefix.
- **Former names** win when their base score is lower than the current name's. A winning former name gets 0.5 added to its score. Equal base scores favour the current name.
- **Company numbers** use the compact uppercase query. Numeric input, two or more digits, or a leading U or L followed by a digit select this path. A literal substring scores 0. A full CIN within one edit scores 11. Always compare the displayed CIN before relying on a suggestion.
- **Ties** are ordered by current name, then state, then CIN. Scores of 10 or more show **Close match**.

### Interface decisions

- The first visit shows the directory and examples so users can explore without knowing a name.
- At 980 px and below the fields move below the company identity. At 600 px and below the layout becomes more compact. Status has a text label alongside its colour.
- Changing the query or filters returns to page one. Pagination moves focus to the result count. A live region announces count changes.
- Company values are inserted with `textContent`. Clicking a CIN requests clipboard access and displays feedback if copying fails.

## A bug found during AI-assisted development

The [initial implementation](https://github.com/DevanshGoyal29/FILESURE/commit/66ba960d6ceedd7f3d8b520d540eb2c7df8bcf13) passed eight tests. Trying `Manthan L0gistics` still gave zero hits. A single zero in a name forced the entire query down the CIN path.

The [fix and regression test](https://github.com/DevanshGoyal29/FILESURE/commit/17e7e406e41622d15c22850aa6005815076929bd) narrowed the routing rule. Now the zero can be treated as a one-letter substitution. The live query returned seven companies, including all five identically named private limited companies.

A second failure surfaced while checking `ManthanLogistcs`. Comparing only an equal-length prefix lost the final letter when the input was one character short. The joined-name check now tries prefix lengths one shorter, equal and one longer. The regression suite also covers `Ptv` and `Ldt`.

## Verification

From the repository root, run the search tests with Node.js 22 or newer.

```sh
node --test
```

The 14 tests include a lookup for every current and populated former name, first-place checks for every exact CIN, all 40 state/status combinations, duplicate IDs, typo cases, reordered terms and the 100-character boundary.

For browser checks, keep the local server running and use a second terminal in the repository root.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install playwright
python3 -m playwright install chromium
URL=http://127.0.0.1:8000 python3 browser_test.py
```

Set `CHROMIUM` to an installed Chromium executable if needed. The browser test exercises 1280, 1024, 768, 390 and 320 px widths. It checks overflow, pagination, filters, copying, keyboard focus, long input, no results, a mistyped CIN and recovery after a blocked CSV request.

**Verified locally** with Node.js 24.24.0, Python 3.12.16 and Chromium. All 14 Node tests, five viewport checks and the failed-load retry passed. The browser checks simulate screen sizes in Chromium. Physical devices, Safari and Firefox remain unverified.

## Deployment and maintenance

The [public demo](https://company-search-dg-600.gentlesparrow128.chatgpt.site/) is a separate static deployment. Pushing to GitHub does not automatically redeploy it. To publish the app elsewhere, serve these six files together from the same directory.

```text
index.html
style.css
city.svg
app.mjs
search.mjs
companies.csv
```

Serve modules with a JavaScript MIME type. Open the deployed URL signed out, confirm 600 companies, try `Everline Foodz`, then test the Telangana example. If the directory fails to load, inspect the CSV request, header and row count first.

| To change | Start here | Check afterwards |
| --- | --- | --- |
| Rows per page | `size` in app.mjs | Update the second-page assertion and check the final page |
| Typo tolerance | `nameScore()` in search.mjs | Compare exact names, short inputs and near-twins |
| Dataset | companies.csv, schema checks and the 600-row guard | Recompute expected counts and review filters and duplicate IDs |
| Mobile layout | Media queries in style.css | Check overflow and long CINs at 320 and 390 px |

## Limits and next steps

Scanning 600 records keeps the app easy to inspect and removes a network round trip from each keystroke. Ranking sorts the matching rows and renders only one page. Larger registries would benefit from indexed server-side lookup, followed by fuzzy ranking of a small candidate set.

Greedy word pairing can miss better combinations. Short fragments can give broad results. The normalization rules assume Latin letters and digits, and a business name with several digits may be routed to CIN search. A production registry would need multilingual handling, mixed name and number matching, and a set of labelled queries to measure ranking quality.
