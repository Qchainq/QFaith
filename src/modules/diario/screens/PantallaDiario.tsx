// Lista del Diario.
//
// Es una pantalla tonta a propósito: pide los datos al hook y pinta. No sabe
// que existe una base local, ni un motor, ni Supabase.
//
// Cubre los cuatro estados que exige la definición de terminado: cargando,
// vacío, error y con contenido.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { Sitio } from '@shared/components/sitio';

import { ListaDelDiario } from '../components/ListaDelDiario';
import { unirPaginas, useEntradasDiario, useEtiquetas } from '../hooks/useDiario';
import type { EntradaEnLista } from '../models/entradaDiario';
import type { FiltroPorEtiqueta } from '../models/filtro';

/** Las que caben de un vistazo. Todas están en su pantalla. */
const ETIQUETAS_A_LA_VISTA = 5;

export interface PropsPantallaDiario {
  /** Lo único que se está viendo. Sin él, todo. */
  readonly filtro?: FiltroPorEtiqueta | null;
  readonly alFiltrar: (filtro: FiltroPorEtiqueta | null) => void;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alCrear: () => void;
  readonly alAbrir: (entrada: EntradaEnLista) => void;
  readonly alVerCalendario: () => void;
  readonly alVerEtiquetas: () => void;
  /** Lleva a la búsqueda. */
  readonly alBuscar?: (() => void) | undefined;
}

export function PantallaDiario({
  filtro = null,
  alFiltrar,
  sitio,
  alCrear,
  alAbrir,
  alVerCalendario,
  alVerEtiquetas,
  alBuscar,
}: PropsPantallaDiario) {
  const { t } = useTranslation();
  const consulta = useEntradasDiario(filtro);
  const etiquetas = useEtiquetas().data?.etiquetas ?? [];

  if (consulta.isPending && filtro === null) {
    return <PantallaBase titulo={t('diario.titulo')} mensajeCargando={t('diario.cargando')} />;
  }
  if (consulta.isLoadingError) {
    return (
      <PantallaBase titulo={t('diario.titulo')}>
        <ErrorDePantalla alReintentar={() => void consulta.refetch()} />
      </PantallaBase>
    );
  }

  const sinNada = filtro === null && unirPaginas(consulta.data?.pages ?? []).total === 0;
  const lasDeSiempre = etiquetas.slice(0, ETIQUETAS_A_LA_VISTA);
  // La que se está viendo está a la vista aunque se use poco.
  const alaVista =
    filtro === null || lasDeSiempre.some(({ clave }) => clave === filtro.clave)
      ? lasDeSiempre
      : [filtro, ...lasDeSiempre];

  return (
    <PantallaBase
      titulo={t('diario.titulo')}
      descripcion={t('diario.cifrado')}
      conCandado
      botones={
        // Sin nada escrito no hay nada que buscar.
        sinNada
          ? []
          : [
              ...(alBuscar === undefined
                ? []
                : [{ icono: 'buscar' as const, etiqueta: t('diario.buscar'), alPulsar: alBuscar }]),
              {
                icono: 'calendario',
                etiqueta: t('diario.calendario.titulo'),
                alPulsar: alVerCalendario,
              },
            ]
      }
      bajoElTitulo={
        alaVista.length === 0 ? null : (
          <Fichas enLinea>
            <Ficha
              etiqueta={t('diario.todo')}
              elegida={filtro === null}
              alPulsar={() => alFiltrar(null)}
            />
            {alaVista.map(({ clave, nombre }) => (
              <Ficha
                key={clave}
                etiqueta={nombre}
                nombre={t('diario.etiquetas.ver', { nombre })}
                elegida={filtro?.clave === clave}
                alPulsar={() => alFiltrar({ por: 'etiqueta', clave, nombre })}
              />
            ))}
            <Ficha
              icono="etiqueta"
              etiqueta={t('diario.etiquetas.titulo')}
              alPulsar={alVerEtiquetas}
            />
          </Fichas>
        )
      }
    >
      <ListaDelDiario
        // Otra cosa que ver es otra lista, que empieza por arriba.
        key={filtro?.clave ?? ''}
        consulta={consulta}
        filtro={filtro}
        sitio={sitio}
        alAbrir={alAbrir}
        vacia={
          filtro === null ? (
            <EstadoVacio loTuyo icono="diario" tinte="azul" mensaje={t('diario.sinEntradas')}>
              <Boton icono="anadir" etiqueta={t('diario.escribir')} onPress={alCrear} />
            </EstadoVacio>
          ) : (
            <EstadoVacio
              loTuyo
              icono="etiqueta"
              tinte="azul"
              mensaje={t('diario.etiquetas.sinNada')}
            />
          )
        }
      />
    </PantallaBase>
  );
}
