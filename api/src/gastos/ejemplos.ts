import { PERSONAS, type Persona } from '../sesion/usuario';
import type { DatosGasto } from './datos-gasto';
import { restarDias } from './fechas';
import type { Estado, Movimiento } from './gasto.schema';

const CAMILA = PERSONAS.trabajador;
const DIEGO: Persona = { id: 'diego', nombre: 'Diego Fuentes' };
const VALENTINA: Persona = { id: 'valentina', nombre: 'Valentina Mora' };

export interface Ejemplo {
  autor: Persona;
  estado: Estado;
  /** Cuántos días antes de hoy fue el gasto */
  hace: number;
  /** Solo en los rechazados */
  motivo?: string;
  datos: Omit<DatosGasto, 'fecha'>;
}

const boleta = (
  proveedor: string,
  categoria: DatosGasto['categoria'],
  total: number,
  numero: string | null = null,
): Ejemplo['datos'] => ({
  tipo: 'boleta',
  proveedor,
  categoria,
  total,
  numero,
  rut: null,
  iva: null,
});

/** El total de una factura es el neto más el 19 % de IVA. */
const factura = (
  proveedor: string,
  categoria: DatosGasto['categoria'],
  neto: number,
  numero: string,
  rut: string,
): Ejemplo['datos'] => {
  const iva = Math.round(neto * 0.19);
  return { tipo: 'factura', proveedor, categoria, total: neto + iva, iva, numero, rut };
};

/** Todo es inventado: las personas, los negocios y los RUT. */
export const EJEMPLOS: Ejemplo[] = [
  {
    autor: CAMILA,
    estado: 'borrador',
    hace: 0,
    datos: boleta('Taxi Cordillera', 'transporte', 8_900),
  },
  {
    autor: CAMILA,
    estado: 'borrador',
    hace: 1,
    datos: boleta('Café La Esquina', 'alimentacion', 6_450, '20418'),
  },
  {
    autor: CAMILA,
    estado: 'enviado',
    hace: 3,
    datos: factura('Ferretería El Tornillo', 'materiales', 48_000, '1532', '77777777-7'),
  },
  {
    autor: CAMILA,
    estado: 'aprobado',
    hace: 9,
    datos: factura('Hostal Puerto Claro', 'alojamiento', 62_000, '874', '88888888-8'),
  },
  {
    autor: CAMILA,
    estado: 'rechazado',
    hace: 12,
    motivo: 'Supera el límite de alimentación. Indica quiénes participaron.',
    datos: boleta('Restaurante Don Anselmo', 'alimentacion', 74_300, '9921'),
  },
  {
    autor: DIEGO,
    estado: 'enviado',
    hace: 2,
    datos: boleta('Servicentro Ruta Sur', 'combustible', 35_000, '55120'),
  },
  {
    autor: DIEGO,
    estado: 'enviado',
    hace: 5,
    datos: boleta('Estacionamiento Plaza Norte', 'transporte', 5_600, '3307'),
  },
  {
    autor: DIEGO,
    estado: 'aprobado',
    hace: 14,
    datos: factura('Pinturas Arcoíris', 'materiales', 91_500, '2280', '66666666-6'),
  },
  {
    autor: VALENTINA,
    estado: 'enviado',
    hace: 4,
    datos: factura('Imprenta Papel Vivo', 'otros', 27_800, '640', '55555555-5'),
  },
  {
    autor: VALENTINA,
    estado: 'aprobado',
    hace: 7,
    datos: boleta('Buses del Valle', 'transporte', 14_200, '118734'),
  },
  // Dos con avisos, para que el jefe tenga algo que revisar: una boleta repetida y una sobre el límite
  {
    autor: DIEGO,
    estado: 'enviado',
    hace: 5,
    datos: boleta('Estacionamiento Plaza Norte', 'transporte', 5_600, '3307'),
  },
  {
    autor: VALENTINA,
    estado: 'enviado',
    hace: 1,
    datos: boleta('Parrilla El Quincho', 'alimentacion', 68_900, '4471'),
  },
  // De los meses anteriores, para que los reportes tengan qué comparar
  ...(
    [
      [CAMILA, 38, boleta('Radiotaxi Los Aromos', 'transporte', 12_400, '7012')],
      [CAMILA, 67, factura('Hostal Puerto Claro', 'alojamiento', 58_000, '801', '88888888-8')],
      [CAMILA, 96, boleta('Buses del Valle', 'transporte', 18_600, '102377')],
      [CAMILA, 129, factura('Librería Hoja Nueva', 'materiales', 34_000, '255', '44444444-4')],
      [DIEGO, 42, boleta('Servicentro Ruta Sur', 'combustible', 48_000, '51804')],
      [DIEGO, 71, factura('Pinturas Arcoíris', 'materiales', 78_000, '2107', '66666666-6')],
      [DIEGO, 103, boleta('Servicentro Ruta Sur', 'combustible', 41_500, '47390')],
      [DIEGO, 135, boleta('Estacionamiento Plaza Norte', 'transporte', 7_200, '1986')],
      [VALENTINA, 46, boleta('Café La Esquina', 'alimentacion', 21_700, '18846')],
      [VALENTINA, 78, factura('Imprenta Papel Vivo', 'otros', 36_500, '571', '55555555-5')],
      [VALENTINA, 110, boleta('Buses del Valle', 'transporte', 16_900, '97215')],
      [VALENTINA, 142, factura('Hotel Bahía Azul', 'alojamiento', 71_000, '409', '33333333-3')],
    ] as const
  ).map(([autor, hace, datos]): Ejemplo => ({ autor, estado: 'aprobado', hace, datos })),
];

/** Los pasos que llevaron un ejemplo a su estado: se creó y envió ese día, y se revisó al siguiente. */
export function historialDe(
  { autor, estado, motivo }: Ejemplo,
  fecha: string,
  ahora: Date,
): Movimiento[] {
  // Nunca en el futuro: el gasto de hoy pudo crearse antes del mediodía
  const alMediodia = (dia: string) =>
    new Date(Math.min(Date.parse(`${dia}T15:00:00Z`), ahora.getTime()));
  const paso = (accion: Movimiento['accion'], quien: string, dia: string): Movimiento => ({
    accion,
    quien,
    cuando: alMediodia(dia),
    motivo: accion === 'rechazado' ? (motivo ?? null) : null,
  });

  const historial = [paso('creado', autor.nombre, fecha)];
  if (estado !== 'borrador') historial.push(paso('enviado', autor.nombre, fecha));
  if (estado === 'aprobado' || estado === 'rechazado') {
    historial.push(paso(estado, PERSONAS.jefe.nombre, restarDias(fecha, -1)));
  }
  return historial;
}
