import { z } from 'zod';

const id = z.number().int().positive();

export const employeeSchema = z.object({
  empNumber: id,
  firstName: z.string(),
  middleName: z.string(),
  lastName: z.string(),
  employeeId: z.string().nullable(),
});
export const userSchema = z.object({ id, userName: z.string() });
export const userRoleSchema = userSchema.extend({ userRole: z.object({ name: z.string() }) });
export const candidateSchema = z.object({
  id,
  firstName: z.string(),
  lastName: z.string(),
  vacancy: z.object({ id }).nullable(),
});
/** Un tipo de accion pendiente del panel, ej. permisos por aprobar. */
export const actionSummarySchema = z.object({ pendingActionCount: z.number() });

/** Las respuestas correctas llevan el resultado en `data`. */
export const dataOf = <T extends z.ZodType>(schema: T) => z.object({ data: schema });
export const listOf = <T extends z.ZodType>(schema: T) => dataOf(z.array(schema));

export const errorSchema = z.object({ error: z.object({ message: z.string() }) });
export const invalidParamsSchema = z.object({
  error: z.object({ data: z.object({ invalidParamKeys: z.array(z.string()) }) }),
});

export type Employee = z.infer<typeof employeeSchema>;
export type User = z.infer<typeof userSchema>;
export type Candidate = z.infer<typeof candidateSchema>;
