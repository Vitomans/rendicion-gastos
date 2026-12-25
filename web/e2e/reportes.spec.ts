import { expect, test } from '@playwright/test';
import { entrar } from './pasos';

test('el jefe ve los reportes y cambia de mes', async ({ page }) => {
  await entrar(page, 'jefe');
  await page.getByRole('link', { name: 'Reportes' }).click();
  const meses = page.getByRole('list', { name: 'Total por mes' }).getByRole('link');
  await expect(meses).toHaveCount(6);
  await expect(meses.last()).toHaveAttribute('aria-current', 'true');
  // Las columnas respetan la proporción: la altura dividida por el monto es igual en todas
  const razones = await meses.evaluateAll((lista) =>
    lista.map((mes) => {
      const monto = Number(mes.getAttribute('aria-label')!.split('$')[1].replaceAll('.', ''));
      return { monto, alto: mes.querySelector('.columna')!.getBoundingClientRect().height };
    }),
  );
  const mayor = razones.reduce((a, b) => (a.monto > b.monto ? a : b));
  for (const { monto, alto } of razones.filter((r) => r.monto > 0)) {
    expect(Math.abs(alto / mayor.alto - monto / mayor.monto)).toBeLessThan(0.02);
  }
  // Los ejemplos antiguos siempre dejan algo hace dos meses
  await meses.nth(3).click();
  await expect(page).toHaveURL(/mes=\d{4}-\d{2}$/);
  await expect(meses.nth(3)).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('table', { name: 'Por persona' }).getByRole('row')).not.toHaveCount(
    0,
  );

  await page.getByRole('link', { name: 'Ver los gastos de este mes' }).click();
  await expect(page).toHaveURL(/\/gastos\?mes=/);
  await expect(page.getByLabel('Mes')).not.toHaveValue('');
  await expect(page.getByRole('listitem')).not.toHaveCount(0);
});

test('responde una pregunta sugerida y una escrita, y dice qué buscó', async ({ page }) => {
  await entrar(page, 'jefe');
  await page.getByRole('link', { name: 'Reportes' }).click();
  await page.getByRole('button', { name: '¿Quién tiene más gastos por revisar?' }).click();
  await expect(page.getByText('Diego Fuentes: 3')).toBeVisible();
  await expect(page.getByText('En total: 6 gastos.')).toBeVisible();
  const comparacion = page.getByRole('table', { name: 'Comparación' });
  await expect(comparacion.getByRole('row').first()).toContainText('Diego Fuentes');
  await expect(page.getByText('Se buscó: Todas las fechas · Enviado')).toBeVisible();

  // La IA de mentira siempre entiende "el total de este mes"
  await page.getByLabel('Pregunta por tus gastos').fill('¿Cuánto llevamos?');
  await page.getByRole('button', { name: 'Preguntar' }).click();
  await expect(page.getByText('Buscando…')).toBeVisible();
  await expect(page.getByText('· Enviados y aprobados')).toBeVisible();
  await expect(comparacion).toHaveCount(0);
});

test('el trabajador ve solo lo suyo y puede abrir su gasto más caro', async ({ page }) => {
  await entrar(page, 'trabajador');
  await page.getByRole('link', { name: 'Reportes' }).click();
  await expect(page.getByText('Gastado por ti')).toBeVisible();
  await expect(page.getByRole('table', { name: 'Por persona' })).toHaveCount(0);
  await page.getByRole('button', { name: '¿Cuál fue mi gasto más caro del mes pasado?' }).click();
  await expect(page.getByText('El más caro es')).toBeVisible();
  await page.getByRole('link', { name: 'Ver el gasto', exact: true }).click();
  await expect(page.getByText('Aprobado', { exact: true })).toBeVisible();
});
