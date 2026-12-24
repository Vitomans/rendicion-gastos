import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  let servidor: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    servidor = TestBed.inject(HttpTestingController);
  });

  afterEach(() => servidor.verify());

  function mostrar() {
    const pantalla = TestBed.createComponent(App);
    pantalla.detectChanges();
    const estado = () => {
      pantalla.detectChanges();
      return (pantalla.nativeElement as HTMLElement).querySelector('[role=status]')?.textContent;
    };
    return { estado, pedido: servidor.expectOne('/api/salud') };
  }

  it('avisa que se está conectando y después que la API responde', () => {
    const { estado, pedido } = mostrar();
    expect(estado()).toContain('Conectando');
    pedido.flush({ estado: 'ok', baseDeDatos: 'conectada' });
    expect(estado()).toContain('API y base de datos conectadas');
  });

  it('muestra un aviso claro si la API responde 503', () => {
    const { estado, pedido } = mostrar();
    pedido.flush({ estado: 'error' }, { status: 503, statusText: 'Service Unavailable' });
    expect(estado()).toContain('No se pudo conectar');
  });

  it('muestra el mismo aviso si no hay conexión', () => {
    const { estado, pedido } = mostrar();
    pedido.error(new ProgressEvent('error'));
    expect(estado()).toContain('No se pudo conectar');
  });
});
