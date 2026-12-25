import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SesionService } from '../sesion/sesion.service';
import { Avisos } from './avisos';
import { AvisosService } from './avisos.service';

const aviso = (id: string, leido: boolean, ejemplo: boolean) => ({
  id,
  tipo: 'semana',
  titulo: `Resumen ${id}`,
  texto: 'Todo en orden.',
  ejemplo,
  leido,
  creadoEn: '2026-12-21T12:00:00Z',
  gastos: [],
});

describe('Avisos', () => {
  it('cuenta los que faltan por leer y, al abrirlos, los marca', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const servidor = TestBed.inject(HttpTestingController);
    const servicio = TestBed.inject(AvisosService);
    const entrada = TestBed.inject(SesionService).entrar('jefe');
    servidor
      .expectOne('/api/sesion')
      .flush({ usuario: { id: 'andres', nombre: 'A', rol: 'jefe' } });
    await entrada;
    TestBed.tick();
    servidor.expectOne('/api/avisos').flush([aviso('1', false, false), aviso('2', true, true)]);
    await vi.waitFor(() => expect(servicio.sinLeer()).toBe(1));

    const pantalla = TestBed.createComponent(Avisos);
    pantalla.detectChanges();
    servidor.expectOne('/api/avisos').flush([aviso('1', false, false), aviso('2', true, true)]);
    await pantalla.whenStable();
    servidor.expectOne('/api/avisos/leidos').flush(null);
    expect(servicio.sinLeer()).toBe(0);

    const [nuevo, ejemplo] = pantalla.nativeElement.querySelectorAll('.avisos > li');
    expect(nuevo.querySelector('.titulo').textContent).toContain('Nuevo');
    expect(ejemplo.querySelector('.titulo').textContent).toMatch(/Resumen 2\s*Ejemplo/);
  });
});
