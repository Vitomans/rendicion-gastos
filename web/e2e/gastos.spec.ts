import { expect, type Page, test } from '@playwright/test';

async function entrar(page: Page, rol: 'trabajador' | 'jefe') {
  await page.goto('/');
  await page.getByRole('button', { name: `Entrar como ${rol}` }).click();
  await expect(page).toHaveURL('/gastos');
}

async function crearBoleta(page: Page, proveedor: string) {
  await page.getByRole('link', { name: 'Nuevo gasto' }).click();
  await page.getByLabel('Proveedor', { exact: true }).fill(proveedor);
  await page.getByLabel('Total').fill('12.500');
  await page.getByLabel('Categoría').selectOption({ label: 'Alimentación' });
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.getByRole('heading', { name: proveedor })).toBeVisible();
}

const enLaLista = (page: Page, proveedor: string) =>
  page.getByRole('listitem').filter({ hasText: proveedor });

test('el trabajador crea un gasto, lo ve en la lista y el jefe también', async ({ page }) => {
  await entrar(page, 'trabajador');
  await crearBoleta(page, 'Panadería Central');
  await page.getByRole('link', { name: 'Volver a la lista' }).click();
  await expect(enLaLista(page, 'Panadería Central')).toContainText('$12.500');
  await expect(enLaLista(page, 'Panadería Central')).toContainText('Borrador');

  await page.getByRole('button', { name: 'Ver como jefe' }).click();
  await expect(page.getByRole('heading', { name: 'Gastos del equipo' })).toBeVisible();
  await expect(enLaLista(page, 'Panadería Central')).toContainText('Camila Soto');
  await expect(enLaLista(page, 'Servicentro Ruta Sur')).toContainText('Diego Fuentes');
  await expect(page.getByRole('link', { name: 'Nuevo gasto' })).toHaveCount(0);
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
  await expect(page.getByRole('listitem')).toHaveCount(1);

  await page.reload();
  await expect(page.getByLabel('Estado')).toHaveValue('aprobado');
  await expect(enLaLista(page, 'Hostal Puerto Claro')).toBeVisible();

  await page.getByLabel('Categoría').selectOption({ label: 'Transporte' });
  await page.getByRole('link', { name: 'Quitar filtros' }).click();
  await expect(page.getByLabel('Estado')).toHaveValue('');
  await expect(page.getByRole('listitem')).toHaveCount(5);
});

test('al salir se borran los gastos y no se puede volver', async ({ page }) => {
  await entrar(page, 'trabajador');
  await crearBoleta(page, 'Gasto Privado');
  const direccion = page.url();
  await page.getByRole('button', { name: 'Salir y borrar' }).click();
  await expect(page).toHaveURL('/');

  await page.goto(direccion);
  await expect(page).toHaveURL('/');
  await entrar(page, 'jefe');
  await expect(enLaLista(page, 'Taxi Cordillera')).toBeVisible();
  await expect(enLaLista(page, 'Gasto Privado')).toHaveCount(0);
});
