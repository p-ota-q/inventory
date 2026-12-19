import type { ServerMetadata } from 'openid-client';
import { describe, expect, it } from 'vitest';
import { internalBackchannel } from './oidc.ts';

const issuer = 'http://localhost:8180/realms/taskboard';
const meta = {
  issuer,
  authorization_endpoint: `${issuer}/protocol/openid-connect/auth`,
  end_session_endpoint: `${issuer}/protocol/openid-connect/logout`,
  token_endpoint: 'http://keycloak:8080/realms/taskboard/protocol/openid-connect/token',
  revocation_endpoint: `${issuer}/protocol/openid-connect/revoke`,
} satisfies ServerMetadata;

describe('internalBackchannel', () => {
  it('サーバーどうしの口だけを内部の URL にする（ブラウザ向けの口と iss は変えない）', () => {
    const out = internalBackchannel(meta, 'http://keycloak:8080');
    expect(out.revocation_endpoint).toBe(
      'http://keycloak:8080/realms/taskboard/protocol/openid-connect/revoke',
    );
    expect(out.token_endpoint).toBe(meta.token_endpoint);
    expect(out.authorization_endpoint).toBe(meta.authorization_endpoint);
    expect(out.end_session_endpoint).toBe(meta.end_session_endpoint);
    expect(out.issuer).toBe(issuer);
  });

  it('内部と外部が同じ URL（クラウド）なら何もしない', () => {
    expect(internalBackchannel(meta, 'http://localhost:8180')).toBe(meta);
  });
});
