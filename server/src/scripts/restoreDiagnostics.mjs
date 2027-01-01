// Only numeric references and closed-vocabulary labels may leave this module.
// Never persist raw SQL, stderr, object names, policy text or fixture values.
const kinds = /^(DEFAULT ACL|DEFAULT|ACL|FK CONSTRAINT|CONSTRAINT|TABLE DATA|TABLE ATTACH|TABLE|TRIGGER|ROW SECURITY|POLICY|INDEX ATTACH|INDEX|EXTENSION|SCHEMA|FUNCTION|TYPE|VIEW|COMMENT|PUBLICATION|SUBSCRIPTION|EVENT TRIGGER|SEQUENCE SET|SEQUENCE OWNED BY|SEQUENCE|MATERIALIZED VIEW|SECURITY LABEL|CAST|DOMAIN|PROCEDURE|RULE|STATISTICS|COLLATION|CHECK CONSTRAINT) (\S+)/;
const schemas=new Set(['public','auth','storage','extensions','vault','realtime','graphql','graphql_public',
  'pg_catalog','pgsodium','pgsodium_masks','supabase_migrations','supabase_functions','net','cron','-']);
export function catalog(toc){
  const map=new Map();
  for(const line of toc.split(/\r?\n/)){
    const match=/^(\d+); \d+ \d+ (.+)$/.exec(line);
    if(!match)continue;
    const [,id,entry]=match;
    const [,kind='other',scope='other']=kinds.exec(entry)||[];
    map.set(Number(id),{entry,kind,scope:schemas.has(scope)?scope:'other'});
  }
  return map;
}

function classify(message,meta) {
  const text=message+' '+meta.entry;
  if(/\b(pg_stat_statements|shared_preload_libraries|compute_query_id)\b/i.test(text))
    return ['local_configuration','pg_stat_statements'];
  if(meta.scope==='vault' || /\b(supabase_vault|pgsodium|pg_graphql|pg_net|pg_cron|vault\.)\b/i.test(text) ||
     /(?:schema|extension) "vault"/i.test(message))
    return ['managed_extension',/vault/i.test(text)?'vault':'managed dependency'];
  // An ACL for a function named e.g. apply_subscription is not a subscription restore.
  if(['PUBLICATION','SUBSCRIPTION'].includes(meta.kind) ||
     /\b(?:publication|subscription|replica identity|replication slot|wal_level)\b/i.test(message) && !meta.kind.includes('ACL'))
    return ['replication','replication object'];
  if(/role ".+?" does not exist|must be (?:a )?member of role|must be owner|must be able to SET ROLE|cannot change owner/i.test(message))
    return ['role_ownership',/does not exist/i.test(message)?'missing role':'ownership or membership'];
  if(meta.kind.includes('ACL') && /does not exist|undefined/i.test(message))
    return ['acl_permission','missing grant target'];
  if(/permission denied|insufficient privilege|must be superuser|no privileges|grant option|not allowed to|must have .* privilege/i.test(message) || meta.kind.includes('ACL'))
    return ['acl_permission',meta.kind.includes('ACL')?'grant or default privilege':'insufficient privilege'];
  if(/extension .*is not available|could not (load library|open extension)|unrecognized configuration|invalid locale|collation .*does not exist/i.test(message))
    return ['local_configuration','missing module or configuration'];
  const reason=/duplicate key|violates .*constraint/i.test(message)?'constraint violation':
    /already exists/i.test(message)?'duplicate definition':
    /does not exist|undefined/i.test(message)?'missing dependency':
    /COPY failed|invalid input/i.test(message)?'data load':'unresolved statement';
  if(meta.scope==='public' || /\bpublic\./.test(message)) return ['application',reason];
  return ['unresolved',reason];
}

