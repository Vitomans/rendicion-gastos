import { expect, test } from '@playwright/test';
import { entrar } from './pasos';

test('crea una clave, un asistente entra con ella y se puede desconectar', async ({
  page,
  request,
}) => {
  await entrar(page, 'trabajador');
  await page.getByRole('link', { name: 'Conectar tu asistente de IA' }).click();
  await expect(page.getByText('Todavía no hay un asistente conectado.')).toBeVisible();
  await page.getByRole('button', { name: 'Crear clave' }).click();

  // Se usa la configuración tal como la ve la persona
  const configuracion = await page.locator('pre').last().textContent();
  const { url, headers } = JSON.parse(configuracion!).mcpServers.cuadra;
  await expect(page.locator('pre').first()).toContainText(
    `claude mcp add --transport http cuadra ${url} --header "Authorization: ${headers.Authorization}"`,
  );
  const usar = () =>
    request.post(url, {
      headers: { ...headers, Accept: 'application/json, text/event-stream' },
      data: {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'crear_borrador',
          arguments: {
            tipo: 'boleta',
            proveedor: 'Taxi Austral',
            fecha: '2026-12-20',
            total: 7500,
            categoria: 'transporte',
          },
        },
      },
    });
  const respuesta = await usar();
  expect(await respuesta.text()).toContain('borrador');

  // La clave no se vuelve a mostrar, pero se sabe que se usó
  await page.reload();
  await expect(page.getByText('Tu asistente entró por última vez')).toBeVisible();
  await expect(page.locator('pre')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desconectar' }).click();
  await expect(page.getByText('Esa clave ya no sirve.')).toBeVisible();
  expect((await usar()).status()).toBe(401);

  await page.getByRole('link', { name: 'Gastos', exact: true }).click();
  await page.getByRole('link', { name: /Taxi Austral/ }).click();
  await expect(page.getByRole('button', { name: 'Enviar a revisión' })).toBeVisible();
});
