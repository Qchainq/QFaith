// Repositorio del Pulso Espiritual.
//
// Lo propio de este módulo es que **parte del registro va en claro a
// propósito**: el `mood_code` lo necesita el servidor para preparar el
// acompañamiento sin descargar la vida entera de alguien. La nota, que es
// donde de verdad se cuenta algo, va cifrada.
//
// Y hay un registro por día: responder dos veces corrige la respuesta, no
// añade otra. Sin eso, dos dispositivos sin conexión dejarían dos pulsos del
// mismo día y ninguno sabría cuál vale.
import type { AlmacenLocal, RegistroLocal } from '@shared/database/tipos';
import { obtenerVigente } from '@shared/database/lecturaVigente';
import { ErrorApp } from '@shared/errores/erroresApp';
import { cifrarConservando, sobreQueSeCorrige } from '@shared/services/contenido/conservar';
import { claveDeValidacion } from '@shared/errores/validacion';
import {
  abrirTextoOpcional,
  sobreQueConserva,
  type TextoOpcional,
} from '@shared/services/contenido/textoOpcional';
import { generarUuidDesde } from '@shared/services/crypto/aleatoriedad';
import type { ClaveContenido, VinculoRegistro } from '@shared/services/crypto/tipos';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import {
  ESTADOS_PULSO,
  esquemaContenidoPulso,
  type BorradorPulso,
  type Despues,
  type EstadoPulso,
  type Pulso,
} from '../models/pulso';

export const TIPO_PULSO = 'spiritual_pulses';

