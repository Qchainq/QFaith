import { ErrorApp } from '@shared/errores/erroresApp';

/** Lo escrito no se puede guardar así. `falta` es la clave de `predicaciones.errores`. */
export function noVale(falta: string): never {
  throw new ErrorApp({
    codigo: 'PREDICACION_INVALIDA',
    categoria: 'validacion',
    claveMensaje: `predicaciones.errores.${falta}`,
    puedeReintentarse: false,
  });
}
