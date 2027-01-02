const { createServer } = require('node:http');
const { createReadStream } = require('node:fs');
const path = require('node:path');
const catalog = process.env.ATLAS_RESEARCH_CATALOG === '1'
  ? require('../catalog/catalog-api') : null;

const root = path.join(__dirname, '..');
require('./build');
const port = Number(process.env.PORT || 4173);

createServer((req, res) => {
  const {pathname} = new URL(req.url, 'http://localhost');
  if (catalog && pathname === '/api/catalog') return catalog(req, res);
  if (pathname === '/' || pathname === '/index.html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return createReadStream(path.join(root, 'index.html')).pipe(res);
  }
  if (['/architecture.js', '/collection.js', '/regional.js'].includes(pathname)) {
    res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
    return createReadStream(path.join(root, 'public', path.basename(pathname))).pipe(res);
  }
  if (['/assets/leaflet/leaflet.js', '/assets/leaflet/leaflet.css'].includes(pathname)) {
    res.setHeader('Content-Type', pathname.endsWith('.css') ? 'text/css' : 'text/javascript');
    return createReadStream(path.join(root, pathname)).pipe(res);
  }
  if (pathname === '/assets/lower-48.svg') {
    res.setHeader('Content-Type', 'image/svg+xml');
    return createReadStream(path.join(root, pathname)).pipe(res);
  }
  if (['/assets/crystal-palace.jpg', '/assets/stl-palace-1904.jpg', '/assets/stl-palace-2018.jpg'].includes(pathname)) {
    res.setHeader('Content-Type', 'image/jpeg');
    return createReadStream(path.join(root, 'assets', path.basename(pathname))).pipe(res);
  }
  res.statusCode = 404;
  res.end('Not found');
}).listen(port, '127.0.0.1', () => console.log(`Hidden Atlas listening at http://127.0.0.1:${port}`));
