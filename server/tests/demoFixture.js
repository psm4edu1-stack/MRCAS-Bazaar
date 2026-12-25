import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DATA_DIR, createInitialDemoState } from '../src/store/demoStore.js';

if (process.env.NODE_ENV !== 'test' || path.dirname(DATA_DIR) !== path.resolve(os.tmpdir()) ||
    !path.basename(DATA_DIR).startsWith('mrcas-tests-')) {
  throw new Error('Demo fixtures require a disposable test directory');
}
export const file = path.join(DATA_DIR, 'demo-store.json');
export const backups = path.join(DATA_DIR, 'backups');

export function seedDemoFixture(bytes = JSON.stringify(createInitialDemoState())) {
  fs.writeFileSync(file, bytes, { flag: 'wx' });
}
