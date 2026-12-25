import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

let store, file, backups, seed;
beforeEach(async () => {
  vi.resetModules();
  const fixture = await import('./demoFixture.js');
  ({ file, backups, seedDemoFixture: seed } = fixture);
  store = await import('../src/store/demoStore.js');
});

afterEach(() => {
  vi.restoreAllMocks();
  if (store) fs.rmSync(store.DATA_DIR, { recursive: true, force: true });
});

describe('fail-closed demo catalogue', () => {
  it('does not initialize missing files through reads, saves or resets', () => {
    for (const action of [store.getDemoStore, store.saveDemoStore, store.resetDemoStore]) {
      expect(action).toThrow(/load demo-store.json.*ENOENT/);
    }
    expect(fs.readdirSync(store.DATA_DIR)).toEqual([]);
  });

  it.each([
    ['empty', ''], ['whitespace', '  \n'], ['truncated', '{"products":'],
    ['wrong shape', '{}'], ['invalid encoding', Buffer.from([0xff, 0xfe])],
  ])('preserves %s data and refuses reset', (_, bytes) => {
    seed(bytes);
    expect(store.getDemoStore).toThrow(/Cannot load/);
    expect(store.resetDemoStore).toThrow(/Cannot load/);
    expect(fs.readFileSync(file)).toEqual(Buffer.from(bytes));
    expect(fs.existsSync(backups)).toBe(false);
  });

  it('rejects a malformed product even in a complete store', () => {
    const data = store.createInitialDemoState();
    data.products.push(null);
    seed(JSON.stringify(data));
    expect(store.getDemoStore).toThrow(/INVALID_STORE/);
    expect(fs.readFileSync(file, 'utf8')).toBe(JSON.stringify(data));
  });

  it('reports unreadable files without falling back to sample data', () => {
    seed();
    const original = fs.readFileSync(file);
    vi.spyOn(fs, 'readFileSync').mockImplementationOnce(() => {
      throw Object.assign(new Error('permission denied'), { code: 'EACCES' });
    });
    expect(store.getDemoStore).toThrow(/EACCES/);
    expect(fs.readFileSync(file)).toEqual(original);
    expect(fs.existsSync(backups)).toBe(false);
  });

  it('returns a controlled service error for a corrupt store', async () => {
    seed('broken');
    const { default: app } = await import('../src/app.js');
    const response = await request(app).get('/api/v1/admin/auth/demo-accounts');
    expect(response.status).toBe(503);
    expect(response.body.message).toContain('restore a verified copy');
    expect(fs.readFileSync(file, 'utf8')).toBe('broken');
  });

  it('keeps distinct byte-exact versions including before explicit reset', () => {
    seed();
    const original = fs.readFileSync(file, 'utf8');
    store.getDemoStore().settings.storeName = 'First revision';
    store.saveDemoStore();
    const first = fs.readFileSync(file, 'utf8');
    expect(JSON.parse(first).settings.storeName).toBe('First revision');
    store.saveDemoStore();
    store.resetDemoStore();
    const versions = fs.readdirSync(backups);
    expect(versions).toHaveLength(2);
    expect(versions.map(name => fs.readFileSync(backups + '/' + name, 'utf8')).sort())
      .toEqual([original, first].sort());
    expect(JSON.parse(fs.readFileSync(file))).toEqual(store.getDemoStore());
  });

  it.each(['missing', 'corrupted', 'externally edited'])('does not overwrite a %s file after load', kind => {
    seed();
    store.getDemoStore().settings.storeName = 'Unsaved';
    const replacement = kind === 'corrupted' ? '{' : JSON.stringify(store.createInitialDemoState(), null, 4);
    if (kind === 'missing') fs.unlinkSync(file);
    else fs.writeFileSync(file, replacement);
    expect(store.saveDemoStore).toThrow(/ENOENT|STORE_CHANGED/);
    if (kind === 'missing') expect(fs.existsSync(file)).toBe(false);
    else expect(fs.readFileSync(file, 'utf8')).toBe(replacement);
    expect(fs.existsSync(backups)).toBe(false);
  });

  it('respects an existing writer lock', () => {
    seed();
    const original = fs.readFileSync(file);
    fs.writeFileSync(file + '.lock', 'other');
    expect(store.resetDemoStore).toThrow(/EEXIST/);
    expect(fs.readFileSync(file + '.lock', 'utf8')).toBe('other');
    expect(fs.readFileSync(file)).toEqual(original);
  });

  it.each(['serialization', 'shape', 'backup directory', 'backup publish', 'write', 'flush', 'replace'])
    ('fails safely during %s and discards uncommitted memory', stage => {
      seed();
      const original = fs.readFileSync(file, 'utf8');
      const draft = store.getDemoStore();
      draft.settings.storeName = 'Uncommitted';
      const fail = () => { throw Object.assign(new Error('simulated failure'), { code: 'EIO' }); };
      if (stage === 'serialization') draft.self = draft;
      if (stage === 'shape') draft.products = null;
      if (stage === 'backup directory') vi.spyOn(fs, 'mkdirSync').mockImplementationOnce(fail);
      if (stage === 'flush') vi.spyOn(fs, 'fsyncSync').mockImplementationOnce(fail);
      if (stage === 'write') {
        const write = fs.writeFileSync;
        vi.spyOn(fs, 'writeFileSync').mockImplementation((...args) =>
          typeof args[0] === 'number' ? fail() : write(...args));
      }
      if (stage === 'backup publish' || stage === 'replace') {
        const rename = fs.renameSync;
        vi.spyOn(fs, 'renameSync').mockImplementation((from, to) =>
          stage === 'backup publish' || to === file ? fail() : rename(from, to));
      }
      expect(store.saveDemoStore).toThrow(/Cannot save demo-store.json/);
      expect(fs.readFileSync(file, 'utf8')).toBe(original);
      expect(store.getDemoStore().settings.storeName).toBe(JSON.parse(original).settings.storeName);
      expect(fs.readdirSync(store.DATA_DIR, { recursive: true }).filter(f => /\.(tmp|lock)$/.test(f))).toEqual([]);
      if (stage === 'replace') {
        expect(fs.readFileSync(backups + '/' + fs.readdirSync(backups)[0], 'utf8')).toBe(original);
      }
    });
});
