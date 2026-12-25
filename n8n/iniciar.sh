#!/bin/sh
# Corre dentro del contenedor de n8n. Carga la clave y los flujos de esta carpeta, y después:
#   ejecutar   corre los dos flujos una vez y se apaga (así lo usa GitHub Actions)
#   editor     deja abierto el editor en http://localhost:5678
set -eu

if [ -z "${CLAVE_N8N:-}" ]; then
  echo "Falta CLAVE_N8N: es la misma de api/.env"
  exit 1
fi

# La clave se guarda como credencial de n8n: no aparece en los flujos ni en sus archivos
credencial=$(mktemp)
node -e 'console.log(JSON.stringify([{
  id: "cuadraClaveN8n01", name: "Clave de Cuadra", type: "httpBearerAuth",
  data: { token: process.env.CLAVE_N8N },
}]))' > "$credencial"
cargar() {
  n8n import:credentials --input="$credencial" && n8n import:workflow --separate --input=/cuadra/flujos
}
# La primera vez n8n crea su base de datos y escribe cientos de líneas: solo interesan si falla
if ! cargar > /tmp/carga.txt 2>&1; then
  tail -n 20 /tmp/carga.txt
  exit 1
fi
rm "$credencial"

if [ "$1" = editor ]; then exec n8n start; fi

# n8n escribe en pantalla los datos que pasan por el flujo, y en GitHub eso sería público.
# Se guarda aparte y solo se dice cómo terminó.
fallas=0
for flujo in cuadraPendiente1 cuadraSemana0001; do
  if n8n execute --id="$flujo" > /tmp/salida.txt 2>&1; then
    echo "$flujo: listo"
  else
    echo "$flujo: falló"
    fallas=1
    if [ "${VER_DETALLE:-}" = si ]; then cat /tmp/salida.txt; fi
  fi
done
exit $fallas
