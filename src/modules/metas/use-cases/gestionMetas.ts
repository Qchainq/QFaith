// Lo que se puede hacer con una meta.
//
// Todo cambio espera su turno, lee lo que hay en ese momento, pone encima solo lo suyo y lo
// guarda. Se marca desde Inicio y desde la propia meta, y mientras tanto puede llegar lo de
// otro teléfono.
import type { MarcaDeVersion } from '@shared/database/tipos';
import { ErrorApp } from '@shared/errores/erroresApp';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import {
  EN_MARCHA_COMO_MUCHO,
  enMarcha,
  MARCAS_QUE_SE_GUARDAN,
  unaPorDia,
  type BorradorMeta,
  type ContenidoMeta,
  type Marca,
  type Meta,
} from '../models/meta';
import type { RepositorioMetas } from '../repositories/repositorioMetas';
import { diaEnQueLlego, enOrden } from './avance';
import { juntarMetas } from './juntarMetas';
import { noVale, prepararMeta } from './prepararMeta';

type Repositorio = Pick<
  RepositorioMetas,
  'porTurno' | 'loVigente' | 'loQueSeCorrige' | 'leer' | 'guardar'
>;

/** Se quitó en otro teléfono: escribirla la traería de vuelta sin que nadie lo pidiera. */
const yaNoEsta = (): ErrorApp =>
  new ErrorApp({
    codigo: 'META_AUSENTE',
    categoria: 'validacion',
    claveMensaje: 'notificaciones.apertura.noExiste',
    puedeReintentarse: false,
  });

/** Cinco a la vez como mucho: más que eso ya no es elegir. */
async function exigirSitio(repositorio: Repositorio, salvo?: string): Promise<void> {
  const { todos } = await repositorio.leer();
  const otras = todos.filter((meta) => meta.id !== salvo && enMarcha(meta));
  if (otras.length >= EN_MARCHA_COMO_MUCHO) throw noVale('metas.errores.yaHayCinco');
}

/**
 * Cambia una meta según lo que haya. `cambiar` devuelve cómo queda, o lo mismo que recibe si
 * no hay nada que cambiar.
 */
const cambiarSegunHaya = (
  repositorio: Repositorio,
  id: string,
  cambiar: (hay: ContenidoMeta) => ContenidoMeta | Promise<ContenidoMeta>,
): Promise<ContenidoMeta> =>
  repositorio.porTurno(async () => {
    const vigente = await repositorio.loVigente(id);
    if (vigente === null) throw yaNoEsta();
    const { contenido: hay, marca } = vigente;
    const contenido = await cambiar(hay);
    if (contenido === hay) return hay;
    return repositorio.guardar({ id, contenido, marca });
  });

/** Lo del formulario puesto sobre lo que haya, o `null` si tiene que decidir la persona. */
async function sobreLoQueHaya(
  repositorio: Repositorio,
  id: string,
  { marca, ...elegido }: Omit<BorradorMeta, 'id'>,
  hoy: string,
): Promise<{ readonly contenido: ContenidoMeta; readonly marca: MarcaDeVersion | undefined }> {
  const alAbrir = await repositorio.loQueSeCorrige(id, marca);
  const contenido = prepararMeta(elegido, alAbrir, hoy);
  const vigente = await repositorio.loVigente(id);
  // Se quitó mientras se escribía, o no estaba: de eso se encarga el motor.
  if (alAbrir === null || vigente === null) return { contenido, marca };
  // Apuntar algo desde otro sitio con el formulario abierto no es cambiar lo mismo.
  const junta = juntarMetas({ antes: alAbrir, aqui: contenido, alli: vigente.contenido });
  return junta === null ? { contenido, marca } : { contenido: junta, marca: vigente.marca };
}

/** Pone una meta nueva, o cambia una que ya está si se dice cuál. */
export const guardarMeta = (
  repositorio: Repositorio,
  { id, ...elegido }: BorradorMeta,
  hoy: string,
): Promise<Meta> =>
  repositorio.porTurno(async () => {
    const { contenido, marca } =
      id === undefined
        ? { contenido: prepararMeta(elegido, null, hoy), marca: elegido.marca }
        : await sobreLoQueHaya(repositorio, id, elegido, hoy);
    if (enMarcha(contenido)) {
      // Corregir una que ya estaba en marcha no ocupa otro sitio.
      const yaEstaba = id === undefined ? null : await repositorio.loVigente(id);
      if (yaEstaba === null || !enMarcha(yaEstaba.contenido)) await exigirSitio(repositorio, id);
    }
    return repositorio.guardar({ ...(id === undefined ? {} : { id }), contenido, marca });
  });

