// Junta lo guardado, que está en el teléfono, con el texto, que puede venir de fuera.
import { useMemo, useState } from 'react';

import type { Sitio } from '@shared/components/sitio';
import { cargaFallida } from '@shared/errores/fallos';

import {
  useMarcadores,
  useNotasAbiertas,
  useNotasSituadas,
  useSubrayadosSituados,
  useTextosDe,
} from '../hooks/useBiblia';
import {
  claveDeLugar,
  versiculosLegibles,
  type Lugar,
  type NotaBiblica,
  type Traduccion,
} from '../models/biblia';
import { pasajesGuardados, type FiltroDeLoGuardado } from '../models/guardado';
import { PantallaGuardado } from './PantallaGuardado';

/** Cada uno puede ser un capítulo que hay que traer. */
const DE_UNA_VEZ = 12;

export interface PropsGuardadoContenedor {
  readonly filtro: FiltroDeLoGuardado;
  readonly alFiltrar: (filtro: FiltroDeLoGuardado) => void;
  readonly traducciones: readonly Traduccion[];
  /** En cuál se lee un pasaje: la suya, si todavía se puede. `null` si no hay ninguna. */
  readonly enCual: (traduccionId: string | null) => string | null;
  /** «Salmo 3». */
  readonly nombreDe: (lugar: Lugar) => string;
  readonly sitio: Sitio;
  readonly alAbrir: (lugar: Lugar, versiculo: number | null) => void;
  readonly alAbrirNota: (nota: NotaBiblica) => void;
  readonly alBuscar?: (() => void) | undefined;
  readonly alVolver: () => void;
}

/** Lo que hay guardado en toda la Biblia, y cuánto es, sin descifrar nada. */
export function useLoGuardado(filtro: FiltroDeLoGuardado) {
  const subrayados = useSubrayadosSituados();
  const marcadores = useMarcadores();
  const notas = useNotasSituadas();
  const pasajes = useMemo(
    () =>
      pasajesGuardados(
        {
          subrayados: subrayados.data ?? [],
          marcadores: marcadores.data ?? [],
          notas: notas.data ?? [],
        },
        filtro,
      ),
    [subrayados.data, marcadores.data, notas.data, filtro],
  );
  return {
    pasajes,
    cargando: subrayados.isPending || marcadores.isPending || notas.isPending,
    sinLeer: cargaFallida(subrayados, marcadores, notas),
  };
}

export function GuardadoContenedor({
  filtro,
  alFiltrar,
  traducciones,
  enCual,
  nombreDe,
  sitio,
  alAbrir,
  alAbrirNota,
  alBuscar,
  alVolver,
}: PropsGuardadoContenedor) {
  const { pasajes, cargando, sinLeer } = useLoGuardado(filtro);
  const [cuantos, setCuantos] = useState(DE_UNA_VEZ);
  // Lo de más abajo se trae al llegar a ello.
  const aLaVista = pasajes.slice(0, cuantos).map((pasaje) => {
    const { libro, capitulo } = pasaje;
    // Sin ninguna en que leerlo se queda la suya: aunque no llegue el texto, se dice cuál es.
    const traduccionId = enCual(pasaje.traduccionId) ?? pasaje.traduccionId ?? '';
    return { pasaje, lugar: { traduccionId, libro, capitulo } };
  });
  const lugares = new Map(
    aLaVista
      .filter(({ pasaje, lugar }) => pasaje.versiculos.length > 0 && lugar.traduccionId !== '')
      .map(({ lugar }) => [claveDeLugar(lugar), lugar]),
  );
  const { textoDe, sinTexto } = useTextosDe([...lugares.values()]);
  const abiertas = useNotasAbiertas([...new Set(aLaVista.flatMap(({ pasaje }) => pasaje.notas))]);

  return (
    <PantallaGuardado
      filtro={filtro}
      alFiltrar={(otro) => {
        setCuantos(DE_UNA_VEZ);
        alFiltrar(otro);
      }}
      pasajes={aLaVista.map(({ pasaje, lugar }) => {
        const { versiculos: numeros, subrayados, favorito, notas } = pasaje;
        const cita = nombreDe(lugar);
        return {
          id: [claveDeLugar(lugar), ...numeros].join(':'),
          referencia: numeros.length === 0 ? cita : `${cita}:${versiculosLegibles(numeros)}`,
          traduccion:
            traducciones.length > 1 && numeros.length > 0
              ? traducciones.find(({ id }) => id === lugar.traduccionId)?.nombre
              : undefined,
          favorito,
          subrayados,
          versiculos: textoDe(lugar).filter(({ numero }) => numeros.includes(numero)),
          notas: notas.flatMap((id) => {
            const nota = abiertas.get(id);
            // Todavía no se ha abierto: un hueco un instante es mejor que decir que no se puede.
            if (nota === undefined) return [];
            return [
              {
                id,
                texto: nota?.texto ?? null,
                alAbrir: () => {
                  if (nota !== null) alAbrirNota(nota);
                },
              },
            ];
          }),
          alAbrir: () => alAbrir(lugar, numeros[0] ?? null),
        };
      })}
      alBuscar={alBuscar}
      cargando={cargando}
      error={sinLeer !== null}
      sinTexto={sinTexto === null ? null : { ...sinTexto, error: 'biblia.guardado.sinTexto' }}
      sitio={sitio}
      alLlegarAlFinal={() => {
        if (cuantos < pasajes.length) setCuantos(cuantos + DE_UNA_VEZ);
      }}
      alReintentar={() => sinLeer?.alReintentar()}
      alVolver={alVolver}
    />
  );
}