// Keep only bounded labels. An unidentified warning is still a gate failure.
function warningReason(line){
  if(/no privileges were granted/i.test(line))return 'grant ineffective';
  if(/not all privileges were granted/i.test(line))return 'partial grant';
  if(/no privileges could be revoked|no privileges were revoked/i.test(line))return 'revocation ineffective';
  if(/not all privileges could be revoked|not all privileges were revoked/i.test(line))return 'partial revocation';
  if(/wal_level|replication slot|logical replication/i.test(line))return 'replication configuration';
  if(/must be owner|permission denied|must be superuser/i.test(line))return 'insufficient privilege';
  if(/does not exist|not available/i.test(line))return 'missing dependency';
  return 'review warning';
}

export function diagnostics(stderr,toc,status){
  const errors=[], totals={}, warnings=[];
  let id=null,reported=null;
  for(const line of stderr.split(/\r?\n/)){
    const hint=/^pg_restore: (?:from TOC entry|processing item) (\d+)\b/.exec(line);
    // pg_restore may print a TOC id only for an error, not the following commands.
    if(hint)id=Number(hint[1]);
    else if(/^pg_restore: (?!warning:|error:|fatal:)/i.test(line))id=null;
    const count=/^pg_restore: warning: errors ignored on restore: (\d+)/i.exec(line);
    if(count){reported=Number(count[1]);continue}
    if(/^(?:pg_restore:\s+)?WARNING:/i.test(line)){
      warnings.push({lastReportedToc:id,reason:warningReason(line)});
    }
    if(!/^pg_restore: (error|fatal):/i.test(line))continue;
    const meta=toc.get(id)??{kind:'other',scope:'other',entry:''};
    const [category,reason]=classify(line,meta);
    errors.push({number:errors.length+1,toc:id,kind:meta.kind,scope:meta.scope,category,reason});
    totals[category]=(totals[category]||0)+1;
  }
  const complete=(reported===null||reported===errors.length) && (status===0||errors.length>0);
  return {status,reported,complete,totals,warnings,errors,
    clean:complete && status===0 && errors.length===0 && warnings.length===0};
}

// Approved Supabase-managed platform error exceptions. An error is approved ONLY when
// every field matches a documented Supabase-managed platform object: the affected schema,
// object kind, and error signature. Application-level ACL, RLS, ownership, extension
// dependency, missing object, and permission failures always return false.
// Schemas managed by Supabase platform (not application data):
const SUPABASE_SCHEMAS=new Set(['extensions','vault','realtime','graphql','graphql_public','pg_catalog']);
// Extensions managed by Supabase platform (not available in isolated local PostgreSQL):
const SUPABASE_EXTENSIONS=new Set(['pg_stat_statements','supabase_vault','pg_net','pg_cron','pg_graphql','pgsodium','vector','http','wrappers']);
// Cluster-level Supabase platform object kinds not scoped to any application schema.
// Only 'insufficient privilege' errors are approved: these indicate the local recovery
// role lacks privileges to recreate Supabase platform infrastructure, not an application
// definition error. Any other reason (constraint violation, duplicate key, missing
// dependency, etc.) on a cluster-level object indicates an application problem.
const SUPABASE_CLUSTER_KINDS=new Set(['EVENT TRIGGER']);
export function isApprovedPlatformError(e){
  const {category,scope,kind,reason}=e;
  // Never allow application, unresolved, role_ownership, or replication errors through.
  if(['application','unresolved','role_ownership','replication'].includes(category))return false;
  // local_configuration: only pg_stat_statements, which this script provisions locally.
  if(category==='local_configuration')return reason==='pg_stat_statements';
  // managed_extension: only supabase_vault, a Supabase-managed extension unavailable locally.
  if(category==='managed_extension')return reason==='vault';
  // acl_permission: only DEFAULT ACLs (future-object defaults, don't affect restored data),
  // ACLs on Supabase-internal schemas, or cluster-level Supabase platform objects
  // (scope "-" means not scoped to any application schema). Cluster-level objects require
  // reason 'insufficient privilege' — any other error signature indicates an application
  // problem, not a Supabase platform artifact.
  if(category==='acl_permission'){
    if(kind==='DEFAULT ACL')return true;
    if(SUPABASE_SCHEMAS.has(scope))return true;
    if(scope==='-' && SUPABASE_CLUSTER_KINDS.has(kind) && reason==='insufficient privilege')return true;
    return false;
  }
  return false;
}
export function isApprovedUnsupportedExtension(name){
  return SUPABASE_EXTENSIONS.has(name);
}

