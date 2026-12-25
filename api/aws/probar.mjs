// Prueba el recorrido completo sin una cuenta de AWS: crea todo con la plantilla en un AWS de mentira
// (Floci), enciende la API con FILA=aws, sube una foto y espera a que la Lambda la lea.
// Necesita Docker. Desde api/: npm run aws:probar
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { setTimeout as esperar } from 'node:timers/promises';
import { CreateAccessKeyCommand, IAMClient } from '@aws-sdk/client-iam';
import { ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { GetQueueAttributesCommand, SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import { publicar } from './publicar.mjs';

const PUERTO = 4120;
const API = `http://localhost:${PUERTO}/api`;
const REGION = 'us-east-1';
const BASE = 'gastos_aws';
const JPG = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.from('una foto de mentira')]);

// El SDK lee esta variable solo: todo lo de este script va al AWS de mentira
process.env.AWS_ENDPOINT_URL = 'http://localhost:4566';
const conexion = { region: REGION, credentials: { accessKeyId: 'test', secretAccessKey: 'test' } };
const compose = (...orden) =>
  execFileSync('docker', ['compose', '--profile', 'aws', ...orden], { stdio: 'inherit' });

async function hasta(que, revisar, segundos = 40) {
  const limite = Date.now() + segundos * 1000;
  for (;;) {
    const listo = await revisar().catch(() => null);
    if (listo) return listo;
    if (Date.now() > limite) throw new Error(`Pasaron ${segundos} s y no ocurrió: ${que}`);
    await esperar(300);
  }
}

compose('up', '-d', '--wait', 'db', 'aws');
let api;
try {
  console.time('Crear todo en AWS');
  const { BucketFotos, UrlFila, UsuarioApi, peso } = await publicar(
    // La Lambda corre en otro contenedor: ahí MongoDB se llama "db"
    { MONGODB_URI: `mongodb://db:27017/${BASE}`, IA: 'mentira' },
    conexion,
  );
  console.timeEnd('Crear todo en AWS');
  console.log(`La Lambda pesa ${(peso / 1e6).toFixed(1)} MB`);

  // La API usa su propio usuario, con sus pocos permisos
  const { AccessKey } = await new IAMClient(conexion).send(
    new CreateAccessKeyCommand({ UserName: UsuarioApi }),
  );
  api = spawn(process.execPath, ['dist/main'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: PUERTO,
      MONGODB_URI: `mongodb://localhost:27017/${BASE}`,
      IA: 'mentira',
      FILA: 'aws',
      REGION_AWS: REGION,
      BUCKET_FOTOS: BucketFotos,
      URL_FILA: UrlFila,
      CLAVE_AWS_ID: AccessKey.AccessKeyId,
      CLAVE_AWS: AccessKey.SecretAccessKey,
    },
  });
  await hasta('la API responde', async () => (await fetch(`${API}/salud`)).ok);

  let cookie = '';
  async function pedir(metodo, ruta, cuerpo) {
    const esJson = cuerpo && !(cuerpo instanceof FormData);
    const respuesta = await fetch(API + ruta, {
      method: metodo,
      headers: { cookie, ...(esJson && { 'Content-Type': 'application/json' }) },
      body: esJson ? JSON.stringify(cuerpo) : cuerpo,
    });
    assert.ok(
      respuesta.ok,
      `${metodo} ${ruta}: ${respuesta.status} ${await respuesta.clone().text()}`,
    );
    return respuesta;
  }
  const entrada = await pedir('POST', '/sesion', { rol: 'trabajador' });
  cookie = entrada.headers.getSetCookie()[0].split(';')[0];

  async function subir() {
    const cuerpo = new FormData();
    cuerpo.set('foto', new Blob([JPG]), 'boleta.jpg');
    const subida = await (await pedir('POST', '/boletas', cuerpo)).json();
    assert.equal(subida.leyendo, true, `La foto no entró a la fila: ${subida.problema}`);
    return hasta('la Lambda lee la foto', async () => {
      const lectura = await (await pedir('GET', `/boletas/${subida.foto}`)).json();
      return !lectura.leyendo && lectura;
    });
  }
  const guardadas = async () =>
    (
      await new S3Client({ ...conexion, forcePathStyle: true }).send(
        new ListObjectsV2Command({ Bucket: BucketFotos }),
      )
    ).KeyCount;

  console.time('Primera foto (la Lambda parte de cero)');
  const { foto, datos } = await subir();
  console.timeEnd('Primera foto (la Lambda parte de cero)');
  assert.equal(datos.proveedor, 'Almacén de Mentira');
  console.time('Segunda foto');
  await subir();
  console.timeEnd('Segunda foto');

  const gasto = await (await pedir('POST', '/gastos', { ...datos, foto })).json();
  const vista = await pedir('GET', `/gastos/${gasto.id}/foto`);
  assert.deepEqual(Buffer.from(await vista.arrayBuffer()), JPG);
  assert.equal(await guardadas(), 2);
  await pedir('DELETE', `/gastos/${gasto.id}`);
  assert.equal(await guardadas(), 1, 'borrar el gasto no borró su foto');
  await pedir('DELETE', '/sesion');
  assert.equal(await guardadas(), 0, 'al salir quedaron fotos');
  console.log('Las fotos se guardan en S3, se ven y se borran.');

  // Un mensaje que falla no se pierde: queda oculto un minuto y vuelve a la fila
  const sqs = new SQSClient(conexion);
  await sqs.send(new SendMessageCommand({ QueueUrl: UrlFila, MessageBody: 'no se entiende' }));
  await esperar(6000);
  const { Attributes } = await sqs.send(
    new GetQueueAttributesCommand({ QueueUrl: UrlFila, AttributeNames: ['All'] }),
  );
  assert.equal(Attributes.ApproximateNumberOfMessagesNotVisible, '1', 'el mensaje se perdió');
  console.log('Lo que falla vuelve a la fila.');
  console.log('AWS funciona de punta a punta.');
} catch (error) {
  compose('logs', '--tail', '60', 'aws');
  throw error;
} finally {
  api?.kill();
  compose('rm', '--stop', '--force', 'aws');
}
