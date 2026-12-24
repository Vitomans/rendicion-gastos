export const ROLES = ['trabajador', 'jefe'] as const;
export type Rol = (typeof ROLES)[number];

export interface Persona {
  id: string;
  nombre: string;
}

/** Quién está usando la página, y en qué espacio. Cada visitante de la demo tiene el suyo. */
export interface Usuario extends Persona {
  rol: Rol;
  espacio: string;
  /** Cuándo se borra el espacio, con todos sus gastos */
  venceEn: Date;
}

/** Con qué persona inventada entra cada rol. */
export const PERSONAS: Record<Rol, Persona> = {
  trabajador: { id: 'camila', nombre: 'Camila Soto' },
  jefe: { id: 'andres', nombre: 'Andrés Rojas' },
};
