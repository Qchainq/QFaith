// Lo que ya se tiene de un pasaje, todo con la misma forma: qué es, de dónde sale, qué dice
// y cómo queda en los apuntes.
import type { TFunction } from 'i18next';

import type { Versiculo } from '@modules/biblia/models/biblia';
import type { PasajeGuardado } from '@modules/biblia/models/guardado';
import type { NombreIcono } from '@shared/components/Icono';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';
import type { NombreTinte } from '@shared/theme/tokens';

import type { LoQueYaTienes } from '../hooks/useLoQueYaTienes';
import type { Predicacion } from '../models/predicacion';
import { textoParaLosApuntes } from '../use-cases/loQueYaTienes';
import { bloquesDe } from '../use-cases/taller';

export type DeDondeSale = 'nota' | 'marcado' | 'sermon' | 'predicacion' | 'ilustracion';

export const ASPECTO_DE_LO_TUYO: Readonly<
  Record<DeDondeSale, { readonly icono: NombreIcono; readonly tinte: NombreTinte }>
> = {
  nota: { icono: 'editar', tinte: 'acento' },
  marcado: { icono: 'guardado', tinte: 'dorado' },
  sermon: { icono: 'sermones', tinte: 'azul' },
  predicacion: { icono: 'predicacion', tinte: 'azul' },
  ilustracion: { icono: 'foto', tinte: 'arcilla' },
};

export interface AlgoTuyo {
  readonly clave: string;
  readonly deDonde: DeDondeSale;
  /** De qué pasaje, o cómo se llama. */
  readonly titulo: string;
  readonly texto: string;
  /** Lo que se pone en los apuntes al tocarlo. */
  readonly paraLosApuntes: string;
  /** Todavía no se sabe qué dice. */
  readonly llegando?: boolean;
}

/** Lo que se dijo aquella vez: la idea y, si no la tenía, por dónde iba el bosquejo. */
function loDicho(predicacion: Predicacion): string {
  if (predicacion.idea.trim() !== '') return predicacion.idea.trim();
  const bloques = bloquesDe(predicacion);
  const titulos = bloques.map(({ titulo }) => titulo.trim()).filter((titulo) => titulo !== '');
  return titulos.length > 0
    ? titulos.join('\n')
    : (bloques.find(({ texto }) => texto.trim() !== '')?.texto.trim() ?? '');
}

const pasajeDe = ({ libro, capitulo, versiculos }: PasajeGuardado): Referencia => {
  const desde = versiculos[0] ?? null;
  const hasta = versiculos.at(-1) ?? null;
  return { libro, capitulo, versiculoInicio: desde, versiculoFin: hasta === desde ? null : hasta };
};

export function loTuyo(
  t: TFunction,
  { notas, marcados, sermones, predicaciones, ilustraciones }: LoQueYaTienes,
  textoDe: (marcado: PasajeGuardado) => {
    readonly versiculos: readonly Versiculo[];
    readonly llegando: boolean;
  },
): readonly AlgoTuyo[] {
  return [
    ...notas.map((nota): AlgoTuyo => {
      const pasaje: Referencia = nota;
      return {
        clave: nota.id,
        deDonde: 'nota',
        titulo: referenciaLegible(t, pasaje),
        texto: nota.texto,
        paraLosApuntes: textoParaLosApuntes(t, { texto: nota.texto, pasaje }),
      };
    }),
    ...marcados.map((marcado): AlgoTuyo => {
      const pasaje = pasajeDe(marcado);
      const { versiculos, llegando } = textoDe(marcado);
      const texto = versiculos
        .filter(({ numero }) => marcado.versiculos.includes(numero))
        .map((uno) => uno.texto.trim())
        .join(' ');
      const cita = referenciaLegible(t, pasaje);
      return {
        clave: cita,
        deDonde: 'marcado',
        titulo: cita,
        texto,
        paraLosApuntes: textoParaLosApuntes(t, { texto, pasaje }),
        llegando,
      };
    }),
    ...sermones.map((sermon): AlgoTuyo => {
      const texto = sermon.texto.trim() || sermon.destacados.join('\n');
      return {
        clave: sermon.id,
        deDonde: 'sermon',
        titulo: sermon.titulo,
        texto,
        paraLosApuntes: textoParaLosApuntes(t, { titulo: sermon.titulo, texto }),
      };
    }),
    ...predicaciones.map((predicacion): AlgoTuyo => {
      const texto = loDicho(predicacion);
      return {
        clave: predicacion.id,
        deDonde: 'predicacion',
        titulo: predicacion.titulo,
        texto,
        paraLosApuntes: textoParaLosApuntes(t, { titulo: predicacion.titulo, texto }),
      };
    }),
    ...ilustraciones.map(({ id, titulo, texto }): AlgoTuyo => ({
      clave: id,
      deDonde: 'ilustracion',
      titulo,
      texto,
      paraLosApuntes: textoParaLosApuntes(t, { titulo, texto }),
    })),
  ];
}
