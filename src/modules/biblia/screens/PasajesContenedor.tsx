// Junta lo señalado, que está en el teléfono, con el texto, que viene de fuera.
import { useTranslation } from 'react-i18next';

import type { Sitio } from '@shared/components/sitio';
import { cargaFallida, masSinTraer } from '@shared/errores/fallos';

import type { NombreIcono } from '@shared/components/Icono';

import { useCapitulosSenalados, useTextosDe, type Senalado } from '../hooks/useBiblia';
import { claveDeLugar, versiculosLegibles, type Lugar, type Traduccion } from '../models/biblia';
import { PantallaPasajes } from './PantallaPasajes';

export const ICONO_DE: Readonly<Record<Senalado, NombreIcono>> = {
  favoritos: 'favorito',
  subrayados: 'subrayar',
};

export interface PropsPasajesContenedor {
  readonly cuales: Senalado;
  readonly traducciones: readonly Traduccion[];
  /** «Salmo 3». */
  readonly nombreDe: (lugar: Lugar) => string;
  readonly sitio: Sitio;
  readonly alAbrir: (lugar: Lugar, versiculo: number) => void;
  readonly alVolver: () => void;
}

export function PasajesContenedor({
  cuales,
  traducciones,
  nombreDe,
  sitio,
  alAbrir,
  alVolver,
}: PropsPasajesContenedor) {
  const { t } = useTranslation();
  const consulta = useCapitulosSenalados(cuales);
  const capitulos = consulta.data?.pages.flatMap(({ elementos }) => elementos) ?? [];
  const { textoDe, sinTexto } = useTextosDe(capitulos);

  return (
    <PantallaPasajes
      titulo={t(`biblia.${cuales}.titulo`)}
      vacio={t(`biblia.${cuales}.ninguno`)}
      icono={ICONO_DE[cuales]}
      pasajes={capitulos.map(({ subrayados, versiculos: numeros, ...lugar }) => {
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
      sinMas={masSinTraer(consulta)}
      sitio={sitio}
      alLlegarAlFinal={() => {
        if (consulta.hasNextPage && !consulta.isFetchingNextPage) void consulta.fetchNextPage();
      }}
      alReintentar={() => void consulta.refetch()}
      alVolver={alVolver}
    />
  );
}
