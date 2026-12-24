/** Un renglón de la boleta: texto a la izquierda y, si hay, un valor a la derecha. */
type Renglon = [izquierda: string, derecha?: string];

export interface Ejemplo {
  /** El mismo nombre que usa la API para buscar la lectura guardada */
  id: 'bencina' | 'factura' | 'almuerzo';
  nombre: string;
  /** Qué muestra este ejemplo */
  detalle: string;
  titulo: string[];
  renglones: (fecha: string) => Renglon[];
  /** Cuántos grados está girada la boleta, como en una foto sacada a mano */
  giro: number;
  mesa: string;
  /** En qué renglón cayó una gota de café */
  mancha?: number;
}

const RAYA: Renglon = [''];

/** Todo es inventado: los negocios, los RUT y los montos. */
export const EJEMPLOS: Ejemplo[] = [
  {
    id: 'bencina',
    nombre: 'Bencina',
    detalle: 'Pagada en efectivo',
    titulo: ['SERVICENTRO EL ROBLE', 'RUT 77.654.321-7', 'BOLETA ELECTRÓNICA N° 190233'],
    renglones: (fecha) => [
      ['Fecha', fecha],
      RAYA,
      ['Gasolina 95', '31,42 L'],
      RAYA,
      ['TOTAL', '$ 40.500'],
      ['Efectivo', '$ 50.000'],
      ['Vuelto', '$ 9.500'],
      ['IVA incluido', '$ 6.466'],
    ],
    giro: -4,
    mesa: '#6b4f3a',
  },
  {
    id: 'factura',
    nombre: 'Factura',
    detalle: 'Ya está en otro gasto',
    titulo: ['FERRETERÍA EL TORNILLO', 'RUT 77.777.777-7', 'FACTURA ELECTRÓNICA N° 1532'],
    renglones: (fecha) => [
      ['Fecha de emisión', fecha],
      ['Señores', 'Empresa de Ejemplo SpA'],
      ['RUT', '76.999.888-0'],
      RAYA,
      ['4 Pintura látex', '36.000'],
      ['2 Brocha ancha', '12.000'],
      RAYA,
      ['Neto', '$ 48.000'],
      ['IVA 19 %', '$ 9.120'],
      ['TOTAL', '$ 57.120'],
    ],
    giro: 3,
    mesa: '#3f4a52',
  },
  {
    id: 'almuerzo',
    nombre: 'Almuerzo',
    detalle: 'Con una mancha de café',
    titulo: ['COCINERÍA LA ESPIGA', 'RUT 78.111.222-4', 'BOLETA ELECTRÓNICA N° 4821'],
    renglones: (fecha) => [
      ['Fecha', fecha],
      RAYA,
      ['3 Menú del día', '26.700'],
      ['3 Jugo natural', '8.200'],
      RAYA,
      ['TOTAL', '$ 34.900'],
      ['Pago', 'Débito'],
    ],
    giro: -2,
    mesa: '#8a7560',
    mancha: 0,
  },
];

const ANCHO = 900;
const ALTO = 1100;
const PAPEL = 620;
const ALTO_RENGLON = 46;

/** Dibuja la boleta como si fuera una foto sobre una mesa. */
export function dibujar(ejemplo: Ejemplo, fecha: string): string {
  const { titulo, giro, mesa, mancha } = ejemplo;
  const renglones = ejemplo.renglones(fecha);
  const alto = 130 + (titulo.length + renglones.length) * ALTO_RENGLON;
  const x = (ANCHO - PAPEL) / 2;
  const y = (ALTO - alto) / 2;
  const alturaDe = (i: number) => y + 100 + (titulo.length + i) * ALTO_RENGLON;

  const texto = (contenido: string, px: number, py: number, extra: string) =>
    `<text x="${px}" y="${py}" ${extra}>${contenido}</text>`;
  const cabecera = titulo.map((linea, i) =>
    texto(linea, ANCHO / 2, y + 70 + i * ALTO_RENGLON, 'text-anchor="middle" font-weight="700"'),
  );
  const cuerpo = renglones.flatMap(([izquierda, derecha], i) => {
    if (!izquierda) {
      const recta = `M${x + 40} ${alturaDe(i) - 10}h${PAPEL - 80}`;
      return `<path d="${recta}" stroke="#33363b" stroke-width="2" stroke-dasharray="12 10" />`;
    }
    const peso = izquierda === 'TOTAL' ? 'font-weight="700"' : '';
    return [
      texto(izquierda, x + 40, alturaDe(i), peso),
      derecha ? texto(derecha, x + PAPEL - 40, alturaDe(i), `text-anchor="end" ${peso}`) : '',
    ];
  });
  const gota =
    mancha === undefined
      ? ''
      : `<g transform="translate(${x + PAPEL - 125} ${alturaDe(mancha) - 8})">
          <circle cx="-10" cy="12" r="92" fill="none" stroke="#6b4423" stroke-opacity=".35" stroke-width="9" />
          <path d="M-112 4C-108-34-52-40-8-36S96-44 108-8 78 38 22 36-116 46-112 4Z" fill="#4f2e16" />
          <circle cx="-128" cy="46" r="9" fill="#4f2e16" />
        </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}">
    <defs>
      <linearGradient id="luz" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#000" stop-opacity="0" />
        <stop offset="1" stop-color="#000" stop-opacity=".3" />
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="${mesa}" />
    <g transform="rotate(${giro} ${ANCHO / 2} ${ALTO / 2})" fill="#33363b" font-size="27"
      font-family="'Courier New', monospace">
      <rect x="${x + 12}" y="${y + 16}" width="${PAPEL}" height="${alto}" fill="#000" opacity=".35" />
      <rect x="${x}" y="${y}" width="${PAPEL}" height="${alto}" fill="#f7f4ea" />
      ${cabecera.join('')}${cuerpo.join('')}${gota}
    </g>
    <rect width="100%" height="100%" fill="url(#luz)" />
  </svg>`;
}

export const comoDireccion = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
