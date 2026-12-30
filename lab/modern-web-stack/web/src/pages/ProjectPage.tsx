import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProjectPage as Page, TaskView } from '@taskboard/bff/api';
import {
  addMemberSchema,
  createTaskSchema,
  fieldErrors,
  type ProjectRole,
  type TaskStatus,
} from '@taskboard/shared';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError, api, call } from '../api.ts';

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'これから' },
  { status: 'doing', label: '進行中' },
  { status: 'done', label: '完了' },
];
const ROLE_LABEL: Record<ProjectRole, string> = {
  owner: 'オーナー',
  editor: '編集者',
  viewer: '閲覧者',
};

const project = api.projects[':projectId'];

function message(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return '通信に失敗しました';
}

export function ProjectPage() {
  const { projectId = '' } = useParams();
  const qc = useQueryClient();
  const key = ['project', projectId];
  const page = useQuery({
    queryKey: key,
    queryFn: () => call(project.$get({ param: { projectId } })),
  });
  const [notice, setNotice] = useState<string>();

  // 書き換えたら、画面のデータを読み直す。失敗したら理由を出す（409 なら、ほかの人の変更を読み込む）
  const after = {
    onSuccess: () => {
      setNotice(undefined);
      return qc.invalidateQueries({ queryKey: key });
    },
    onError: (err: unknown) => {
      setNotice(message(err));
      if (err instanceof ApiError && err.status === 409)
        void qc.invalidateQueries({ queryKey: key });
    },
  };

  const updateTask = useMutation({
    mutationFn: (t: TaskView) =>
      call(
        project.tasks[':taskId'].$put({
          param: { projectId, taskId: t.id },
          json: {
            title: t.title,
            description: t.description,
            status: t.status,
            assigneeId: t.assignee?.id ?? null,
            dueDate: t.dueDate,
            version: t.version,
          },
        }),
      ),
    ...after,
  });
  const deleteTask = useMutation({
    mutationFn: (taskId: string) =>
      call(project.tasks[':taskId'].$delete({ param: { projectId, taskId } })),
    ...after,
  });

  if (page.isPending) return <p className="muted">読み込み中…</p>;
  if (page.isError) {
    return (
      <p className="error">
        {message(page.error)} <Link to="/">一覧へ戻る</Link>
      </p>
    );
  }
  const p = page.data;

  return (
    <section>
      <div className="page-head">
        <Link to="/" className="muted">
          ← 一覧
        </Link>
        <h1>{p.project.name}</h1>
        <span className="badge">
          {p.project.myRole ? ROLE_LABEL[p.project.myRole] : '管理者として閲覧'}
        </span>
        <span className="spacer" />
        {p.can.deleteProject && <DeleteProject projectId={projectId} />}
      </div>
      {notice && (
        <p className="error" role="alert">
          {notice}
        </p>
      )}

      <div className="board-layout">
        <div>
          {p.can.createTask && <NewTask projectId={projectId} members={p.members} onDone={after} />}
          <div className="board">
            {COLUMNS.map((col, i) => (
              <div key={col.status} className="column" data-status={col.status}>
                <h2>
                  {col.label} <span className="muted">{p.columns[col.status].length}</span>
                </h2>
                {p.columns[col.status].map((t) => (
                  <article key={t.id} className="card" aria-label={t.title}>
                    <h3>{t.title}</h3>
                    {t.description && <p className="muted small">{t.description}</p>}
                    <p className="small">
                      担当: {t.assignee?.name ?? 'なし'}
                      {t.dueDate && <span className="muted">　期限: {t.dueDate}</span>}
                    </p>
                    {p.can.updateTask && (
                      <div className="card-actions">
                        {i > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateTask.mutate({
                                ...t,
                                status: COLUMNS[i - 1]?.status ?? t.status,
                              })
                            }
                          >
                            ← 戻す
                          </button>
                        )}
                        {i < COLUMNS.length - 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateTask.mutate({
                                ...t,
                                status: COLUMNS[i + 1]?.status ?? t.status,
                              })
                            }
                          >
                            進める →
                          </button>
                        )}
                        <select
                          aria-label="担当者"
                          value={t.assignee?.id ?? ''}
                          onChange={(e) => {
                            const m = p.members.find((x) => x.userId === e.target.value);
                            updateTask.mutate({
                              ...t,
                              assignee: m ? { id: m.userId, name: m.displayName } : null,
                            });
                          }}
                        >
                          <option value="">担当なし</option>
                          {p.members.map((m) => (
                            <option key={m.userId} value={m.userId}>
                              {m.displayName}
                            </option>
                          ))}
                        </select>
                        {p.can.deleteTask && (
                          <button
                            type="button"
                            className="danger"
                            onClick={() => deleteTask.mutate(t.id)}
                          >
                            消す
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ))}
          </div>
        </div>
        <Members projectId={projectId} page={p} onDone={after} />
      </div>
    </section>
  );
}

type After = { onSuccess: () => Promise<void>; onError: (err: unknown) => void };

function NewTask({
  projectId,
  members,
  onDone,
}: {
  projectId: string;
  members: Page['members'];
  onDone: After;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const create = useMutation({
    mutationFn: (json: Parameters<typeof project.tasks.$post>[0]['json']) =>
      call(project.tasks.$post({ param: { projectId }, json })),
    ...onDone,
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const r = createTaskSchema.safeParse({
      title: data.get('title'),
      assigneeId: data.get('assigneeId') || null,
      dueDate: data.get('dueDate') || null,
    });
    if (!r.success) return setErrors(fieldErrors(r.error));
    setErrors({});
    create.mutate(r.data, { onSuccess: () => form.reset() });
  }

  return (
    <form className="inline-form" onSubmit={onSubmit}>
      <input name="title" placeholder="新しいタスク" aria-label="タスクのタイトル" />
      <select name="assigneeId" aria-label="新しいタスクの担当者" defaultValue="">
        <option value="">担当なし</option>
        {members.map((m) => (
          <option key={m.userId} value={m.userId}>
            {m.displayName}
          </option>
        ))}
      </select>
      <input name="dueDate" type="date" aria-label="期限" />
      <button type="submit" className="primary" disabled={create.isPending}>
        足す
      </button>
      {Object.values(errors).map((m) => (
        <span key={m} className="error small">
          {m}
        </span>
      ))}
    </form>
  );
}

function Members({ projectId, page, onDone }: { projectId: string; page: Page; onDone: After }) {
  const [error, setError] = useState<string>();
  const add = useMutation({
    mutationFn: (json: { email: string; role: ProjectRole }) =>
      call(project.members.$post({ param: { projectId }, json })),
    ...onDone,
  });
  const remove = useMutation({
    mutationFn: (userId: string) =>
      call(project.members[':userId'].$delete({ param: { projectId, userId } })),
    ...onDone,
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const r = addMemberSchema.safeParse({ email: data.get('email'), role: data.get('role') });
    if (!r.success) return setError(Object.values(fieldErrors(r.error))[0]);
    setError(undefined);
    add.mutate(r.data, { onSuccess: () => form.reset() });
  }

  return (
    <aside className="members">
      <h2>メンバー</h2>
      <ul>
        {page.members.map((m) => (
          <li key={m.userId}>
            <span>{m.displayName}</span>
            <span className="badge">{ROLE_LABEL[m.role]}</span>
            {page.can.manageMembers && (
              <button type="button" className="link danger" onClick={() => remove.mutate(m.userId)}>
                外す
              </button>
            )}
          </li>
        ))}
      </ul>
      {page.can.manageMembers && (
        <form className="stack" onSubmit={onSubmit}>
          <input
            name="email"
            type="email"
            placeholder="bob@example.com"
            aria-label="招く人のメールアドレス"
          />
          <select name="role" defaultValue="editor" aria-label="役割">
            <option value="editor">編集者</option>
            <option value="viewer">閲覧者</option>
            <option value="owner">オーナー</option>
          </select>
          <button type="submit">招く</button>
          {error && <p className="error small">{error}</p>}
          <p className="muted small">一度ログインしたことのある人だけ招けます。</p>
        </form>
      )}
    </aside>
  );
}

function DeleteProject({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: () => call(project.$delete({ param: { projectId } })),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['projects'] });
      navigate('/');
    },
  });
  return (
    <button
      type="button"
      className="danger"
      onClick={() => {
        if (window.confirm('プロジェクトとタスクをすべて消します。よろしいですか？')) del.mutate();
      }}
    >
      プロジェクトを消す
    </button>
  );
}
