import { createServer } from 'node:http';
import { runServer } from '../../server/src/server.js';

// hPanel imports the entry file and expects listen() before asynchronous startup.
// Use the platform port when supplied, otherwise use a numeric default.
process.env.PORT ??= '3000';
const port = Number(process.env.PORT);
if (!/^\d+$/.test(process.env.PORT) || port < 1 || port > 65535) {
  throw Error('Invalid Hostinger PORT.');
}

let app;
const server = createServer((req, res) => {
  if (app) return app(req, res);
  res.writeHead(503, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'Retry-After': '2',
  });
  res.end(JSON.stringify({ success: false, service: 'mrcas-bazaar-api' }));
});

server.listen(port, '0.0.0.0');
runServer({ hosted: { server, activate: readyApp => { app = readyApp; } } });
