// Deja la Lambda en un .zip, con todo lo que usa adentro
import { zipSync } from 'fflate';
import { juntar } from '../juntar.mjs';

export async function empaquetar() {
  const codigo = await juntar('lambda.js', { minify: true });
  return zipSync({ 'index.js': codigo }, { level: 9 });
}
