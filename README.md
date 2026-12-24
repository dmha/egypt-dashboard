# Egypt dashboard

A sales dashboard for one brand across Egyptian online channels. It has three pages:

- **Market check:** where the brand and its rivals were seen on 23 and 24 December 2026, with search places, prices and page errors. These are dated findings and cannot be edited on the page.
- **Sales:** sales against plan, margin, stock and ads, with filters by channel, product and period, a list of what needs attention, and a what-if.
- **Data:** the numbers behind the Sales page. Edit them in a table, paste from a spreadsheet, import a CSV file, and add, rename, hide or remove channels and products.

The page starts with **invented sample sales**. Each figure says whether it rests on sample numbers, on yours, or on some of each.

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

| Folder      | What it holds                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------------- |
| `src/model` | The data model, calculations, edits, undo, CSV and storage. No interface code.                     |
| `src/data`  | The market findings and the sample file.                                                           |
| `src/ui`    | The three pages. They show what the model returns and do no arithmetic of their own beyond layout. |
| `tests`     | Figures checked against sums done by hand, and the page used the way a person would.               |

### Data model

One row is one product, on one channel, in one week. Weeks start on Sunday.

| Column                                  | Meaning                                                          |
| --------------------------------------- | ---------------------------------------------------------------- |
| `week`                                  | Any day in the week, as `2026-12-13` or `13/12/2026` (day first) |
| `channel`, `product`                    | Names. New ones are added on import                              |
| `sales_egp`, `plan_egp`, `ad_spend_egp` | Amounts in Egyptian pounds                                       |
| `units`                                 | Units sold                                                       |
| `in_stock_pct`                          | 0 to 100                                                         |

An empty number means "not entered" and is never counted as zero. Each channel also has a fee, and each product a unit cost.

### Figures

| Figure                 | How                                                                           |
| ---------------------- | ----------------------------------------------------------------------------- |
| Against plan           | sales / plan - 1, for rows that hold both                                     |
| Margin                 | sales x (1 - fee) - units x unit cost - ads. Blank until every input is there |
| In stock               | plain average of the figures entered                                          |
| Sales per EGP 1 of ads | all sales / ad spend                                                          |
| What-if                | `src/model/scenario.ts` has the formula and its assumptions                   |

## Limits

- Numbers are kept in the browser that entered them (`localStorage`). There are no accounts, no sync between devices and no live link to any platform. Use **Backup** to move them.
- The what-if is a simple estimate, not a forecast.

## Connecting a database or an API

The interface knows only `DataStore` in `src/model/storage.ts`, with `load` and `save`. Add a class that talks to your service and pass it in from `src/main.tsx`. `readDataset` checks whatever comes back before the page uses it.