export interface LoQueSeApunta {
  readonly id: string;
  readonly dia: string;
  /** Ese día ya cuenta por una cita: lo que se apunta es otro encuentro, y suma. */
  readonly ademas?: boolean;
}

/**
 * «Hoy sí», o «+». En las de días, apuntar dos veces el mismo es apuntarlo una; en las demás
 * cada toque suma.
 */
export const apuntar = (
  repositorio: Repositorio,
  { id, dia, ademas = false }: LoQueSeApunta,
): Promise<ContenidoMeta> =>
  cambiarSegunHaya(repositorio, id, (hay) => {
    if (unaPorDia(hay) && hay.marcas.some((marca) => marca.dia === dia)) return hay;
    const marca: Marca = { id: generarUuid(), dia, ...(ademas ? { ademas } : {}) };
    const marcas = enOrden([...hay.marcas, marca]).slice(-MARCAS_QUE_SE_GUARDAN);
    return { ...hay, marcas, cumplida: hay.cumplida ?? diaEnQueLlego({ ...hay, marcas }) };
  });

/**
 * Quita lo apuntado. Si con eso deja de estar cumplida, vuelve a estar en marcha, aunque sean
 * seis: deshacer un toque sin querer tiene que poder hacerse siempre.
 */
export const quitarMarca = (
  repositorio: Repositorio,
  { id, marcaId }: { readonly id: string; readonly marcaId: string },
): Promise<ContenidoMeta> =>
  cambiarSegunHaya(repositorio, id, (hay) => {
    const cual = hay.marcas.find((marca) => marca.id === marcaId);
    if (cual === undefined) return hay;
    // Dos teléfonos pueden haber apuntado el mismo día, y ahí cuenta una vez: quitando solo
    // una, seguiría puesto.
    const esLaQueSobra = unaPorDia(hay)
      ? (marca: Marca) => marca.dia === cual.dia
      : (marca: Marca) => marca.id === marcaId;
    const marcas = hay.marcas.filter((marca) => !esLaQueSobra(marca));
    // La que se dio por cumplida a mano, sin haber llegado, sigue como la dejó.
    const yaNoLlega = diaEnQueLlego(hay) !== null && diaEnQueLlego({ ...hay, marcas }) === null;
    return yaNoLlega
      ? { ...hay, marcas, cumplida: null, cumplidaAMano: false }
      : { ...hay, marcas };
  });

/** «Dejarla por ahora». Se queda como está, con lo que lleve apuntado. */
export const pausar = (repositorio: Repositorio, id: string, hoy: string): Promise<ContenidoMeta> =>
  cambiarSegunHaya(repositorio, id, (hay) => (enMarcha(hay) ? { ...hay, pausada: hoy } : hay));

/** La pone otra vez en marcha, esté en pausa o cumplida. */
export const retomar = (repositorio: Repositorio, id: string): Promise<ContenidoMeta> =>
  cambiarSegunHaya(repositorio, id, async (hay) => {
    if (enMarcha(hay)) return hay;
    await exigirSitio(repositorio, id);
    // El recuerdo es de la otra vez: si vuelve a cumplirse, será otro.
    return { ...hay, pausada: null, cumplida: null, cumplidaAMano: false, recuerdo: null };
  });

/** La da por cumplida la persona, ese día. La que ya lo estaba se queda con el suyo. */
export const cumplir = (
  repositorio: Repositorio,
  { id, dia }: { readonly id: string; readonly dia: string },
): Promise<ContenidoMeta> =>
  cambiarSegunHaya(repositorio, id, (hay) =>
    hay.cumplida === null ? { ...hay, pausada: null, cumplida: dia, cumplidaAMano: true } : hay,
  );

/**
 * Escribe lo que ha cambiado solo, en otro módulo: el día en que llegó, o `null` si ya no lo
 * está. Lo que la persona dio por cumplido no se toca. Vuelve a estar en marcha aunque sean
 * seis: no lo ha elegido ahora nadie.
 */
export const anotar = (
  repositorio: Repositorio,
  { id, dia }: { readonly id: string; readonly dia: string | null },
): Promise<ContenidoMeta> =>
  cambiarSegunHaya(repositorio, id, (hay) => {
    if (dia !== null) {
      return hay.cumplida === null ? { ...hay, pausada: null, cumplida: dia } : hay;
    }
    return hay.cumplida === null || hay.cumplidaAMano ? hay : { ...hay, cumplida: null };
  });

/** Ya está en el Memorial: la próxima vez se abre ese recuerdo, y no se empieza otro. */
export const anotarRecuerdo = (
  repositorio: Repositorio,
  { id, recuerdo }: { readonly id: string; readonly recuerdo: string },
): Promise<ContenidoMeta> => cambiarSegunHaya(repositorio, id, (hay) => ({ ...hay, recuerdo }));
