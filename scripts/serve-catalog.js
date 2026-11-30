const { createServer } = require('node:http');
const { createReadStream } = require('node:fs');
const path = require('node:path');
const catalog = require('../api/catalog');

const root = path.join(__dirname, '..');
const port = Number(process.env.PORT || 4173);

createServer((req, res) => {
  const {pathname} = new URL(req.url, 'http://localhost');
  if (pathname === '/api/catalog') return catalog(req, res);
  if (pathname === '/' || pathname === '/index.html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return createReadStream(path.join(root, 'index.html')).pipe(res);
  }
  if (pathname === '/assets/crystal-palace.jpg') {
    res.setHeader('Content-Type', 'image/jpeg');
    return createReadStream(path.join(root, 'assets', 'crystal-palace.jpg')).pipe(res);
  }
  res.statusCode = 404;
  res.end('Not found');
}).listen(port, '127.0.0.1', () => console.log(`Hidden Atlas listening at http://127.0.0.1:${port}`));
