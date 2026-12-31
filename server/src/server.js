import { once } from 'node:events';
import { createServer } from 'node:http';

export async function startServer({ hosted } = {}) {
  let pool;
  let server = hosted?.server;
  let closing;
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
  function handleListenerErrors() {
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
      if (!server.listening) await once(server, 'listening');
      handleListenerErrors();
      console.log('Hostinger listener started. Checking configuration and database readiness.');
    }
    const { env } = await import('./config/env.js');
    if (hosted && (!env.isProduction || env.vpsPeer || !['client', 'admin'].includes(process.env.BAZAAR_SITE))) {
      throw Error('Invalid hosted configuration.');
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
    if (hosted) {
      hosted.activate(app);
    } else {
      const host = env.isProduction && !env.vpsPeer ? '0.0.0.0' : '127.0.0.1';
      server = createServer(app);
      server.listen(env.PORT, host);
      await once(server, 'listening');
      handleListenerErrors();
    }
    console.log(`MRCAS Bazaar API listening on port ${env.PORT} (${env.NODE_ENV})`);
    return { server, shutdown };
  } catch (error) {
    await shutdown();
    throw error;
  }
}

export function runServer(options) {
  startServer(options).catch(error => {
    if (error.code === 'EADDRINUSE') {
      console.error('API port already in use. For parallel local work use npm run dev:isolated in server, client and admin.');
    } else if (error.message === 'Database readiness failed.') {
      console.error('API startup failed. Check PostgreSQL permissions and Supabase catalogue access.');
    } else if (error.code === 'ENOENT' && error.path?.endsWith('/dist/index.html')) {
      console.error('API startup failed. Missing frontend index.html. Check BAZAAR_SITE and npm run build.');
    } else {
      console.error('API startup failed. Check configuration, dependencies and port availability.');
    }
    process.exitCode = 1;
  });
}

if (import.meta.main) runServer();
