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
