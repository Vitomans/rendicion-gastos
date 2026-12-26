import { defineConfig, devices } from '@playwright/test';

// Los tests e2e usan la aplicación completa: MongoDB, la API y la página.
// Antes de correrlos en local: Docker Desktop abierto y "docker compose up -d".

const enCI = Boolean(process.env['CI']);
const PUERTO_API = '4110';
const PUERTO_WEB = '4210';

export default defineConfig({
  testDir: 'e2e',
  // Pueden correr a la vez: cada test es un visitante nuevo, con sus propios gastos
  fullyParallel: true,
  workers: enCI ? 2 : 4,
  forbidOnly: enCI,
  retries: enCI ? 1 : 0,
  reporter: enCI ? 'github' : 'list',
  expect: { timeout: 10_000 },
  use: {
    actionTimeout: 10_000,
    baseURL: `http://localhost:${PUERTO_WEB}`,
    locale: 'es-CL',
    timezoneId: 'America/Santiago',
    trace: enCI ? 'on-first-retry' : 'retain-on-failure',
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Galaxy S8'] } },
  ],
  // Puertos y base de datos propios: no chocan con lo que esté abierto para programar.
  // La IA siempre es la de mentira, para no gastar cuota.
  webServer: [
    {
      command: enCI ? 'npm start' : 'npm run build && npm start',
      cwd: '../api',
      url: `http://localhost:${PUERTO_API}/api/salud`,
      env: {
        PORT: PUERTO_API,
        MONGODB_URI: 'mongodb://localhost:27017/gastos_e2e',
        IA: 'mentira',
        LECTURAS_POR_DIA: '1000',
        PREGUNTAS_POR_DIA: '1000',
        ENTRADAS_POR_VISITANTE: '1000',
      },
    },
    {
      command: `npm run dev -- --port ${PUERTO_WEB}`,
      url: `http://localhost:${PUERTO_WEB}`,
      env: { PUERTO_API },
    },
  ],
});
