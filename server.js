const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT = __dirname;

app.disable('x-powered-by');

app.use((req, res, next) => {
  if (req.path === '/' || /\.(html|js|css)$/i.test(req.path)) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  } else {
    res.setHeader('Cache-Control', 'no-cache');
  }
  next();
});

app.use(express.static(ROOT, {
  index: 'index.html',
  extensions: ['html']
}));

app.use(express.static(path.join(ROOT, 'public')));

app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true });
});

app.use((req, res) => {
  if (req.method === 'GET' && req.accepts('html') && !path.extname(req.path)) {
    return res.sendFile(path.join(ROOT, 'index.html'));
  }
  res.status(404).send('Not found');
});

app.listen(PORT, HOST, () => {
  console.log(`BABA. server running at http://${HOST}:${PORT}`);
});
