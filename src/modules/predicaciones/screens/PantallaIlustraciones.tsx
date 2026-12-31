// «Tus ilustraciones»: las historias que se apuntan para cuando hagan falta. Pantalla pura.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';

import { BuscarIlustracion } from '../components/ElegirIlustracion';
import { TarjetaDeIlustracion } from '../components/TarjetaDeIlustracion';
import type { Ilustracion, Predicacion } from '../models/predicacion';
import { buscarIlustraciones, ilustracionesConSusUsos } from '../use-cases/ilustraciones';

export interface PropsPantallaIlustraciones {
  readonly ilustraciones: readonly Ilustracion[];
  readonly predicaciones: readonly Predicacion[];
  /** Lo que se busca. Lo guarda quien se queda montado: al cerrar una, sigue puesto. */
  readonly buscado: string;
  readonly alBuscar: (buscado: string) => void;
  readonly sitio?: Sitio;
  readonly alAbrir: (id: string) => void;
  readonly alApuntar: () => void;
  readonly alVolver: () => void;
}

export function PantallaIlustraciones({
  ilustraciones,
  predicaciones,
  buscado,
  alBuscar,
  sitio,
  alAbrir,
  alApuntar,
  alVolver,
}: PropsPantallaIlustraciones) {
  const { t } = useTranslation();
  const todas = useMemo(
    () => ilustracionesConSusUsos(ilustraciones, predicaciones),
    [ilustraciones, predicaciones],
  );
  const vacia = todas.length === 0;
  return (
    <PantallaBase
      titulo={t('predicaciones.ilustraciones.titulo')}
      descripcion={t('predicaciones.ilustraciones.descripcion')}
      alVolver={alVolver}
      // Sin ninguna, apuntar la primera está en medio, y no hay nada que buscar.
      botones={
        vacia
          ? []
          : [
              {
                icono: 'anadir',
                etiqueta: t('predicaciones.ilustraciones.apuntar'),
                alPulsar: alApuntar,
              },
            ]
      }
      bajoElTitulo={vacia ? null : <BuscarIlustracion valor={buscado} alCambiar={alBuscar} />}
    >
      <Lista
        data={buscarIlustraciones(todas, buscado)}
        sitio={sitio}
        keyExtractor={({ ilustracion }) => ilustracion.id}
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          vacia ? (
            <EstadoVacio
              loTuyo
              icono="foto"
              tinte="arcilla"
              titulo={t('predicaciones.ilustraciones.vacio.titulo')}
              mensaje={t('predicaciones.ilustraciones.vacio.texto')}
            >
              <Boton
                icono="anadir"
                etiqueta={t('predicaciones.ilustraciones.apuntar')}
                onPress={alApuntar}
              />
            </EstadoVacio>
          ) : (
            <Texto tono="secundario" accessibilityLiveRegion="polite">
              {t('predicaciones.ilustraciones.sinResultados')}
            </Texto>
          )
        }
        renderItem={({ item }) => (
          <TarjetaDeIlustracion {...item} alPulsar={() => alAbrir(item.ilustracion.id)} />
        )}
      />
    </PantallaBase>
  );
}
