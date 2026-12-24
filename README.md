# Cuadra · Rendición de gastos con IA

> **En construcción.** Por ahora se puede entrar como trabajador o como jefe, crear gastos a mano y verlos en una lista. Faltan las reglas, la aprobación y la lectura con IA.

Un trabajador sube la foto de una boleta, la IA lee los datos, el sistema revisa las reglas y una persona aprueba. Es un proyecto de demostración con datos inventados.

## Tecnologías

- **Página:** Angular y TypeScript
- **API:** NestJS y Mongoose
- **Base de datos:** MongoDB
- **Tests:** Jest y Supertest en la API, Vitest en la página y Playwright para el recorrido completo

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

## Tests

Necesitan MongoDB encendido, menos los unitarios.

```bash
cd api && npm test            # unitarios
cd api && npm run test:e2e    # la API con MongoDB
cd web && npm test            # la página
cd web && npx playwright install chromium && npm run e2e   # todo junto, en un navegador
```

## Decisiones técnicas

- **Cada visitante tiene su espacio.** Al entrar se crea uno con gastos inventados, y todas las consultas filtran por él. Un gasto de otro espacio responde 404, igual que uno que no existe.
- **Los datos se borran solos.** La sesión y sus gastos tienen la misma fecha de vencimiento, a las 24 horas, y un índice TTL de MongoDB los elimina.
- **La sesión se guarda en la base de datos.** La cookie lleva una clave al azar que el JavaScript de la página no puede leer, y en MongoDB queda solo su huella. Al salir, la sesión deja de servir en el momento.
- **Todas las rutas piden sesión**, salvo las marcadas como públicas. Si alguien agrega una ruta y olvida protegerla, queda cerrada.
- **La API decide y la página ayuda.** El formulario revisa los campos para avisar rápido, pero la API vuelve a revisar todo.

## Licencia

MIT
