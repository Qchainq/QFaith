// Un bosquejo vacío ofrece formas para arrancar, cada una con el dibujo de cómo queda.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Opciones } from '@shared/components/Opciones';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { bloquesDePlantilla, PLANTILLAS, type Plantilla } from '../use-cases/plantillas';
import { BarraDeBloques } from './BarraDeBloques';
import { MINUTOS_DE_UNA_PREDICACION } from './minutosQueSeOfrecen';

/** Solo para el dibujo: cuánto le toca a cada bloque, sobre muchos. */
const SOBRE = 120;

export interface PropsFormasDeArrancar {
  /** Lo que se quiere que dure. Se reparte entre los bloques de la forma que se elija. */
  readonly minutos: number | null;
  readonly alCambiarMinutos: (minutos: number | null) => void;
  readonly alElegir: (plantilla: Plantilla) => void;
}

export function FormasDeArrancar({ minutos, alCambiarMinutos, alElegir }: PropsFormasDeArrancar) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const formas = useMemo(
    () =>
      PLANTILLAS.map((plantilla) => ({
        plantilla,
        trozos: bloquesDePlantilla(plantilla, { minutos: SOBRE }).map(
          ({ id, clase, minutos: dura }) => ({ id, clase, dura: dura ?? 1 }),
        ),
      })),
    [],
  );
  // El que ya se puso, aunque no sea de los que se ofrecen.
  const ofrecidos = [
    ...new Set(
      minutos === null ? MINUTOS_DE_UNA_PREDICACION : [...MINUTOS_DE_UNA_PREDICACION, minutos],
    ),
  ].sort((uno, otro) => uno - otro);
  return (
    <View style={{ gap: espaciado.lg }}>
      <View style={{ gap: espaciado.sm }}>
        <Texto nivel="tituloSecundario" serif accessibilityRole="header">
          {t('predicaciones.porBloques.vacio.titulo')}
        </Texto>
        <Texto nivel="texto" tono="secundario">
          {t('predicaciones.porBloques.vacio.texto')}
        </Texto>
      </View>
      <Opciones
        titulo={t('predicaciones.porBloques.tiempo.pregunta')}
        enLinea
        opciones={[
          { valor: null, etiqueta: t('predicaciones.porBloques.tiempo.sinDecidir') },
          ...ofrecidos.map((valor) => ({
            valor,
            etiqueta: t('contenido.minutos', { count: valor }),
          })),
        ]}
        valor={minutos}
        alElegir={alCambiarMinutos}
      />
      <View style={{ gap: espaciado.sm + espaciado.xs }}>
        {formas.map(({ plantilla, trozos }) => (
          <TarjetaPulsable
            key={plantilla}
            etiqueta={t(`predicaciones.porBloques.formas.${plantilla}.nombre`)}
            pista={t(`predicaciones.porBloques.formas.${plantilla}.detalle`)}
            relleno="md"
            separacion="md"
            alPulsar={() => alElegir(plantilla)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md }}>
              <View style={{ flex: 1 }}>
                <Texto nivel="boton">
                  {t(`predicaciones.porBloques.formas.${plantilla}.nombre`)}
                </Texto>
                <Texto nivel="nota" tono="secundario">
                  {t(`predicaciones.porBloques.formas.${plantilla}.detalle`)}
                </Texto>
              </View>
              <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
            </View>
            <BarraDeBloques trozos={trozos} />
          </TarjetaPulsable>
        ))}
      </View>
    </View>
  );
}
