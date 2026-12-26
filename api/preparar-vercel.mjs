// Vercel no deja que un programa CommonJS (Cuadra) cargue con require() un paquete ESM (NestJS 12).
// Con todo junto en un solo archivo, ya no hay nada que cargar. Lo llama "npm run build:vercel".
import { writeFileSync } from 'node:fs';
import { juntar } from './juntar.mjs';

const codigo = await juntar('main.js');
writeFileSync(new URL('dist/main.js', import.meta.url), codigo);
console.log(`La API quedó en un solo archivo de ${(codigo.length / 1e6).toFixed(1)} MB`);
