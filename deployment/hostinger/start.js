import { runServer } from '../../server/src/server.js';

// hPanel can import its entry file instead of running it as Node's main module.
runServer({ hosted: true });
