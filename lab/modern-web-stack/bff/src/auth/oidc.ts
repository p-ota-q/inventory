// IdP（OpenID Provider）とのやりとり。BFF は「機密クライアント」として、
// 認可コードフロー + PKCE でトークンを受け取り、更新し、ログアウトで取り消す。
import * as oidc from 'openid-client';
import type { Config } from '../config.ts';

export type TokenSet = {
  accessToken: string;
  accessTokenExpiresAt: number;
  refreshToken?: string | undefined;
  idToken?: string | undefined;
};

export type IdTokenClaims = { sub: string; name?: string; email?: string };

/** IdP とのやりとりの口。テストでは偽物に差し替える */
export interface OidcClient {
  authorizationUrl(params: { state: string; nonce: string; codeChallenge: string }): URL;
  exchangeCode(
    callbackUrl: URL,
    checks: { state: string; nonce: string; codeVerifier: string },
  ): Promise<{ tokens: TokenSet; claims: IdTokenClaims }>;
  refresh(refreshToken: string): Promise<TokenSet>;
  revoke(refreshToken: string): Promise<void>;
  endSessionUrl(idToken: string | undefined): URL;
}

function toTokenSet(
  r: oidc.TokenEndpointResponse & oidc.TokenEndpointResponseHelpers,
  previous?: TokenSet,
): TokenSet {
  return {
    accessToken: r.access_token,
    accessTokenExpiresAt: Date.now() + (r.expiresIn() ?? 300) * 1000,
    // リフレッシュトークンのローテーションをしない IdP では、前のものを使い続ける
    refreshToken: r.refresh_token ?? previous?.refreshToken,
    idToken: r.id_token ?? previous?.idToken,
  };
}

/** サーバーどうしで呼ぶ口（ブラウザを通さないもの） */
const BACKCHANNEL = [
  'token_endpoint',
  'revocation_endpoint',
  'introspection_endpoint',
  'userinfo_endpoint',
  'jwks_uri',
] as const;

/**
 * discovery を内部の URL で読んだときは、サーバーどうしで呼ぶ口も内部の URL にそろえる。
 * Keycloak は取り消し（revocation）の口をブラウザ向けの URL で返すので、そのままではコンテナから届かない。
 * クラウドでは内部と外部の URL が同じなので、何も変わらない。
 */
export function internalBackchannel(
  metadata: oidc.ServerMetadata,
  internalOrigin: string,
): oidc.ServerMetadata {
  const publicOrigin = new URL(metadata.issuer).origin;
  if (publicOrigin === internalOrigin) return metadata;
  const out: Record<string, unknown> = { ...metadata };
  for (const key of BACKCHANNEL) {
    const v = out[key];
    if (typeof v === 'string' && v.startsWith(publicOrigin)) {
      out[key] = internalOrigin + v.slice(publicOrigin.length);
    }
  }
  return out as oidc.ServerMetadata;
}

/**
 * discovery の文書を読み、iss が設定と同じかを確かめてから、クライアントの設定を作る。
 * 手元では「コンテナから見た IdP の URL」と「iss（ブラウザから見た URL）」が違うので、
 * discovery の取り先だけを OIDC_DISCOVERY_URL で変えられるようにしている。
 */
export async function createOidcClient(cfg: Config): Promise<OidcClient> {
  const discoveryUrl =
    cfg.OIDC_DISCOVERY_URL ??
    `${cfg.OIDC_ISSUER.replace(/\/$/, '')}/.well-known/openid-configuration`;
  const res = await fetch(discoveryUrl, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`discovery に失敗: ${res.status} ${discoveryUrl}`);
  const metadata = internalBackchannel(
    (await res.json()) as oidc.ServerMetadata,
    new URL(discoveryUrl).origin,
  );
  if (metadata.issuer !== cfg.OIDC_ISSUER) {
    throw new Error(`iss が違う: discovery=${metadata.issuer} 設定=${cfg.OIDC_ISSUER}`);
  }

  const config = new oidc.Configuration(
    metadata,
    cfg.OIDC_CLIENT_ID,
    undefined,
    oidc.ClientSecretBasic(cfg.OIDC_CLIENT_SECRET),
  );
  if (cfg.OIDC_ALLOW_HTTP) oidc.allowInsecureRequests(config);

  const redirectUri = new URL('/auth/callback', cfg.PUBLIC_ORIGIN).href;
  const postLogoutRedirectUri = new URL('/', cfg.PUBLIC_ORIGIN).href;

  return {
    authorizationUrl({ state, nonce, codeChallenge }) {
      return oidc.buildAuthorizationUrl(config, {
        redirect_uri: redirectUri,
        scope: cfg.OIDC_SCOPES,
        response_type: 'code',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        state,
        nonce,
      });
    },

    async exchangeCode(callbackUrl, checks) {
      const r = await oidc.authorizationCodeGrant(config, callbackUrl, {
        pkceCodeVerifier: checks.codeVerifier,
        expectedState: checks.state,
        expectedNonce: checks.nonce,
        idTokenExpected: true,
      });
      const c = r.claims();
      if (!c) throw new Error('ID トークンがありません');
      return {
        tokens: toTokenSet(r),
        claims: {
          sub: c.sub,
          name: typeof c.name === 'string' ? c.name : undefined,
          email: typeof c.email === 'string' ? c.email : undefined,
        },
      };
    },

    async refresh(refreshToken) {
      const r = await oidc.refreshTokenGrant(config, refreshToken);
      return toTokenSet(r, { accessToken: '', accessTokenExpiresAt: 0, refreshToken });
    },

    async revoke(refreshToken) {
      await oidc.tokenRevocation(config, refreshToken, { token_type_hint: 'refresh_token' });
    },

    endSessionUrl(idToken) {
      const params: Record<string, string> = {
        post_logout_redirect_uri: postLogoutRedirectUri,
        client_id: cfg.OIDC_CLIENT_ID,
      };
      if (idToken) params.id_token_hint = idToken;
      return oidc.buildEndSessionUrl(config, params);
    },
  };
}

export const pkce = {
  verifier: () => oidc.randomPKCECodeVerifier(),
  challenge: (verifier: string) => oidc.calculatePKCECodeChallenge(verifier),
  state: () => oidc.randomState(),
  nonce: () => oidc.randomNonce(),
};
