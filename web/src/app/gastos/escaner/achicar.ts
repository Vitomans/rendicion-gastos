const LADO_MAXIMO = 1400;

/**
 * Achica una imagen y la convierte a JPG antes de subirla: pesa menos y la IA la lee igual.
 * Al dibujarla de nuevo también se pierden los datos ocultos de la foto, como el lugar donde se sacó.
 */
export async function achicar(direccion: string): Promise<Blob> {
  const imagen = new Image();
  imagen.src = direccion;
  await imagen.decode();

  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.naturalWidth, imagen.naturalHeight));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(imagen.naturalWidth * escala));
  lienzo.height = Math.max(1, Math.round(imagen.naturalHeight * escala));
  const pincel = lienzo.getContext('2d');
  if (!pincel) throw new Error('El navegador no puede dibujar la imagen');
  // Un PNG transparente quedaría negro en JPG
  pincel.fillStyle = '#fff';
  pincel.fillRect(0, 0, lienzo.width, lienzo.height);
  pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);

  return new Promise((listo, falla) =>
    lienzo.toBlob(
      (foto) => (foto ? listo(foto) : falla(new Error('No se pudo crear el JPG'))),
      'image/jpeg',
      0.82,
    ),
  );
}
