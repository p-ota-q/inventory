import { describe, expect, it } from 'vitest';
import { addMemberSchema, createTaskSchema, fieldErrors, updateTaskSchema } from './index.ts';

describe('createTaskSchema', () => {
  it('前後の空白を落とし、空の項目を既定値にする', () => {
    const r = createTaskSchema.parse({ title: '  牛乳を買う ' });
    expect(r).toEqual({ title: '牛乳を買う', description: '', assigneeId: null, dueDate: null });
  });

  it('空白だけのタイトルと、長すぎるタイトルを断る', () => {
    expect(createTaskSchema.safeParse({ title: '   ' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 'a'.repeat(201) }).success).toBe(false);
  });

  it('期限は YYYY-MM-DD だけ', () => {
    const r = createTaskSchema.safeParse({ title: 'x', dueDate: '2026/12/24' });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error).dueDate).toContain('YYYY-MM-DD');
  });
});

describe('updateTaskSchema', () => {
  it('version と status が要る', () => {
    expect(updateTaskSchema.safeParse({ title: 'x' }).success).toBe(false);
    expect(updateTaskSchema.safeParse({ title: 'x', status: 'doing', version: 1 }).success).toBe(
      true,
    );
  });
});

describe('addMemberSchema', () => {
  it('役割は 3 つのどれか', () => {
    expect(addMemberSchema.safeParse({ email: 'a@example.com', role: 'admin' }).success).toBe(
      false,
    );
  });
});
