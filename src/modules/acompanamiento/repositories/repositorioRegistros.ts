// Dónde se guarda lo de los acompañamientos.
import { leerMarca } from '@shared/database/lecturaVigente';
import type { MarcaDeVersion } from '@shared/database/tipos';
import { crearTurno } from '@shared/services/concurrencia/turno';
import { abrirContenido } from '@shared/services/contenido/abrirContenido';
import { esLoMismo } from '@shared/services/contenido/juntar';
import {
  crearRepositorioCifrado,
  type DependenciasDeSesion,
} from '@shared/services/contenido/repositorioCifrado';
import { generarUuidConClave } from '@shared/services/crypto/aleatoriedad';

import {
  esquemaAcompanamiento,
  nombreDe,
  type ConIdentidad,
  type ContenidoAcompanamiento,
  type RegistroDeAcompanamiento,
} from '../models/registros';
import { cabe, noCabe } from '../models/topes';

export const TIPO_ACOMPANAMIENTO = 'accompaniment_records';

// Leer, cambiar y volver a guardar, de una en una: dos toques seguidos leerían lo mismo, y el
// segundo se llevaría por delante lo del primero.
const porTurno = crearTurno();

export function crearRepositorioRegistros(dependencias: DependenciasDeSesion) {
  const cifrado = crearRepositorioCifrado<ContenidoAcompanamiento>({
    ...dependencias,
    tipo: TIPO_ACOMPANAMIENTO,
    esquema: esquemaAcompanamiento,
  });
  const { almacen, motor } = dependencias;

  /**
   * El mismo en todos los teléfonos. Con la clave: del identificador de una persona se podría
   * calcular, y diría a cuáles se acompaña.
   */
  const idDe = (cual: ConIdentidad): string =>
    generarUuidConClave(dependencias.claveHash(), `acompanamiento/${nombreDe(cual)}`);

  /**
   * Que lo que se guarde sea lo que se escribió. Lo que al leerlo saldría de otra manera se
   * perdería sin decirlo.
   */
  function entero<C extends ContenidoAcompanamiento>(contenido: C): C {
    const { data } = esquemaAcompanamiento.safeParse(contenido);
    const igual =
      data !== undefined &&
      Object.entries(data).every(([campo, valor]) => esLoMismo(valor, contenido[campo as keyof C]));
    if (!igual) throw noCabe();
    return contenido;
  }

  type Peticion = Parameters<typeof cifrado.guardar>[0];

  return {
    ...cifrado,
    idDe,
    porTurno,

    guardar: async (peticion: Peticion) => {
      const { id, contenido, marca } = peticion;
      const habia = id === undefined ? null : await cifrado.loQueSeCorrige(id, marca);
      if (!cabe(contenido, habia)) throw noCabe();
      return cifrado.guardar({ ...peticion, contenido: entero(contenido) });
    },

    /** Lo de dos teléfonos ya junto. Puede pasarse de lo que se deja escribir. */
    guardarJunto: async (peticion: Peticion) =>
      cifrado.guardar({ ...peticion, contenido: entero(peticion.contenido) }),

    /** Lo que hay en la papelera. Lo que no se puede abrir no sale. */
    async leerQuitados(): Promise<readonly RegistroDeAcompanamiento[]> {
      const llave = {
        usuarioId: dependencias.usuarioId,
        claveDeDominio: () => dependencias.clave(),
      };
      const todos = await almacen.listar(TIPO_ACOMPANAMIENTO, { incluirEliminados: true });
      return todos.flatMap(({ id, sobre, creadoEn, actualizadoEn, eliminadoEn }) => {
        if (eliminadoEn === null) return [];
        const abierto = abrirContenido(llave, { tipo: TIPO_ACOMPANAMIENTO, id, sobre });
        const { data } = esquemaAcompanamiento.safeParse(
          abierto.legible ? abierto.contenido : null,
        );
        return data === undefined ? [] : [{ ...data, id, creadoEn, actualizadoEn }];
      });
    },

    /** Si alguna vez hubo uno con ese identificador, esté donde esté. */
    existe: async (id: string): Promise<boolean> =>
      (await almacen.obtener(TIPO_ACOMPANAMIENTO, id)) !== null,

    /**
     * Cambia algo partiendo de lo que haya. Devuelve lo que queda. `siNoHay` a `null` es que
     * tiene que estar: si se quitó en otro teléfono, no se vuelve a crear, y contesta `null`.
     *
     * Si el cambio deja lo mismo que había, no se guarda nada.
     *
     * `marca` es la del formulario donde se ha escrito: si mientras tanto llegó otra cosa, las
     * dos se juntan o se pregunta. Sin ella, se parte de lo que haya ahora.
     */
    cambiar<C extends ContenidoAcompanamiento>(
      id: string,
      siNoHay: C | null,
      cambio: (lo: C) => C,
      deFormulario?: MarcaDeVersion,
    ): Promise<C | null> {
      return porTurno(async () => {
        // La marca antes: si algo cambia entre las dos lecturas, sobra una pregunta.
        const marca = deFormulario ?? (await leerMarca(almacen, TIPO_ACOMPANAMIENTO, id));
        // El identificador sale de lo que es, así que lo que hay es de la misma clase.
        const habia = (await cifrado.loQueSeCorrige(id, marca)) as C | null;
        const lo = habia ?? siNoHay;
        if (lo === null) return null;
        const queda = cambio(lo);
        if (esLoMismo(queda, lo)) return lo;
        if (!cabe(queda, habia)) throw noCabe();
        await cifrado.guardar({ id, contenido: entero(queda), marca });
        return queda;
      });
    },

    /** Lo que se va a la papelera con la persona, para que vuelva con ella. */
    eliminarCon: (id: string, seFueCon: string): Promise<unknown> =>
      motor.registrarEliminacionLocal(TIPO_ACOMPANAMIENTO, id, { seFueCon }),
  };
}

export type RepositorioRegistros = ReturnType<typeof crearRepositorioRegistros>;
