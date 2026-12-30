// バックエンドの「資源の形」を、画面の「表示の形」に変える。BFF の大事な役割の 1 つ。
// 画面は、ここで作った形をそのまま描くだけにする（担当者の名前を引く・列に分けるなどを画面でしない）。
import type { ProjectRole, TaskStatus } from '@taskboard/shared';
import type { BackendMember, BackendProject, BackendTask, Permission } from '../backend/client.ts';

export type TaskView = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  assignee: { id: string; name: string } | null;
  dueDate: string | null;
  version: number;
};

export type MemberView = {
  userId: string;
  displayName: string;
  email: string | null;
  role: ProjectRole;
};

export type ProjectPage = {
  project: { id: string; name: string; myRole: ProjectRole | null };
  /** 画面のボタンの出し分け。最終の判断はバックエンドがする */
  can: {
    deleteProject: boolean;
    manageMembers: boolean;
    createTask: boolean;
    updateTask: boolean;
    deleteTask: boolean;
  };
  members: MemberView[];
  columns: Record<TaskStatus, TaskView[]>;
};

export function toProjectPage(
  project: BackendProject,
  members: BackendMember[],
  tasks: BackendTask[],
): ProjectPage {
  const has = (p: Permission) => project.permissions.includes(p);
  const names = new Map(members.map((m) => [m.userId, m.displayName]));
  const columns: ProjectPage['columns'] = { todo: [], doing: [], done: [] };
  for (const t of tasks) {
    columns[t.status].push({
      id: t.id,
      title: t.title,
      description: t.description,
      status: t.status,
      assignee: t.assigneeId
        ? { id: t.assigneeId, name: names.get(t.assigneeId) ?? '（外れた人）' }
        : null,
      dueDate: t.dueDate ?? null,
      version: t.version,
    });
  }
  return {
    project: { id: project.id, name: project.name, myRole: project.myRole ?? null },
    can: {
      deleteProject: has('project:delete'),
      manageMembers: has('member:manage'),
      createTask: has('task:create'),
      updateTask: has('task:update'),
      deleteTask: has('task:delete'),
    },
    members: members.map((m) => ({
      userId: m.userId,
      displayName: m.displayName,
      email: m.email ?? null,
      role: m.role,
    })),
    columns,
  };
}
