// Contenedor de la búsqueda: junta lo propio, lo publicado y la Biblia.
import { useDeferredValue, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useBuscarEnLaBiblia } from '@modules/biblia/hooks/useBuscarEnLaBiblia';
import { vieneDeFuera } from '@modules/biblia/models/biblia';
import { MAXIMO_DE_VERSICULOS } from '@modules/biblia/use-cases/buscarVersiculos';
import type { Tema } from '@modules/biblioteca-vida/models/biblioteca';
import { ASPECTO_DE_MODULO, claveDelNombre } from '@modules/inicio/components/aspectoDeModulos';
import { useModulosQueHay } from '@modules/inicio/hooks/useModulosQueHay';
import { diaDe } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { fragmento } from '@shared/services/contenido/palabras';
import { nombreDeLibro, referenciaLegible } from '@shared/services/contenido/referencia';

import { useLoQueSeEncuentra } from '../hooks/useBusqueda';
import type { Destino, Documento, Filtro, Grupo } from '../models/busqueda';
import { aResultado, buscar, loQueSeBusca } from '../use-cases/buscar';
import { sitiosQueSeEncuentran } from '../use-cases/sitios';
import { PantallaBusqueda } from './PantallaBusqueda';

const DE_ENTRADA = 3;
const CADA_VEZ = 20;

export interface PropsBusquedaContenedor {
  readonly alAbrir: (destino: Destino) => void;
  /** Dónde se empieza mirando: quien viene de la Biblia busca en ella. Se cambia arriba. */
  readonly donde?: Filtro;
}

export function BusquedaContenedor({ alAbrir, donde = null }: PropsBusquedaContenedor) {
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

  const [filtro, setFiltro] = useState<Filtro>(donde);
  const hay = useModulosQueHay();
  const sitios = useMemo(
    () =>
      sitiosQueSeEncuentran(hay, palabras, {
        nombreDe: (modulo) => t(claveDelNombre(modulo)),
        tambien: (modulo) => t(`explorar.tambien.${modulo}`),
      }),
    [hay, palabras, t],
  );
  const total = grupos.reduce((suma, { documentos: suyos }) => suma + suyos.length, 0);
  const aLaVista = filtro === null ? grupos : grupos.filter(({ grupo }) => grupo === filtro);
  const deLaVista = aLaVista.reduce((suma, { documentos: suyos }) => suma + suyos.length, 0);
  const conBiblia = filtro === null || filtro === 'notas';

  // Cuántos se ven de cada grupo. Vale para lo que se buscaba, no para lo siguiente.
  const [ampliado, setAmpliado] = useState<{
    readonly de: string;
    readonly hasta: Partial<Record<Grupo | 'versiculos', number>>;
  }>({ de: '', hasta: {} });
  const hastaDe = (cual: Grupo | 'versiculos'): number =>
    (ampliado.de === buscado ? ampliado.hasta[cual] : undefined) ??
    (cual === filtro ? CADA_VEZ : DE_ENTRADA);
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
      escrito={escrito}
      alEscribir={setEscrito}
      seBusca={palabras.length > 0}
      cargando={cargando}
      sinCargar={sinCargar}
      ilegibles={ilegibles}
      filtro={filtro}
      alFiltrar={setFiltro}
      total={deLaVista}
      hayFuera={total > deLaVista}
      // Quien mira solo en un sitio busca lo que guardó en él, y no cómo llegar a otro.
      sitios={(filtro === null ? sitios : []).map((modulo) => ({
        id: modulo,
        titulo: t(claveDelNombre(modulo)),
        detalle: t(`explorar.paraQue.${modulo}`),
        icono: ASPECTO_DE_MODULO[modulo].icono,
        tinte: ASPECTO_DE_MODULO[modulo].tono,
        alAbrir: () => alAbrir({ a: 'modulo', modulo }),
      }))}
      grupos={aLaVista.map(({ grupo, documentos: suyos }) => ({
        grupo,
        // Desde «Todo» se va a lo de ese sitio, que es donde se puede seguir mirando.
        alVerMas:
          filtro === null && suyos.length > DE_ENTRADA
            ? () => setFiltro(grupo)
            : verMas(grupo, suyos.length),
        resultados: suyos.slice(0, hastaDe(grupo)).map((documento) => {
          const { trozos, temas } = aResultado(documento, palabras, nombreDeTema);
          const titulo = tituloDe(documento);
          return {
            id: documento.id,
            titulo,
            enTitulo: fragmento(titulo, palabras, Infinity),
            trozos,
            temas: temas.map(nombreDeTema),
            donde: [
              t(`busqueda.grupos.${grupo}`),
              ...(documento.fecha === null ? [] : [fechaLegible(diaDe(documento.fecha))]),
            ].join(' · '),
            alAbrir: () => alAbrir(documento.destino),
          };
        }),
      }))}
      biblia={
        biblia === null || !conBiblia
          ? null
          : {
              traduccion: biblia.traduccion.nombre,
              enElTelefono: biblia.enElTelefono,
              deFuera: vieneDeFuera(biblia.traduccion),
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
              libros: biblia.libros.map((libro) => ({
                id: libro.codigo,
                titulo: nombreDeLibro(t, libro.codigo),
                alAbrir: () => {
                  const cual = { traduccionId: biblia.traduccion.id, libro: libro.codigo };
                  alAbrir(
                    // Elegir entre un solo capítulo no es elegir.
                    libro.capitulos > 1
                      ? { a: 'libro', ...cual }
                      : { a: 'pasaje', ...cual, capitulo: 1, versiculo: null },
                  );
                },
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
