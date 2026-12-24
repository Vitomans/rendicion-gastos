import { diaEnChile } from '../gastos/fechas';
import { Lector } from './lector';

/** Responde siempre lo mismo, sin mirar la foto. Sirve para programar y probar sin gastar cuota. */
export class LectorDeMentira extends Lector {
  async leer(): Promise<unknown> {
    // Una lectura de verdad tarda parecido
    await new Promise((listo) => setTimeout(listo, 1200));
    return {
      tipo: 'boleta',
      proveedor: 'Almacén de Mentira',
      rut: '11.111.111-1',
      numero: '1001',
      fecha: diaEnChile(new Date()),
      total: 11_900,
      efectivo: null,
      vuelto: null,
      iva: 1_900,
      categoria: 'otros',
    };
  }
}
