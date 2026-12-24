import { z } from 'zod';

const esquema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4100),
    MONGODB_URI: z
      .string({ error: 'falta la conexión a MongoDB' })
      .regex(/^mongodb(\+srv)?:\/\//, 'debe empezar con mongodb:// o mongodb+srv://'),
    /** "groq" lee con IA de verdad. "mentira" responde siempre lo mismo, sin gastar cuota. */
    LECTOR: z.enum(['groq', 'mentira'], { error: 'elige groq o mentira' }),
    GROQ_API_KEY: z.string().optional(),
    /** Cuántas boletas lee la IA al día, entre todos los visitantes */
    LECTURAS_POR_DIA: z.coerce.number().int().min(0).default(60),
  })
  .refine(({ LECTOR, GROQ_API_KEY }) => LECTOR !== 'groq' || GROQ_API_KEY, {
    path: ['GROQ_API_KEY'],
    error: 'falta la clave de Groq (o usa LECTOR=mentira)',
  });

export type Entorno = z.infer<typeof esquema>;

/** Revisa las variables de entorno al partir: si falta algo, la API no arranca y dice qué es. */
export function validarEntorno(variables: Record<string, unknown>): Entorno {
  const resultado = esquema.safeParse(variables);
  if (!resultado.success) {
    const problemas = resultado.error.issues.map((p) => `- ${p.path.join('.')}: ${p.message}`);
    throw new Error(`Revisa el archivo .env:\n${problemas.join('\n')}`);
  }
  return resultado.data;
}
