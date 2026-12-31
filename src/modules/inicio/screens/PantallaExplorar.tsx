// Todo lo que hay en la aplicación, ordenado por para qué le sirve a alguien. Pantalla pura.
//
// Inicio solo enseña lo que acompaña el día, y esto es lo que lo permite: nada se esconde, está
// aquí. De cada cosa se dice qué se hace con ella: una lista de nombres sería el catálogo que
// Inicio ha dejado de ser.
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { EntradaDeBusqueda } from '@shared/components/EntradaDeBusqueda';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';

import { ASPECTO_DE_MODULO, claveDelNombre } from '../components/aspectoDeModulos';
import { porCategorias, type Modulo } from '../models/modulos';

export interface PropsPantallaExplorar {
  /** Los que hoy llevan a alguna parte. */
  readonly hay: readonly Modulo[];
  readonly alAbrir: (modulo: Modulo) => void;
  readonly alBuscar: () => void;
  /** Lleva a «Mi Inicio». */
  readonly alPersonalizar: () => void;
}

export function PantallaExplorar({
  hay,
  alAbrir,
  alBuscar,
  alPersonalizar,
}: PropsPantallaExplorar) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      titulo={t('explorar.titulo')}
      descripcion={t('explorar.descripcion')}
      cabeceraSeVa
      bajoElTitulo={
        <EntradaDeBusqueda
          nombre={t('explorar.buscar.nombre')}
          donde={t('explorar.buscar.donde')}
          alPulsar={alBuscar}
        />
      }
    >
      <Desplazable separacion="xl">
        {porCategorias(hay).map(({ categoria, modulos }) => (
          <Seccion
            key={categoria}
            titulo={t(`explorar.categorias.${categoria}.titulo`)}
            descripcion={t(`explorar.categorias.${categoria}.detalle`)}
          >
            <GrupoFilas>
              {modulos.map((modulo) => {
                const { icono, tono } = ASPECTO_DE_MODULO[modulo];
                return (
                  <Fila
                    key={modulo}
                    icono={icono}
                    tinte={tono}
                    titulo={t(claveDelNombre(modulo))}
                    detalle={t(`explorar.paraQue.${modulo}`)}
                    alPulsar={() => alAbrir(modulo)}
                  />
                );
              })}
            </GrupoFilas>
          </Seccion>
        ))}

        <GrupoFilas>
          <Fila
            icono="inicio"
            titulo={t('miInicio.titulo')}
            detalle={t('explorar.miInicio')}
            alPulsar={alPersonalizar}
          />
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
