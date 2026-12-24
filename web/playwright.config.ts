import { defineConfig, devices } from '@playwright/test';

// Los tests e2e usan la aplicación completa: MongoDB, la API y la página.
// Antes de correrlos en local: Docker Desktop abierto y "docker compose up -d".

const enCI = Boolean(process.env['CI']);

export default defineConfig({
  testDir: 'e2e',
  // Pueden correr a la vez: cada test es un visitante nuevo, con sus propios gastos
  fullyParallel: true,
  workers: 2,
  forbidOnly: enCI,
  retries: enCI ? 1 : 0,
  reporter: enCI ? 'github' : 'list',
  expect: { timeout: 10_000 },
  use: {
    actionTimeout: 10_000,
    baseURL: 'http://localhost:4200',
    locale: 'es-CL',
    timezoneId: 'America/Santiago',
    trace: enCI ? 'on-first-retry' : 'retain-on-failure',
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Galaxy S8'] } },
  ],
  // En local usa la API y la página si ya están abiertas
  webServer: [
    {
      command: enCI ? 'npm start' : 'npm run dev',
      cwd: '../api',
      url: 'http://localhost:4100/api/salud',
      reuseExistingServer: !enCI,
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:4200',
      reuseExistingServer: !enCI,
    },
  ],
});
