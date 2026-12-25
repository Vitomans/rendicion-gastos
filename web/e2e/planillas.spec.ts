import { expect, test } from '@playwright/test';
import { enLaLista, entrar } from './pasos';

test('importa una planilla: muestra los errores y guarda solo lo elegido', async ({ page }) => {
  await entrar(page, 'trabajador');
  await page.getByRole('link', { name: 'Importar Excel' }).click();
  await page.getByRole('button', { name: 'Probar con una de ejemplo' }).click();

  await expect(page.getByRole('heading', { name: 'Revisa la planilla' })).toBeFocused();
  await expect(page.getByText('7 filas, 2 con errores')).toBeVisible();
  const mala = enLaLista(page, 'Hotel Bahía Azul');
  await expect(mala).toContainText('Total: escribe un monto en pesos');
  await expect(mala.getByRole('checkbox')).toBeDisabled();
  // La repetida viene sin marcar
  const repetida = enLaLista(page, 'Café La Esquina');
  await expect(repetida).toContainText('Este documento parece estar en otro gasto.');
  await expect(repetida.getByRole('checkbox')).not.toBeChecked();

  // Escrito como "$ 32.000" y "combustible": se muestra lo que se entendió
  await expect(enLaLista(page, 'Bencinera La Curva')).toContainText('$32.000');
  await expect(enLaLista(page, 'Bencinera La Curva')).toContainText('Combustible');
  await enLaLista(page, 'Radiotaxi Los Aromos').getByRole('checkbox').uncheck();
  await page.getByRole('button', { name: 'Guardar 3 gastos' }).click();
  await expect(page.getByText('Se guardaron 3 gastos como borrador.')).toBeVisible();

  await page.getByRole('link', { name: 'Ver borradores' }).click();
  await expect(enLaLista(page, 'Bencinera La Curva')).toContainText('$32.000');
  await expect(enLaLista(page, 'Radiotaxi Los Aromos')).toHaveCount(0);
});

test('lo que se descarga de la lista se puede volver a subir', async ({ page }) => {
  await entrar(page, 'trabajador');
  await page.getByLabel('Estado').selectOption({ label: 'Enviado' });
  await expect(page).toHaveURL('/gastos?estado=enviado');
  const espera = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Descargar Excel' }).click();
  const descarga = await espera;
  expect(descarga.suggestedFilename()).toBe('gastos.xlsx');

  await page.getByRole('link', { name: 'Importar Excel' }).click();
  await page.getByLabel('Elegir planilla').setInputFiles(await descarga.path());
  // Se guardó con un nombre al azar, sin .xlsx: igual se abre, porque se mira lo que hay adentro
  await expect(enLaLista(page, 'Ferretería El Tornillo')).toContainText('$57.120');
  await expect(page.getByRole('button', { name: 'Guardar 0 gastos' })).toBeDisabled();
});

test('explica por qué no sirve un archivo', async ({ page }) => {
  await entrar(page, 'trabajador');
  await page.getByRole('link', { name: 'Importar Excel' }).click();
  const archivo = { name: 'x.xlsx', mimeType: 'text/plain', buffer: Buffer.from('hola') };
  await page.getByLabel('Elegir planilla').setInputFiles(archivo);
  await expect(page.getByText('No se pudo abrir. Sube una planilla de Excel')).toBeVisible();
});
