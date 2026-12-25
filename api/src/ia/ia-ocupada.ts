/** Se llegó al límite de uso de la IA. No es una falla: más tarde vuelve a funcionar. */
export class IAOcupada extends Error {}

/** Groq responde 429 cuando se pasa el límite. Los demás errores quedan igual. */
export function comoErrorDeIA(error: unknown): unknown {
  const esLimite = error instanceof Error && 'status' in error && error.status === 429;
  return esLimite ? new IAOcupada(error.message) : error;
}
