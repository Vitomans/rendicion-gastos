import type { Entorno } from './entorno';

/**
 * Cómo se conecta el SDK de AWS. La API usa las claves del .env. La Lambda no lleva claves: si faltan,
 * el SDK usa los permisos de su rol.
 */
export function conexionAws(entorno: Pick<Entorno, 'REGION_AWS' | 'CLAVE_AWS_ID' | 'CLAVE_AWS'>) {
  const { REGION_AWS: region, CLAVE_AWS_ID: accessKeyId, CLAVE_AWS: secretAccessKey } = entorno;
  return {
    region,
    ...(accessKeyId && secretAccessKey && { credentials: { accessKeyId, secretAccessKey } }),
  };
}
