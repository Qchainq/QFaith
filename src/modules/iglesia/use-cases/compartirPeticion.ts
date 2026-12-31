// Compartir una petición, y leer las que comparten otras personas.
//
// La regla que gobierna todo el archivo: **compartir es crear una copia cifrada
// para alguien, nunca conceder acceso a lo propio.** Por eso aquí se sella el
// contenido antes de subirlo y nunca se envía nada que abra otra cosa.
//
//   · Una copia por persona. Es más filas y menos formas de equivocarse que una
//     clave de grupo que habría que cambiar cada vez que alguien se marcha.
//   · Si falta la clave pública de alguien, **no se comparte con esa persona y se
//     dice**. Nunca se degrada a subirlo sin cifrar.
//   · Se envía a las personas que se enseñaron, ni una más. Si mientras tanto
//     alguna se fue, el servidor lo rechaza entero y hay que volver a mirar.
import { ErrorApp, esErrorApp } from '@shared/errores/erroresApp';
import { avisarSiPuedeHerir } from '@shared/services/contenido/loQueHiere';
import { crearRespiro } from '@shared/services/contenido/respiro';
import {
  abrirSobreSellado,
  contextoDeComparticion,
  sellarPara,
  type ParDeClavesComparticion,
} from '@shared/services/crypto/comparticion';
import { limpiar } from '@shared/services/crypto/codificacion';
import {
  MAXIMO_DE_DESTINATARIOS,
  MAXIMO_DE_RECIBIDAS,
  VIAS,
  type Camino,
  type CopiaSellada,
  type FilaRecibida,
  type RepositorioComparticion,
  type Via,
} from '@shared/services/supabase/repositorioComparticion';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import {
  claveDeCamino,
  esquemaContenidoCompartido,
  type AccionSobreLoRecibido,
  type Alcance,
  type Compartida,
  type ContenidoCompartido,
  type Destino,
  type Recibida,
  type Recibidas,
  type SinRecibir,
} from '../models/compartir';
import { misIglesias, misMentorias, nombresPorPersona } from './gestionIglesia';

const errorDeCompartir = (codigo: string, claveMensaje: string): ErrorApp =>
  new ErrorApp({ codigo, categoria: 'validacion', claveMensaje, puedeReintentarse: false });

const esVia = (valor: string): valor is Via => (VIAS as readonly string[]).includes(valor);

/** Por dónde puede compartir esta persona: de menos gente a más. */
export async function destinosPosibles(
  repositorio: RepositorioIglesia,
  usuarioId: string,
): Promise<readonly Destino[]> {
  const [iglesias, mentorias, gruposMios] = await Promise.all([
    misIglesias(repositorio, usuarioId),
    misMentorias(repositorio, usuarioId),
    repositorio.misGrupos(usuarioId),
  ]);
  const dentro = gruposMios.filter((fila) => fila.status === 'active');
  const grupos = await repositorio.gruposPorId(dentro.map((fila) => fila.group_id));
  const activas = iglesias.filter(({ membresia }) => membresia.estado === 'active');
  const miNombreEn = new Map(
    activas.map(({ iglesia, membresia }) => [iglesia.id, membresia.nombre]),
  );
  const enSuIglesia = (iglesiaId: string | null): string | null =>
    miNombreEn.get(iglesiaId ?? '') ?? null;

  return [
    ...mentorias
      .filter((una) => una.estado === 'active' && una.acompanadoId === usuarioId)
      .map(({ id, nombre, iglesiaId }): Destino => ({
        via: 'mentor',
        id,
        nombre,
        miNombre: enSuIglesia(iglesiaId),
      })),
    ...activas.map(({ iglesia }): Destino => ({
      via: 'pastor',
      id: iglesia.id,
      nombre: iglesia.nombre,
      miNombre: enSuIglesia(iglesia.id),
    })),
    ...grupos.map(({ id, name, church_id }): Destino => ({
      via: 'group',
      id,
      nombre: name,
      miNombre: enSuIglesia(church_id),
    })),
    ...activas.map(({ iglesia }): Destino => ({
      via: 'church',
      id: iglesia.id,
      nombre: iglesia.nombre,
      miNombre: enSuIglesia(iglesia.id),
    })),
  ];
}

