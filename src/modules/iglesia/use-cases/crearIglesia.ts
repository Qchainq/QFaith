// Crear el espacio de una iglesia, y con qué se invita a ella.
//
// Se piden tres datos. El código sale del nombre: quien lo dicta en voz alta el domingo no
// quiere inventarse uno, y si está cogido se prueba con el que propone el servidor.
import { ErrorApp } from '@shared/errores/erroresApp';
import type {
  IglesiaCreada,
  RepositorioOrganizarIglesia,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { FormularioIglesiaNueva } from '../models/organizar';
import { comoCodigo, exigirTexto, nombreValido, oNada } from './loQueSeEscribe';

/** Que se pueda dictar. El servidor le añade un número si está cogido. */
const LARGO_DEL_CODIGO = 40;
const SI_NO_SALE = 'iglesia';

/** El que se propone para una iglesia que se llama así. */
export function codigoPara(nombre: string): string {
  const seguido = comoCodigo(nombre);
  // Sin partir una palabra por la mitad, si se puede.
  const cabe =
    seguido.length <= LARGO_DEL_CODIGO
      ? seguido
      : seguido.slice(0, LARGO_DEL_CODIGO + 1).replace(/-[^-]*$/, '');
  const codigo = cabe.slice(0, LARGO_DEL_CODIGO);
  return codigo.length < 2 ? SI_NO_SALE : codigo;
}

export interface DeDondeEs {
  readonly zona: string;
  readonly pais: string | null;
}

export interface IglesiaRecienCreada {
  readonly id: string;
  readonly nombre: string;
  readonly codigo: string;
}

/** Con cuántos códigos se prueba antes de rendirse. El segundo ya suele estar libre. */
const INTENTOS = 5;

export async function crearIglesia(
  repositorio: Pick<RepositorioOrganizarIglesia, 'crear'>,
  { nombre: escrito, ciudad, miNombre, codigo: elDeAntes }: FormularioIglesiaNueva,
  { zona, pais }: DeDondeEs,
  /** Con qué código se va a pedir. Se guarda antes: ver `FormularioIglesiaNueva.codigo`. */
  alProbar: (codigo: string) => void,
): Promise<IglesiaRecienCreada> {
  const nombre = exigirTexto(escrito, 'iglesia.organizar.errores.faltaNombre');
  const comun = { nombre, ciudad: oNada(ciudad), pais, zona, descripcion: null };
  const conMiNombre = { ...comun, miNombre: nombreValido(miNombre) };

  let codigo = elDeAntes === '' ? codigoPara(nombre) : elDeAntes;
  for (let intento = 0; intento < INTENTOS; intento += 1) {
    alProbar(codigo);
    const creada: IglesiaCreada = await repositorio.crear({ ...conMiNombre, codigo });
    if (!creada.cogido) return { id: creada.id, nombre, codigo: creada.codigo };
    codigo = creada.propuesta;
  }
  throw new ErrorApp({
    codigo: 'CODIGO_COGIDO',
    categoria: 'validacion',
    claveMensaje: 'iglesia.organizar.errores.codigoCogido',
    puedeReintentarse: true,
  });
}
