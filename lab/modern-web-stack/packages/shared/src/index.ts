// フロントと BFF で共有する入力のルール（zod）。
// フロントはフォームの検証に、BFF はリクエストの検証に、同じスキーマを使う。
// 最終の検証はバックエンド（Go のドメイン）がする。ここは「早く・わかりやすく」断るためのもの。
import { z } from 'zod';

export const PROJECT_NAME_MAX = 100;
export const TASK_TITLE_MAX = 200;
export const TASK_DESCRIPTION_MAX = 2000;

export const projectRoleSchema = z.enum(['owner', 'editor', 'viewer']);
export type ProjectRole = z.infer<typeof projectRoleSchema>;

export const taskStatusSchema = z.enum(['todo', 'doing', 'done']);
export type TaskStatus = z.infer<typeof taskStatusSchema>;

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'プロジェクト名を入れてください')
    .max(PROJECT_NAME_MAX, `プロジェクト名は ${PROJECT_NAME_MAX} 文字までです`),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

const taskFields = {
  title: z
    .string()
    .trim()
    .min(1, 'タイトルを入れてください')
    .max(TASK_TITLE_MAX, `タイトルは ${TASK_TITLE_MAX} 文字までです`),
  description: z
    .string()
    .max(TASK_DESCRIPTION_MAX, `説明は ${TASK_DESCRIPTION_MAX} 文字までです`)
    .default(''),
  assigneeId: z.uuid('担当者が正しくありません').nullable().default(null),
  dueDate: z.iso.date('期限は YYYY-MM-DD で入れてください').nullable().default(null),
};

export const createTaskSchema = z.object(taskFields);
export type CreateTaskInput = z.input<typeof createTaskSchema>;

export const updateTaskSchema = z.object({
  ...taskFields,
  status: taskStatusSchema,
  version: z.number().int().positive(),
});
export type UpdateTaskInput = z.input<typeof updateTaskSchema>;

export const addMemberSchema = z.object({
  email: z.email('メールアドレスが正しくありません').max(254),
  role: projectRoleSchema,
});
export type AddMemberInput = z.infer<typeof addMemberSchema>;

/** zod のエラーを、項目ごとの最初のメッセージにする（フォームに出す用）。 */
export function fieldErrors(error: {
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>;
}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join('.') || '_';
    out[key] ??= issue.message;
  }
  return out;
}