export async function alcanceDe(
  repositorio: RepositorioComparticion,
  camino: Camino,
): Promise<Alcance> {
  let filas;
  try {
    filas = await repositorio.destinatarios(camino);
  } catch (causa) {
    if (esErrorApp(causa) && causa.codigo === 'REST_403') {
      throw errorDeCompartir('COMPARTIR_SUSPENDIDO', 'compartir.errores.suspendido');
    }
    throw causa;
  }
  if (filas.length > MAXIMO_DE_DESTINATARIOS) {
    return { personas: [], sinClave: 0, demasiadas: true };
  }
  const personas = filas.flatMap(({ user_id, public_key }) =>
    public_key === null ? [] : [{ usuarioId: user_id, publicaBase64: public_key }],
  );
  return { personas, sinClave: filas.length - personas.length, demasiadas: false };
}

/**
 * Envía una copia a cada persona. Devuelve a cuántas.
 *
 * El texto se sella aquí: el repositorio nunca lo ve.
 */
export async function compartirPeticion(
  repositorio: RepositorioComparticion,
  parametros: {
    readonly usuarioId: string;
    readonly peticionId: string;
    readonly contenido: ContenidoCompartido;
    readonly camino: Camino;
    readonly personas: Alcance['personas'];
    readonly caducaEn: string | null;
    /** Ya se le ha avisado de que ese texto puede herir, y lo envía igual. */
    readonly aSabiendas?: boolean;
    /** Sube lo que quede por subir. Las copias cuelgan de la petición. */
    readonly subir: () => Promise<unknown>;
  },
): Promise<number> {
  const { usuarioId, peticionId, camino, personas, caducaEn, subir } = parametros;

  const validado = esquemaContenidoCompartido.safeParse(parametros.contenido);
  if (!validado.success) {
    throw errorDeCompartir(
      'CONTENIDO_INVALIDO',
      validado.error.issues[0]?.message ?? 'errores.generico',
    );
  }
  avisarSiPuedeHerir(
    `${validado.data.titulo}\n${validado.data.detalle}`,
    parametros.aSabiendas ?? false,
  );

  if (!(await repositorio.estaEnLaNube(peticionId))) {
    await subir();
    if (!(await repositorio.estaEnLaNube(peticionId))) {
      throw errorDeCompartir('PETICION_SIN_SUBIR', 'compartir.errores.sinSubir');
    }
  }

  const contenido = JSON.stringify(validado.data);
  const datosAsociados = contextoDeComparticion({ peticionId, propietarioId: usuarioId });
  const respiro = crearRespiro();
  const copias: CopiaSellada[] = [];
  for (const { usuarioId: destinatarioId, publicaBase64 } of personas) {
    await respiro();
    try {
      const sobre = sellarPara({
        publicaDestinoBase64: publicaBase64,
        contenido,
        datosAsociados,
      });
      copias.push({
        destinatarioId,
        cargaCifrada: sobre.criptogramaBase64,
        efimeraPublica: sobre.efimeraPublicaBase64,
        nonce: sobre.nonceBase64,
      });
    } catch {
      // Una clave que no vale no puede impedir compartir con las demás: bastaría
      // con que alguien publicara una rota. Quien llama ve que falta una.
    }
  }
  if (copias.length === 0) {
    throw errorDeCompartir('SIN_DESTINATARIOS', 'compartir.sinNadie');
  }

  try {
    await repositorio.compartir({ peticionId, usuarioId, camino, copias, caducaEn });
  } catch (causa) {
    // Lo rechaza la política: alguien de los que se enseñaron ya no está ahí, o ya
    // no está quien comparte.
    if (esErrorApp(causa) && causa.codigo === 'REST_403') {
      throw errorDeCompartir('ALCANCE_CAMBIADO', 'compartir.errores.haCambiado');
    }
    throw causa;
  }
  return copias.length;
}

/** Dónde está compartida una petición, contando a cada persona una vez por sitio. */
export async function dondeEstaCompartida(
  repositorio: RepositorioComparticion,
  parametros: { readonly peticionId: string; readonly usuarioId: string },
  ahora: Date = new Date(),
): Promise<readonly Compartida[]> {
  const sitios = new Map<string, Compartida>();
  for (const fila of await repositorio.copiasDe(parametros)) {
    // Lo caducado ya no lo lee nadie, aunque el servidor aún no lo haya borrado.
    if (fila.expires_at !== null && new Date(fila.expires_at) <= ahora) continue;
    if (!esVia(fila.shared_via)) continue;
    const camino = { via: fila.shared_via, id: fila.shared_via_id };
    const clave = claveDeCamino(camino);
    sitios.set(clave, {
      ...camino,
      personas: (sitios.get(clave)?.personas ?? 0) + 1,
      caducaEn: fila.expires_at,
    });
  }
  return [...sitios.values()];
}

