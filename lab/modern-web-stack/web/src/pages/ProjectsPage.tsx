import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createProjectSchema, fieldErrors } from '@taskboard/shared';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError, api, call } from '../api.ts';

const ROLE_LABEL = { owner: 'オーナー', editor: '編集者', viewer: '閲覧者' } as const;

export function ProjectsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const projects = useQuery({ queryKey: ['projects'], queryFn: () => call(api.projects.$get()) });
  const [error, setError] = useState<string>();

  const create = useMutation({
    mutationFn: (name: string) => call(api.projects.$post({ json: { name } })),
    onSuccess: async ({ id }) => {
      await qc.invalidateQueries({ queryKey: ['projects'] });
      navigate(`/projects/${id}`);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : '作れませんでした'),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    // BFF と同じスキーマで、送る前に確かめる
    const r = createProjectSchema.safeParse({ name: new FormData(form).get('name') });
    if (!r.success) return setError(fieldErrors(r.error).name);
    setError(undefined);
    create.mutate(r.data.name, { onSuccess: () => form.reset() });
  }

  return (
    <section>
      <h1>プロジェクト</h1>
      <form className="inline-form" onSubmit={onSubmit}>
        <input name="name" placeholder="新しいプロジェクトの名前" aria-label="プロジェクト名" />
        <button type="submit" className="primary" disabled={create.isPending}>
          作る
        </button>
      </form>
      {error && <p className="error">{error}</p>}

      {projects.isPending && <p className="muted">読み込み中…</p>}
      {projects.data && projects.data.projects.length === 0 && (
        <p className="muted">
          まだプロジェクトがありません。上で作るか、オーナーに招いてもらってください。
        </p>
      )}
      <ul className="project-list">
        {projects.data?.projects.map((p) => (
          <li key={p.id}>
            <Link to={`/projects/${p.id}`}>{p.name}</Link>
            <span className="badge">{p.myRole ? ROLE_LABEL[p.myRole] : '管理者として閲覧'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
