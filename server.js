'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT = __dirname;

app.get('/api/apps', (_req, res) => {
  const apps = [];
  const gamesDir = path.join(ROOT, 'games');
  if (fs.existsSync(gamesDir)) {
    for (const entry of fs.readdirSync(gamesDir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
      const htmlPath = path.join(gamesDir, entry.name, 'index.html');
      if (fs.existsSync(htmlPath)) {
        apps.push({
          id: entry.name,
          name: entry.name === 'trabzon-bisiklet' ? 'Vira — Bisikletle Trabzon (Faz 4)' : entry.name.replace(/-/g, ' '),
          url: `/games/${entry.name}/index.html`,
          category: 'games',
          featured: entry.name === 'trabzon-bisiklet',
        });
      }
    }
  }
  if (fs.existsSync(path.join(ROOT, 'doksan', 'onizleme', 'index.html'))) {
    apps.push({
      id: 'doksan',
      name: 'Doksan Önizleme',
      url: '/doksan/onizleme/index.html',
      category: 'apps',
    });
  }
  if (fs.existsSync(path.join(ROOT, 'ben', 'index.html'))) {
    apps.push({
      id: 'ben',
      name: 'Ben (3D Oda)',
      url: '/ben/index.html',
      category: 'apps',
    });
  }
  apps.sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || a.name.localeCompare(b.name, 'tr'));
  res.json(apps);
});

app.use(
  express.static(ROOT, {
    index: 'index.html',
    extensions: ['html'],
  })
);

app.listen(PORT, HOST, () => {
  console.log(`BABA. static server listening on http://${HOST}:${PORT}`);
});
