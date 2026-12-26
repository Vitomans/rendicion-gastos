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
    /** "local": la API guarda y lee las fotos sola. "aws": usa S3, una fila en SQS y una Lambda. */
    FILA: z.enum(['local', 'aws'], { error: 'elige local o aws' }).default('local'),
    // El resto, solo para FILA=aws. No se llama AWS_REGION porque ese nombre lo ocupan Vercel y Lambda.
    REGION_AWS: z.string().optional(),
    BUCKET_FOTOS: z.string().optional(),
    URL_FILA: z.string().optional(),
    /** Las claves de AWS. La Lambda no las lleva: usa los permisos de su rol. */
    CLAVE_AWS_ID: z.string().optional(),
    CLAVE_AWS: z.string().optional(),
    /** Cuántas boletas lee la IA al día, entre todos los visitantes */
    LECTURAS_POR_DIA: z.coerce.number().int().min(0).default(60),
    /** Cuántas preguntas entiende la IA al día, entre todos los visitantes */
    PREGUNTAS_POR_DIA: z.coerce.number().int().min(0).default(60),
    /** Cuántas veces puede empezar de cero un visitante en 24 horas */
    ENTRADAS_POR_VISITANTE: z.coerce.number().int().min(1).default(5),
    /** Vercel la pone sola en lo que publica */
    VERCEL: z.string().optional(),
  })
  .refine(({ IA, GROQ_API_KEY }) => IA !== 'groq' || GROQ_API_KEY, {
    path: ['GROQ_API_KEY'],
    error: 'falta la clave de Groq (o usa IA=mentira)',
  })
  .refine((e) => e.FILA !== 'aws' || (e.REGION_AWS && e.BUCKET_FOTOS && e.URL_FILA), {
    path: ['FILA'],
    error: 'para usar aws faltan REGION_AWS, BUCKET_FOTOS o URL_FILA (o usa FILA=local)',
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
