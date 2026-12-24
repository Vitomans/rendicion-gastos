import { expect, type Page } from '@playwright/test';

type Rol = 'trabajador' | 'jefe';

export async function entrar(page: Page, rol: Rol) {
  await page.goto('/');
  await page.getByRole('button', { name: `Entrar como ${rol}` }).click();
  await expect(page).toHaveURL('/gastos');
}

export async function verComo(page: Page, rol: Rol) {
  await page.getByRole('button', { name: `Ver como ${rol}` }).click();
  const titulo = rol === 'jefe' ? 'Gastos del equipo' : 'Mis gastos';
  await expect(page.getByRole('heading', { name: titulo })).toBeVisible();
}

export const enLaLista = (page: Page, proveedor: string) =>
  page.getByRole('listitem').filter({ hasText: proveedor });
