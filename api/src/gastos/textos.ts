/** Para comparar textos: "Alimentación " y "alimentacion" son lo mismo. */
export const simplificar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
