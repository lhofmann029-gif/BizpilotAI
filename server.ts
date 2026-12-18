import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();

  app.get('/robots.txt', (_req, res) => {
    const prodPath = path.resolve(process.cwd(), 'dist', 'robots.txt');
    const devPath = path.resolve(process.cwd(), 'public', 'robots.txt');
    const filePath = fs.existsSync(devPath) ? devPath : prodPath;
    if (fs.existsSync(filePath)) {
      res.type('text/plain; charset=utf-8').sendFile(filePath);
    } else {
      res
        .type('text/plain; charset=utf-8')
        .send(
          'User-agent: *\nAllow: /\n\nSitemap: https://ais-pre-2yuuigcyu35rbrr4umc3ri-580149974599.us-east1.run.app/sitemap.xml\n'
        );
    }
  });

  app.get('/sitemap.xml', (_req, res) => {
    const prodPath = path.resolve(process.cwd(), 'dist', 'sitemap.xml');
    const devPath = path.resolve(process.cwd(), 'public', 'sitemap.xml');
    const filePath = fs.existsSync(devPath) ? devPath : prodPath;
    if (fs.existsSync(filePath)) {
      res.type('application/xml; charset=utf-8').sendFile(filePath);
    } else {
      res.status(404).send('Sitemap not found.');
    }
  });

  app.get('/logo.png', (_req, res) => {
    const prodPath = path.resolve(process.cwd(), 'dist', 'logo.png');
    const devPath = path.resolve(process.cwd(), 'public', 'logo.png');
    const assetFallbackPath = path.resolve(
      process.cwd(),
      'public',
      'assets',
      'aistudio',
      'Neon_Orbit_AI_Mascot_Logo_80b66aeb.png'
    );
    const filePath = fs.existsSync(devPath)
      ? devPath
      : fs.existsSync(prodPath)
        ? prodPath
        : assetFallbackPath;
    if (fs.existsSync(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.type('image/png').sendFile(filePath);
    } else {
      res.status(404).send('Logo not found.');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BizPilot AI server listening on http://localhost:${PORT}`);
  });
}

startServer();
