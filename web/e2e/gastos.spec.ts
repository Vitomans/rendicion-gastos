import { expect, type Page, test } from '@playwright/test';
import { enLaLista, entrar, verComo } from './pasos';

async function crearBoleta(page: Page, proveedor: string) {
  await page.getByRole('link', { name: 'Nuevo gasto' }).click();
  await page.getByRole('button', { name: 'Escribir a mano' }).click();
  await page.getByLabel('Proveedor', { exact: true }).fill(proveedor);
  await page.getByLabel('Total').fill('12.500');
  await page.getByLabel('Categoría').selectOption({ label: 'Alimentación' });
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.getByRole('heading', { name: proveedor })).toBeVisible();
}

test('el trabajador envía, el jefe rechaza, se corrige y el jefe aprueba', async ({ page }) => {
  await entrar(page, 'trabajador');
  await crearBoleta(page, 'Panadería Central');
  const direccion = page.url();
  await page.getByRole('link', { name: 'Volver a la lista' }).click();
  await expect(enLaLista(page, 'Panadería Central')).toContainText('$12.500');
  await expect(enLaLista(page, 'Panadería Central')).toContainText('Borrador');

  // El borrador es privado: el jefe todavía no lo ve
  await verComo(page, 'jefe');
  await expect(enLaLista(page, 'Parrilla El Quincho')).toContainText('Valentina Mora');
  await expect(enLaLista(page, 'Panadería Central')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Nuevo gasto' })).toHaveCount(0);

  await verComo(page, 'trabajador');
  await enLaLista(page, 'Panadería Central').getByRole('link').click();
  await page.getByRole('button', { name: 'Enviar a revisión' }).click();
  await expect(page.getByText('Enviado. Ahora lo revisa el jefe.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Editar' })).toHaveCount(0);

  await verComo(page, 'jefe');
  await enLaLista(page, 'Panadería Central').getByRole('link').click();
  await page.getByRole('button', { name: 'Rechazar' }).click();
  await page.getByRole('button', { name: 'Rechazar gasto' }).click();
  await expect(page.getByText('Escribe el motivo')).toBeVisible();
  await page.getByLabel('Motivo del rechazo').fill('Falta el número');
  await page.getByRole('button', { name: 'Rechazar gasto' }).click();
  await expect(page.getByText('Gasto rechazado.')).toBeVisible();

  await verComo(page, 'trabajador');
  await page.goto(direccion);
  await expect(page.getByRole('heading', { name: 'Por qué se rechazó' })).toBeVisible();
  await page.getByRole('link', { name: 'Corregir' }).click();
  await page.getByLabel('Número').fill('4501');
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await page.getByRole('button', { name: 'Enviar a revisión' }).click();
  await expect(page.getByText('Enviado. Ahora lo revisa el jefe.')).toBeVisible();

  await verComo(page, 'jefe');
  await enLaLista(page, 'Panadería Central').getByRole('link').click();
  await page.getByRole('button', { name: 'Aprobar' }).click();
  await expect(page.getByText('Gasto aprobado.')).toBeVisible();
  await expect(page.getByText('Aprobado por Andrés Rojas')).toBeVisible();
});

