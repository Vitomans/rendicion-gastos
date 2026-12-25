import { unzipSync } from 'fflate';
import { readSheet, type SheetData } from 'read-excel-file/universal';

/** Un archivo que no se puede usar. El mensaje es para quien lo subió. */
export class PlanillaInvalida extends Error {}

const DESCOMPRIMIDA_MAXIMA = 5 * 1024 * 1024;

/** Entrega las celdas de la primera hoja. */
export async function abrirPlanilla(archivo: Buffer): Promise<SheetData> {
  try {
    revisarTamano(archivo);
    return await readSheet(archivo);
  } catch (error) {
    if (error instanceof PlanillaInvalida) throw error;
    throw new PlanillaInvalida('No se pudo abrir. Sube una planilla de Excel (.xlsx).');
  }
}

/**
 * Un .xlsx es un ZIP con archivos XML. Uno de 250 KB puede inflarse a 250 MB, o tener una celda en la
 * última fila de Excel: abrirlo dejaría la API pegada o sin memoria. Por eso se mira antes de leerlo.
 */
function revisarTamano(archivo: Buffer): void {
  const muyGrande = new PlanillaInvalida('La planilla es demasiado grande.');
  let peso = 0;
  const partes = unzipSync(archivo, {
    filter: ({ name, originalSize }) => {
      peso += originalSize;
      if (peso > DESCOMPRIMIDA_MAXIMA) throw muyGrande;
      return name.endsWith('.xml');
    },
  });
  for (const parte of Object.values(partes)) {
    // r="B12" es una celda y r="12" una fila: se aceptan hasta la columna ZZ y la fila 9999
    for (const [, lugar] of new TextDecoder().decode(parte).matchAll(/\sr\s*=\s*["']([^"']*)/g)) {
      if (!/^[A-Z]{0,2}\d{1,4}$/.test(lugar)) throw muyGrande;
    }
  }
}
