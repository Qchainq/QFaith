// Repositorio de notas bíblicas. **Contenido privado, cifrado.**
//
// La otra mitad del módulo. Aquí sí interviene el motor de sincronización,
// igual que en el diario o las oraciones: es contenido de la persona.
//
// La referencia (libro, capítulo, versículos) queda fuera del sobre. Es un
// compromiso consciente y anotado: permite mostrar la nota junto a su pasaje
// sin descargar y descifrar todas las notas, a cambio de revelar qué pasajes
// le interesan. Lo que piensa de ellos sigue siendo ilegible.
import { obtenerVigente } from '@shared/database/lecturaVigente';
import type { AlmacenLocal, Metadatos, RegistroLocal } from '@shared/database/tipos';
import { cifrarConservando, sobreQueSeCorrige } from '@shared/services/contenido/conservar';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, VinculoRegistro } from '@shared/services/crypto/tipos';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import { esquemaContenidoNota, type BorradorNota, type NotaBiblica } from '../models/biblia';
import type { NotaSituada } from '../models/guardado';

export const TIPO_NOTA = 'bible_notes';

export interface DependenciasRepositorioNotas {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly claveNotas: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

const numeroONulo = (valor: unknown): number | null => (typeof valor === 'number' ? valor : null);

export function crearRepositorioNotasBiblicas(dependencias: DependenciasRepositorioNotas) {
  const { motor, almacen, usuarioId } = dependencias;

  const vinculo = (entidadId: string): VinculoRegistro => ({
    usuarioId,
    tipoEntidad: TIPO_NOTA,
    entidadId,
  });

  /** De qué pasaje es. **Sin descifrar nada.** */
  function situar({ id, metadatos, actualizadoEn }: RegistroLocal): NotaSituada | null {
    const { book_code: libro, chapter_number: capitulo, translation_id: traduccion } = metadatos;
    if (typeof libro !== 'string' || typeof capitulo !== 'number') return null;
    return {
      id,
      libro,
      capitulo,
      versiculoInicio: numeroONulo(metadatos.verse_start),
      versiculoFin: numeroONulo(metadatos.verse_end),
      traduccionId: typeof traduccion === 'string' ? traduccion : null,
      actualizadaEn: actualizadoEn,
    };
  }

  function aNota(registro: RegistroLocal): NotaBiblica | null {
    let contenido;
    try {
      contenido = esquemaContenidoNota.parse(
        JSON.parse(
          descifrar({
            sobre: registro.sobre,
            clave: dependencias.claveNotas(),
            vinculo: vinculo(registro.id),
          }),
        ),
      );
    } catch {
      return null;
    }

    const situada = situar(registro);
    return situada === null ? null : { ...situada, ...contenido, creadaEn: registro.creadoEn };
  }

  function metadatosDe(borrador: BorradorNota): Metadatos {
    return {
      translation_id: borrador.traduccionId ?? null,
      book_code: borrador.libro,
      chapter_number: borrador.capitulo,
      verse_start: borrador.versiculoInicio,
      verse_end: borrador.versiculoFin,
    };
  }

  /** Lo último que se tocó, primero. */
  const loUltimoPrimero = (a: RegistroLocal, b: RegistroLocal): number =>
    b.actualizadoEn.localeCompare(a.actualizadoEn) || b.revisionRemota - a.revisionRemota;

  /** Las de toda la Biblia, para repasarlas. Sin abrir ninguna. */
  const situadas = async (): Promise<readonly NotaSituada[]> =>
    (await almacen.listar(TIPO_NOTA)).map(situar).filter((una): una is NotaSituada => una !== null);

  /** Notas de un capítulo concreto, para mostrarlas junto al texto. */
  async function delCapitulo(libro: string, capitulo: number): Promise<readonly NotaBiblica[]> {
    return (await almacen.listar(TIPO_NOTA))
      .filter(
        ({ metadatos }) => metadatos.book_code === libro && metadatos.chapter_number === capitulo,
      )
      .sort(loUltimoPrimero)
      .map(aNota)
      .filter((nota): nota is NotaBiblica => nota !== null);
  }

  /** La nota, o `null` si ya no está o está en la papelera. */
  async function nota(id: string): Promise<NotaBiblica | null> {
    const registro = await obtenerVigente(almacen, TIPO_NOTA, id);
    return registro === null ? null : aNota(registro);
  }

  async function guardar(borrador: BorradorNota): Promise<NotaBiblica> {
    const id = borrador.id ?? generarUuid();

    const registro = await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_NOTA,
      sobre: cifrarConservando({
        esquema: esquemaContenidoNota,
        contenido: { texto: borrador.texto },
        habia: await sobreQueSeCorrige(almacen, TIPO_NOTA, id, borrador.marca),
        clave: dependencias.claveNotas(),
        claveHash: dependencias.claveHash(),
        vinculo: vinculo(id),
      }),
      metadatos: metadatosDe(borrador),
      marca: borrador.marca,
    });

    const guardada = aNota(registro);
    if (guardada === null) {
      throw new Error('La nota recién guardada no se puede releer');
    }
    return guardada;
  }

  async function eliminar(id: string): Promise<void> {
    await motor.registrarEliminacionLocal(TIPO_NOTA, id);
  }

  return { situadas, delCapitulo, nota, guardar, eliminar };
}

export type RepositorioNotasBiblicas = ReturnType<typeof crearRepositorioNotasBiblicas>;
