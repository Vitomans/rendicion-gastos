// Crea o actualiza lo de AWS (plantilla.yaml) y sube el código de la Lambda.
// Lee la conexión a MongoDB y la clave de Groq del .env. Lo usan probar.mjs y "npm run aws:publicar".
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import {
  CloudFormationClient,
  CreateStackCommand,
  DescribeStacksCommand,
  UpdateStackCommand,
  waitUntilStackCreateComplete,
  waitUntilStackUpdateComplete,
} from '@aws-sdk/client-cloudformation';
import {
  LambdaClient,
  UpdateFunctionCodeCommand,
  waitUntilFunctionUpdatedV2,
} from '@aws-sdk/client-lambda';
import { empaquetar } from './empaquetar.mjs';

export const PILA = 'cuadra';

export async function publicar({ MONGODB_URI, IA, GROQ_API_KEY = '' }, conexion = {}) {
  const zip = await empaquetar();
  const nube = new CloudFormationClient(conexion);
  const pila = {
    StackName: PILA,
    TemplateBody: await readFile(new URL('plantilla.yaml', import.meta.url), 'utf8'),
    Capabilities: ['CAPABILITY_IAM'],
    Parameters: Object.entries({ MongoUri: MONGODB_URI, IA, GroqApiKey: GROQ_API_KEY }).map(
      ([ParameterKey, ParameterValue]) => ({ ParameterKey, ParameterValue }),
    ),
  };
  const espera = [
    { client: nube, maxWaitTime: 300, minDelay: 2, maxDelay: 5 },
    { StackName: PILA },
  ];
  if (await existe(nube)) {
    try {
      await nube.send(new UpdateStackCommand(pila));
      await waitUntilStackUpdateComplete(...espera);
    } catch (error) {
      // Si la plantilla no cambió, AWS responde con un error. No lo es.
      if (!/no updates/i.test(error.message)) throw error;
    }
  } else {
    await nube.send(new CreateStackCommand(pila));
    await waitUntilStackCreateComplete(...espera);
  }
  const { Stacks } = await nube.send(new DescribeStacksCommand({ StackName: PILA }));
  const salidas = Object.fromEntries(Stacks[0].Outputs.map((s) => [s.OutputKey, s.OutputValue]));

  const lambda = new LambdaClient(conexion);
  const FunctionName = salidas.Lectora;
  await lambda.send(new UpdateFunctionCodeCommand({ FunctionName, ZipFile: zip }));
  await waitUntilFunctionUpdatedV2({ client: lambda, maxWaitTime: 60 }, { FunctionName });
  return { ...salidas, region: await nube.config.region(), peso: zip.length };
}

async function existe(nube) {
  try {
    await nube.send(new DescribeStacksCommand({ StackName: PILA }));
    return true;
  } catch (error) {
    if (/does not exist/i.test(error.message)) return false;
    throw error;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { peso, ...salidas } = await publicar(process.env);
  console.log(`Código subido: ${(peso / 1e6).toFixed(1)} MB. Para el .env de la API:`);
  console.log(
    `FILA=aws\nREGION_AWS=${salidas.region}\nBUCKET_FOTOS=${salidas.BucketFotos}\nURL_FILA=${salidas.UrlFila}`,
  );
  console.log(
    `Falta crear una clave para el usuario ${salidas.UsuarioApi} (CLAVE_AWS_ID y CLAVE_AWS).`,
  );
}
