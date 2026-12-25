import { z } from 'zod';

const esquema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4100),
    MONGODB_URI: z
      .string({ error: 'falta la conexión a MongoDB' })
      .regex(/^mongodb(\+srv)?:\/\//, 'debe empezar con mongodb:// o mongodb+srv://'),
    /** "groq" usa IA de verdad. "mentira" responde siempre lo mismo, sin gastar cuota. */
    IA: z.enum(['groq', 'mentira'], { error: 'elige groq o mentira' }),
    GROQ_API_KEY: z.string().optional(),
    /** La clave con que entra n8n. Vacía, las automatizaciones quedan cerradas. */
    CLAVE_N8N: z
      .string()
      .refine((clave) => !clave || clave.length >= 32, 'usa una clave de 32 letras o más')
      .optional(),
    /** Cuántas boletas lee la IA al día, entre todos los visitantes */
    LECTURAS_POR_DIA: z.coerce.number().int().min(0).default(60),
    /** Cuántas preguntas entiende la IA al día, entre todos los visitantes */
    PREGUNTAS_POR_DIA: z.coerce.number().int().min(0).default(60),
  })
  .refine(({ IA, GROQ_API_KEY }) => IA !== 'groq' || GROQ_API_KEY, {
    path: ['GROQ_API_KEY'],
    error: 'falta la clave de Groq (o usa IA=mentira)',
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
