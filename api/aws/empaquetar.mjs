// Junta la Lambda y todo lo que usa en un solo archivo, dentro de un .zip.
// Parte del código ya compilado (npm run build): los decoradores de NestJS los resuelve TypeScript.
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { zipSync } from 'fflate';

/**
 * esbuild le entrega a NestJS una copia de mongoose que parece el original, pero de solo lectura, y
 * falla al conectar. Aquí recibe un objeto común, igual que en Node, y mongoose usa el original.
 */
const arreglarMongoose = {
  name: 'arreglar-mongoose',
  setup(empaquetador) {
    empaquetador.onResolve({ filter: /^mongoose$/ }, ({ kind }) =>
      kind === 'import-statement' ? { path: 'mongoose', namespace: 'arreglo' } : undefined,
    );
    empaquetador.onLoad({ filter: /.*/, namespace: 'arreglo' }, () => ({
      contents: `module.exports = { ...require('mongoose') };`,
      resolveDir: fileURLToPath(new URL('..', import.meta.url)),
    }));
  },
};

export async function empaquetar() {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL('../dist/lambda.js', import.meta.url))],
    bundle: true,
    platform: 'node',
    target: 'node24',
    minify: true,
    // NestJS busca sus piezas por el nombre de la clase
    keepNames: true,
    plugins: [arreglarMongoose],
    write: false,
    logLevel: 'error',
    // Extras de NestJS y LangChain que no están instalados y que aquí no se usan
    external: [
      '@nestjs/microservices',
      '@nestjs/websockets',
      'class-validator',
      'class-transformer',
      'ws',
    ],
  });
  return zipSync({ 'index.js': outputFiles[0].contents }, { level: 9 });
}
