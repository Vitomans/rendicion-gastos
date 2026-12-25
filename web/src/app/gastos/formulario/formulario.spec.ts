import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Lectura } from '../gasto';
import { Formulario } from './formulario';

const LECTURA: Lectura = {
  foto: 'abc',
  leyendo: false,
  datos: {
    tipo: 'boleta',
    proveedor: 'Café',
    rut: null,
    numero: null,
    fecha: null,
    total: 5000,
    iva: null,
    categoria: 'otros',
  },
  dudas: { fecha: 'Falta la fecha.', total: 'Revisa el total.' },
  problema: null,
};

describe('Formulario con una lectura', () => {
  async function mostrar(lectura: Lectura) {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const pantalla = TestBed.createComponent(Formulario);
    pantalla.componentRef.setInput('lectura', lectura);
    await pantalla.whenStable();
    const html = pantalla.nativeElement as HTMLElement;
    const campo = (id: string) => html.querySelector<HTMLInputElement>(`#${id}`)!;
    const mensaje = (id: string) => html.querySelector(`#${id}-error`)!.textContent.trim();
    return { pantalla, html, campo, mensaje };
  }

  it('llena los campos y marca lo que hay que revisar', async () => {
    const { campo, mensaje } = await mostrar(LECTURA);
    expect(campo('proveedor').value).toBe('Café');
    expect(campo('fecha').value).toBe('');
    expect(mensaje('total')).toBe('Revisa el total.');
    expect(mensaje('fecha')).toBe('Falta la fecha.');
  });

  it('la marca desaparece al corregir el campo', async () => {
    const { pantalla, campo, mensaje } = await mostrar(LECTURA);
    campo('total').value = '6000';
    campo('total').dispatchEvent(new Event('input'));
    await pantalla.whenStable();
    expect(mensaje('total')).toBe('');
  });

  it('si no se pudo leer, dice por qué y deja los campos vacíos', async () => {
    const problema = 'La IA está ocupada.';
    const { html, campo } = await mostrar({
      foto: 'abc',
      leyendo: false,
      datos: null,
      dudas: {},
      problema,
    });
    expect(html.querySelector('.aviso')!.textContent).toContain(problema);
    expect(campo('proveedor').value).toBe('');
  });
});
