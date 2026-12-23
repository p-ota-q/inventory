# @appservice-auth/axios

> - **結論**: トークンの取得・付与・更新をライブラリに隠し、使う側は普通の Axios と同じように呼べる。
> - **読むとき**: 検証用ライブラリの使い方と、3 つの保存方式の設定を知りたいとき。
> - **判断ガイド**: [認証・ログイン](../../../../guides/auth.md)

Azure AppService Easy Auth 用のアクセストークン管理とAxiosインスタンス作成ライブラリ

## 特徴

- ✅ **トークン管理の完全な隠蔽**: ライブラリ利用者はトークンの扱い方を意識不要
- ✅ **自動の再取得**: トークンの有効期限を監視し、期限切れ前に `/.auth/me` から自動で再取得（`/.auth/refresh` は呼ばない）
- ✅ **複数の実装方式**: SessionStorage、Ref状態管理、毎回取得の3方式をサポート
- ✅ **型安全**: TypeScript で完全に型付け
- ✅ **セキュリティ対策**: トークンマスク処理、エラー時の自動クリア

## インストール

```bash
npm install @appservice-auth/axios
```

## 使い方

### 基本的な使い方

```typescript
import { createAuthAxios } from '@appservice-auth/axios';

// Axiosインスタンスを作成
const axios = createAuthAxios({
  strategy: 'session-storage', // 'session-storage' | 'ref-state' | 'fetch-everytime'
  authMeEndpoint: '/.auth/me',
  autoRefreshToken: true,
  tokenRefreshMargin: 5 * 60 * 1000, // 5分前にリフレッシュ
});

// 通常のAxiosと同じように使用（トークンは自動で付与される）
const response = await axios.get('/api/users');
```

### API ごとにトークン付与を制御

```typescript
const axios = createAuthAxios({
  strategy: 'session-storage',
  // 内部APIのみトークンを付与
  shouldAttachToken: (config) => {
    return config.url?.startsWith('/api/internal/') ?? false;
  },
});

// 内部API: トークンが自動付与される
await axios.get('/api/internal/users');

// 外部API: トークンは付与されない
await axios.get('/api/external/public-data');
```

## 実装方式の比較

- **`session-storage`**
  - セキュリティ: 🟡 中
  - パフォーマンス: 🟢 高
  - ページリロード後: ✅ 保持
  - 推奨用途: 本番環境（CSP設定必須）
- **`ref-state`**
  - セキュリティ: 🟡 中
  - パフォーマンス: 🟢 高
  - ページリロード後: ❌ 再取得
  - 推奨用途: 開発・検証環境
- **`fetch-everytime`**
  - セキュリティ: 🟢 高
  - パフォーマンス: 🔴 低
  - 推奨用途: セキュリティ最優先

## セキュリティのベストプラクティス

### 1. CSP の設定

（Content Security Policy）

```xml
<!-- web.config -->
<system.webServer>
  <httpProtocol>
    <customHeaders>
      <add name="Content-Security-Policy" 
           value="default-src 'self'; script-src 'self'; object-src 'none';" />
    </customHeaders>
  </httpProtocol>
</system.webServer>
```

### 2. トークンマスク処理（ライブラリ内で自動実施）

```typescript
// ライブラリ内でトークンをマスクしてログ出力
console.debug(`Token: ${maskToken(token)}`); // Token: eyJhbGciOi...
```

### 3. エラー時の自動トークンクリア

```typescript
// 401エラー時、ライブラリが自動でトークンをクリアして再取得を試行
// 再取得に失敗した場合は /.auth/login/aad にリダイレクト
```

## 制約

- 期限の前に `/.auth/me` を呼び直しますが、`/.auth/refresh` は呼びません。
  `/.auth/me` はトークンストアの中身を返すだけなので、トークンストアが更新されていなければ、同じトークンが返ります
- トークンを更新するには、アプリ側で `/.auth/refresh` を呼びます（[公式の手順](https://learn.microsoft.com/ja-jp/azure/app-service/configure-authentication-oauth-tokens#refresh-auth-tokens)）

## ライセンス

MIT