// Compare public dump entries by name without exposing the original owners or identifiers.
export function publicInventory(toc){
  const result=[];
  for(const {entry,scope} of toc.values()){
    if(scope==='public')result.push(entry.replace(/ \S+$/,''));
  }
  return result.sort();
}

// Ignore dump timestamps, random psql guard tags, source owners and ordering.
// Preserve the SQL itself, including policy predicates and function bodies.
export function definitions(sql){
  const blocks=sql.replaceAll('\r\n','\n').split(/^--\n-- Name: /m).slice(1);
  return blocks.flatMap(block=>{
    const header=block.split('\n',1)[0];
    if(!header.includes('; Schema: public;') || header.includes('; Type: DEFAULT ACL;'))return [];
    const body=block.slice(header.length).split(/^--\n-- PostgreSQL database dump complete/m)[0]
      .replace(/^\\unrestrict \S+$/gm,'').replace(/^(ALTER TABLE ONLY [^\r\n]+ ALTER COLUMN [^\r\n]+ SET \(pg_attver=)\d+(\);)$/gm,'$1NORMALIZED$2').trim();
    return [header.replace(/; Owner: .*$/,'')+'\n'+body];
  }).sort();
}

// PostgreSQL COPY text uses backslash escapes. Compare the complete serialized rows,
// including nulls and duplicates, independent of heap order.
export function copySets(sql){
  const rows=new Map();
  const lines=sql.split(/\r?\n/);
  for(let i=0;i<lines.length;i++){
    if(!lines[i].startsWith('COPY '))continue;
    const header=lines[i],start=++i;
    while(i<lines.length&&lines[i]!=='\\.')i++;
    if(i===lines.length||rows.has(header))throw Error('Invalid COPY stream');
    rows.set(header,lines.slice(start,i).sort());
  }
  return rows;
}

// Report counts only. Exact COPY bytes after line splitting remain authoritative.
export function compareCopies(expected, actual){
  const source=new Map(expected);
  const result={sourceTables:source.size, restoredTables:actual.size, missingHeaders:0,
    extraHeaders:0, changedTables:0, missingRows:0, extraRows:0, nullDelta:0,
    duplicateDelta:0, serializationCandidates:0};
  const nulls=rows=>rows.reduce((n,row)=>n+row.split('\t').filter(v=>v==='\\N').length,0);
  const duplicates=rows=>rows.length-new Set(rows).size;
  for(const key of new Set([...source.keys(),...actual.keys()])){
    if(!source.has(key))result.extraHeaders++;
    if(!actual.has(key))result.missingHeaders++;
    const a=source.get(key)??[], b=actual.get(key)??[];
    const balance=new Map();
    for(const row of a)balance.set(row,(balance.get(row)||0)+1);
    for(const row of b)balance.set(row,(balance.get(row)||0)-1);
    let changed=false;
    for(const n of balance.values()){
      if(n)changed=true;
      if(n>0)result.missingRows+=n;
      else result.extraRows-=n;
    }
    if(changed){
      result.changedTables++;
      result.nullDelta+=Math.abs(nulls(a)-nulls(b));
      result.duplicateDelta+=Math.abs(duplicates(a)-duplicates(b));
      if(a.length===b.length && source.has(key) && actual.has(key))result.serializationCandidates++;
    }
  }
  result.identical=source.size>0 && !result.missingHeaders && !result.extraHeaders && !result.changedTables;
  return result;
}
