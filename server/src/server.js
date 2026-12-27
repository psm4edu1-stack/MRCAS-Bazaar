import {market} from './store/market.js';
import app from './app.js';
import { env } from './config/env.js';

if (env.isProduction && !env.MARKET_DATA_DIR) throw Error('Set MARKET_DATA_DIR to a persistent data directory.');
if(env.isSupabaseConfigured) market();
app.listen(env.PORT, env.stagingAdmin || env.localMarket ? '127.0.0.1' : undefined, () => {
  console.log(`MRCAS Bazaar API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});
