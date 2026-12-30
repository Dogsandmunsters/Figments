// Draws the stand-in props (3D models in props.js) as pictures with transparent backgrounds.
//
//   npm install                       once
//   npx playwright install chromium   once: the browser that does the drawing
//   node render.js                    every prop, into the folder "out"
//   node render.js "teapot|gift"      only the props whose names match
//
// The copies in assets/props were then trimmed, scaled and saved as WebP. If you change the size or the
// trimming of one, change its entry in js/data/art.js to match.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');

const only = process.argv[2] ? new RegExp(process.argv[2]) : /./;
const out = path.join(__dirname, 'out');
const types = { '.js': 'text/javascript', '.html': 'text/html' };

const server = http.createServer((request, reply) => {
  const file = path.join(__dirname, decodeURIComponent(request.url.split('?')[0]));
  fs.readFile(file, (error, data) => {
    if (error) return reply.writeHead(404).end();
    reply.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(data);
  });
});

server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  const page = await browser.newPage();
  page.on('pageerror', error => console.error(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/props.html`);
  await page.waitForFunction('window.READY', null, { timeout: 30000 });
  fs.mkdirSync(out, { recursive: true });
  const names = (await page.evaluate(() => Object.keys(window.PROPS))).filter(name => only.test(name));
  for (const name of names) {
    const { png } = JSON.parse(await page.evaluate(n => window.renderProp(n), name));
    fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
    console.log(name);
  }
  await browser.close();
  server.close();
});
