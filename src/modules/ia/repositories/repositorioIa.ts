// Repositorio de conversaciones con el asistente.
//
// Es el contenido más delicado de la aplicación: lo que alguien le cuenta a
// un acompañante que no le juzga suele ser lo que no le cuenta a nadie más.
// Va cifrado entero, y el borrado de memoria tiene que funcionar de verdad.
import type { AlmacenLocal, Metadatos, RegistroLocal } from '@shared/database/tipos';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, VinculoRegistro } from '@shared/services/crypto/tipos';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import {
  esquemaContenidoConversacion,
  esquemaContenidoMensaje,
  tituloDesde,
  TIPOS_CONVERSACION,
  type ContenidoMensaje,
  type Conversacion,
  type Mensaje,
  type TipoConversacion,
} from '../models/conversacion';

export const TIPO_CONVERSACION = 'ai_conversations';
export const TIPO_MENSAJE = 'ai_messages';

export interface DependenciasRepositorioIa {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly claveIa: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

const esTipo = (valor: unknown): valor is TipoConversacion =>
  typeof valor === 'string' && (TIPOS_CONVERSACION as readonly string[]).includes(valor);

export function crearRepositorioIa(dependencias: DependenciasRepositorioIa) {
  const { motor, almacen, usuarioId } = dependencias;

  const vinculo = (tipoEntidad: string, entidadId: string): VinculoRegistro => ({
    usuarioId,
    tipoEntidad,
    entidadId,
  });

  function abrir(registro: RegistroLocal): unknown | null {
    try {
      return JSON.parse(
        descifrar({
          sobre: registro.sobre,
          clave: dependencias.claveIa(),
          vinculo: vinculo(registro.tipoEntidad, registro.id),
        }),
      );
    } catch {
      return null;
    }
  }

  const sobreDe = (contenido: unknown, tipoEntidad: string, id: string) =>
    cifrar({
      contenido: JSON.stringify(contenido),
      clave: dependencias.claveIa(),
      claveHash: dependencias.claveHash(),
      vinculo: vinculo(tipoEntidad, id),
    });

  function aConversacion(registro: RegistroLocal): Conversacion | null {
    const contenido = esquemaContenidoConversacion.safeParse(abrir(registro));
    if (!contenido.success) return null;

    const tipo = registro.metadatos.conversation_type;
    return {
      id: registro.id,
      titulo: contenido.data.titulo,
      tipo: esTipo(tipo) ? tipo : 'general',
      creadaEn: registro.creadoEn,
      actualizadaEn: registro.actualizadoEn,
    };
  }

  function aMensaje(registro: RegistroLocal): Mensaje | null {
    const contenido = esquemaContenidoMensaje.safeParse(abrir(registro));
    const conversacionId = registro.metadatos.conversation_id;
    const rol = registro.metadatos.role;
    if (!contenido.success || typeof conversacionId !== 'string') return null;

    return {
      id: registro.id,
      conversacionId,
      rol: rol === 'asistente' ? 'asistente' : 'usuario',
      texto: contenido.data.texto,
      // Lo de fuera del sobre solo lo tienen los mensajes de antes: ya no se escribe.
      categoriaSeguridad:
        contenido.data.categoriaSeguridad ??
        (registro.metadatos.safety_category === 'crisis' ? 'crisis' : null),
      cortada: contenido.data.cortada === true,
      creadoEn: contenido.data.dichoEn ?? registro.creadoEn,
    };
  }

  /** Lo que se dijo en una, en orden. Los de las demás no se abren. */
  const abiertosDe = (
    registros: readonly RegistroLocal[],
    conversacionId: string,
  ): readonly Mensaje[] =>
    registros
      .filter(({ metadatos }) => metadatos.conversation_id === conversacionId)
      .map(aMensaje)
      .filter((mensaje): mensaje is Mensaje => mensaje !== null)
      .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));

  /**
   * Lo que se escribió aquí mientras en otro teléfono se borraba la conversación.
   *
   * Se borró lo de antes, no esto: entre recuperar algo borrado y perder algo escrito, se
   * recupera (Documento 7). Sale como una conversación más, con lo que quede en ella.
   */
  function sinCabecera(
    mensajes: readonly RegistroLocal[],
    conCabecera: ReadonlySet<unknown>,
  ): readonly Conversacion[] {
    const sueltas = new Set(
      mensajes
        .map(({ metadatos }) => metadatos.conversation_id)
        .filter((id): id is string => typeof id === 'string' && !conCabecera.has(id)),
    );
    return [...sueltas].flatMap((id) => {
      const dichos = abiertosDe(mensajes, id);
      const primero = dichos.find(({ rol }) => rol === 'usuario');
      if (primero === undefined) return [];
      const { creadoEn } = primero;
      return {
        id,
        titulo: tituloDesde(primero.texto),
        tipo: 'general' as const,
        creadaEn: creadoEn,
        actualizadaEn: creadoEn,
      };
    });
  }

  async function conversaciones(): Promise<readonly Conversacion[]> {
    const [registros, mensajes] = await Promise.all([
      almacen.listar(TIPO_CONVERSACION),
      almacen.listar(TIPO_MENSAJE),
    ]);
    // La conversación no cambia al escribir en ella: su fecha es la del último mensaje.
    // Sale de los metadatos, sin descifrar ninguno.
    const ultimos = new Map<unknown, string>();
    for (const { metadatos, creadoEn } of mensajes) {
      const hasta = ultimos.get(metadatos.conversation_id);
      if (hasta === undefined || hasta < creadoEn) ultimos.set(metadatos.conversation_id, creadoEn);
    }
    return [
      ...registros
        .map(aConversacion)
        .filter((conversacion): conversacion is Conversacion => conversacion !== null),
      ...sinCabecera(mensajes, new Set(registros.map(({ id }) => id))),
    ]
      .map((conversacion) => ({
        ...conversacion,
        actualizadaEn: ultimos.get(conversacion.id) ?? conversacion.actualizadaEn,
      }))
      .sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn));
  }

  async function crearConversacion(parametros: {
    readonly titulo: string;
    readonly tipo?: TipoConversacion;
  }): Promise<Conversacion> {
    const id = generarUuid();
    const registro = await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_CONVERSACION,
      sobre: sobreDe({ titulo: parametros.titulo }, TIPO_CONVERSACION, id),
      metadatos: {
        conversation_type: parametros.tipo ?? 'general',
        // Sin referencia mientras no haya envío autorizado. Nunca se deriva
        // del usuario.
        provider_reference_hash: null,
      } satisfies Metadatos,
    });

    const creada = aConversacion(registro);
    if (creada === null) throw new Error('La conversación recién creada no se puede releer');
    return creada;
  }

  async function mensajesDe(conversacionId: string): Promise<readonly Mensaje[]> {
    return abiertosDe(await almacen.listar(TIPO_MENSAJE), conversacionId);
  }

  /** `false` si se ha borrado, aquí o en otro teléfono. */
  async function sigue(conversacionId: string): Promise<boolean> {
    const registro = await almacen.obtener(TIPO_CONVERSACION, conversacionId);
    return registro !== null && registro.eliminadoEn === null;
  }

  /**
   * Cuándo se dice lo de ahora, si el reloj va atrasado respecto a lo último.
   *
   * Con la hora de este teléfono, la pregunta se ordenaba por encima de lo ya hablado y la
   * respuesta no llegaba: lo último seguía siendo de otro. En una crisis, la ayuda quedaba
   * fuera de la pantalla.
   */
  async function siElRelojAtrasa(conversacionId: string): Promise<{ dichoEn?: string }> {
    // Sin poder leer lo anterior se guarda igual: peor que el orden es perderlo.
    const anteriores = await mensajesDe(conversacionId).catch(() => []);
    const ultimo = Date.parse(anteriores.at(-1)?.creadoEn ?? '');
    return ultimo >= Date.now() ? { dichoEn: new Date(ultimo + 1).toISOString() } : {};
  }

  async function anotarMensaje(parametros: {
    readonly conversacionId: string;
    readonly rol: 'usuario' | 'asistente';
    readonly texto: string;
    readonly categoriaSeguridad?: 'crisis' | null;
    readonly cortada?: boolean;
  }): Promise<Mensaje> {
    const id = generarUuid();
    const reloj = await siElRelojAtrasa(parametros.conversacionId);
    const registro = await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_MENSAJE,
      sobre: sobreDe(
        {
          texto: parametros.texto,
          categoriaSeguridad: parametros.categoriaSeguridad ?? null,
          cortada: parametros.cortada === true,
          ...reloj,
        } satisfies ContenidoMensaje,
        TIPO_MENSAJE,
        id,
      ),
      metadatos: {
        conversation_id: parametros.conversacionId,
        role: parametros.rol,
        // Siempre vacío. Que alguien haya pasado por una crisis es de lo más privado que
        // hay aquí, y fuera del sobre lo leería cualquiera con acceso a la base. Va dentro.
        safety_category: null,
      } satisfies Metadatos,
    });

    const anotado = aMensaje(registro);
    if (anotado === null) throw new Error('El mensaje recién guardado no se puede releer');
    return anotado;
  }

  /**
   * Borra toda la memoria del asistente.
   *
   * Tiene que funcionar de verdad (Documento 6): se marcan de baja todas las
   * conversaciones **y** todos sus mensajes, no solo la cabecera. Borrar la
   * conversación y dejar los mensajes sería exactamente el tipo de olvido que
   * convierte una promesa de privacidad en una mentira.
   */
  async function borrarMemoria(): Promise<{ readonly borrados: number }> {
    const registros = [
      ...(await almacen.listar(TIPO_MENSAJE)),
      ...(await almacen.listar(TIPO_CONVERSACION)),
    ];

    for (const registro of registros) {
      await motor.registrarEliminacionLocal(registro.tipoEntidad, registro.id);
    }

    return { borrados: registros.length };
  }

  return { conversaciones, crearConversacion, sigue, mensajesDe, anotarMensaje, borrarMemoria };
}

export type RepositorioIa = ReturnType<typeof crearRepositorioIa>;
