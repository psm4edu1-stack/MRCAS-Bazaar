import {describe,it,assert} from 'vitest';
import {isApprovedPlatformError,isApprovedUnsupportedExtension} from '../src/scripts/restoreDiagnostics.mjs';

describe('recovery gate: isApprovedPlatformError', () => {
  // --- Approved Supabase-managed platform errors ---

  it('approves local_configuration for pg_stat_statements only', () => {
    assert.equal(isApprovedPlatformError({category:'local_configuration',scope:'-',kind:'EXTENSION',reason:'pg_stat_statements'}),true);
  });

  it('rejects local_configuration for non-pg_stat_statements reasons', () => {
    assert.equal(isApprovedPlatformError({category:'local_configuration',scope:'-',kind:'CONFIGURATION',reason:'shared_preload_libraries'}),false);
    assert.equal(isApprovedPlatformError({category:'local_configuration',scope:'-',kind:'CONFIGURATION',reason:'invalid locale'}),false);
    assert.equal(isApprovedPlatformError({category:'local_configuration',scope:'public',kind:'CONFIGURATION',reason:'pg_stat_statements'}),true);
  });

  it('approves managed_extension for vault only', () => {
    assert.equal(isApprovedPlatformError({category:'managed_extension',scope:'-',kind:'EXTENSION',reason:'vault'}),true);
  });

  it('rejects managed_extension for non-vault reasons', () => {
    assert.equal(isApprovedPlatformError({category:'managed_extension',scope:'-',kind:'EXTENSION',reason:'pgsodium'}),false);
    assert.equal(isApprovedPlatformError({category:'managed_extension',scope:'-',kind:'EXTENSION',reason:'pg_net'}),false);
  });

  it('approves acl_permission DEFAULT ACL on any scope', () => {
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'public',kind:'DEFAULT ACL',reason:'grant or default privilege'}),true);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'auth',kind:'DEFAULT ACL',reason:'grant or default privilege'}),true);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'storage',kind:'DEFAULT ACL',reason:'grant or default privilege'}),true);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'extensions',kind:'DEFAULT ACL',reason:'grant or default privilege'}),true);
  });

  it('approves acl_permission on Supabase-internal schemas', () => {
    for(const scope of ['extensions','vault','realtime','graphql','graphql_public','pg_catalog']){
      assert.equal(isApprovedPlatformError({category:'acl_permission',scope,kind:'ACL',reason:'grant or default privilege'}),true,`approved ${scope}`);
    }
  });

  // --- Rejected: application-level errors must block recovery ---

  it('rejects application category errors on public schema objects', () => {
    assert.equal(isApprovedPlatformError({category:'application',scope:'public',kind:'TABLE DATA',reason:'constraint violation'}),false);
    assert.equal(isApprovedPlatformError({category:'application',scope:'public',kind:'CONSTRAINT',reason:'duplicate key'}),false);
    assert.equal(isApprovedPlatformError({category:'application',scope:'public',kind:'POLICY',reason:'missing dependency'}),false);
    assert.equal(isApprovedPlatformError({category:'application',scope:'public',kind:'ROW SECURITY',reason:'unresolved statement'}),false);
  });

  it('rejects application category errors on auth and storage schemas', () => {
    assert.equal(isApprovedPlatformError({category:'application',scope:'auth',kind:'TABLE DATA',reason:'data load'}),false);
    assert.equal(isApprovedPlatformError({category:'application',scope:'storage',kind:'TABLE',reason:'missing dependency'}),false);
  });

  it('rejects unresolved category errors', () => {
    assert.equal(isApprovedPlatformError({category:'unresolved',scope:'public',kind:'TABLE',reason:'missing dependency'}),false);
    assert.equal(isApprovedPlatformError({category:'unresolved',scope:'auth',kind:'FUNCTION',reason:'missing dependency'}),false);
  });

  it('rejects role_ownership category errors', () => {
    assert.equal(isApprovedPlatformError({category:'role_ownership',scope:'public',kind:'TABLE',reason:'missing role'}),false);
    assert.equal(isApprovedPlatformError({category:'role_ownership',scope:'public',kind:'TABLE',reason:'ownership or membership'}),false);
  });

  it('rejects replication category errors', () => {
    assert.equal(isApprovedPlatformError({category:'replication',scope:'-',kind:'PUBLICATION',reason:'replication object'}),false);
    assert.equal(isApprovedPlatformError({category:'replication',scope:'-',kind:'SUBSCRIPTION',reason:'replication object'}),false);
  });

  it('rejects acl_permission on public schema object-affecting kinds', () => {
    // Non-DEFAULT ACLs on public schema are application permission failures
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'public',kind:'TABLE',reason:'grant or default privilege'}),false);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'public',kind:'CONSTRAINT',reason:'grant or default privilege'}),false);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'public',kind:'INDEX',reason:'grant or default privilege'}),false);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'public',kind:'TRIGGER',reason:'grant or default privilege'}),false);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'public',kind:'SEQUENCE',reason:'grant or default privilege'}),false);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'public',kind:'FUNCTION',reason:'grant or default privilege'}),false);
  });

  it('rejects acl_permission on auth schema object-affecting kinds', () => {
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'auth',kind:'TABLE',reason:'grant or default privilege'}),false);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'auth',kind:'TABLE DATA',reason:'grant or default privilege'}),false);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'auth',kind:'FUNCTION',reason:'grant or default privilege'}),false);
  });

  it('rejects acl_permission on storage schema object-affecting kinds', () => {
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'storage',kind:'TABLE',reason:'grant or default privilege'}),false);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'storage',kind:'TABLE DATA',reason:'grant or default privilege'}),false);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'storage',kind:'BUCKET',reason:'grant or default privilege'}),false);
  });

  it('rejects unknown categories', () => {
    assert.equal(isApprovedPlatformError({category:'unknown',scope:'public',kind:'TABLE',reason:'data load'}),false);
    assert.equal(isApprovedPlatformError({category:'',scope:'public',kind:'TABLE',reason:'data load'}),false);
  });
});