test('el jefe ve los avisos y puede abrir el documento repetido', async ({ page }) => {
  await entrar(page, 'jefe');
  await expect(enLaLista(page, 'Parrilla El Quincho')).toContainText('1 aviso');
  await enLaLista(page, 'Estacionamiento Plaza Norte').first().getByRole('link').click();
  await expect(page.getByText('Este documento parece estar en otro gasto.')).toBeVisible();
  const primero = page.url();
  // Un rechazo a medio escribir no pasa al otro gasto
  await page.getByRole('button', { name: 'Rechazar' }).click();
  await page.getByLabel('Motivo del rechazo').fill('Repetida');
  await page.getByRole('link', { name: 'Ver el otro' }).click();
  await expect(page).not.toHaveURL(primero);
  await expect(page.getByRole('button', { name: 'Aprobar' })).toBeVisible();
  await expect(page.getByLabel('Motivo del rechazo')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Estacionamiento Plaza Norte' })).toBeVisible();
});

test('edita y borra un borrador', async ({ page }) => {
  await entrar(page, 'trabajador');
  await crearBoleta(page, 'Kiosco Uno');

  await page.getByRole('link', { name: 'Editar' }).click();
  await expect(page.getByLabel('Total')).toHaveValue('12500');
  await page.getByLabel('Proveedor', { exact: true }).fill('Kiosco Dos');
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.getByRole('heading', { name: 'Kiosco Dos' })).toBeVisible();
  await expect(page.getByText('Editado por Camila Soto')).toBeVisible();

  await page.getByRole('button', { name: 'Borrar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await page.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(page.getByRole('heading', { name: 'Mis gastos' })).toBeVisible();
  await expect(enLaLista(page, 'Taxi Cordillera')).toBeVisible();
  await expect(enLaLista(page, 'Kiosco')).toHaveCount(0);
});

test('la factura pide más datos y el foco va al primer error', async ({ page }) => {
  await entrar(page, 'trabajador');
  await page.getByRole('link', { name: 'Nuevo gasto' }).click();
  await page.getByRole('button', { name: 'Escribir a mano' }).click();
  await page.getByLabel('Factura').check();
  await page.getByRole('button', { name: 'Guardar borrador' }).click();

  await expect(page.getByLabel('Proveedor', { exact: true })).toBeFocused();
  await expect(page.getByText('Una factura lleva el RUT del proveedor.')).toBeVisible();

  await page.getByLabel('Boleta').check();
  await expect(page.getByText('Una factura lleva el RUT del proveedor.')).toHaveCount(0);
});

test('los filtros quedan en la dirección y sobreviven al recargar', async ({ page }) => {
  await entrar(page, 'trabajador');
  await page.getByLabel('Estado').selectOption({ label: 'Aprobado' });
  await expect(page).toHaveURL('/gastos?estado=aprobado');
  await expect(page.getByRole('listitem')).toHaveCount(5);

  await page.reload();
  await expect(page.getByLabel('Estado')).toHaveValue('aprobado');
  await expect(enLaLista(page, 'Hostal Puerto Claro').first()).toBeVisible();

  await page.getByLabel('Categoría').selectOption({ label: 'Combustible' });
  await page.getByRole('link', { name: 'Quitar filtros' }).click();
  await expect(page.getByLabel('Estado')).toHaveValue('');
  await expect(page.getByRole('listitem')).toHaveCount(9);
});

test('al salir se borran los gastos y no se puede volver', async ({ page }) => {
  await entrar(page, 'trabajador');
  await crearBoleta(page, 'Gasto Privado');
  const direccion = page.url();
  await page.getByRole('button', { name: 'Salir y borrar' }).click();
  await expect(page).toHaveURL('/');

  await page.goto(direccion);
  await expect(page).toHaveURL('/');
  await entrar(page, 'trabajador');
  await expect(enLaLista(page, 'Taxi Cordillera')).toBeVisible();
  await expect(enLaLista(page, 'Gasto Privado')).toHaveCount(0);
});

test('la lista parte por lo pendiente y lleva a ello', async ({ page }) => {
  await entrar(page, 'jefe');
  await expect(page.getByText('6 gastos esperan tu revisión')).toBeVisible();
  await page.getByRole('link', { name: 'Revisar' }).click();
  await expect(page).toHaveURL('/gastos?estado=enviado');
  await expect(page.getByRole('listitem')).toHaveCount(6);
  await expect(page.getByText('esperan tu revisión')).toHaveCount(0);

  await verComo(page, 'trabajador');
  await expect(page.getByText('1 gasto por corregir')).toBeVisible();
  await expect(page.getByText('2 gastos sin enviar')).toBeVisible();
});
