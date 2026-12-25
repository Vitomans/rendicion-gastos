import { validarEntorno } from './entorno';

describe('validarEntorno', () => {
  const MONGODB_URI = 'mongodb://localhost:27017/gastos';
  const IA = 'mentira';

  it('convierte el puerto a número', () => {
    expect(validarEntorno({ PORT: '5000', MONGODB_URI, IA }).PORT).toBe(5000);
  });

  it('usa el puerto 4100 si no se indica otro', () => {
    expect(validarEntorno({ MONGODB_URI, IA }).PORT).toBe(4100);
  });

  it('avisa si falta la conexión a MongoDB', () => {
    expect(() => validarEntorno({})).toThrow('MONGODB_URI: falta la conexión a MongoDB');
  });

  it('para leer con IA pide la clave de Groq', () => {
    expect(() => validarEntorno({ MONGODB_URI, IA: 'groq' })).toThrow('GROQ_API_KEY: falta');
    expect(() => validarEntorno({ MONGODB_URI })).toThrow('IA: elige groq o mentira');
  });

  it('la clave de n8n es opcional, pero no puede ser corta', () => {
    expect(validarEntorno({ MONGODB_URI, IA, CLAVE_N8N: '' }).CLAVE_N8N).toBe('');
    expect(() => validarEntorno({ MONGODB_URI, IA, CLAVE_N8N: 'corta' })).toThrow('32 letras');
  });

  it('para usar AWS pide todos los datos', () => {
    const aws = { MONGODB_URI, IA, FILA: 'aws', REGION_AWS: 'us-east-1', BUCKET_FOTOS: 'fotos' };
    expect(validarEntorno({ MONGODB_URI, IA }).FILA).toBe('local');
    expect(() => validarEntorno(aws)).toThrow('FILA: para usar aws faltan');
    expect(validarEntorno({ ...aws, URL_FILA: 'https://fila' }).FILA).toBe('aws');
  });

  it('no muestra la conexión en el error, porque lleva la contraseña', () => {
    const conClave = () => validarEntorno({ MONGODB_URI: 'http://usuario:secreta@servidor' });
    expect(conClave).toThrow('debe empezar con mongodb://');
    expect(conClave).not.toThrow('secreta');
  });
});
