import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { sesionVencida } from './sesion/sesion-vencida.interceptor';
import { SesionService } from './sesion/sesion.service';

const CAMILA = { id: 'camila', nombre: 'Camila Soto', rol: 'trabajador' };
const ANDRES = { id: 'andres', nombre: 'Andrés Rojas', rol: 'jefe' };

describe('Rutas y sesión', () => {
  let servidor: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([sesionVencida])),
        provideHttpClientTesting(),
        provideRouter(routes, withComponentInputBinding()),
      ],
    });
    servidor = TestBed.inject(HttpTestingController);
  });

  /** Abre una dirección con la sesión que diga la API, y dice dónde quedó. */
  async function abrir(direccion: string, usuario: typeof CAMILA | null) {
    const pantalla = await RouterTestingHarness.create();
    const llegada = pantalla.navigateByUrl(direccion);
    await vi.waitFor(() => servidor.expectOne('/api/sesion').flush({ usuario }));
    await llegada;
    return pantalla;
  }
  const lugar = () => TestBed.inject(Router).url;

  it('sin sesión, los gastos llevan a la entrada', async () => {
    await abrir('/gastos', null);
    expect(lugar()).toBe('/');
  });

  it('con sesión, la entrada lleva a los gastos', async () => {
    await abrir('/', CAMILA);
    expect(lugar()).toBe('/gastos');
  });

  it('el jefe no llega al formulario', async () => {
    await abrir('/gastos/nuevo', ANDRES);
    expect(lugar()).toBe('/gastos');
  });

  it('la lista pide los gastos con los filtros de la dirección', async () => {
    const pantalla = await abrir('/gastos?estado=enviado&categoria=otros', CAMILA);
    pantalla.detectChanges();
    servidor.expectOne('/api/gastos?estado=enviado&categoria=otros');
  });

  it('si la sesión venció, vuelve a la entrada y lo explica', async () => {
    const pantalla = await abrir('/gastos', CAMILA);
    pantalla.detectChanges();
    servidor
      .expectOne('/api/gastos')
      .flush({ message: 'x' }, { status: 401, statusText: 'Unauthorized' });
    await vi.waitFor(() => expect(lugar()).toBe('/'));
    expect(TestBed.inject(SesionService).usuario()).toBeNull();
    pantalla.detectChanges();
    expect(pantalla.routeNativeElement?.textContent).toContain('Tu sesión terminó');
  });
});