describe('recovery gate: isApprovedUnsupportedExtension', () => {
  it('approves Supabase-managed extensions', () => {
    for(const name of ['pg_stat_statements','supabase_vault','pg_net','pg_cron','pg_graphql','pgsodium','vector','http','wrappers']){
      assert.equal(isApprovedUnsupportedExtension(name),true,`approved ${name}`);
    }
  });

  it('rejects non-Supabase extensions', () => {
    assert.equal(isApprovedUnsupportedExtension('postgis'),false);
    assert.equal(isApprovedUnsupportedExtension('pg_trgm'),false);
    assert.equal(isApprovedUnsupportedExtension('uuid-ossp'),false);
    assert.equal(isApprovedUnsupportedExtension(''),false);
  });
});

describe('recovery gate: real archive error fixtures', () => {
  // Sanitized fixtures from recovery-diagnostics-1798798760002.json (real archive recovery).
  // These are Supabase-managed platform errors, not application failures.
  const realPlatformErrors=[
    {category:'managed_extension',scope:'-',kind:'EXTENSION',reason:'vault'},
    {category:'managed_extension',scope:'-',kind:'COMMENT',reason:'vault'},
    {category:'acl_permission',scope:'realtime',kind:'FUNCTION',reason:'insufficient privilege'},
    {category:'managed_extension',scope:'vault',kind:'TABLE DATA',reason:'vault'},
    {category:'acl_permission',scope:'extensions',kind:'ACL',reason:'grant or default privilege'},
    {category:'acl_permission',scope:'pg_catalog',kind:'ACL',reason:'grant or default privilege'},
    {category:'acl_permission',scope:'realtime',kind:'ACL',reason:'missing grant target'},
    {category:'managed_extension',scope:'vault',kind:'ACL',reason:'vault'},
    {category:'acl_permission',scope:'auth',kind:'DEFAULT ACL',reason:'grant or default privilege'},
    {category:'acl_permission',scope:'extensions',kind:'DEFAULT ACL',reason:'grant or default privilege'},
    {category:'acl_permission',scope:'graphql',kind:'DEFAULT ACL',reason:'grant or default privilege'},
    {category:'acl_permission',scope:'graphql_public',kind:'DEFAULT ACL',reason:'grant or default privilege'},
    {category:'acl_permission',scope:'public',kind:'DEFAULT ACL',reason:'grant or default privilege'},
    {category:'acl_permission',scope:'realtime',kind:'DEFAULT ACL',reason:'grant or default privilege'},
    {category:'acl_permission',scope:'storage',kind:'DEFAULT ACL',reason:'grant or default privilege'},
    {category:'acl_permission',scope:'-',kind:'EVENT TRIGGER',reason:'insufficient privilege'},
  ];

  it('approves every real archive platform error from latest diagnostic receipt', () => {
    for(const e of realPlatformErrors){
      assert.equal(isApprovedPlatformError(e),true,
        `Should approve real platform error: ${JSON.stringify(e)}`);
    }
  });

  it('approves supabase_vault as unsupported managed extension', () => {
    assert.equal(isApprovedUnsupportedExtension('supabase_vault'),true);
  });

  // --- Genuine application errors that must still block ---

  it('rejects application-level EVENT TRIGGER on public schema', () => {
    assert.equal(isApprovedPlatformError({category:'application',scope:'public',kind:'EVENT TRIGGER',reason:'constraint violation'}),false);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'public',kind:'EVENT TRIGGER',reason:'grant or default privilege'}),false);
  });

  it('rejects acl_permission on public schema non-DEFAULT ACL object kinds', () => {
    for(const kind of ['TABLE','CONSTRAINT','INDEX','TRIGGER','SEQUENCE','FUNCTION','VIEW','MATERIALIZED VIEW']){
      assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'public',kind,reason:'grant or default privilege'}),false,`rejected ${kind}`);
    }
  });

  it('rejects acl_permission on auth schema non-DEFAULT ACL object kinds', () => {
    for(const kind of ['TABLE','TABLE DATA','FUNCTION','SEQUENCE']){
      assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'auth',kind,reason:'grant or default privilege'}),false,`rejected auth ${kind}`);
    }
  });

  it('rejects acl_permission on storage schema non-DEFAULT ACL object kinds', () => {
    for(const kind of ['TABLE','TABLE DATA','BUCKET']){
      assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'storage',kind,reason:'grant or default privilege'}),false,`rejected storage ${kind}`);
    }
  });

  it('rejects cluster-level unknown kind on scope dash', () => {
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'-',kind:'TABLE',reason:'insufficient privilege'}),false);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'-',kind:'FUNCTION',reason:'insufficient privilege'}),false);
  });

  // --- Event trigger scope "-" hardening: never blanket-allow ---
  // Only 'insufficient privilege' on cluster-level EVENT TRIGGER is approved.
  // Any other reason or category on scope '-' EVENT TRIGGER indicates an application problem.

  it('rejects scope dash EVENT TRIGGER with application category', () => {
    assert.equal(isApprovedPlatformError({category:'application',scope:'-',kind:'EVENT TRIGGER',reason:'insufficient privilege'}),false);
    assert.equal(isApprovedPlatformError({category:'application',scope:'-',kind:'EVENT TRIGGER',reason:'constraint violation'}),false);
    assert.equal(isApprovedPlatformError({category:'application',scope:'-',kind:'EVENT TRIGGER',reason:'missing dependency'}),false);
  });

  it('rejects scope dash EVENT TRIGGER with non-insufficient-privilege reasons', () => {
    for(const reason of ['constraint violation','duplicate key','missing dependency','unresolved statement','data load']){
      assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'-',kind:'EVENT TRIGGER',reason}),false,`rejected reason: ${reason}`);
    }
  });

  it('approves scope dash EVENT TRIGGER only with insufficient privilege reason', () => {
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'-',kind:'EVENT TRIGGER',reason:'insufficient privilege'}),true);
    assert.equal(isApprovedPlatformError({category:'acl_permission',scope:'-',kind:'EVENT TRIGGER',reason:'missing grant target'}),false);
  });

  it('rejects unknown category even with Supabase scope', () => {
    assert.equal(isApprovedPlatformError({category:'unknown',scope:'vault',kind:'EXTENSION',reason:'vault'}),false);
  });
});

