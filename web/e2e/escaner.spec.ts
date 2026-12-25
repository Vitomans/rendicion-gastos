import { expect, type Page, test } from '@playwright/test';
import { enLaLista, entrar, verComo } from './pasos';

async function abrirEscaner(page: Page) {
  await entrar(page, 'trabajador');
  await page.getByRole('link', { name: 'Nuevo gasto' }).click();
  await expect(page.getByRole('heading', { name: 'Sube una foto de tu boleta' })).toBeVisible();
}

/** Cualquier imagen sirve: la IA de los tests es de mentira. */
async function elegirFoto(page: Page) {
  const buffer = await page.screenshot();
  const foto = { name: 'boleta.png', mimeType: 'image/png', buffer };
  await page.getByLabel('Elegir una foto').setInputFiles(foto);
}

async function seVeLaFoto(page: Page) {
  const foto = page.getByRole('img', { name: 'Foto del documento' });
  await expect(foto).toBeVisible();
  const ancho = () => foto.evaluate((img) => (img as HTMLImageElement).naturalWidth);
  await expect.poll(ancho).toBeGreaterThan(0);
}

test('escanea una factura repetida, y el jefe ve la foto y el aviso', async ({ page }) => {
  await abrirEscaner(page);
  await page.getByRole('button', { name: 'Factura' }).click();

  await expect(page.getByRole('heading', { name: 'Revisa los datos' })).toBeFocused();
  await seVeLaFoto(page);
  await expect(page.getByLabel('Factura')).toBeChecked();
  await expect(page.getByLabel('Total')).toHaveValue('57120');
  await expect(page.getByLabel('IVA')).toHaveValue('9120');
  await expect(page.getByLabel('RUT del proveedor')).toHaveValue('77.777.777-7');
  await page.getByRole('button', { name: 'Guardar borrador' }).click();

  await expect(page.getByText('Este documento parece estar en otro gasto.')).toBeVisible();
  await seVeLaFoto(page);
  await page.getByRole('button', { name: 'Enviar a revisión' }).click();
  await expect(page.getByText('Enviado. Ahora lo revisa el jefe.')).toBeVisible();

  await verComo(page, 'jefe');
  // Hay dos: la de ejemplo y la recién escaneada, que es más nueva y va primero
  await enLaLista(page, 'FERRETERÍA EL TORNILLO').first().getByRole('link').click();
  await seVeLaFoto(page);
});

test('lo que tapó el café queda vacío y hay que completarlo', async ({ page }) => {
  await abrirEscaner(page);
  await page.getByRole('button', { name: 'Almuerzo' }).click();

  await expect(page.getByLabel('Total')).toHaveValue('34900');
  await expect(page.getByLabel('Fecha')).toHaveValue('');
  await expect(page.getByText('No se pudo leer. Complétalo.')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.getByLabel('Fecha')).toBeFocused();
  await page.getByLabel('Fecha').fill('2026-12-20');
  await expect(page.getByText('No se pudo leer. Complétalo.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.getByRole('heading', { name: 'COCINERÍA LA ESPIGA' })).toBeVisible();
});

test('sube una foto propia, y al editar la foto sigue ahí', async ({ page }) => {
  await abrirEscaner(page);
  await elegirFoto(page);
  await expect(page.getByText('Leyendo la boleta…')).toBeVisible();
  await expect(page.getByLabel('Proveedor', { exact: true })).toHaveValue('Almacén de Mentira');

  // Se puede cambiar la foto antes de guardar
  await page.getByRole('button', { name: 'Usar otra foto' }).click();
  await elegirFoto(page);
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await page.getByRole('link', { name: 'Editar' }).click();
  await seVeLaFoto(page);
});

test('si la IA no puede leer, lo explica y se sigue a mano', async ({ page }) => {
  await page.route('/api/boletas', async (ruta) => {
    const respuesta = await ruta.fetch();
    const { foto } = await respuesta.json();
    const problema = 'La IA está ocupada.';
    await ruta.fulfill({ response: respuesta, json: { foto, datos: null, dudas: {}, problema } });
  });
  await abrirEscaner(page);
  await elegirFoto(page);
  await expect(page.getByText('La IA está ocupada.')).toBeVisible();
  await seVeLaFoto(page);
  await page.getByLabel('Proveedor', { exact: true }).fill('Kiosco Uno');
  await page.getByLabel('Total').fill('1.500');
  await page.getByLabel('Categoría').selectOption({ label: 'Otros' });
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.getByRole('heading', { name: 'Kiosco Uno' })).toBeVisible();
  await seVeLaFoto(page);
});

/** Como responde la API cuando la foto queda en la fila. La IA la lee después de unas preguntas. */
async function conFila(page: Page, preguntas: number) {
  let lectura = {};
  await page.route('/api/boletas', async (ruta) => {
    const respuesta = await ruta.fetch();
    lectura = await respuesta.json();
    const espera = { ...lectura, leyendo: true, datos: null, dudas: {} };
    await ruta.fulfill({ response: respuesta, json: espera });
  });
  await page.route('/api/boletas/*', async (ruta) => {
    const lista = preguntas-- <= 0;
    await ruta.fulfill({ json: lista ? lectura : { ...lectura, leyendo: true, datos: null } });
  });
}

test('si la foto queda en la fila, espera hasta que la IA la lee', async ({ page }) => {
  await conFila(page, 2);
  await abrirEscaner(page);
  await elegirFoto(page);
  await expect(page.getByText('Leyendo la boleta…')).toBeVisible();
  await expect(page.getByLabel('Proveedor', { exact: true })).toHaveValue('Almacén de Mentira');
  await expect(page.getByText('La IA no alcanzó')).toHaveCount(0);
});

test('si la fila es larga, se puede seguir a mano con la misma foto', async ({ page }) => {
  await conFila(page, 1000);
  await abrirEscaner(page);
  await elegirFoto(page);
  await page.getByRole('button', { name: 'Completar a mano' }).click({ timeout: 20_000 });
  await expect(page.getByText('La IA no alcanzó a leer la foto.')).toBeVisible();
  await seVeLaFoto(page);
  await page.getByLabel('Proveedor', { exact: true }).fill('Kiosco Dos');
  await page.getByLabel('Total').fill('2.500');
  await page.getByLabel('Categoría').selectOption({ label: 'Otros' });
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.getByRole('heading', { name: 'Kiosco Dos' })).toBeVisible();
  await seVeLaFoto(page);
});

test('se puede cancelar, y un archivo que no es una foto se rechaza', async ({ page }) => {
  await abrirEscaner(page);
  await elegirFoto(page);
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('heading', { name: 'Sube una foto de tu boleta' })).toBeVisible();

  const buffer = Buffer.from('hola');
  const archivo = { name: 'nota.jpg', mimeType: 'image/jpeg', buffer };
  await page.getByLabel('Elegir una foto').setInputFiles(archivo);
  await expect(page.getByText('No se pudo abrir esa imagen.')).toBeVisible();
  // La lectura cancelada no aparece después
  await expect(page.getByRole('heading', { name: 'Nuevo gasto' })).toBeVisible();
});
