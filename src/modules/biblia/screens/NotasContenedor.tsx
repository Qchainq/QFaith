import type { Sitio } from '@shared/components/sitio';
import { cargaFallida, masSinTraer } from '@shared/errores/fallos';

import { useNotas } from '../hooks/useBiblia';
import type { NotaBiblica } from '../models/biblia';
import { PantallaNotas } from './PantallaNotas';

export interface PropsNotasContenedor {
  readonly sitio: Sitio;
  readonly alAbrir: (nota: NotaBiblica) => void;
  readonly alVolver: () => void;
}

export function NotasContenedor({ sitio, alAbrir, alVolver }: PropsNotasContenedor) {
  const consulta = useNotas();
  const paginas = consulta.data?.pages ?? [];

  return (
    <PantallaNotas
      notas={paginas.flatMap(({ elementos }) => elementos)}
      ilegibles={paginas.reduce((suma, { ilegibles }) => suma + ilegibles, 0)}
      cargando={consulta.isPending}
      error={cargaFallida(consulta) !== null}
      trayendoMas={consulta.isFetchingNextPage}
      sinMas={masSinTraer(consulta)}
      sitio={sitio}
      alAbrir={alAbrir}
      alLlegarAlFinal={() => {
        if (consulta.hasNextPage && !consulta.isFetchingNextPage) void consulta.fetchNextPage();
      }}
      alReintentar={() => void consulta.refetch()}
      alVolver={alVolver}
    />
  );
}
