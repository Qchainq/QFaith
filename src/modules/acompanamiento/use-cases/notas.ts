// Las notas protegidas: cerrar y abrir lo de dentro.
//
// Quien llama ya ha comprobado que es la persona: esto solo abre el sobre. Va con la misma clave
// que lo demás de la agenda y un vínculo distinto, así que el de fuera y el de dentro no se
// pueden confundir.
import { ErrorApp } from '@shared/errores/erroresApp';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ConMarca } from '@shared/database/tipos';
import type { ClaveContenido, VinculoRegistro } from '@shared/services/crypto/tipos';
import type { LlaveDeContenido } from '@shared/services/contenido/abrirContenido';
import { conservando } from '@shared/services/contenido/conservar';
import type { DependenciasDeSesion } from '@shared/services/contenido/repositorioCifrado';

import {
  esquemaDentroDeNota,
  esquemaNota,
  LARGO_DE_UNA_NOTA,
  type ContenidoNota,
  type DentroDeNota,
} from '../models/registros';
import { noCabe } from '../models/topes';
import type { RepositorioRegistros } from '../repositories/repositorioRegistros';

type Llave = Pick<DependenciasDeSesion, 'usuarioId' | 'clave' | 'claveHash'>;

const vinculo = ({ usuarioId }: Pick<Llave, 'usuarioId'>, selloId: string): VinculoRegistro => ({
  usuarioId,
  tipoEntidad: 'accompaniment_records/nota',
  entidadId: selloId,
});

const ilegible = (): ErrorApp =>
  // Ni cuál ni por qué (invariante 2).
  new ErrorApp({
    codigo: 'CONTENIDO_ILEGIBLE',
    categoria: 'cifrado',
    claveMensaje: 'contenido.ilegible',
    puedeReintentarse: false,
  });

/** Lo de dentro tal como está, y lo que esta versión entiende de ello. */
function abrirDentro(
  llave: Pick<Llave, 'usuarioId' | 'clave'>,
  { selloId, sobre }: Pick<ContenidoNota, 'selloId' | 'sobre'>,
): { readonly crudo: Readonly<Record<string, unknown>>; readonly dentro: DentroDeNota } {
  // Fuera del intento: que falte la clave porque la aplicación se ha bloqueado no dice que la
  // nota no se pueda leer.
  const clave: ClaveContenido = llave.clave();
  try {
    const texto = descifrar({ sobre, clave, vinculo: vinculo(llave, selloId) });
    const crudo = JSON.parse(texto) as Readonly<Record<string, unknown>>;
    return { crudo, dentro: esquemaDentroDeNota.parse(crudo) };
  } catch {
    throw ilegible();
  }
}

/** Lanza si no se puede: de una nota no se enseña media. */
export const abrirNota = (
  llave: Pick<Llave, 'usuarioId' | 'clave'>,
  nota: Pick<ContenidoNota, 'selloId' | 'sobre'>,
): DentroDeNota => abrirDentro(llave, nota).dentro;

export interface NotaEscrita extends DentroDeNota, ConMarca {
  /** De la que se corrige. */
  readonly id?: string | undefined;
  readonly personaId: string;
  readonly dia: string;
  readonly repasar: string | null;
}

export function guardarNota(
  llave: Llave,
  repositorio: Pick<RepositorioRegistros, 'guardar' | 'loQueSeCorrige' | 'porTurno'>,
  { id, personaId, dia, repasar, texto, consentimiento, marca }: NotaEscrita,
): Promise<string> {
  return repositorio.porTurno(async () => {
    const habia = id === undefined ? null : await repositorio.loQueSeCorrige(id, marca);
    // Si lo de dentro no se abre, tampoco se escribe encima: se perdería sin saber qué era.
    const antes = habia?.clase === 'nota' ? abrirDentro(llave, habia) : null;
    const dentro: DentroDeNota = { texto: texto.trim(), consentimiento };
    const cabeDentro =
      dentro.texto.length <= LARGO_DE_UNA_NOTA || dentro.texto === antes?.dentro.texto;
    if (dentro.texto === '' || !cabeDentro) throw noCabe();

    const selloId = generarUuid();
    const contenido: ContenidoNota = {
      clase: 'nota',
      personaId,
      dia,
      repasar,
      selloId,
      sobre: cifrar({
        contenido: JSON.stringify(conservando(antes?.crudo, antes?.dentro ?? null, dentro)),
        clave: llave.clave(),
        claveHash: llave.claveHash(),
        vinculo: vinculo(llave, selloId),
      }),
    };
    const guardada = await repositorio.guardar({
      ...(id === undefined ? {} : { id }),
      contenido,
      marca,
    });
    return guardada.id;
  });
}

/**
 * Una nota, abierta para la copia que la persona se lleva. Lo que no es una nota sale como está,
 * y `undefined` es que hay una y no se puede abrir.
 */
export function abrirNotaParaLlevar(
  { usuarioId, claveDeDominio }: LlaveDeContenido,
  contenido: unknown,
): unknown {
  if (typeof contenido !== 'object' || contenido === null) return contenido;
  if (!('clase' in contenido) || contenido.clase !== 'nota') return contenido;
  const { data: nota } = esquemaNota.safeParse(contenido);
  if (nota === undefined) return undefined;
  const { selloId: _selloId, sobre: _sobre, ...fuera } = contenido as Record<string, unknown>;
  try {
    const llave = { usuarioId, clave: () => claveDeDominio('agenda') };
    return { ...fuera, ...abrirDentro(llave, nota).crudo };
  } catch {
    return undefined;
  }
}
