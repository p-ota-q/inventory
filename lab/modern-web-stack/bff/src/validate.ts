// zod の検証に失敗したときの返し方を、画面向けのエラーの形にそろえる。
import { zValidator } from '@hono/zod-validator';
import { fieldErrors } from '@taskboard/shared';
import type { ValidationTargets } from 'hono';
import type { z } from 'zod';
import { apiError } from './context.ts';

export function validate<T extends z.ZodType, Target extends keyof ValidationTargets>(
  target: Target,
  schema: T,
) {
  return zValidator(target, schema, (result, c) => {
    if (!result.success) {
      return c.json(
        apiError('validation_failed', '入力を確かめてください', fieldErrors(result.error)),
        400,
      );
    }
  });
}