export interface DependenciasRepositorioPulso {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly clavePulso: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

const esEstado = (valor: unknown): valor is EstadoPulso =>
  typeof valor === 'string' && (ESTADOS_PULSO as readonly string[]).includes(valor);

export function crearRepositorioPulso(dependencias: DependenciasRepositorioPulso) {
  const { motor, almacen, usuarioId } = dependencias;

  const vinculo = (entidadId: string): VinculoRegistro => ({
    usuarioId,
    tipoEntidad: TIPO_PULSO,
    entidadId,
  });

  /**
   * Identificador derivado del día.
   *
   * Dos dispositivos sin conexión que respondan el mismo día calculan el
   * mismo identificador, así que el segundo corrige al primero en lugar de
   * chocar contra la restricción única del servidor.
   */
  const idDelDia = (fecha: string): string => generarUuidDesde(`pulso/${usuarioId}/${fecha}`);

  /** La nota y cómo se está después, que van en el mismo sobre. */
  function abrir(registro: RegistroLocal): TextoOpcional & { readonly despues: Despues | null } {
    const dentro: { despues: Despues | null } = { despues: null };
    const nota = abrirTextoOpcional({
      sobre: registro.sobre,
      clave: dependencias.clavePulso,
      vinculo: vinculo(registro.id),
      leer: (contenido) => {
        const leido = esquemaContenidoPulso.parse(contenido);
        dentro.despues = leido.despues ?? null;
        return leido.nota;
      },
    });
    return { ...nota, ...dentro };
  }

  function aPulso(registro: RegistroLocal): Pulso | null {
    const estado = registro.metadatos.mood_code;
    const fecha = registro.metadatos.pulse_date;
    if (!esEstado(estado) || typeof fecha !== 'string') return null;

    // Una nota que no abre no invalida el pulso: el estado y el día siguen siendo
    // legibles y son lo que la pantalla necesita.
    const { texto, ilegible, despues } = abrir(registro);
    const intensidad = registro.metadatos.intensity;
    return {
      id: registro.id,
      fecha,
      estado,
      intensidad: typeof intensidad === 'number' ? intensidad : null,
      nota: texto,
      ilegible,
      despues,
      creadoEn: registro.creadoEn,
    };
  }

  /**
   * Si hay una nota que no se ha podido enseñar: no se abre, o va con un estado que esta
   * versión no conoce y el día parecía sin contestar.
   */
  function noSeEnseno(registro: RegistroLocal): boolean {
    const { texto, ilegible } = abrir(registro);
    return ilegible || (texto !== '' && aPulso(registro) === null);
  }

  async function listar(): Promise<readonly Pulso[]> {
    const registros = await almacen.listar(TIPO_PULSO);
    return registros
      .map(aPulso)
      .filter((pulso): pulso is Pulso => pulso !== null)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  async function deLaFecha(fecha: string): Promise<Pulso | null> {
    const registro = await obtenerVigente(almacen, TIPO_PULSO, idDelDia(fecha));
    return registro === null ? null : aPulso(registro);
  }

  async function guardar(borrador: BorradorPulso): Promise<Pulso> {
    const id = idDelDia(borrador.fecha);
    const nota = borrador.nota ?? '';
    const contenido = esquemaContenidoPulso.safeParse({ nota });
    if (!contenido.success) {
      throw new ErrorApp({
        codigo: 'PULSO_INVALIDO',
        categoria: 'validacion',
        claveMensaje: claveDeValidacion(contenido.error),
        puedeReintentarse: false,
      });
    }
    const previo = await obtenerVigente(almacen, TIPO_PULSO, id);
    const antes = previo === null ? null : aPulso(previo);
    const habia = await sobreQueSeCorrige(almacen, TIPO_PULSO, id, borrador.marca);

    const registro = await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_PULSO,
      sobre: sobreQueConserva({
        previo: previo === null ? null : { sobre: previo.sobre, ilegible: noSeEnseno(previo) },
        texto: nota,
        cifrar: () =>
          cifrarConservando({
            esquema: esquemaContenidoPulso,
            // Sin nota se cifra una nota vacía en lugar de omitir el sobre: así
            // el motor trata todas las filas igual y no hay dos formas de leerlas.
            contenido: {
              nota: contenido.data.nota,
              // Cómo se estaba después era de lo que se respondió: con otra respuesta, se quita.
              // Si es la misma no se dice nada, y se queda como estuviera.
              ...(antes !== null && antes.estado !== borrador.estado ? { despues: undefined } : {}),
            },
            habia,
            clave: dependencias.clavePulso(),
            claveHash: dependencias.claveHash(),
            vinculo: vinculo(id),
          }),
      }),
      metadatos: {
        pulse_date: borrador.fecha,
        mood_code: borrador.estado,
        intensity: borrador.intensidad ?? null,
      },
      marca: borrador.marca,
    });

    const guardado = aPulso(registro);
    if (guardado === null) throw new Error('El pulso recién guardado no se puede releer');
    return guardado;
  }

  /**
   * Cómo se está después. Lo demás se queda como estaba, y si el sobre no se abre no se toca:
   * guardar esto ahí se llevaría la nota por delante.
   */
  async function anotarDespues(fecha: string, despues: Despues): Promise<Pulso | null> {
    const registro = await obtenerVigente(almacen, TIPO_PULSO, idDelDia(fecha));
    const pulso = registro === null ? null : aPulso(registro);
    if (registro === null || pulso === null || pulso.ilegible) return pulso;
    return aPulso(
      await motor.registrarCambioLocal({
        id: registro.id,
        tipoEntidad: TIPO_PULSO,
        sobre: cifrarConservando({
          esquema: esquemaContenidoPulso,
          contenido: { nota: pulso.nota, despues },
          habia: registro.sobre,
          clave: dependencias.clavePulso(),
          claveHash: dependencias.claveHash(),
          vinculo: vinculo(registro.id),
        }),
        metadatos: registro.metadatos,
      }),
    );
  }

  async function eliminar(fecha: string): Promise<void> {
    await motor.registrarEliminacionLocal(TIPO_PULSO, idDelDia(fecha));
  }

  return { listar, deLaFecha, guardar, anotarDespues, eliminar, idDelDia };
}

export type RepositorioPulso = ReturnType<typeof crearRepositorioPulso>;
