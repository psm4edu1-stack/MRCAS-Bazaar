import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { DATA_DIR } from './demoStore.js';

const examples = [
  ['Mehendi','services-mehandi','Bridal, festive and minimal henna designs by student artists.'],
  ['Nail Art','services-nailart','Custom nail designs, shimmer finishes and reusable press-on sets.'],
  ['Hair-do','services-hairdo','Traditional bridal jadai, jasmine buns and party curls.'],
  ['Saree Pre-pleating','handpainted-saree','Pre-pleating and ironing for a quick, neat drape.'],
];

export function openMarket(file) {
  const db = new DatabaseSync(file);
  db.exec(readFileSync(new URL('market.sql',import.meta.url),'utf8'));
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare("INSERT OR IGNORE INTO applied VALUES ('initial-services')").run().changes) {
      for (const [name,asset,description] of examples) {
        const id=randomUUID();
        db.prepare('INSERT INTO styling VALUES (?,?)').run(id,JSON.stringify({
          id,name,description,image:'/images/'+asset+'.svg',startingPrice:null,isActive:true,demo:true,
        }));
      }
    }
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
  return db;
}

let connection;
export function market() {
  if (!connection) {
    if (env.NODE_ENV==='test') return connection=openMarket(':memory:');
    const dir=resolve(env.MARKET_DATA_DIR || DATA_DIR);
    mkdirSync(dir,{recursive:true,mode:0o700});
    connection=openMarket(resolve(dir,env.isProduction ? 'market.sqlite' : 'development.sqlite'));
  }
  return connection;
}

export function services() {
  return market().prepare('SELECT data FROM styling ORDER BY rowid').all().map(row=>JSON.parse(row.data));
}
export function blockedDates() {
  return market().prepare('SELECT * FROM unavailable_dates ORDER BY date').all();
}
export function appointments() {
  return market().prepare('SELECT data FROM appointments ORDER BY rowid DESC').all().map(row=>JSON.parse(row.data));
}
