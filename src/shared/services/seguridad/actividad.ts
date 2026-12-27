// Cuándo se usó la aplicación por última vez.
//
// Vive en memoria y en un solo sitio porque lo alimentan dos fuentes que no se
// conocen: los toques en la pantalla y las teclas. Las teclas hacen falta
// aparte: el teclado es del sistema y pulsarlo no llega como un toque, así que
// sin ellas la pantalla se bloquearía a quien lleva un minuto escribiendo.
//
// Solo guarda un instante. Nunca qué se tocó ni qué se escribió.

let ultimaMs = 0;

export function registrarActividad(ahoraMs: number = Date.now()): void {
  ultimaMs = ahoraMs;
}

export function ultimaActividadMs(): number {
  return ultimaMs;
}
