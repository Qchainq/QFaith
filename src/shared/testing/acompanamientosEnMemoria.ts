// El servidor de los acompañamientos (migración 0047), sin red. Para las pruebas.
//
// Contesta como PostgREST, por debajo del cliente de verdad: así se prueba también cómo se
// pregunta y cómo se lee lo que contesta. Hace lo justo de lo que hacen las funciones, que tienen
// sus pruebas en SQL: a quién se le dice que no y con qué código, que repetir no cambia nada, y
// que al terminar se borran las dos hojas.
//
// En una prueba de pantalla, `global.fetch = servidor.transporte` y que `tokenAcceso` devuelva el
// identificador de quien usa la aplicación. La otra persona es `servidor.persona('Marta')`.
import { sha256 } from '@noble/hashes/sha2.js';

import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { aBase64, aBytes } from '@shared/services/crypto/codificacion';
import {
  abrirSobreSellado,
  contextoDeHoja,
  derivarParDeCompartir,
  sellarPara,
} from '@shared/services/crypto/comparticion';
import { generarClaveMaestra } from '@shared/services/crypto/servicioCriptografia';
import {
  crearRepositorioAcompanamiento,
  TOPE_DE_UNA_HOJA,
} from '@shared/services/supabase/repositorioAcompanamiento';
import { crearRepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import { crearClienteRest, type Transporte } from '@shared/services/supabase/rest';

const UN_DIA = 86_400_000;
const LO_QUE_VALE = 7 * UN_DIA;
const ABIERTAS_A_LA_VEZ = 20;
const CODIGOS_AL_DIA = 60;
const UN_CODIGO = /^[A-HJKMNP-Z2-9]{8}$/;

interface Invitacion {
  readonly id: string;
  readonly mentor_user_id: string;
  mentor_name: string | null;
  readonly code_hash: string;
  /** Una prueba la hace caducar cambiándolo. */
  expires_at: string;
  used_by: string | null;
}

interface Relacion {
  readonly id: string;
  readonly mentor_user_id: string;
  readonly mentee_user_id: string;
  readonly church_id: string | null;
  invite_id: string | null;
  status: 'pending' | 'active' | 'ended';
  started_at: string | null;
}

interface Hoja {
  readonly relationship_id: string;
  readonly author_user_id: string;
  encrypted_payload: string;
  ephemeral_public_key: string;
  nonce: string;
  content_hash: string;
}

type Cuerpo = Readonly<Record<string, unknown>>;

/** Lo que una función contesta con un error. */
class Dice extends Error {
  constructor(
    readonly codigo: string,
    readonly estado = 400,
  ) {
    super(codigo);
  }
}

const estadoDe = (codigo: string): number =>
  codigo.startsWith('PT') ? Number(codigo.slice(2)) : 400;
const no = (codigo: string): Dice => new Dice(codigo, estadoDe(codigo));

/** Lo que guarda el servidor de un código: su resumen. `null` si no tiene forma de código. */
const resumenDeCodigo = (escrito: unknown): string | null => {
  const codigo = String(escrito ?? '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();
  return UN_CODIGO.test(codigo) ? aBase64(sha256(aBytes(`acompanar/${codigo}`))) : null;
};

export function crearAcompanamientosEnMemoria() {
  const datos = {
    invitaciones: [] as Invitacion[],
    relaciones: [] as Relacion[],
    hojas: [] as Hoja[],
    /** `user_sharing_keys`. */
    claves: new Map<string, string>(),
    bloqueos: [] as { readonly de: string; readonly a: string }[],
    suspendidas: new Set<string>(),
    avisos: [] as { readonly de: string; readonly sobre: string; readonly motivo: unknown }[],
    intentos: new Map<string, number>(),
    /** Cómo está la conexión, y si el servidor ya sabe de esto. */
    red: 'bien' as 'bien' | 'cortada' | 'sinMigracion' | 'caducada' | 'caido' | 'portal',
    /** Cada función que se ha pedido, en orden: para saber que no se ha publicado de más. */
    pedido: [] as string[],
  };

  const puedeCompartir = (quien: string): boolean => !datos.suspendidas.has(quien);
  const seHanSeparado = (una: string, otra: string): boolean =>
    datos.bloqueos.some(({ de, a }) => (de === una && a === otra) || (de === otra && a === una));
  const contarIntento = (yo: string): void => {
    const van = (datos.intentos.get(yo) ?? 0) + 1;
    datos.intentos.set(yo, van);
    if (van > CODIGOS_AL_DIA) throw no('PT429');
  };
  const laDe = (yo: string, id: unknown): Relacion => {
    const suya = datos.relaciones.find(
      (una) => una.id === id && [una.mentor_user_id, una.mentee_user_id].includes(yo),
    );
    if (suya === undefined) throw no('PT404');
    return suya;
  };
  const otraDe = (yo: string, { mentor_user_id, mentee_user_id }: Relacion): string =>
    mentor_user_id === yo ? mentee_user_id : mentor_user_id;

  /** Lo que hace el disparador: las dos hojas se van a la vez que cambia el estado. */
  const terminar = (relacion: Relacion): void => {
    relacion.status = 'ended';
    datos.hojas = datos.hojas.filter((una) => una.relationship_id !== relacion.id);
  };
  const dejarDeRecibirDe = (yo: string, otra: string): void => {
    datos.bloqueos.push({ de: yo, a: otra });
    datos.relaciones
      .filter((una) => una.status !== 'ended')
      .filter(
        (una) =>
          [una.mentor_user_id, una.mentee_user_id].sort().join() === [yo, otra].sort().join(),
      )
      .forEach(terminar);
  };

  const FUNCIONES: Readonly<Record<string, (yo: string, con: Cuerpo) => readonly object[] | void>> =
    {
      invitar_a_acompanar: (yo, { p_id, p_codigo, p_nombre }) => {
        if (!puedeCompartir(yo)) throw no('PT403');
        const resumen = resumenDeCodigo(p_codigo);
        const nombre = String(p_nombre ?? '').trim();
        if (resumen === null || nombre === '') throw no('22023');
        const ya = datos.invitaciones.find(
          (una) => una.id === p_id && una.mentor_user_id === yo && una.code_hash === resumen,
        );
        if (ya !== undefined) return [{ expires_at: ya.expires_at }];
        const abiertas = datos.invitaciones.filter(
          (una) =>
            una.mentor_user_id === yo &&
            una.used_by === null &&
            Date.parse(una.expires_at) > Date.now(),
        );
        if (abiertas.length >= ABIERTAS_A_LA_VEZ) throw no('PT429');
        if (datos.invitaciones.some((una) => una.id === p_id || una.code_hash === resumen)) {
          throw no('PT409');
        }
        const expires_at = new Date(Date.now() + LO_QUE_VALE).toISOString();
        datos.invitaciones.push({
          id: String(p_id),
          mentor_user_id: yo,
          mentor_name: nombre.slice(0, 80),
          code_hash: resumen,
          expires_at,
          used_by: null,
        });
        return [{ expires_at }];
      },
      retirar_invitacion: (yo, { p_id }) => {
        datos.invitaciones = datos.invitaciones.filter(
          (una) => una.id !== p_id || una.mentor_user_id !== yo || una.used_by !== null,
        );
      },
      invitacion_por_codigo: (yo, { p_codigo }) => {
        contarIntento(yo);
        const resumen = resumenDeCodigo(p_codigo);
        return datos.invitaciones
          .filter(
            (una) =>
              una.code_hash === resumen &&
              una.used_by === null &&
              Date.parse(una.expires_at) > Date.now() &&
              puedeCompartir(una.mentor_user_id) &&
              !seHanSeparado(una.mentor_user_id, yo),
          )
          .map(({ mentor_name, expires_at, mentor_user_id }) => ({
            mentor_name,
            expires_at,
            es_mia: mentor_user_id === yo,
          }));
      },
      aceptar_acompanamiento: (yo, { p_codigo }) => {
        contarIntento(yo);
        const resumen = resumenDeCodigo(p_codigo);
        const una = datos.invitaciones.find(({ code_hash }) => code_hash === resumen);
        if (una === undefined) return [];
        if (una.used_by === yo) {
          return datos.relaciones
            .filter((r) => r.invite_id === una.id && r.status === 'active')
            .map(({ id }) => ({ id }));
        }
        const mentor = una.mentor_user_id;
        const noVale =
          una.used_by !== null ||
          Date.parse(una.expires_at) <= Date.now() ||
          mentor === yo ||
          !puedeCompartir(mentor) ||
          seHanSeparado(mentor, yo);
        if (noVale) return [];
        una.used_by = yo;
        una.mentor_name = null;
        const deAntes = datos.relaciones.find(
          (r) => r.mentor_user_id === mentor && r.mentee_user_id === yo && r.status !== 'ended',
        );
        const queda = deAntes ?? {
          id: generarUuid(),
          mentor_user_id: mentor,
          mentee_user_id: yo,
          church_id: null,
          invite_id: null,
          status: 'pending',
          started_at: null,
        };
        if (deAntes === undefined) datos.relaciones.push(queda);
        queda.status = 'active';
        queda.started_at ??= new Date().toISOString();
        queda.invite_id = una.id;
        return [{ id: queda.id }];
      },
      mis_acompanamientos: (yo) =>
        datos.relaciones
          .filter((r) => r.status === 'active' && [r.mentor_user_id, r.mentee_user_id].includes(yo))
          .map((r) => {
            const otra = otraDe(yo, r);
            const deQuien = (autor: string) =>
              datos.hojas.find((h) => h.relationship_id === r.id && h.author_user_id === autor);
            const suya = puedeCompartir(otra) ? deQuien(otra) : undefined;
            const soy_mentor = r.mentor_user_id === yo;
            return {
              id: r.id,
              soy_mentor,
              otra_persona: otra,
              church_id: r.church_id,
              invite_id: soy_mentor ? r.invite_id : null,
              started_at: r.started_at,
              clave_publica: datos.claves.get(otra) ?? null,
              hoja: suya?.encrypted_payload ?? null,
              hoja_efimera: suya?.ephemeral_public_key ?? null,
              hoja_nonce: suya?.nonce ?? null,
              hoja_en: null,
              mi_resumen: deQuien(yo)?.content_hash ?? null,
            };
          }),
      publicar_hoja: (yo, { p_acompanamiento, p_sobre, p_efimera, p_nonce, p_resumen }) => {
        if (!puedeCompartir(yo)) throw no('PT403');
        if (laDe(yo, p_acompanamiento).status !== 'active') throw no('PT410');
        const sobre = String(p_sobre);
        // La restricción de la tabla.
        if (sobre.length === 0 || sobre.length > TOPE_DE_UNA_HOJA) throw no('23514');
        datos.hojas = datos.hojas.filter(
          (una) => una.relationship_id !== p_acompanamiento || una.author_user_id !== yo,
        );
        datos.hojas.push({
          relationship_id: String(p_acompanamiento),
          author_user_id: yo,
          encrypted_payload: sobre,
          ephemeral_public_key: String(p_efimera),
          nonce: String(p_nonce),
          content_hash: String(p_resumen),
        });
      },
      retirar_hoja: (yo, { p_acompanamiento }) => {
        datos.hojas = datos.hojas.filter(
          (una) => una.relationship_id !== p_acompanamiento || una.author_user_id !== yo,
        );
      },
      avisar_de_acompanamiento: (yo, { p_acompanamiento, p_motivo, p_dejar_de_recibir }) => {
        const otra = otraDe(yo, laDe(yo, p_acompanamiento));
        datos.avisos.push({ de: yo, sobre: otra, motivo: p_motivo });
        if (p_dejar_de_recibir === true) dejarDeRecibirDe(yo, otra);
      },
      dejar_de_recibir_de_acompanamiento: (yo, { p_acompanamiento }) => {
        dejarDeRecibirDe(yo, otraDe(yo, laDe(yo, p_acompanamiento)));
      },
    };

  /** Terminar es cambiar el estado de la relación, como en la iglesia. */
  function cambiarRelacion(yo: string, ruta: string): readonly object[] {
    const id = /[?&]id=eq\.([\w-]+)/.exec(ruta)?.[1];
    const suya = datos.relaciones.find(
      (una) => una.id === id && [una.mentor_user_id, una.mentee_user_id].includes(yo),
    );
    if (suya === undefined || suya.status === 'ended') return [];
    terminar(suya);
    return [{ ...suya }];
  }

  function contestar(yo: string | undefined, ruta: string, con: Cuerpo): readonly object[] | void {
    if (datos.red === 'caido') throw new Dice('XX000', 500);
    // Con la sesión caducada, PostgREST no llega a mirar qué se le pide.
    if (datos.red === 'caducada' || yo === undefined) throw new Dice('PGRST301', 401);
    if (ruta.startsWith('/mentor_relationships?')) return cambiarRelacion(yo, ruta);
    const nombre = ruta.replace('/rpc/', '');
    const funcion = FUNCIONES[nombre];
    if (datos.red === 'sinMigracion' || funcion === undefined) throw new Dice('PGRST202', 404);
    datos.pedido.push(nombre);
    return funcion(yo, con);
  }

  /** Va donde iría `fetch`. El identificador de quien pregunta es su token. */
  const transporte: Transporte = async (destino, opciones) => {
    if (datos.red === 'cortada') throw new TypeError('Network request failed');
    // La página de una wifi que pide entrar: contesta que bien, y no es lo que se ha pedido.
    if (datos.red === 'portal') return new Response('<html>Entrar</html>', { status: 200 });
    const ruta = String(destino).split('/rest/v1')[1] ?? '';
    const token = new Headers(opciones?.headers).get('Authorization')?.replace('Bearer ', '');
    try {
      const cuerpo = JSON.parse(String(opciones?.body ?? '{}')) as Cuerpo;
      const filas = contestar(token, ruta, cuerpo);
      return new Response(filas === undefined ? '' : JSON.stringify(filas), { status: 200 });
    } catch (causa) {
      if (!(causa instanceof Dice)) throw causa;
      return new Response(JSON.stringify({ code: causa.codigo }), { status: causa.estado });
    }
  };

  /** Los repositorios de verdad, preguntando aquí. */
  const para = (usuarioId: string) => {
    const rest = crearClienteRest({
      transporte,
      proveerToken: async () => usuarioId,
      url: 'https://servidor.invalid',
      claveAnonima: 'anonima',
    });
    return {
      servidor: crearRepositorioAcompanamiento(rest),
      iglesia: crearRepositorioIglesia(rest),
    };
  };

  /** Otra persona con su cuenta y sus claves, para ponerla al otro lado de lo que se prueba. */
  function persona(usuarioId: string, maestra: Uint8Array = generarClaveMaestra()) {
    const par = () => derivarParDeCompartir(maestra);
    datos.claves.set(usuarioId, par().publicaBase64);
    const suyo = para(usuarioId).servidor;
    const laSuya = async (id: string) => {
      const suya = (await suyo.mios()).find((una) => una.id === id);
      if (suya === undefined) throw new Error('Ese acompañamiento no está en marcha');
      return suya;
    };
    return {
      usuarioId,
      par,
      servidor: suyo,
      /** Acepta un código. Devuelve el acompañamiento, o `null` si no vale. */
      acepta: (codigo: string) => suyo.aceptar(codigo),
      /** Invita, y devuelve el código que hay que escribir. */
      invita: async (nombre: string, codigo = 'ABCD2345'): Promise<string> => {
        await suyo.invitar({ id: generarUuid(), codigo, nombre });
        return codigo;
      },
      /** Pone lo que enseña, sellado para la otra. Lo que sea: también algo que no se entienda. */
      async ensena(id: string, hoja: unknown): Promise<void> {
        const { publicaBase64 } = await laSuya(id);
        if (publicaBase64 === null) throw new Error('La otra persona no ha publicado su clave');
        const sobre = sellarPara({
          publicaDestinoBase64: publicaBase64,
          contenido: JSON.stringify(hoja),
          datosAsociados: contextoDeHoja({ acompanamientoId: id, autorId: usuarioId }),
        });
        await suyo.publicarHoja(id, {
          cargaCifrada: sobre.criptogramaBase64,
          efimeraPublica: sobre.efimeraPublicaBase64,
          nonce: sobre.nonceBase64,
          resumen: generarUuid(),
        });
      },
      /** **Exactamente** lo que le llega de la otra, sin pasar por ningún esquema. */
      async loQueLeLlega(id: string): Promise<unknown> {
        const { hoja, otraPersonaId } = await laSuya(id);
        if (hoja === null) return null;
        return JSON.parse(
          abrirSobreSellado({
            privada: par().privada,
            sobre: {
              criptogramaBase64: hoja.cargaCifrada,
              efimeraPublicaBase64: hoja.efimeraPublica,
              nonceBase64: hoja.nonce,
            },
            datosAsociados: contextoDeHoja({ acompanamientoId: id, autorId: otraPersonaId }),
          }),
        ) as unknown;
      },
      termina: (id: string): void => terminar(laDe(usuarioId, id)),
    };
  }

  return {
    datos,
    transporte,
    para,
    persona,
    /** Una que se pidió por la iglesia y ya está en marcha. */
    porLaIglesia: (mentor: string, acompanada: string, iglesiaId: string): string => {
      const id = generarUuid();
      datos.relaciones.push({
        id,
        mentor_user_id: mentor,
        mentee_user_id: acompanada,
        church_id: iglesiaId,
        invite_id: null,
        status: 'active',
        started_at: new Date().toISOString(),
      });
      return id;
    },
    /** Todo lo que vería alguien con acceso a la base. */
    todoLoGuardado: (): string => {
      const { invitaciones, relaciones, hojas, bloqueos, avisos, claves } = datos;
      return JSON.stringify([invitaciones, relaciones, hojas, bloqueos, avisos, [...claves]]);
    },
  };
}

export type AcompanamientosEnMemoria = ReturnType<typeof crearAcompanamientosEnMemoria>;
