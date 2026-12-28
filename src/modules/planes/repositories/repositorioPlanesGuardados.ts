// Los planes que sigue esta persona, guardados en su teléfono.
//
// Es una copia del catálogo, no contenido suyo: no pasa por el motor, no se sube
// y se puede volver a bajar. Por eso una copia que no se entiende —de otra
// versión, o cerrada con unas claves que ya no son— cuenta como que no está, y
// no como un error que enseñar.
//
// Se cifra aunque el plan sea público. En el archivo de la base local, «Siete
// días sobre la ansiedad» diría de alguien lo que nadie tiene por qué saber.
import { z } from 'zod';

import type { AlmacenLocal, Descarga } from '@shared/database/tipos';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, VinculoRegistro } from '@shared/services/crypto/tipos';

import { AUTORES_PLAN, type DiaPlan, type Plan } from '../models/plan';

export const TIPO_PLAN_GUARDADO = 'reading_plans';

const esquemaPlanGuardado = z.object({
  plan: z.object({
    id: z.string(),
    autor: z.enum(AUTORES_PLAN),
    titulo: z.string(),
    descripcion: z.string(),
    idioma: z.string(),
    dias: z.number(),
    esDePago: z.boolean(),
  }),
  dias: z.array(
    z.object({
      id: z.string(),
      planId: z.string(),
      numero: z.number(),
      titulo: z.string(),
      contenido: z.string(),
      referencias: z.array(
        z.object({
          libro: z.string(),
          capitulo: z.number(),
          versiculoInicial: z.number().exactOptional(),
          versiculoFinal: z.number().exactOptional(),
        }),
      ),
      preguntas: z.array(z.string()),
    }),
  ),
});

export interface PlanGuardado {
  readonly plan: Plan;
  readonly dias: readonly DiaPlan[];
  readonly descargadoEn: string;
}

export interface DependenciasPlanesGuardados {
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly clavePlanes: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export function crearRepositorioPlanesGuardados(dependencias: DependenciasPlanesGuardados) {
  const { almacen, usuarioId } = dependencias;

  const vinculo = (planId: string): VinculoRegistro => ({
    usuarioId,
    tipoEntidad: TIPO_PLAN_GUARDADO,
    entidadId: planId,
  });

  function abrir(descarga: Descarga, clave: ClaveContenido): PlanGuardado | null {
    try {
      const contenido = esquemaPlanGuardado.parse(
        JSON.parse(descifrar({ sobre: descarga.sobre, clave, vinculo: vinculo(descarga.id) })),
      );
      return { ...contenido, descargadoEn: descarga.descargadoEn };
    } catch {
      return null;
    }
  }

  /** Por identificador de plan. */
  async function listar(): Promise<ReadonlyMap<string, PlanGuardado>> {
    // Fuera de `abrir`: con la aplicación bloqueada no hay clave, y eso no es
    // que no haya planes. Tomarlo así los bajaría todos otra vez.
    const clave = dependencias.clavePlanes();
    const guardados = new Map<string, PlanGuardado>();
    for (const descarga of await almacen.listarDescargas(TIPO_PLAN_GUARDADO)) {
      const guardado = abrir(descarga, clave);
      if (guardado !== null) guardados.set(descarga.id, guardado);
    }
    return guardados;
  }

  async function guardar({ plan, dias, descargadoEn }: PlanGuardado): Promise<void> {
    await almacen.guardarDescargas([
      {
        tipo: TIPO_PLAN_GUARDADO,
        id: plan.id,
        sobre: cifrar({
          contenido: JSON.stringify({ plan, dias }),
          clave: dependencias.clavePlanes(),
          claveHash: dependencias.claveHash(),
          vinculo: vinculo(plan.id),
        }),
        descargadoEn,
      },
    ]);
  }

  return { listar, guardar };
}

export type RepositorioPlanesGuardados = ReturnType<typeof crearRepositorioPlanesGuardados>;
