// Prueba los flujos con n8n de verdad: entra a la demo, los corre y revisa que lleguen los avisos.
// Necesita la API encendida y Docker. Desde la raíz: node --env-file=api/.env n8n/probar.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const API = `http://localhost:${process.env.PORT ?? 4100}/api`;

async function entrar(rol, cookie = '') {
  const respuesta = await fetch(`${API}/sesion`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', cookie },
    body: JSON.stringify({ rol }),
  });
  assert.equal(respuesta.status, 201);
  return respuesta.headers.getSetCookie()[0].split(';')[0];
}
const verAvisos = async (cookie) =>
  (await fetch(`${API}/avisos`, { headers: { cookie } })).json();

let cookie = await entrar('jefe');
const antes = new Map((await verAvisos(cookie)).map((a) => [a.tipo, a]));

const n8n = spawn('docker', ['compose', 'run', '--rm', 'n8n', 'ejecutar'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    API_URL: `http://host.docker.internal:${process.env.PORT ?? 4100}`,
    VER_DETALLE: 'si',
  },
});
const [codigo] = await once(n8n, 'exit');
assert.equal(codigo, 0, 'n8n terminó con error');

try {
  const delJefe = await verAvisos(cookie);
  cookie = await entrar('trabajador', cookie);
  for (const [rol, avisos] of [
    ['jefe', delJefe],
    ['trabajador', await verAvisos(cookie)],
  ]) {
    assert.deepEqual(avisos.map((a) => a.tipo).sort(), ['pendientes', 'semana'], rol);
    for (const aviso of avisos) {
      assert.equal(aviso.ejemplo, false, `${rol}: ${aviso.tipo} sigue siendo el de ejemplo`);
      console.log(`${rol} · ${aviso.titulo}: ${aviso.texto}`);
    }
  }
  // Los textos de los flujos y los de ejemplo dicen lo mismo
  for (const { tipo, titulo, texto } of delJefe) {
    assert.deepEqual({ titulo, texto }, { titulo: antes.get(tipo).titulo, texto: antes.get(tipo).texto });
  }
  console.log('Los flujos de n8n funcionan.');
} finally {
  await fetch(`${API}/sesion`, { method: 'DELETE', headers: { cookie } });
}
