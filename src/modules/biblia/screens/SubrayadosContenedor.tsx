// Junta las marcas, que están en el teléfono, con el texto, que viene de fuera.
import { cargaFallida } from '@shared/errores/fallos';

import { useCapitulosSubrayados, useTextosDe } from '../hooks/useBiblia';
import {
  claveDeLugar,
  versiculosLegibles,
  versiculosMarcados,
  type Lugar,
  type Traduccion,
} from '../models/biblia';
import { PantallaSubrayados } from './PantallaSubrayados';

export interface PropsSubrayadosContenedor {
  readonly traducciones: readonly Traduccion[];
  /** «Salmos 3». */
  readonly nombreDe: (lugar: Lugar) => string;
  readonly alAbrir: (lugar: Lugar, versiculo: number) => void;
  readonly alVolver: () => void;
}

export function SubrayadosContenedor({
  traducciones,
  nombreDe,
  alAbrir,
  alVolver,
}: PropsSubrayadosContenedor) {
  const consulta = useCapitulosSubrayados();
  const capitulos = consulta.data?.pages.flatMap(({ elementos }) => elementos) ?? [];
  const { textoDe, sinTexto } = useTextosDe(capitulos);

  return (
    <PantallaSubrayados
      pasajes={capitulos.map(({ subrayados, ...lugar }) => {
        const numeros = versiculosMarcados(subrayados);
        return {
          id: claveDeLugar(lugar),
          referencia: `${nombreDe(lugar)}:${versiculosLegibles(numeros)}`,
          traduccion:
            traducciones.length > 1
              ? traducciones.find(({ id }) => id === lugar.traduccionId)?.nombre
              : undefined,
          versiculos: textoDe(lugar).filter(({ numero }) => numeros.includes(numero)),
          subrayados,
          alAbrir: () => alAbrir(lugar, numeros[0] ?? 1),
        };
      })}
      cargando={consulta.isPending}
      error={cargaFallida(consulta) !== null}
      sinTexto={sinTexto === null ? null : { ...sinTexto, error: 'biblia.marcas.sinTexto' }}
      trayendoMas={consulta.isFetchingNextPage}
      alLlegarAlFinal={() => {
        if (consulta.hasNextPage && !consulta.isFetchingNextPage) void consulta.fetchNextPage();
      }}
      alReintentar={() => void consulta.refetch()}
      alVolver={alVolver}
    />
  );
}
