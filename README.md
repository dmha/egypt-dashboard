# Egypt dashboard

A dashboard for one consumer brand and its rivals across online shops and apps. It has four pages and a presenting mode:

- **Market check:** where each brand is sold, what shoppers meet first in search, prices, ratings, page mistakes and the next moves.
- **Sales:** sales against plan, margin, stock and ads, with filters by channel, product and period, a list of what needs attention, and a what-if.
- **Edit:** everything behind the other two. Sales in a weekly table, every list of the market check, and the settings. Each can be typed, pasted, imported from a CSV file, exported and undone.
- **Guide:** what each page is for, where the numbers come from, and how to put in your own.
- **Present:** the same data as a short walk, one point to a screen. The arrow keys move through it and Escape closes it.

It starts with one example: findings about an electrolyte brand in Egypt, checked on public pages and apps from 23 to 28 December 2026, and **invented sample sales**. All of it lives in `src/data` and can be changed or replaced on the page. **Edit > Settings > Use it for another brand** starts an empty dashboard for any brand, rivals, channels, products and currency.

The first page opens on the decision the plan waits for and why it matters. Pressing any headline figure shows what is behind it.

Each sales figure says whether it rests on sample numbers, on yours, or on some of each. A finding that was entered or changed on the page is marked "Yours", so it never reads as one that was checked.

## Run it

Needs Node 22.

```sh
npm ci
npm run dev        # local server
npm test           # calculations, file import and the page itself
npm run build      # dist/, ready for any static host
npm run offline    # offline/dashboard.html, one file that opens without internet
```

A push to `main` runs the tests and puts the build on GitHub Pages. In the repository, set **Settings > Pages > Source** to **GitHub Actions** once.

## How it is built

React and TypeScript, built with Vite. Papa Parse reads the CSV files. The charts are plain SVG and HTML.

| Folder      | What it holds                                                                                                        |
| ----------- | -------------------------------------------------------------------------------------------------------------------- |
| `src/model` | The data model, calculations, edits, undo, CSV and storage. No interface code.                                       |
| `src/data`  | What the page starts with: the findings, the settings and the sample sales. The only place that names a brand.       |
| `src/ui`    | The pages and the presenting mode. They show what the model returns and do no arithmetic of their own beyond layout. |
| `tests`     | Figures checked against sums done by hand, and the page used the way a person would.                                 |

### Market check

`src/model/sections.ts` describes each list once: its fields, their types and which are required. The editing screens, the CSV files and the check on saved data all follow that description, so a new field is added in one place. `src/model/marketFacts.ts` writes the headlines and figures from the lists.

### Sales

One row is one product, on one channel, in one week. Weeks start on Sunday.

| Column                                  | Meaning                                                                |
| --------------------------------------- | ---------------------------------------------------------------------- |
| `week`                                  | Any day in the week, as `2026-12-13` or `13/12/2026` (day first)       |
| `channel`, `product`                    | Names. New ones are added on import                                    |
| `sales_egp`, `plan_egp`, `ad_spend_egp` | Amounts. The ending is the currency from Settings, and any is accepted |
| `units`                                 | Units sold                                                             |
| `in_stock_pct`                          | 0 to 100                                                               |

An empty number means "not entered" and is never counted as zero. Each channel also has a fee, and each product a unit cost.

### Figures

| Figure                  | How                                                                           |
| ----------------------- | ----------------------------------------------------------------------------- |
| Against plan            | sales / plan - 1, for rows that hold both                                     |
| Margin                  | sales x (1 - fee) - units x unit cost - ads. Blank until every input is there |
| In stock                | plain average of the figures entered                                          |
| Sales per 1 of ad spend | all sales / ad spend                                                          |
| What-if                 | `src/model/scenario.ts` has the formula and its assumptions                   |

## Limits

- Nothing is collected by itself. People enter the sales and the findings, and the page does the sums. No AI or search runs behind it.
- Numbers are kept in the browser that entered them (`localStorage`). There are no accounts, no sync between devices and no live link to any platform. Use **Edit > Settings > Save a backup** to move them.
- Weeks start on Sunday. Changing the currency changes the label, not the amounts.
- The what-if is a simple estimate, not a forecast.

## Connecting a database or an API

The interface knows only `DataStore` in `src/model/storage.ts`, with `load` and `save`. Add a class that talks to your service and pass it in from `src/main.tsx`. `readDataset` checks whatever comes back before the page uses it.
