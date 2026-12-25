# Cuadra · Rendición de gastos con IA

> **En construcción.** Ya se puede escanear una boleta, importar una planilla Excel, enviar y aprobar gastos, ver reportes, hacer preguntas, recibir avisos automáticos y conectar tu propio asistente de IA.

Un trabajador sube la foto de una boleta, la IA lee los datos, el sistema revisa las reglas y una persona aprueba. Es un proyecto de demostración con datos inventados.

## Tecnologías

- **Página:** Angular y TypeScript
- **API:** NestJS y Mongoose
- **Base de datos:** MongoDB
- **IA:** LangChain con dos modelos en Groq: Qwen 3.8 lee las fotos y gpt-oss-20b entiende las preguntas
- **Nube:** AWS (S3, SQS y Lambda), creado con una plantilla de CloudFormation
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

## La fila en AWS

La IA gratis lee 2 o 3 boletas por minuto. Con `FILA=aws`, las fotos esperan su turno en vez de fallar:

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

Ninguno usa la IA de verdad.

Necesitan MongoDB encendido, menos los unitarios.

```bash
cd api && npm test            # unitarios
cd api && npm run test:e2e    # la API con MongoDB
cd web && npm test            # la página
cd web && npx playwright install chromium && npm run e2e   # todo junto, en un navegador
node --env-file=api/.env n8n/probar.mjs   # los flujos con n8n de verdad (con la API encendida)
cd api && npm run aws:probar  # S3, la fila y la Lambda, en un AWS de mentira
```

## Decisiones técnicas

