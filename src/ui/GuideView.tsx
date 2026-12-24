/** How to use the dashboard, for someone who opens it for the first time. */
import type { ReactNode } from 'react';
import { basis, isGap, mineOf } from '../model/marketFacts';
import { limitsOf, originOf } from '../model/metrics';
import type { Dataset } from '../model/types';
import { percent, useMoney } from './format';
import { Box, OriginTag, Yours, showPart } from './parts';

const PARTS = [
  ['g-pages', 'What each page is for'],
  ['g-source', 'Where the numbers come from'],
  ['g-sales', 'Your own sales'],
  ['g-market', 'Your own market check'],
  ['g-marks', 'Marks and words'],
  ['g-safe', 'Saving and undoing'],
] as const;

const PAGES = [
  ['#market', 'Market check', 'Can shoppers find the brand, and what do they meet first?'],
  ['#sales', 'Sales', 'Are sales on plan, and what needs attention?'],
  ['#data', 'Edit', 'Where every number and finding is changed.'],
  ['#present/1', 'Present', 'The same data one point at a time, for a meeting. Use the arrow keys.'],
] as const;

export function GuideView({ data }: { data: Dataset }) {
  const money = useMoney();
  const { market } = data;
  const mine = mineOf(market).name;
  const { dates, checked } = basis(market);
  const origin = originOf(data.rows, ['sales', 'plan', 'units', 'inStockPct', 'adSpend']);
  const sample = origin === 'sample' || origin === 'mixed';
  const limits = limitsOf(data);
  const gaps = market.places.filter((p) => isGap(market, p)).length;

  return (
    <>
      <header className="low">
        <div className="w hero one">
          <div>
            <h1>How to use this dashboard</h1>
            <p className="lead">
              It answers two questions about <span dir="auto">{mine}</span>: can shoppers find it, and are its
              sales on plan?
            </p>
          </div>
          <p className="notice">
            <b>Nothing here updates by itself.</b> No AI, search or live link runs behind the page. People put
            the data in, and the page works out the rest.
          </p>
        </div>
      </header>
      <nav aria-label="Parts of the guide">
        <div className="w">
          <div className="seg">
            {PARTS.map(([id, name]) => (
              <button key={id} type="button" onClick={() => showPart(id)}>
                {name}
              </button>
            ))}
          </div>
        </div>
      </nav>
      <main className="w guide">
        <Box id="g-pages" title="What each page is for">
          <ul className="doors">
            {PAGES.map(([to, name, what]) => (
              <li key={to}>
                <a href={to}>{name}</a>
                <span>{what}</span>
              </li>
            ))}
          </ul>
          <p className="sub">
            Start with the headline at the top of a page. Then press any large figure to see what is behind
            it.
          </p>
        </Box>

        <Box id="g-source" title="Where the numbers come from">
          <dl className="terms">
            <Term name="Sales, plan, stock and ads">
              You type them, paste them or import a file.{' '}
              {sample && (
                <>
                  Until then the page shows invented numbers, marked <OriginTag origin="sample" />.
                </>
              )}
            </Term>
            <Term name="Places, searches, prices and ratings">
              Someone looks in each shop or app and writes down what is there.{' '}
              {checked > 0 && `The findings here were collected that way, ${dates}.`}
            </Term>
            <Term name="Headlines, gaps, margin and the rest">
              The page works them out from those entries, and again after every change.
            </Term>
          </dl>
        </Box>

        <div className="row even">
          <Box id="g-sales" title="Put in your own sales">
            <Steps>
              <li>
                Open <a href="#data">Edit, Sales</a>.
              </li>
              <li>
                Press <b>Import</b> for a CSV file, or type in the table. A block copied from a spreadsheet
                can be pasted.
              </li>
              <li>Give each channel its fee and each product its unit cost, under the table.</li>
              <li>
                Open <a href="#sales">Sales</a>. The figures are ready.
              </li>
            </Steps>
            <p className="sub">
              No file yet? <b>More</b>, then <b>Get an empty file to fill in</b>, has the right columns.
            </p>
          </Box>
          <Box id="g-market" title="Do your own market check">
            <p className="sub">
              For another brand, first <a href="#data/settings">start a new dashboard</a>. It opens empty.
              Then, in each shop or app:
            </p>
            <Steps>
              <li>
                Search for your brand and each rival, and mark who is sold there, in{' '}
                <a href="#data/market/places">Places</a>.
              </li>
              <li>
                Search the word a shopper would use, and list the results in order, in{' '}
                <a href="#data/market/searches">Searches</a>.
              </li>
              <li>
                Write the price of one serving, in <a href="#data/market/prices">Prices</a>, and the number of
                buyer ratings, in <a href="#data/market/ratings">Ratings</a>.
              </li>
              <li>
                Read your own product page, and note mistakes in <a href="#data/market/fixes">Page fixes</a>.
              </li>
              <li>
                Choose what to do first, in <a href="#data/market/moves">Next moves</a>.
              </li>
            </Steps>
          </Box>
        </div>

        <Box id="g-marks" title="What the marks and words mean">
          <dl className="terms">
            {sample && (
              <Term name={<OriginTag origin="sample" />}>Invented, to show how the page works.</Term>
            )}
            {checked > 0 && (
              <Term name={<Yours by="own" />}>
                Entered or changed on this page, so not one of the findings checked {dates}.
              </Term>
            )}
            <Term
              name={
                <>
                  <i className="m mine S" /> <i className="m S" /> <i className="m N" /> <i className="m Q" />
                </>
              }
            >
              Your brand seen, a rival seen, not found, and not checked. Not found means nobody saw it that
              day, not that it is never sold there.
            </Term>
            <Term
              name={
                <>
                  <span className="vh">Gap</span>
                  <i className="gp" aria-hidden="true" />
                </>
              }
            >
              A place that sells a rival and where {mine} was not found.
              {gaps > 0 && ` There are ${gaps} now.`}
            </Term>
            <Term name="Against plan">Sales compared with the plan you entered.</Term>
            <Term name="Margin after fees and ads">
              Sales, less the platform fee, the cost of the units and the ads.
            </Term>
            <Term name="In stock">How much of the time a product could be bought, as you entered it.</Term>
            <Term name={`Sales per ${money.currency} 1 of ads`}>
              All sales divided by the ad spend, not only the sales that ads brought.
            </Term>
            <Term name="Red">
              {percent(-limits.behindPlan * 100)} or more behind plan, in stock under {limits.inStockPct}%, or
              margin under {percent(limits.marginRate * 100)}.{' '}
              <a href="#data/settings">Change these limits</a>
            </Term>
            <Term name="What if">A simple estimate from your own numbers. It is not a forecast.</Term>
          </dl>
        </Box>

        <Box id="g-safe" title="Saving and undoing">
          <ul className="plainlist">
            <li>Changes save by themselves, in this browser on this device only. Nobody else sees them.</li>
            <li>
              To move them or share them, <a href="#data/settings">save a backup</a> and open it on the other
              device.
            </li>
            <li>
              <b>Undo</b> on the Edit page takes back any change. <b>Start over</b> in Settings brings back
              what the page came with.
            </li>
          </ul>
        </Box>
      </main>
    </>
  );
}

const Steps = ({ children }: { children: ReactNode }) => <ol className="howto">{children}</ol>;

const Term = ({ name, children }: { name: ReactNode; children: ReactNode }) => (
  <div>
    <dt>{name}</dt>
    <dd>{children}</dd>
  </div>
);
