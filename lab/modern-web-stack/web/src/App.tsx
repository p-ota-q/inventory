import { useQuery } from '@tanstack/react-query';
import { Link, Route, Routes, useSearchParams } from 'react-router';
import { api, call, loginUrl, logout } from './api.ts';
import { ProjectPage } from './pages/ProjectPage.tsx';
import { ProjectsPage } from './pages/ProjectsPage.tsx';

const LOGIN_ERRORS: Record<string, string> = {
  expired: 'ログインに時間がかかりすぎました。もう一度お試しください。',
  denied: 'ログインが取り消されました。',
  failed: 'ログインに失敗しました。',
};

export function App() {
  const session = useQuery({ queryKey: ['session'], queryFn: () => call(api.session.$get()) });
  const [params] = useSearchParams();
  const loginError = LOGIN_ERRORS[params.get('login_error') ?? ''];

  if (session.isPending) return <p className="center muted">読み込み中…</p>;
  if (session.isError)
    return <p className="center error">BFF に届きません。少ししてから読み込み直してください。</p>;

  if (!session.data.authenticated) {
    return (
      <main className="login">
        <h1>Taskboard</h1>
        <p className="muted">チームのタスクを、プロジェクトごとに分けて管理します。</p>
        {loginError && <p className="error">{loginError}</p>}
        {/* ログインはページの移動で行う（BFF → IdP → BFF の順にリダイレクトする） */}
        <a className="button primary" href={loginUrl()}>
          ログイン
        </a>
        <p className="muted small">試せるユーザー: alice / bob / carol（パスワードは password）</p>
      </main>
    );
  }

  const user = session.data.user;
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          Taskboard
        </Link>
        <span className="spacer" />
        <span className="muted">
          {user.displayName}
          {user.isAdmin && <span className="badge">管理者</span>}
        </span>
        <button type="button" onClick={() => void logout()}>
          ログアウト
        </button>
      </header>
      <main className="content">
        <Routes>
          <Route path="/" element={<ProjectsPage />} />
          <Route path="/projects/:projectId" element={<ProjectPage />} />
          <Route path="*" element={<p>ページがありません。</p>} />
        </Routes>
      </main>
    </>
  );
}
