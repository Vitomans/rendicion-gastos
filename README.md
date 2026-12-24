# Cuadra · Rendición de gastos con IA

> **En construcción.** Por ahora está la base: la API conectada a MongoDB y la página conectada a la API.

Un trabajador sube la foto de una boleta, la IA lee los datos, el sistema revisa las reglas y una persona aprueba. Es un proyecto de demostración con datos inventados.

## Tecnologías

- **Página:** Angular y TypeScript
- **API:** NestJS y Mongoose
- **Base de datos:** MongoDB
- **Tests:** Jest y Supertest en la API, Vitest en la página

## Cómo correrlo en local

Necesitas Node.js 24 y Docker.

```bash
# 1. La base de datos
docker compose up -d

# 2. La API, en http://localhost:4100/api/salud
cd api
npm install
cp .env.example .env
npm run dev

# 3. La página, en otra terminal: http://localhost:4200
cd web
npm install
npm run dev
```

## Licencia

MIT
