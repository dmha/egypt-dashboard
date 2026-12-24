// Writes src/data/sample.csv. The numbers are invented, from a fixed seed, so every run gives the same file.
import { writeFileSync } from 'node:fs';

const CHANNELS = [
  ['noon', 58],
  ['Breadfast', 46],
  ['Rabbit', 34],
  ['Amazon Egypt', 30],
];
const PRODUCTS = [
  ['Fruit Punch', 1.15],
  ['Tangerine', 1.05],
  ['Blue Raspberry', 1],
  ['Lemon', 0.85],
];
const WEEKS = 24;
const FIRST = Date.UTC(2026, 6, 5);
const PRICE = 150;

let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const lines = ['week,channel,product,sales_egp,plan_egp,units,in_stock_pct,ad_spend_egp'];
for (let w = 0; w < WEEKS; w++) {
  const week = new Date(FIRST + w * 7 * 86_400_000).toISOString().slice(0, 10);
  for (const [channel, base] of CHANNELS) {
    for (const [product, weight] of PRODUCTS) {
      const level = base * weight * (1 + 0.012 * w);
      // One product runs short on one channel in the last weeks, so the page has something to point at.
      const short = channel === 'Breadfast' && product === 'Blue Raspberry' && w >= 19;
      const stock = short ? 70 + random() * 6 : 91 + random() * 8;
      const units = Math.round(level * (0.93 + random() * 0.14) * (stock / 95));
      const plan = Math.round((level * (1 + 0.001 * w) * PRICE) / 50) * 50;
      const ads = Math.round((units * PRICE * (0.1 + random() * 0.05)) / 10) * 10;
      lines.push([week, channel, product, units * PRICE, plan, units, Math.round(stock), ads].join(','));
    }
  }
}
writeFileSync(new URL('../src/data/sample.csv', import.meta.url), lines.join('\n') + '\n');
