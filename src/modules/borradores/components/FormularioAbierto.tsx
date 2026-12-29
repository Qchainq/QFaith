// Abre un formulario con lo que hay guardado y con lo que se dejó a medias.
//
// Espera a tener las dos cosas. Enseñar los campos antes dejaría escribir en
// ellos, y lo recuperado llegaría encima de lo que ya se hubiera escrito.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import type { z } from 'zod';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { PantallaBase, type FormaDePantalla } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida } from '@shared/errores/fallos';

import { clavesConsulta, useRepositorioBorradores } from '../hooks/useBorradores';
import type { AMedias, LecturaBorrador, TipoConBorrador } from '../models/borrador';

export interface Abierto<V, R> {
  /** Lo guardado, o `undefined` si es nuevo. */
  readonly registro: R | undefined;
  readonly aMedias: AMedias<V>;
}

export interface PropsFormularioAbierto<V, R> {
  readonly tipo: TipoConBorrador;
  readonly clave: string;
  readonly esquema: z.ZodType<V>;
  /** Si ya se tiene. Si no, se busca con `buscar`. */
  readonly registro?: R | undefined;
  /**
   * Lo que se editaba, por su clave. `null` si no está: o es nuevo, o se borró
   * mientras tanto, y entonces lo escrito se puede guardar como nuevo. Sobra si
   * quien lo abre ya sabe lo que hay.
   */
  readonly buscar?: (clave: string) => Promise<R | null>;
  /** Ya traducido. Se ve solo mientras se abre. */
  readonly titulo: string;
  /** La de la pantalla que se va a abrir: la misma mientras tanto, para que no salte. */
  readonly forma?: FormaDePantalla;
  readonly alVolver?: () => void;
  /** Al abrirse y cada vez que cambia si hay algo sin guardar. */
  readonly alTocar?: (sinGuardar: boolean) => void;
  /** Lo que se enseña si no se puede leer, en lugar del error. */
  readonly siFalla?: ReactNode;
  /**
   * Lo que se enseña si no está lo que se buscaba y tampoco hay nada a medias de ello:
   * se borró, y quien toca un aviso o un resultado antiguo no lo sabe. Sin decirlo, se
   * abre como uno nuevo.
   */
  readonly siNoEsta?: ReactNode;
  readonly children: (abierto: Abierto<V, R>) => ReactNode;
}

interface Leido<V, R> {
  readonly registro: R | undefined;
  readonly borrador: LecturaBorrador<V>;
}

export function FormularioAbierto<V, R>(props: PropsFormularioAbierto<V, R>) {
  const { tipo, clave, esquema, registro, buscar, titulo, siFalla, siNoEsta } = props;
  const { alVolver, forma = 'formulario' } = props;
  const repositorio = useRepositorioBorradores();
  const { usuarioId } = useSincronizacion();

  const lectura = useQuery<Leido<V, R>>({
    queryKey: clavesConsulta.formulario(usuarioId, { tipo, clave }),
    queryFn: async () => ({
      borrador: await repositorio.leer({ tipo, clave }, esquema),
      registro: registro ?? (await buscar?.(clave)) ?? undefined,
    }),
    // Cada vez que se abre se lee de nuevo, y al cerrar no queda descifrado.
    staleTime: 0,
    gcTime: 0,
  });

  const salida = alVolver === undefined ? {} : { alVolver };
  const sinCargar = cargaFallida(lectura);
  if (sinCargar !== null) {
    if (siFalla !== undefined) return <>{siFalla}</>;
    return <PantallaConError titulo={titulo} carga={sinCargar} {...salida} />;
  }
  // Son milésimas: un indicador de carga solo parpadearía.
  if (lectura.data === undefined) return <PantallaBase titulo={titulo} forma={forma} {...salida} />;

  const { registro: encontrado, borrador } = lectura.data;
  const hayAlgo = encontrado !== undefined || borrador.contenido !== null || borrador.ilegible;
  if (!hayAlgo && siNoEsta !== undefined) {
    return (
      <PantallaBase titulo={titulo} forma={forma} sinPestanas={false} {...salida}>
        {siNoEsta}
      </PantallaBase>
    );
  }

  // Con la clave: lo que se congela dentro es de un registro, y pasar a otro sin
  // cerrar escribiría lo de uno sobre el otro.
  return <Dentro key={clave} {...props} leido={lectura.data} />;
}

function Dentro<V, R>({
  tipo,
  clave,
  leido,
  alTocar,
  children,
}: PropsFormularioAbierto<V, R> & { readonly leido: Leido<V, R> }) {
  // Lo de cuando se abrió. Al desbloquear se relee todo, y lo que cambiara por
  // debajo no puede tocar lo que se está escribiendo.
  const [{ registro, borrador }] = useState(leido);
  const repositorio = useRepositorioBorradores();
  const { usuarioId } = useSincronizacion();
  const consultas = useQueryClient();
  const hayCopia = useRef(borrador.contenido !== null || borrador.ilegible);

  const aMedias = useMemo<AMedias<V>>(() => {
    const cambiaLaLista = (hay: boolean): void => {
      if (hayCopia.current === hay) return;
      hayCopia.current = hay;
      void consultas.invalidateQueries({ queryKey: clavesConsulta.pendientes(usuarioId) });
    };
    return {
      ...borrador,
      alTocar,
      anotar: async (contenido) => {
        try {
          await repositorio.guardar({ tipo, clave }, contenido);
        } catch {
          return false;
        }
        cambiaLaLista(true);
        return true;
      },
      quitar: async () => {
        try {
          await repositorio.quitar({ tipo, clave });
        } catch {
          // Lo que se quería hacer ya está hecho. Si vuelve a aparecer, se
          // podrá volver a descartar.
          return;
        }
        cambiaLaLista(false);
      },
    };
  }, [alTocar, borrador, clave, consultas, repositorio, tipo, usuarioId]);

  return <>{children({ registro, aMedias })}</>;
}
