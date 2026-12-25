import { Categoria, CATEGORIAS, Estado, ESTADOS } from '../gastos/gasto';
import { DiaPipe, enPesos, nombreDelMes } from '../gastos/formatos';

interface Grupo {
  nombre: string;
  total: number;
  cantidad: number;
}

/** Lo que se gastó en un mes. Las sumas vienen hechas de la API. */
export interface Reporte {
  mes: string;
  total: number;
  cantidad: number;
  aprobado: number;
  porRevisar: number;
  porCategoria: (Grupo & { nombre: Categoria })[];
  porPersona: Grupo[];
  /** Los últimos 6 meses, del más antiguo al actual */
  porMes: { nombre: string; total: number }[];
}

/** Cómo entendió la API una pregunta */
export interface Consulta {
  medida: 'total' | 'cantidad' | 'promedio' | 'mayor';
  categoria: Categoria | null;
  estado: Estado | null;
  persona: string | null;
  proveedor: string | null;
  desde: string | null;
  hasta: string | null;
  montoMinimo: number | null;
  montoMaximo: number | null;
  agrupar: 'categoria' | 'persona' | 'proveedor' | 'mes' | 'estado' | null;
}

export interface Respuesta {
  texto: string | null;
  consulta: Consulta | null;
  grupos: { nombre: string; valor: number }[];
  gasto: string | null;
  problema: string | null;
}

/** Dice en palabras qué se buscó, para que se note si la IA entendió otra cosa. */
export function describir(consulta: Consulta): string[] {
  const { categoria, estado, persona, proveedor, desde, hasta, montoMinimo, montoMaximo } =
    consulta;
  const dia = new DiaPipe().transform;
  const periodo =
    desde && hasta
      ? `${dia(desde)} al ${dia(hasta)}`
      : desde
        ? `Desde el ${dia(desde)}`
        : hasta
          ? `Hasta el ${dia(hasta)}`
          : 'Todas las fechas';
  return [
    periodo,
    estado ? ESTADOS[estado] : 'Enviados y aprobados',
    categoria && CATEGORIAS[categoria],
    persona && `Persona: ${persona}`,
    proveedor && `Proveedor: ${proveedor}`,
    montoMinimo !== null && `Desde ${enPesos(montoMinimo)}`,
    montoMaximo !== null && `Hasta ${enPesos(montoMaximo)}`,
  ].filter((parte) => typeof parte === 'string');
}

/** El nombre de un grupo como se muestra: "alimentacion" es "Alimentación". */
export function nombreDelGrupo(nombre: string, grupo: Consulta['agrupar']): string {
  if (grupo === 'categoria') return CATEGORIAS[nombre as Categoria];
  if (grupo === 'estado') return ESTADOS[nombre as Estado];
  return grupo === 'mes' ? nombreDelMes(nombre) : nombre;
}
