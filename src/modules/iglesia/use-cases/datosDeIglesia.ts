// Los datos de la iglesia y su código, para quien la administra.
import { ErrorApp } from '@shared/errores/erroresApp';
import { exigirQueNoHiera } from '@shared/services/contenido/loQueHiere';
import type {
  DatosDeIglesia,
  FichaDeIglesia,
  RepositorioOrganizarIglesia,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import { esquemaCodigoIglesia } from '../models/iglesia';
import type { FormularioDatos } from '../models/organizar';
import { codigoDeLoEscrito, direccionWeb, exigirTexto, noVale, oNada } from './loQueSeEscribe';

export const formularioDeDatos = (ficha: FichaDeIglesia): FormularioDatos => ({
  nombre: ficha.nombre,
  ciudad: ficha.ciudad ?? '',
  descripcion: ficha.descripcion ?? '',
  direccion: ficha.direccion ?? '',
  correo: ficha.correo ?? '',
  web: ficha.web ?? '',
  zona: ficha.zona,
});

function correoValido(escrito: string): string | null {
  const correo = oNada(escrito);
  // La misma forma que exige el servidor.
  if (correo !== null && !/^[^\s@]+@[^\s@]+$/.test(correo)) {
    throw noVale('iglesia.organizar.errores.correoMal');
  }
  return correo;
}

export const datosQueSeGuardan = (
  escrito: FormularioDatos,
  { pais }: Pick<FichaDeIglesia, 'pais'>,
): DatosDeIglesia => ({
  nombre: exigirTexto(escrito.nombre, 'iglesia.organizar.errores.faltaNombre'),
  ciudad: oNada(escrito.ciudad),
  // No se pregunta: viene del teléfono de quien la creó, y se queda como está.
  pais,
  descripcion: oNada(escrito.descripcion),
  zona: escrito.zona,
  direccion: oNada(escrito.direccion),
  correo: correoValido(escrito.correo),
  web: direccionWeb(escrito.web, 'iglesia.organizar.errores.webMal'),
});

export type CambioDeCodigo =
  { readonly cogido: false } | { readonly cogido: true; readonly propuesta: string };

/** Con el que ya tiene otra iglesia no se cambia nada, y se propone uno que está libre. */
export async function cambiarElCodigo(
  repositorio: Pick<RepositorioOrganizarIglesia, 'cambiarCodigo'>,
  iglesiaId: string,
  escrito: string,
): Promise<CambioDeCodigo> {
  const validado = esquemaCodigoIglesia.safeParse(codigoDeLoEscrito(escrito));
  if (!validado.success) {
    throw new ErrorApp({
      codigo: 'CODIGO_IGLESIA_INVALIDO',
      categoria: 'validacion',
      claveMensaje: 'iglesia.organizar.errores.codigoMal',
      puedeReintentarse: false,
    });
  }
  exigirQueNoHiera(validado.data);
  const cambiado = await repositorio.cambiarCodigo(iglesiaId, validado.data);
  return cambiado.cogido ? { cogido: true, propuesta: cambiado.propuesta } : { cogido: false };
}