- **Cada visitante tiene su espacio.** Al entrar se crea uno con gastos inventados, y todas las consultas filtran por él. Un gasto de otro espacio responde 404, igual que uno que no existe.
- **Los datos se borran solos.** La sesión y sus gastos tienen la misma fecha de vencimiento, a las 24 horas, y un índice TTL de MongoDB los elimina.
- **La sesión se guarda en la base de datos.** La cookie lleva una clave al azar que el JavaScript de la página no puede leer, y en MongoDB queda solo su huella. Al salir, la sesión deja de servir en el momento.
- **Todas las rutas piden sesión**, salvo las marcadas como públicas. Si alguien agrega una ruta y olvida protegerla, queda cerrada.
- **Las reglas avisan y las personas deciden.** Documento repetido, sobre el límite, fecha vieja, RUT inválido o IVA que no calza: cada regla es una función sin base de datos, fácil de probar, y ninguna impide enviar.
- **Aprobar es un solo paso en MongoDB.** La condición ("está enviado y no es mío") va en la misma operación que el cambio: si dos personas revisan a la vez, solo vale la primera.
- **La IA lee y el código decide.** La IA solo copia lo que ve. Después, el código revisa cada dato: si el RUT, la fecha o el IVA no calzan, lo marca para que la persona lo mire. Si la IA toma el efectivo como total, lo corrige con el vuelto.
- **Lo que no se ve queda vacío.** Un campo malo se descarta solo, sin perder la lectura entera.
- **Si la IA falla, se sigue a mano.** La foto ya quedó guardada y el formulario se abre igual, con la explicación.
- **La cuota gratis se reparte.** Hay un tope de lecturas por visitante y otro por día. Revisar el tope y sumar es un solo paso en MongoDB, así dos pedidos a la vez no se lo saltan. LangChain no reintenta, porque cada intento gastaría cuota.
- **La fila aguanta el límite de la IA.** Sin ella, la cuarta boleta del minuto daría error. Con ella, espera. La Lambda toma de a una foto y nunca corren más de dos a la vez.
- **Un mensaje puede llegar dos veces.** SQS lo permite, así que la Lambda revisa si la foto ya se leyó y no gasta IA de nuevo.
- **La Lambda y la API comparten el código.** La Lambda levanta los mismos servicios de NestJS, sin las rutas. Cómo se lee una boleta está escrito una sola vez.
- **Se puede dejar AWS cambiando una variable.** La API pide "un almacén" y "una fila", sin saber cuáles son.
- **En AWS, cada parte tiene solo los permisos que usa.** La Lambda puede mirar las fotos, pero no guardar ni borrar; la API puede poner en la fila, pero no sacar. La prueba local también revisa los permisos.
- **Una foto en S3 puede durar hasta dos días.** Un día es lo mínimo que permite S3 y cuenta desde la medianoche. A las 24 horas ya nadie la puede ver, y al salir se borra en el momento.
- **La foto se achica en el navegador.** Pesa menos, y al dibujarla de nuevo pierde los datos ocultos, como el lugar donde se sacó. La API reconoce la imagen por sus primeros bytes y no por su nombre.
- **El lector se puede cambiar.** NestJS entrega el de Groq o el de mentira según el `.env`, y el resto de la API no se entera.
- **Las boletas de ejemplo no gastan cuota.** La página las dibuja con la fecha de ayer y la API ya tiene guardado lo que la IA leyó en ellas.
- **Importar Excel tiene dos pasos y la API no recuerda nada entre ellos.** Primero muestra qué entendió de cada fila. Al guardar, la página manda el archivo otra vez con las filas elegidas, y todo se revisa de nuevo con las mismas reglas del formulario.
- **Una planilla puede ser una trampa.** Un `.xlsx` es un ZIP: uno de 250 KB puede inflarse a 250 MB, y una sola celda en la última columna hace reservar más de 1 GB. Antes de abrirla se revisan el tamaño y la posición de las celdas.
- **La IA traduce la pregunta y MongoDB saca la cuenta.** La IA convierte "¿cuánto gastamos en taxi este mes?" en una consulta con forma fija (qué medir, categoría, fechas). La suma y la frase de respuesta las hace el código, así que la IA no puede inventar un número.
- **Si no se puede responder entera, no se responde.** La IA debe declarar qué parte de la pregunta no cabe en la consulta ("los fines de semana"). Ignorarla daría un número equivocado que parece correcto. Además, la página muestra siempre qué se buscó.
- **Una pregunta no puede saltarse los permisos.** El filtro de lo que cada persona puede ver lo pone la API, no la IA: un trabajador que pregunta por un compañero no encuentra nada.
- **n8n decide cuándo y qué decir; la API pone los datos.** Cuántos días esperar y el texto del mensaje se cambian en n8n, sin tocar código. Las sumas y las reglas siguen en la API, con sus tests.
- **n8n no está prendido todo el día.** GitHub Actions lo enciende cada mañana, corre los flujos y lo apaga. Es gratis, y si un flujo falla, GitHub avisa.
- **Correr dos veces no repite avisos.** Un índice único en MongoDB permite un recordatorio por día y un resumen por semana para cada persona.
- **n8n entra con una clave y solo a sus tres rutas.** La clave se guarda como credencial, no en los flujos. Lo que n8n escribe en pantalla tampoco se publica, porque los registros de GitHub son públicos.
- **Los primeros avisos son ejemplos y lo dicen.** n8n corre una vez al día y una visita dura minutos. El primer aviso de verdad reemplaza al de ejemplo.
- **El asistente propone y la persona decide.** Por MCP se puede leer y crear borradores. Enviar, aprobar, rechazar y borrar no existen como herramientas: aunque una boleta traiga texto que intente dar órdenes, no hay nada peligroso que ejecutar.
- **El asistente entra como una persona.** Su clave dice quién es, y usa los mismos servicios que la página, con los mismos permisos. En la base de datos queda solo la huella de la clave.
- **Por MCP no se gasta la IA de Cuadra.** El asistente arma la consulta, MongoDB suma y una condición que no existe se rechaza.
- **El servidor MCP no recuerda nada entre pedidos.** Se arma uno por pedido, así funciona también donde la API no está siempre encendida.
- **La API decide y la página ayuda.** El formulario revisa los campos para avisar rápido, pero la API vuelve a revisar todo.

## Licencia

MIT
