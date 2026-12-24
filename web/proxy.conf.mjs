// La página pide todo a su misma dirección y esto lo pasa a la API
export default {
  '/api': { target: `http://localhost:${process.env.PUERTO_API ?? 4100}` },
};
