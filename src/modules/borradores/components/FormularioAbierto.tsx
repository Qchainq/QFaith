// Abre un formulario con lo que hay guardado y con lo que se dejó a medias.
//
// Espera a tener las dos cosas. Enseñar los campos antes dejaría escribir en
// ellos, y lo recuperado llegaría encima de lo que ya se hubiera escrito.
//
// Lo que se abre no cambia por debajo mientras se escribe. Para que al guardar tampoco se
// pise lo que haya llegado entretanto, da una marca de lo que leyó: quien guarda la
// entrega tal cual con lo escrito. Ver `MarcaDeVersion`.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import type { z } from 'zod';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { PantallaBase, type FormaDePantalla } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { leerMarca } from '@shared/database/lecturaVigente';
import type { MarcaDeVersion } from '@shared/database/tipos';
import { cargaFallida } from '@shared/errores/fallos';

import { clavesConsulta, useRepositorioBorradores } from '../hooks/useBorradores';
import type { AMedias, LecturaBorrador, TipoConBorrador } from '../models/borrador';

export interface Abierto<V, R> {
  /** Lo guardado, o `undefined` si es nuevo. */
  readonly registro: R | undefined;
  readonly aMedias: AMedias<V>;
  /** Cómo estaba al abrirlo. Va con lo que se guarda, sin mirarla. */
  readonly marca: MarcaDeVersion;
  /**
   * Se ha guardado y se sigue en el mismo formulario: lo guardado pasa a ser lo que se
   * abrió. Nunca lanza.
   */
  readonly yaGuardado: () => Promise<void>;
}

export interface PropsFormularioAbierto<V, R> {
  readonly tipo: TipoConBorrador;
  readonly clave: string;
  readonly esquema: z.ZodType<V>;
  /**
   * Con qué empezar si todavía no hay nada guardado. Lo guardado se lee siempre: lo que se
   * traiga de una lista puede ser de hace un rato, y se corregiría lo que ya no está.
   */
  readonly registro?: R | undefined;
  /**
   * Lo que se editaba, por su clave. `null` si no está: o es nuevo, o se borró
   * mientras tanto, y entonces lo escrito se puede guardar como nuevo.
   */
  readonly buscar?: (clave: string) => Promise<R | null>;
  /** El identificador con el que se guarda, si no es la propia clave. */
  readonly idDe?: (clave: string) => string;
  /** Ya traducido. Se ve solo mientras se abre. */
  readonly titulo: string;
  /** La de la pantalla que se va a abrir: la misma mientras tanto, para que no salte. */
  readonly forma?: FormaDePantalla;
  /** Lo que se ve mientras se abre, si lo que viene no es un formulario. */
  readonly mientras?: ReactNode;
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
  readonly marca: MarcaDeVersion;
}

const laMisma = (clave: string): string => clave;

export function FormularioAbierto<V, R>(props: PropsFormularioAbierto<V, R>) {
  const { tipo, clave, esquema, registro, buscar, idDe = laMisma } = props;
  const { titulo, siFalla, siNoEsta } = props;
  const { alVolver, mientras, forma = 'formulario' } = props;
  const repositorio = useRepositorioBorradores();
  const { almacen, usuarioId } = useSincronizacion();

  const lectura = useQuery<Leido<V, R>>({
    queryKey: clavesConsulta.formulario(usuarioId, { tipo, clave }),
    queryFn: async () => {
      // La marca, lo primero: ver `leerMarca`.
      const marca = await leerMarca(almacen, tipo, idDe(clave));
      const guardado = await buscar?.(clave);
      return {
        marca,
        registro: guardado ?? (marca === null ? registro : undefined),
        borrador: await repositorio.leer({ tipo, clave }, esquema),
      };
    },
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
  if (lectura.data === undefined) {
    return mientras ?? <PantallaBase titulo={titulo} forma={forma} {...salida} />;
  }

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
  idDe = laMisma,
  alTocar,
  children,
}: PropsFormularioAbierto<V, R> & { readonly leido: Leido<V, R> }) {
  // Lo de cuando se abrió. Al desbloquear se relee todo, y lo que cambiara por
  // debajo no puede tocar lo que se está escribiendo.
  const [{ registro, borrador }] = useState(leido);
  const [marca, setMarca] = useState(leido.marca);
  const repositorio = useRepositorioBorradores();
  const { almacen, usuarioId } = useSincronizacion();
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

  const yaGuardado = async (): Promise<void> => {
    try {
      setMarca(await leerMarca(almacen, tipo, idDe(clave)));
    } catch {
      // Con la de antes, al volver a guardar se preguntará de más. No se pierde nada.
    }
  };

  return <>{children({ registro, aMedias, marca, yaGuardado })}</>;
}
