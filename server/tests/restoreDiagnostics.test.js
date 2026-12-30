import {expect,it} from 'vitest';
import {compareCopies} from '../src/scripts/restoreDiagnostics.mjs';
import {catalog,copySets,diagnostics,publicInventory,definitions} from '../src/scripts/restoreDiagnostics.mjs';
const toc=catalog([
  '18; 1 1 EXTENSION - supabase_vault ',
  '20; 1 2 EXTENSION - pg_stat_statements ',
  '21; 1 3 TABLE public cannot_disclose original_owner',
  '22; 1 4 ACL storage TABLE hidden original_owner',
  '23; 1 5 PUBLICATION - hidden original_owner',
  '24; 1 6 FUNCTION auth hidden() original_owner',
  '25; 1 7 TRIGGER public hidden tr original_owner',
].join('\n'));
const cases=[
  [18,'extension "supabase_vault" is not available','managed_extension'],
  [20,'permission denied to create extension "pg_stat_statements"','local_configuration'],
  [21,'role "do_not_disclose" does not exist','role_ownership'],
  [22,'permission denied for table hidden','acl_permission'],
  [23,'publication failed','replication'],
  [21,'duplicate key violates unique constraint','application'],
  [24,'unexpected failure','unresolved'],
];
it.each(cases)('classifies archive entry %s (%s)',(id,message,kind)=>{
  const r=diagnostics('pg_restore: from TOC entry '+id+'; hidden\npg_restore: error: could not execute query: ERROR: '+message,toc,1);
  expect(r.clean).toBe(false);
  expect(r.errors[0]).toMatchObject({toc:id,category:kind});
});
it('retains all occurrences and never serializes stderr, SQL, names or values',()=>{
  const log=Array.from({length:50},()=> 'pg_restore: from TOC entry 21; cannot_disclose\npg_restore: error: ERROR: role "do_not_disclose" does not exist\nDETAIL: fixture-sensitive\nCommand was: sensitive_statement').join('\n');
  const r=diagnostics(log+'\npg_restore: warning: errors ignored on restore: 50',toc,1);
  expect(r.complete).toBe(true);
  expect(r.errors).toHaveLength(50);
  expect(r.errors.at(-1).number).toBe(50);
  expect(JSON.stringify(r)).not.toMatch(/disclose|sensitive|original_owner/);
});
it('fails closed on missing diagnostics, count drift and warnings',()=>{
  expect(diagnostics('',toc,1).complete).toBe(false);
  expect(diagnostics('pg_restore: warning: errors ignored on restore: 50',toc,1).complete).toBe(false);
  expect(diagnostics('pg_restore: warning: sample',toc,0).clean).toBe(false);
});
it('compares multisets including duplicates, nulls and escaped newlines',()=>{
  const copy=rows=>copySets('COPY public.t (x) FROM stdin;\n'+rows+'\n\\.\n');
  expect(copy('a\nb\nb')).toEqual(copy('b\nb\na'));
  expect(copy('a\nb')).not.toEqual(copy('a\nb\nb'));
  expect(copy('\\N')).not.toEqual(copy('\\\\N'));
  expect(()=>copySets('COPY public.t (x) FROM stdin;\na')).toThrow();
  expect(publicInventory(toc)).toHaveLength(2);
});


it('normalizes pg_attver metadata without hiding schema changes', () => {
  const schema = (version, type = 'integer') =>
    `--\n-- Name: demo; Type: TABLE; Schema: public; Owner: fixture\n--\n\n` +
    `CREATE TABLE public.demo (id ${type} NOT NULL);\n` +
    `ALTER TABLE ONLY public.demo ALTER COLUMN id SET (pg_attver=${version});\n`;

  expect(definitions(schema(42159336)))
    .toEqual(definitions(schema(44823632)));

  expect(definitions(schema(42159336, 'integer')))
    .not.toEqual(definitions(schema(44823632, 'bigint')));
});
it('preserves multiplicity, null markers and serialization without disclosing data',()=>{
  const a=new Map([['private',['\\N','secret','secret']]]);
  expect(compareCopies(a,a).identical).toBe(true);
  const report=compareCopies(a,new Map([['private',['','secret','other']]]));
  expect(report).toMatchObject({identical:false,missingRows:2,extraRows:2,nullDelta:1,duplicateDelta:1});
  expect(JSON.stringify(report)).not.toMatch(/secret|private|other/);
});
it('rejects even empty COPY header substitutions and empty inventories',()=>{
  expect(compareCopies([],new Map()).identical).toBe(false);
  expect(compareCopies([['a',[]]],new Map([['b',[]]]))).toMatchObject({identical:false,missingHeaders:1,extraHeaders:1});
});

it('rejects even a one-microsecond change in an otherwise matching UTC COPY',()=>{
  const at=stamp=>copySets('COPY public.sample (id, instant) FROM stdin;\n1\t2026-12-30 18:29:59.'+stamp+'+00\n\\.\n');
  expect(compareCopies(at('123456'),at('123457'))).toMatchObject({identical:false,missingRows:1,extraRows:1});
});
it('does not classify a Realtime function ACL by a substring of its name',()=>{
  const items=catalog('123; 1 1 ACL realtime FUNCTION apply_subscription() owner');
  const r=diagnostics('pg_restore: from TOC entry 123; private\npg_restore: error: function apply_subscription does not exist',items,1);
  expect(r.errors[0]).toMatchObject({scope:'realtime',kind:'ACL',category:'acl_permission',reason:'missing grant target'});
  expect(r.clean).toBe(false);
});
it('keeps all warnings blocking, drops stale TOC hints and redacts warning text',()=>{
  const log=['pg_restore: from TOC entry 22; hidden','WARNING: no privileges were granted for "sensitive"',
    'pg_restore: creating ACL "private"','WARNING: not all privileges were granted for "hidden"',
    'pg_restore: warning: unrecognized sensitive detail'].join('\n');
  const r=diagnostics(log,toc,0);
  expect(r.warnings).toEqual([{lastReportedToc:22,reason:'grant ineffective'},
    {lastReportedToc:null,reason:'partial grant'},{lastReportedToc:null,reason:'review warning'}]);
  expect(r.clean).toBe(false);
  expect(JSON.stringify(r)).not.toMatch(/sensitive|private|hidden/);
});
