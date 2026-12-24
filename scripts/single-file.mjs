// Puts the built page, its styles, script and fonts into one HTML file that opens without a server or internet.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const read = (path) => readFileSync(new URL(path, dist), 'utf8');

const page = read('index.html');
const scriptTag = /<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/.exec(page);
const styleTag = /<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/.exec(page);
if (!scriptTag || !styleTag)
  throw new Error('dist/index.html does not look as expected. Run the build first.');

const styles = read(styleTag[1]).replace(/url\((['"]?)(?:\.\/)?([^)'"]+\.woff2)\1\)/g, (_, __, name) => {
  const font = readFileSync(new URL(`assets/${name.split('/').pop()}`, dist)).toString('base64');
  return `url(data:font/woff2;base64,${font})`;
});
// Invisible characters are written as escapes, so no tool that handles the file can drop or change them.
const script = read(scriptTag[1])
  .replace(/<\/script/gi, '<\\/script')
  .replace(
    /[\ufeff\ufffd\u2028\u2029\u00a0\u202f]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );

const single = page
  .replace(scriptTag[0], '')
  .replace(styleTag[0], () => `<style>${styles}</style>`)
  .replace('</body>', () => `<script type="module">${script}</script></body>`);

mkdirSync(new URL('../offline/', import.meta.url), { recursive: true });
writeFileSync(new URL('../offline/dashboard.html', import.meta.url), single);
console.log(`offline/dashboard.html, ${Math.round(single.length / 1024)} KB`);
