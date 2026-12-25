import { expect, test } from '@playwright/test';
import { entrar, verComo } from './pasos';

test('el jefe lee sus avisos y llega a un gasto pendiente', async ({ page }) => {
  await entrar(page, 'jefe');
  const enlace = page.getByRole('link', { name: 'Avisos' });
  await expect(enlace).toContainText('2 sin leer');
  await enlace.click();
  await expect(page.getByText('Nuevo', { exact: true })).toHaveCount(2);
  await expect(enlace).not.toContainText('sin leer');

  const pendientes = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: 'Hay gastos esperando tu revisión' }) });
  await expect(pendientes).toContainText('4 gastos por');
  await pendientes.getByRole('link').first().click();
  await page.getByRole('button', { name: 'Aprobar' }).click();
  await expect(page.getByText('Gasto aprobado.')).toBeVisible();

  // Al volver ya no son nuevos, y el gasto aparece como quedó
  await enlace.click();
  await expect(pendientes.getByText('Aprobado')).toBeVisible();
  await expect(page.getByText('Nuevo', { exact: true })).toHaveCount(0);

  await verComo(page, 'trabajador');
  await enlace.click();
  await expect(page.getByRole('link', { name: 'Restaurante Don Anselmo' })).toBeVisible();
});
