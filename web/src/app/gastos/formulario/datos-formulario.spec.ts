import { Gasto } from '../gasto';
import { aDatos, aFormulario, formularioVacio } from './datos-formulario';

const gasto: Gasto = {
  id: '1',
  tipo: 'factura',
  proveedor: 'Imprenta Papel Vivo',
  rut: '55555555-5',
  numero: '640',
  fecha: '2026-12-20',
  total: 33082,
  iva: 0,
  categoria: 'otros',
  estado: 'borrador',
  autor: { id: 'camila', nombre: 'Camila Soto' },
  historial: [],
  avisos: [],
  repetidoDe: null,
  permisos: { editar: true, borrar: true, enviar: true, revisar: false },
};

describe('datos del formulario', () => {
  it('manda null en los campos opcionales vacíos', () => {
    const campos = { ...formularioVacio(), proveedor: 'Café', total: '5.900' };
    expect(aDatos(campos)).toMatchObject({ total: 5900, rut: null, numero: null, iva: null });
  });

  it('al abrir y guardar un gasto sin cambios, los datos quedan iguales', () => {
    const datos = aDatos(aFormulario(gasto));
    // La API quita los puntos del RUT al guardar
    expect({ ...datos, rut: datos.rut?.replaceAll('.', '') }).toEqual({
      tipo: gasto.tipo,
      proveedor: gasto.proveedor,
      rut: gasto.rut,
      numero: gasto.numero,
      fecha: gasto.fecha,
      total: gasto.total,
      iva: 0,
      categoria: gasto.categoria,
    });
  });
});
