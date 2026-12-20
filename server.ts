import crypto from 'crypto';
import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { initDB, isCloudSqlActive } from './server/db';
import { authRouter } from './server/routes/authRoutes';
import { teacherRouter } from './server/routes/teacherRoutes';
import { studentRouter } from './server/routes/studentRoutes';
import { commonRouter } from './server/routes/commonRoutes';
import { chatbotRouter } from './server/routes/chatbotRoutes';
import { superAdminRouter } from './server/routes/superAdminRoutes';
import { parentRouter } from './server/routes/parentRoutes';
import {
  createRateLimiter,
  isAllowedOrigin,
} from './server/security';
import {
  injectRouteSeoIntoHtml,
  renderRobotsTxt,
  renderSitemapXml,
  resolveRequestOrigin,
} from './server/seoMiddleware';

dotenv.config();

// Global process error guards (never dump full env/secrets)
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason instanceof Error ? reason.name : 'UnknownError');
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err?.name || 'Error', err?.message || '');
});

async function startServer() {
  const app = express();
  const PORT = 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Initialize and hydrate database from Cloud SQL + local backup safely
  try {
    await initDB();
  } catch (dbErr) {
    console.error('Database initialization warning:', dbErr instanceof Error ? dbErr.message : 'InitError');
  }

  // Request ID, HTTPS redirect, strict security headers & allowlisted CORS
  app.use((req, res, next) => {
    const requestId = crypto.randomUUID();
    res.setHeader('X-Request-Id', requestId);
    (req as any).requestId = requestId;

    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    const hostname = hostHeader.split(':')[0].toLowerCase();
    const isLocal =
      !hostname ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname.endsWith('.local');

    if (forwardedProto === 'http' && !isLocal && req.method === 'GET' && !req.path.startsWith('/api/health')) {
      res.redirect(301, `https://${hostHeader}${req.originalUrl}`);
      return;
    }

    if (forwardedProto === 'https' || req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('X-DNS-Prefetch-Control', 'off');

    // Content Security Policy tuned for React/Vite + Google Fonts + AI Studio iframe embedding
    const scriptSrc = isProd
      ? "script-src 'self' https://fonts.googleapis.com"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://fonts.googleapis.com";
    const connectSrc = isProd
      ? "connect-src 'self' https:"
      : "connect-src 'self' https: http: ws: wss:";
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        scriptSrc,
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com",
        "img-src 'self' data: blob: https:",
        "media-src 'self' data: blob: https:",
        connectSrc,
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.run.app",
      ].join('; ')
    );

    // Strict CORS allowlist (never reflect arbitrary untrusted origins)
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    if (origin && isAllowedOrigin(origin, req)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') {
      if (origin && !isAllowedOrigin(origin, req)) {
        res.status(403).end();
        return;
      }
      res.status(204).end();
      return;
    }
    next();
  });

  // Tight per-route body size limits instead of a blanket 50MB limit
  const smallJsonParser = express.json({ limit: '256kb' });
  const mediumJsonParser = express.json({ limit: '2mb' });
  const uploadJsonParser = express.json({ limit: '15mb' });

  const uploadPathRegex =
    /^\/api\/(upload|teacher\/(materials|school-profile|staff\/academy|gallery|students\/bulk-import)|super-admin\/(gallery|schools\/[^/]+\/branding|vault\/restore))/i;

  app.use((req, res, next) => {
    if (req.path.startsWith('/api/auth') || req.path.startsWith('/api/chatbot') || req.path.startsWith('/api/parent')) {
      smallJsonParser(req, res, next);
      return;
    }
    if (uploadPathRegex.test(req.path)) {
      uploadJsonParser(req, res, next);
      return;
    }
    mediumJsonParser(req, res, next);
  });
  app.use(express.urlencoded({ extended: true, limit: '256kb' }));

  // Baseline API rate limiter (skips health checks)
  app.use(
    '/api',
    createRateLimiter({
      name: 'api_global',
      windowMs: 60 * 1000,
      max: 300,
      skip: (req) => req.path === '/health',
      message: 'Rate limit exceeded. Please slow down and try again shortly.',
    })
  );

  // Health check (minimal non-sensitive response)
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      platform: 'Academiq Education Suite',
      persistence: isCloudSqlActive() ? 'cloudsql+local' : 'local',
    });
  });

  // Google Search Console HTML verification files
  app.get('/google70976acfe481bbda.html', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.type('text/html; charset=utf-8').send('google-site-verification: google70976acfe481bbda.html');
  });

  app.get('/googleac5181451dced2dc.html', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.type('text/html; charset=utf-8').send('google-site-verification: googleac5181451dced2dc.html');
  });

  // Public SEO & Social Discovery files (always reflect the active canonical HTTPS origin)
  app.get(['/sitemap.xml', '/robots.txt'], (req, res) => {
    const origin = resolveRequestOrigin(req);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    if (req.path === '/sitemap.xml') {
      res.type('application/xml; charset=utf-8').send(renderSitemapXml(origin));
      return;
    }
    res.type('text/plain; charset=utf-8').send(renderRobotsTxt(origin));
  });

  // Public CORS & caching on social share images and brand icons for crawlers
  app.use(['/social-preview.jpg', '/social-teachers.jpg', '/social-students.jpg', '/social-tests.jpg', '/social-notes.jpg', '/social-community.jpg', '/logo.png', '/icon.svg'], (_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    next();
  });

  // API Routes
  app.use('/api/auth', authRouter);
  app.use('/api/chatbot', chatbotRouter);
  app.use('/api/super-admin', superAdminRouter);
  app.use('/api/teacher', teacherRouter);
  app.use('/api/student', studentRouter);
  app.use('/api/parent', parentRouter);
  app.use('/api', commonRouter);

  // 404 handler for unmatched API routes (never reflect raw URL)
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Global API error handler (never leak stack traces or internal errors in responses)
  app.use('/api', (err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const requestId = (req as any).requestId || 'unknown';
    console.error(`[API Error][${requestId}]`, err?.name || 'Error', err?.type || '', err?.status || 500);
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({
        error: 'Request payload is too large. Please upload smaller or compressed files.',
      });
      return;
    }
    if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && (err as { status?: number }).status === 400)) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
    if (status >= 500) {
      res.status(status).json({
        error: 'Internal server error. Please try again later.',
        request_id: requestId,
      });
      return;
    }
    res.status(status).json({ error: 'Request could not be processed.', request_id: requestId });
  });

  const isHtmlPageRequest = (req: express.Request) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return false;
    const p = req.path;
    if (
      p.startsWith('/api/') ||
      p.startsWith('/@') ||
      p.startsWith('/src/') ||
      p.startsWith('/node_modules/')
    ) {
      return false;
    }
    const ext = path.extname(p).toLowerCase();
    if (ext && ext !== '.html') return false;
    return true;
  };

  // Vite integration in dev, Static serving in production
  if (!isProd) {
    const enableHmr = process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: enableHmr ? undefined : false,
      },
      appType: 'spa',
    });

    if (!enableHmr) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed?.code) {
            next();
            return;
          }
          const patchedCode = transformed.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket connection disabled */'
            )
            .replace(
              'throw new Error("send was called before connect");',
              'return;'
            );
          res
            .status(200)
            .set({
              'Content-Type': 'application/javascript; charset=utf-8',
              'Cache-Control': 'no-cache',
            })
            .send(patchedCode);
        } catch {
          next();
        }
      });

      // Lightweight dev-mode Service Worker for PWA installability without HMR WebSocket dependency
      app.get('/sw.js', (_req, res) => {
        res
          .status(200)
          .set({
            'Content-Type': 'application/javascript; charset=utf-8',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          })
          .send(`
self.addEventListener('install', (event) => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', () => {
  // Pass through cleanly in dev preview while satisfying PWA install criteria
});
`.trim());
      });
    }

    app.use(async (req, res, next) => {
      if (!isHtmlPageRequest(req)) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const rawTemplate = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const { html, statusCode } = injectRouteSeoIntoHtml(transformed, req);
        res.status(statusCode).set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        });
        if (req.method === 'HEAD') {
          res.end();
        } else {
          res.send(html);
        }
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = fs.existsSync(path.join(process.cwd(), 'dist', 'index.html'))
      ? path.join(process.cwd(), 'dist')
      : path.join(__dirname);

    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const { html, statusCode } = injectRouteSeoIntoHtml(rawHtml, req);
        res.status(statusCode).set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        });
        if (req.method === 'HEAD') {
          res.end();
        } else {
          res.send(html);
        }
      } else {
        res.status(200).send('Academiq application is starting. Please refresh in a moment.');
      }
    });
  }

  // Fallback global error handler for non-API routes (no stack trace exposure)
  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const requestId = (req as any).requestId || 'unknown';
    console.error(`[Server Error][${requestId}]`, err?.name || 'Error');
    if (res.headersSent) return;
    res.status(500).type('text/plain; charset=utf-8').send('An unexpected error occurred.');
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Academiq Education Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err instanceof Error ? err.message : 'StartupError');
  process.exit(1);
});
