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

  const notaDe = (registro: RegistroLocal): TextoOpcional =>
    abrirTextoOpcional({
      sobre: registro.sobre,
      clave: dependencias.clavePulso,
      vinculo: vinculo(registro.id),
      leer: (contenido) => esquemaContenidoPulso.parse(contenido).nota,
    });

  function aPulso(registro: RegistroLocal): Pulso | null {
    const estado = registro.metadatos.mood_code;
    const fecha = registro.metadatos.pulse_date;
    if (!esEstado(estado) || typeof fecha !== 'string') return null;

    // Una nota que no abre no invalida el pulso: el estado y el día siguen siendo
    // legibles y son lo que la pantalla necesita.
    const nota = notaDe(registro);
    const intensidad = registro.metadatos.intensity;
    return {
      id: registro.id,
      fecha,
      estado,
      intensidad: typeof intensidad === 'number' ? intensidad : null,
      nota: nota.texto,
      ilegible: nota.ilegible,
      creadoEn: registro.creadoEn,
    };
  }

  /**
   * Si hay una nota que no se ha podido enseñar: no se abre, o va con un estado que esta
   * versión no conoce y el día parecía sin contestar.
   */
  function noSeEnseno(registro: RegistroLocal): boolean {
    const { texto, ilegible } = notaDe(registro);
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
            contenido: contenido.data,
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

  async function eliminar(fecha: string): Promise<void> {
    await motor.registrarEliminacionLocal(TIPO_PULSO, idDelDia(fecha));
  }

  return { listar, deLaFecha, guardar, eliminar, idDelDia };
}

export type RepositorioPulso = ReturnType<typeof crearRepositorioPulso>;
