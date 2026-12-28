// Contenedor de la búsqueda: junta lo propio, lo publicado y la Biblia.
import { useDeferredValue, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useBuscarEnLaBiblia } from '@modules/biblia/hooks/useBuscarEnLaBiblia';
import { MAXIMO_DE_VERSICULOS } from '@modules/biblia/use-cases/buscarVersiculos';
import type { Tema } from '@modules/biblioteca-vida/models/biblioteca';
import { diaDe } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { fragmento } from '@shared/services/contenido/palabras';
import { referenciaLegible } from '@shared/services/contenido/referencia';

import { useLoQueSeEncuentra } from '../hooks/useBusqueda';
import type { Destino, Documento, Grupo } from '../models/busqueda';
import { aResultado, buscar, loQueSeBusca } from '../use-cases/buscar';
import { PantallaBusqueda } from './PantallaBusqueda';

const DE_ENTRADA = 3;
const CADA_VEZ = 20;

export interface PropsBusquedaContenedor {
  readonly alAbrir: (destino: Destino) => void;
  /** Sin decirlo, a la pantalla de antes. */
  readonly alVolver?: (() => void) | undefined;
}

export function BusquedaContenedor({ alAbrir, alVolver }: PropsBusquedaContenedor) {
  const { t } = useTranslation();
  const fechaLegible = useFechaLegible();
  const [escrito, setEscrito] = useState('');
  // Con mucho escrito, buscar en cada tecla la haría esperar. Primero la tecla.
  const loEscrito = useDeferredValue(escrito);
  const palabras = useMemo(() => loQueSeBusca(loEscrito), [loEscrito]);
  const buscado = palabras.join(' ');

  const { documentos, ilegibles, cargando, sinCargar, planDe } = useLoQueSeEncuentra();
  const biblia = useBuscarEnLaBiblia(loEscrito, palabras);

  const nombreDeTema = (tema: Tema): string => t(`biblioteca.temas.${tema}`);
  const grupos = useMemo(
    () => buscar(documentos, palabras, (tema) => t(`biblioteca.temas.${tema}`)),
    [documentos, palabras, t],
  );

  // Cuántos se ven de cada grupo. Vale para lo que se buscaba, no para lo siguiente.
  const [ampliado, setAmpliado] = useState<{
    readonly de: string;
    readonly hasta: Partial<Record<Grupo | 'versiculos', number>>;
  }>({ de: '', hasta: {} });
  const hastaDe = (cual: Grupo | 'versiculos'): number =>
    (ampliado.de === buscado ? ampliado.hasta[cual] : undefined) ?? DE_ENTRADA;
  const verMas = (cual: Grupo | 'versiculos', hay: number): (() => void) | null =>
    hay <= hastaDe(cual)
      ? null
      : () =>
          setAmpliado((antes) => ({
            de: buscado,
            hasta: {
              ...(antes.de === buscado ? antes.hasta : {}),
              [cual]: hastaDe(cual) + CADA_VEZ,
            },
          }));

  const tituloDe = ({ titulo, referencia, delPlan, clase }: Documento): string => {
    if (delPlan !== null) {
      const plan = planDe(delPlan.inscripcionId);
      return plan === null ? t(clase) : t('busqueda.diaDelPlan', { plan, numero: delPlan.numero });
    }
    if (referencia !== null) return referenciaLegible(t, referencia);
    return titulo === '' ? t(clase) : titulo;
  };

  const titularPasaje = (libro: string, capitulo: number, versiculo: number | null): string =>
    referenciaLegible(t, { libro, capitulo, versiculoInicio: versiculo, versiculoFin: null });

  return (
    <PantallaBusqueda
      alVolver={alVolver}
      escrito={escrito}
      alEscribir={setEscrito}
      seBusca={palabras.length > 0}
      cargando={cargando}
      sinCargar={sinCargar}
      ilegibles={ilegibles}
      total={grupos.reduce((suma, { documentos: suyos }) => suma + suyos.length, 0)}
      grupos={grupos.map(({ grupo, documentos: suyos }) => ({
        grupo,
        alVerMas: verMas(grupo, suyos.length),
        resultados: suyos.slice(0, hastaDe(grupo)).map((documento) => {
          const { trozos, temas } = aResultado(documento, palabras, nombreDeTema);
          return {
            id: documento.id,
            titulo: tituloDe(documento),
            trozos,
            temas: temas.map(nombreDeTema),
            fecha: documento.fecha === null ? null : fechaLegible(diaDe(documento.fecha)),
            alAbrir: () => alAbrir(documento.destino),
          };
        }),
      }))}
      biblia={
        biblia === null
          ? null
          : {
              traduccion: biblia.traduccion.nombre,
              enElTelefono: biblia.enElTelefono,
              pasajes: biblia.pasajes.map(({ libro, capitulo, versiculo }) => ({
                id: libro.codigo,
                titulo: titularPasaje(libro.codigo, capitulo, versiculo),
                alAbrir: () =>
                  alAbrir({
                    a: 'pasaje',
                    traduccionId: biblia.traduccion.id,
                    libro: libro.codigo,
                    capitulo,
                    versiculo,
                  }),
              })),
              versiculos:
                biblia.versiculos
                  ?.slice(0, hastaDe('versiculos'))
                  .map(({ libro, capitulo, numero, texto }) => ({
                    id: `${libro}.${capitulo}.${numero}`,
                    titulo: titularPasaje(libro, capitulo, numero),
                    trozos: fragmento(texto, palabras, Infinity),
                    alAbrir: () =>
                      alAbrir({
                        a: 'pasaje',
                        traduccionId: biblia.traduccion.id,
                        libro,
                        capitulo,
                        versiculo: numero,
                      }),
                  })) ?? null,
              alVerMas: verMas('versiculos', biblia.versiculos?.length ?? 0),
              hayDemasiados: biblia.versiculos?.length === MAXIMO_DE_VERSICULOS,
              buscando: biblia.buscando,
              fallida: biblia.fallida,
              alBuscar: biblia.alBuscar,
            }
      }
    />
  );
}
