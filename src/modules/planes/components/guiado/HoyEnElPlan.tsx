// Lo primero que se ve al abrir un plan guiado: el día que toca, y abrirlo. Leído el de hoy, lo que
// se propuso hacer y cuál es el siguiente.
//
// No se da por leído desde aquí: el día es leer, pensar, orar y hacer algo, y eso está dentro.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Icono } from '@shared/components/Icono';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Practica, SitioDeLaAccion } from '../../models/guia';
import type { DiaConGuia } from '../../use-cases/loGuiado';
import { HacerHoy } from './HacerHoy';

export interface PropsHoyEnElPlan {
  /** El día por el que se va. `null` si ya no queda ninguno. */
  readonly toca: DiaConGuia | null;
  readonly minutos: number;
  /** El último que se ha leído hoy, y qué se ha dicho de su acción. */
  readonly leidoHoy: { readonly dia: DiaConGuia; readonly practica: Practica | null } | null;
  readonly ocupado: boolean;
  readonly alAbrir: (numero: number) => void;
  readonly alPonerPractica: (numero: number, practica: Practica | null) => void;
  /** Lleva la acción de ese día a la agenda. */
  readonly alApuntar?: ((dia: DiaConGuia) => void) | undefined;
  readonly alAbrirSitio?: ((sitio: SitioDeLaAccion) => void) | undefined;
}

function Encabezado({
  etiqueta,
  hecho = false,
  dia,
}: {
  readonly etiqueta: string;
  readonly hecho?: boolean;
  readonly dia: DiaConGuia;
}) {
  const { colores, espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs + 2 }}>
        {hecho ? <Icono nombre="hecho" color={colores.tintes.oliva.color} tamano={16} /> : null}
        <Texto
          nivel="etiqueta"
          accessibilityLiveRegion="polite"
          style={{ flexShrink: 1, color: colores.tintes.oliva.color }}
        >
          {etiqueta}
        </Texto>
      </View>
      <Texto nivel="tituloSecundario" serif accessibilityRole="header">
        {dia.titulo}
      </Texto>
    </View>
  );
}

export function HoyEnElPlan({
  toca,
  minutos,
  leidoHoy,
  ocupado,
  alAbrir,
  alPonerPractica,
  alApuntar,
  alAbrirSitio,
}: PropsHoyEnElPlan) {
  const { t } = useTranslation();
  if (leidoHoy !== null) {
    const { dia, practica } = leidoHoy;
    return (
      <Superficie separacion="md">
        <Encabezado hecho dia={dia} etiqueta={t('planes.guiado.hoy.leido')} />
        {dia.guia.cuidado === 'reserva' ? null : (
          <View style={{ gap: 2 }}>
            <Texto nivel="nota" tono="secundario">
              {t('planes.guiado.hoy.paraHoy')}
            </Texto>
            <HacerHoy
              guia={dia.guia}
              practica={practica}
              ocupado={ocupado}
              alPoner={(cual) => alPonerPractica(dia.numero, cual)}
              alApuntar={alApuntar === undefined ? undefined : () => alApuntar(dia)}
              alAbrirSitio={alAbrirSitio}
            />
          </View>
        )}
        {toca === null ? null : (
          <>
            <Texto tono="secundario">
              {t('planes.guiado.hoy.manana', { dia: toca.numero, titulo: toca.titulo })}
            </Texto>
            <Boton
              variante="secundario"
              iconoFinal="seguir"
              etiqueta={t('planes.guiado.hoy.adelantar')}
              onPress={() => alAbrir(toca.numero)}
            />
          </>
        )}
        <Boton
          variante="texto"
          compacto
          icono="editar"
          etiqueta={t('planes.guiado.hoy.verDia', { dia: dia.numero })}
          onPress={() => alAbrir(dia.numero)}
        />
      </Superficie>
    );
  }
  if (toca === null) return null;
  return (
    <Superficie separacion="md">
      <Encabezado
        dia={toca}
        etiqueta={[
          t('planes.posicion.sinTotal', { dia: toca.numero }),
          t('planes.propio.lectura.minutos', { count: minutos }),
        ].join(' · ')}
      />
      <Boton
        icono="lectura"
        etiqueta={t(toca.numero === 1 ? 'planes.guiado.hoy.empezar' : 'planes.guiado.hoy.abrir', {
          dia: toca.numero,
        })}
        onPress={() => alAbrir(toca.numero)}
      />
    </Superficie>
  );
}
