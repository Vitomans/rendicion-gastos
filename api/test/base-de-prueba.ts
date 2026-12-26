// Los tests usan su propia base de datos, para no mezclarse con la de desarrollo.
// Jest corre varios archivos a la vez: cada proceso tiene la suya, porque al terminar la borran.
process.env.MONGODB_URI = `mongodb://localhost:27017/gastos_test_${process.env.JEST_WORKER_ID}`;
// Y nunca llaman a la IA de verdad, aunque el .env la tenga puesta
process.env.IA = 'mentira';
// Ni a AWS
process.env.FILA = 'local';
process.env.CLAVE_N8N = 'clave-de-los-tests-de-32-letras-o-mas';
process.env.LECTURAS_POR_DIA = '8';
process.env.PREGUNTAS_POR_DIA = '8';
// Todos los tests entran desde la misma conexión
process.env.ENTRADAS_POR_VISITANTE = '1000';
