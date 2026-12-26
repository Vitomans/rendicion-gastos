# Cuadra · Rendición de gastos con IA

[![Estado del CI](https://github.com/Vitomans/rendicion-gastos/actions/workflows/ci.yml/badge.svg)](https://github.com/Vitomans/rendicion-gastos/actions/workflows/ci.yml)

Un trabajador saca una foto de su boleta y la IA copia los datos. El sistema revisa que todo cuadre y el jefe aprueba o rechaza.

**[Ver la demo en vivo](https://cuadra-rendicion.vercel.app)** · Sin registro: se entra como trabajador o como jefe, y todo se borra a las 24 horas.

![Una boleta manchada se escanea, se completa la fecha que falta, se envía, el jefe la aprueba y después pregunta quién tiene más gastos por revisar](docs/demo.gif)

*La mancha de café tapa la fecha: la IA la deja vacía y la página lo marca. Se completa a mano, se envía, el jefe la aprueba y después consulta los reportes.*

Es un proyecto de demostración, con datos inventados.

## Qué se puede hacer

- **Escanear una boleta o factura** con la cámara o desde un archivo, y corregir lo que haga falta con la foto al lado.
- **Importar una planilla Excel**, viendo antes qué se entendió de cada fila.
- **Enviar, aprobar o rechazar** con un motivo. El sistema avisa si un documento está repetido, supera el límite, es muy antiguo o tiene un RUT o IVA que no calza.
- **Ver reportes y preguntar** con palabras: "¿cuánto gastamos en transporte este mes?".
- **Recibir avisos** de lo que lleva días esperando y un resumen de la semana.
- **Conectar un asistente de IA propio**, como Claude Code.

![En el celular: escanear una boleta, la lista del jefe y un gasto por revisar](docs/celular.png)

## Tecnologías

- **Página:** Angular y TypeScript
- **API:** NestJS y Mongoose
- **Base de datos:** MongoDB
- **IA:** LangChain con dos modelos en Groq: Qwen 3.8 lee las fotos y gpt-oss-20b entiende las preguntas
- **Publicación:** Vercel y MongoDB Atlas
- **Nube, opcional:** AWS (S3, SQS y Lambda), con una plantilla de CloudFormation. Está probado en un simulador; la demo no lo usa
- **Automatizaciones:** n8n, encendido una vez al día por GitHub Actions
- **Conexión con otras IA:** un servidor MCP, con el SDK oficial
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

Así la IA es "de mentira": siempre lee la misma boleta y entiende la misma pregunta. Para usar IA de verdad, crea una clave gratis en [Groq](https://console.groq.com/keys) y en `api/.env` pon `IA=groq` y tu `GROQ_API_KEY`.

## ¿Cuánto acierta la IA?

Se midió con la IA de verdad, con 12 fotos y 16 preguntas inventadas y elegidas para ser difíciles: borrosas, giradas, con datos tapados, con una orden escondida para la IA o que no son una boleta.

| | Resultado |
|---|---|
| Datos bien leídos | **86 de 88** |
| Datos malos que la página avisa | 1 |
| Datos malos sin aviso | 1 |
| Preguntas bien entendidas | **15 de 16** |

El dato que se avisa es un dígito del RUT, que no calza con el verificador. El que pasa sin aviso es un nombre: leyó "Impresa" en vez de "Imprenta". La pregunta que falló quedó sin responder, no con un número malo.

La primera medición dio 79 y 14, y sirvió para corregir las instrucciones: con una foto borrosa, la IA las devolvía copiadas en vez de leer. La IA no responde siempre igual, así que estos números cambian un poco cada vez.

El detalle está en [`api/evals/resultados`](api/evals/resultados/README.md). `npm run evals -- --groq`, en `api/`, lo mide de nuevo.

## La fila en AWS

La IA gratis lee 2 o 3 boletas por minuto. Con `FILA=aws`, las fotos esperan su turno en vez de fallar. La demo publicada usa `FILA=local`, para mantenerla gratis: esta parte se probó completa en un AWS simulado, no en una cuenta real.

```mermaid
flowchart LR
  P[Página] -- foto --> A[API]
  A -- imagen --> S3[(S3)]
  A -- "aviso con el id" --> F[[Fila SQS]]
  F -- de a una --> L[Lambda]
  S3 --> L
  L <--> G[IA en Groq]
  L -- lo que leyó --> M[(MongoDB)]
  P -. "¿ya está?" .-> A
  M --> A
```

Si la IA está ocupada, la foto vuelve a la fila y se intenta un minuto después, hasta 3 veces. Con `FILA=local`, que viene por defecto, la API guarda la foto en MongoDB y la lee en el momento, sin AWS.

Todo se puede probar en tu computador, sin una cuenta de AWS. Este comando usa [Floci](https://floci.io), un AWS de mentira: crea todo con la misma plantilla, corre la Lambda en su propio contenedor, sube una foto y revisa el resultado.

```bash
cd api && npm run aws:probar
```

Para usar AWS de verdad, con tus credenciales de AWS y su región en la terminal, `npm run aws:publicar` crea todo y muestra qué poner en el `.env`. La Lambda se conecta a la base de datos de `MONGODB_URI`, así que tiene que ser una en internet.

## Las automatizaciones

![El flujo de n8n que recuerda lo pendiente](docs/n8n-recordar-pendientes.png)

Son dos flujos de n8n, guardados en `n8n/flujos`:

- **Recordar lo pendiente**, cada día: le avisa al jefe qué espera su revisión hace 3 días o más, y al trabajador qué le falta enviar o corregir.
- **Resumen de la semana**: cuánto se gastó, en qué más y cuánto queda por revisar.

Los avisos aparecen en la página, en "Avisos". Para probarlos, pon una clave en `CLAVE_N8N` de `api/.env`, reinicia la API y, desde la carpeta raíz:

```bash
# Abre el editor en http://localhost:5678 (pide crear un usuario, que queda solo en tu computador)
docker compose --env-file api/.env --profile n8n up n8n

# O corre los dos flujos una vez, sin abrir nada
docker compose --env-file api/.env run --rm n8n ejecutar
```

El contenedor no guarda lo que cambies en el editor: descarga el flujo y reemplaza su archivo en `n8n/flujos`.

## Cómo está publicada

- **La página y la API**, juntas en un solo proyecto de Vercel (`vercel.json`). Comparten dirección, así que no hace falta CORS y la cookie de la sesión es propia del sitio.
- **La base de datos**, en MongoDB Atlas, en la misma zona que la API.
- **n8n**, en GitHub Actions: se enciende cada mañana, corre los dos flujos y se apaga.

Todo usa planes gratis. Cada push a `main` publica la versión nueva.

## Conectar un asistente de IA

Cuadra tiene un servidor [MCP](https://modelcontextprotocol.io), así que un asistente como Claude Code puede trabajar con los gastos. En "Conectar tu asistente de IA", al pie de la página, se crea una clave y aparece el comando para pegar. Después se le puede pedir:

> Anota un taxi de $7.500 de ayer y dime cuánto llevo este mes en transporte.

| Herramienta | Qué hace | Quién |
|---|---|---|
| `consultar_gastos` | Suma, cuenta, promedia y compara | Todos |
| `buscar_gastos` | Lista gastos con sus avisos | Todos |
| `ver_gasto` | Muestra un gasto con su historial | Todos |
| `crear_borrador` | Anota un gasto sin enviarlo | Trabajador |

## Tests

Ninguno usa la IA de verdad. Necesitan MongoDB encendido, menos los unitarios.

```bash
cd api && npm test            # unitarios
cd api && npm run test:e2e    # la API con MongoDB
cd web && npm test            # la página
cd web && npx playwright install chromium && npm run e2e   # todo junto, en un navegador
node --env-file=api/.env n8n/probar.mjs   # los flujos con n8n de verdad (con la API encendida)
cd api && npm run aws:probar  # S3, la fila y la Lambda, en un AWS de mentira
```

## Decisiones técnicas

### La IA

- **La IA lee y el código decide.** La IA solo copia lo que ve. Después, el código revisa cada dato: si el RUT, la fecha o el IVA no calzan, lo marca. Si toma el efectivo como total, lo corrige con el vuelto.
- **Lo que no se ve queda vacío.** Un dato malo se descarta solo, sin perder la lectura entera. Si la IA falla, la foto ya quedó guardada y se sigue a mano.
- **La IA traduce la pregunta y MongoDB saca la cuenta.** Convierte "¿cuánto gastamos en taxi este mes?" en una consulta con forma fija. La suma y la frase las hace el código, así que no puede inventar un número. El filtro de lo que cada persona puede ver también lo pone la API.
- **Si no se puede responder entera, no se responde.** La IA debe declarar qué parte de la pregunta no cabe en la consulta ("los fines de semana"). Ignorarla daría un número que parece correcto y no lo es.
- **La cuota gratis se reparte.** Hay un tope por visitante y otro por día. Revisar el tope y sumar es un solo paso en MongoDB, así dos pedidos a la vez no se lo saltan. Las boletas de ejemplo ya vienen leídas.
- **Entrar también tiene un tope.** Cada entrada nueva trae sus propias lecturas y preguntas, así que sin él bastaría salir y volver a entrar. Se cuentan 5 en 24 horas por conexión, y cambiar de rol no suma.
- **El asistente propone y la persona decide.** Por MCP se puede leer y crear borradores. Enviar, aprobar y borrar no existen como herramientas: aunque una boleta traiga texto que intente dar órdenes, no hay nada peligroso que ejecutar.

### Los datos y los permisos

- **MongoDB, porque una boleta y una factura no traen los mismos datos.** Cada gasto se guarda entero, con su historial.
- **Cada visitante tiene su espacio.** Todas las consultas filtran por él, y un gasto ajeno responde 404, igual que uno que no existe. A las 24 horas, un índice TTL borra todo.
- **La sesión se guarda en la base de datos, no en un JWT.** La cookie lleva una clave al azar y en MongoDB queda solo su huella. Al salir, deja de servir en el momento.
- **Todas las rutas piden sesión**, salvo las marcadas como públicas. Si alguien agrega una y olvida protegerla, queda cerrada.
- **Las reglas avisan y las personas deciden.** Cada regla es una función sin base de datos, fácil de probar, y ninguna impide enviar.
- **Aprobar es un solo paso.** La condición ("está enviado y no es mío") va en la misma operación que el cambio: si dos personas revisan a la vez, solo vale la primera.
- **Una planilla puede ser una trampa.** Un `.xlsx` es un ZIP: uno de 250 KB puede inflarse a 250 MB. Antes de abrirlo se revisan el tamaño y la posición de las celdas.
- **La foto se achica en el navegador.** Pesa menos y pierde los datos ocultos, como el lugar donde se sacó.

### AWS y n8n

- **La fila aguanta el límite de la IA.** Sin ella, la cuarta boleta del minuto daría error. Con ella, espera.
- **Un mensaje puede llegar dos veces.** SQS lo permite, así que la Lambda revisa si la foto ya se leyó y no gasta IA de nuevo.
- **Se puede dejar AWS cambiando una variable.** La API pide "un almacén" y "una fila", sin saber cuáles son. La Lambda usa los mismos servicios de NestJS: cómo se lee una boleta está escrito una sola vez.
- **Cada parte de AWS tiene solo los permisos que usa.** La Lambda puede mirar las fotos, pero no guardar ni borrar. La prueba local también lo revisa.
- **n8n decide cuándo y qué decir; la API pone los datos.** El mensaje y los días de espera se cambian sin tocar código. GitHub Actions lo enciende cada mañana, corre los flujos y lo apaga.
- **Correr dos veces no repite avisos.** Un índice único permite un recordatorio por día y un resumen por semana para cada persona.

### La publicación

- **La API se junta en un solo archivo para Vercel.** NestJS 12 usa el formato nuevo de módulos (ESM) y la API el anterior (CommonJS). Node los mezcla sin problema, pero Vercel no lo permite. `npm run build:vercel` usa esbuild, igual que la Lambda.
- **La IP del visitante solo se cree en Vercel**, que la anota y no deja cambiarla. En otro lugar cualquiera podría inventarla y saltarse el límite de entradas.

### La página

- **El amarillo significa "mira esto".** Es el destacador: marca lo pendiente, los avisos y lo que la IA no pudo leer. Los estados se ven como timbres de tinta y también van escritos, para no depender del color.
- **En el celular el menú va abajo**, al alcance del pulgar, porque ahí es donde se sacan las fotos.
- **La API manda qué se puede hacer con cada gasto** y la página muestra los botones según eso. El formulario revisa los campos para avisar rápido, pero la API vuelve a revisar todo.

## Limitaciones conocidas

- La IA gratis lee 2 o 3 boletas por minuto, y hay un tope diario entre todos los visitantes.
- Sin la fila de AWS, si llegan más boletas de las que la IA alcanza a leer, la foto se guarda y los datos se escriben a mano.
- Una foto que no es una boleta se avisa, pero igual queda guardada hasta 24 horas. Solo la ve quien la subió.
- Solo lee fotos, no archivos PDF.
- La medición usa boletas inventadas: falta repetirla con boletas reales de papel.
- Con AWS, una foto en S3 puede durar hasta dos días, porque el mínimo es un día contado desde la medianoche. A las 24 horas ya nadie la puede ver.
- El servidor MCP usa una clave. Los programas que solo aceptan OAuth no se pueden conectar.

## Licencia

MIT
