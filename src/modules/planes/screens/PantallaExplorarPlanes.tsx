// Los planes de una colección, o todos con sus filtros. Pantalla pura.
//
// Un filtro que no dejaría ninguno no se puede tocar: nadie llega a una lista vacía.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Rotulo } from '@shared/components/Rotulo';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { FilasDePlanes, type YaConocido } from '../components/descubrir/FilasDePlanes';
import type { PlanDeLaCasa } from '../contenido/planesDeLaCasa';
import { MINUTOS, NIVELES, PARA_QUIEN, type Coleccion } from '../models/guia';
import { filtrarPlanes, hayCon, type FiltroDePlanes } from '../use-cases/elegirPlan';

export interface PropsPantallaExplorarPlanes {
  readonly planes: readonly PlanDeLaCasa[];
  /** `null`: todos, con sus filtros. */
  readonly coleccion: Coleccion | null;
  readonly filtro: FiltroDePlanes;
  readonly conocidos: ReadonlyMap<string, YaConocido>;
  readonly sitio?: Sitio;
  readonly alFiltrar: (filtro: FiltroDePlanes) => void;
  readonly alAbrir: (planId: string) => void;
  readonly alVolver: () => void;
}

/** Uno «para todos» no se busca: es no haber elegido. */
const PARA_ALGUIEN = PARA_QUIEN.filter((quien) => quien !== 'todos');

export function PantallaExplorarPlanes({
  planes,
  coleccion,
  filtro,
  conocidos,
  sitio,
  alFiltrar,
  alAbrir,
  alVolver,
}: PropsPantallaExplorarPlanes) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const vistos =
    coleccion === null
      ? filtrarPlanes(planes, filtro)
      : planes.filter(({ guia }) => guia.coleccion === coleccion);

  /** Una fila de fichas: tocar la puesta la quita. */
  const fila = <C extends keyof FiltroDePlanes>(
    cual: C,
    valores: readonly NonNullable<FiltroDePlanes[C]>[],
    etiqueta: (valor: NonNullable<FiltroDePlanes[C]>) => string,
  ) => (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={t(`planes.explorar.${cual}`)} />
      <Fichas enLinea>
        {valores.map((valor) => {
          const elegida = filtro[cual] === valor;
          return (
            <Ficha
              key={valor}
              etiqueta={etiqueta(valor)}
              elegida={elegida}
              deshabilitada={!elegida && !hayCon(planes, filtro, { [cual]: valor })}
              alPulsar={() => alFiltrar({ ...filtro, [cual]: elegida ? null : valor })}
            />
          );
        })}
      </Fichas>
    </View>
  );

  return (
    <PantallaBase
      titulo={
        coleccion === null
          ? t('planes.explorar.titulo')
          : t(`planes.colecciones.${coleccion}.titulo`)
      }
      {...(coleccion === null ? {} : { descripcion: t(`planes.colecciones.${coleccion}.detalle`) })}
      alVolver={alVolver}
    >
      <Desplazable separacion="lg" sitio={sitio}>
        {coleccion !== null ? null : (
          <>
            {fila('minutos', MINUTOS, (count) => t('planes.propio.lectura.minutos', { count }))}
            <View style={{ gap: espaciado.sm }}>
              {fila('nivel', NIVELES, (nivel) => t(`planes.niveles.${nivel}`))}
              {filtro.nivel === null ? null : (
                <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
                  {t(`planes.nivelesDetalle.${filtro.nivel}`)}
                </Texto>
              )}
            </View>
            {fila('para', PARA_ALGUIEN, (quien) => t(`planes.para.${quien}`))}
            <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
              {t('planes.explorar.cuantos', { count: vistos.length })}
            </Texto>
          </>
        )}
        <FilasDePlanes planes={vistos} conocidos={conocidos} alAbrir={alAbrir} />
      </Desplazable>
    </PantallaBase>
  );
}
