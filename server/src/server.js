import { once } from 'node:events';
import { createServer } from 'node:http';

export async function startServer({ hosted = false } = {}) {
  const { env } = await import('./config/env.js');
  let pool;
  let server;
  let closing;
  let readyApp;
  function shutdown() {
    return closing ??= (async () => {
      // Bound long-lived streams and any checked-out database clients.
      const deadline = setTimeout(() => process.exit(1), 20000);
      deadline.unref();
      const drain = setTimeout(() => server?.closeAllConnections(), 10000);
      drain.unref();
      try {
        if (server?.listening) await new Promise(resolve => server.close(resolve));
        await pool?.end();
      } catch {
        console.error('API shutdown failed.');
        process.exitCode = 1;
        return;
      } finally {
        clearTimeout(drain);
        process.off('SIGTERM', shutdown);
        process.off('SIGINT', shutdown);
      }
      clearTimeout(deadline);
    })();
  }
  async function listen(handler) {
    const host = env.vpsPeer ? '127.0.0.1' : env.isProduction ? '0.0.0.0' : env.stagingAdmin || env.localMarket ? '127.0.0.1' : undefined;
    server = createServer(handler);
    server.listen(env.PORT, host);
    await once(server, 'listening');
    server.on('error', () => {
      console.error('API listener failed.');
      process.exitCode = 1;
      void shutdown();
    });
  }
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  try {
    if (hosted) {
      if (!env.isProduction || env.vpsPeer || !['client', 'admin'].includes(process.env.BAZAAR_SITE)) {
        throw Error('Invalid hosted configuration.');
      }
      // hPanel expects listen() within three seconds. Keep all routes closed
      // while Express loads and both database checks run.
      await listen((req, res) => {
        if (readyApp) return readyApp(req, res);
        res.writeHead(503, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Retry-After': '2',
        });
        res.end(JSON.stringify({ success: false, service: 'mrcas-bazaar-api' }));
      });
    }
    if (closing) return;
    ({ pool } = await import('./store/postgres.js'));
    const { default: app } = await import('./app.js');
    if (env.isProduction) {
      const { productionReady } = await import('./routes/health.routes.js');
      if (!pool || !await productionReady()) throw Error('Database readiness failed.');
    } else if (env.isSupabaseConfigured && !pool) {
      const { market } = await import('./store/market.js');
      market();
    }
    if (closing) return;
    const host = env.isProduction && !env.vpsPeer ? '0.0.0.0' : '127.0.0.1';
    server = createServer(app);
    server.listen(env.PORT, host);
    await once(server, 'listening');
    server.on('error', () => {
      console.error('API listener failed.');
      process.exitCode = 1;
      void shutdown();
    });
    console.log(`MRCAS Bazaar API listening on port ${env.PORT} (${env.NODE_ENV})`);
    return { server, shutdown };
  } catch (error) {
    await shutdown();
    throw error;
  }
}

if (import.meta.main) {
  startServer().catch(error => {
    if(error.code==='EADDRINUSE') console.error('API port already in use. For parallel local work use npm run dev:isolated in server, client and admin.');
    else console.error('API startup failed. Check configuration, database readiness and port availability.');
    process.exitCode = 1;
  });
}

if (import.meta.main) runServer();
