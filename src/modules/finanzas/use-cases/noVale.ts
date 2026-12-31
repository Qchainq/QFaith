// Lo que falta en un formulario, dicho con su clave de i18n.
import { ErrorApp } from '@shared/errores/erroresApp';

/** `clave` es entera: «finanzas.pagos.errores.sinNombre». */
export function noVale(clave: string): never {
  throw new ErrorApp({
    codigo: 'FINANZAS_SIN_COMPLETAR',
    categoria: 'validacion',
    claveMensaje: clave,
    puedeReintentarse: false,
  });
}
