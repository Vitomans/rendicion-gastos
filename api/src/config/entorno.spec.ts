import { validarEntorno } from './entorno';

describe('validarEntorno', () => {
  const MONGODB_URI = 'mongodb://localhost:27017/gastos';
  const LECTOR = 'mentira';

  it('convierte el puerto a número', () => {
    expect(validarEntorno({ PORT: '5000', MONGODB_URI, LECTOR }).PORT).toBe(5000);
  });

  it('usa el puerto 4100 si no se indica otro', () => {
    expect(validarEntorno({ MONGODB_URI, LECTOR }).PORT).toBe(4100);
  });

  it('avisa si falta la conexión a MongoDB', () => {
    expect(() => validarEntorno({})).toThrow('MONGODB_URI: falta la conexión a MongoDB');
  });

  it('para leer con IA pide la clave de Groq', () => {
    expect(() => validarEntorno({ MONGODB_URI, LECTOR: 'groq' })).toThrow('GROQ_API_KEY: falta');
    expect(() => validarEntorno({ MONGODB_URI })).toThrow('LECTOR: elige groq o mentira');
  });

  it('no muestra la conexión en el error, porque lleva la contraseña', () => {
    const conClave = () => validarEntorno({ MONGODB_URI: 'http://usuario:secreta@servidor' });
    expect(conClave).toThrow('debe empezar con mongodb://');
    expect(conClave).not.toThrow('secreta');
  });
});