/** Retirar. El servidor borra las copias: no queda nada que leer. */
export async function retirarComparticion(
  repositorio: RepositorioComparticion,
  parametros: {
    readonly peticionId: string;
    readonly usuarioId: string;
    readonly camino: Camino;
  },
): Promise<void> {
  await repositorio.retirar(parametros);
}

type Abierta = Omit<Recibida, 'de' | 'copias'>;

function abrirUna(fila: FilaRecibida, privada: Uint8Array): Abierta | null {
  if (!esVia(fila.shared_via)) return null;
  try {
    const abierto = abrirSobreSellado({
      privada,
      sobre: {
        efimeraPublicaBase64: fila.encrypted_content_key,
        criptogramaBase64: fila.encrypted_shared_payload,
        nonceBase64: fila.nonce,
      },
      datosAsociados: contextoDeComparticion({
        peticionId: fila.prayer_id,
        propietarioId: fila.owner_user_id,
      }),
    });
    return {
      ...esquemaContenidoCompartido.parse(JSON.parse(abierto)),
      id: fila.id,
      peticionId: fila.prayer_id,
      via: fila.shared_via,
      deId: fila.owner_user_id,
      recibidaEn: fila.created_at,
    };
  } catch {
    return null;
  }
}

/** Las peticiones que otras personas han compartido con esta, ya abiertas. */
export async function recibidasDe(
  repositorios: {
    readonly comparticion: RepositorioComparticion;
    readonly iglesia: RepositorioIglesia;
  },
  usuarioId: string,
  miPar: () => ParDeClavesComparticion,
): Promise<Recibidas> {
  const filas = await repositorios.comparticion.recibidas(usuarioId);
  const nombres = await nombresPorPersona(
    repositorios.iglesia,
    filas.map((fila) => fila.owner_user_id),
  );

  const { privada } = miPar();
  const respiro = crearRespiro();
  const vistas = new Map<string, string[]>();
  const peticiones: Recibida[] = [];
  let ilegibles = 0;
  try {
    for (const fila of filas) {
      await respiro();
      const abierta = abrirUna(fila, privada);
      if (abierta === null) {
        ilegibles += 1;
        continue;
      }
      // Quien comparte con su grupo y con su iglesia manda dos copias a quien está
      // en los dos sitios. Si dicen lo mismo, se lee una vez.
      const huella = JSON.stringify([fila.prayer_id, abierta.titulo, abierta.detalle]);
      const vista = vistas.get(huella);
      if (vista !== undefined) {
        vista.push(fila.id);
        continue;
      }
      const copias = [fila.id];
      vistas.set(huella, copias);
      peticiones.push({ ...abierta, copias, de: nombres.get(abierta.deId) ?? null });
    }
  } finally {
    limpiar(privada);
  }
  return { peticiones, ilegibles, hayMas: filas.length >= MAXIMO_DE_RECIBIDAS };
}

/** De quién se ha dejado de recibir, para poder cambiarlo. */
export async function sinRecibirDe(repositorios: {
  readonly comparticion: RepositorioComparticion;
  readonly iglesia: RepositorioIglesia;
}): Promise<readonly SinRecibir[]> {
  const personas = await repositorios.comparticion.sinRecibirDe();
  const nombres = await nombresPorPersona(repositorios.iglesia, personas);
  return personas.map((personaId) => ({ personaId, nombre: nombres.get(personaId) ?? null }));
}

export async function hacerConLoRecibido(
  repositorio: RepositorioComparticion,
  accion: AccionSobreLoRecibido,
): Promise<void> {
  try {
    switch (accion.hacer) {
      case 'quitar':
        return await repositorio.quitarDeMiLista(accion.peticion.copias);
      case 'dejarDeRecibir':
        return await repositorio.dejarDeRecibir(accion.peticion.id);
      case 'volverARecibir':
        return await repositorio.volverARecibir(accion.personaId);
      case 'avisar':
        return await repositorio.avisarDeAbuso({
          copiaId: accion.peticion.id,
          motivo: accion.motivo,
          dejarDeRecibir: accion.dejarDeRecibir,
        });
    }
  } catch (causa) {
    // Se retiró hace tanto que ya no queda ni la fila.
    if (esErrorApp(causa) && causa.codigo === 'REST_404') {
      throw errorDeCompartir('COPIA_BORRADA', 'compartir.recibidas.yaNoEsta');
    }
    throw causa;
  }
}
