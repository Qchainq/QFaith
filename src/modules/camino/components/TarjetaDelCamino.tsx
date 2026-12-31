// «Tu camino de hoy», lo principal de Inicio: por dónde empezar a estar con Dios, en pocos pasos.
//
// Es la única tarjeta con paisaje de la pantalla. A quien no lo recorra no se le dice cuántos días
// lleva (invariante 12), y a quien lo acaba no se le celebra: se le deja en paz.
import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import type { Pendiente } from '@modules/borradores/models/borrador';
import { tiempoEnCorto } from '@modules/planes/models/lectura';
import { Boton } from '@shared/components/Boton';
import { Amanecer, ANCHO_DE_AMANECER } from '@shared/components/dibujos/Amanecer';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { medidaDe } from '@shared/theme/dimensiones';
import { ProveedorTono, SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { estaPendiente, MAXIMO_DE_PASOS, type CaminoDeHoy } from '../models/camino';
import { LoQueQuedoAMedias } from './LoQueQuedoAMedias';
import { PasosDelCamino, PasosRecorridos, SitioDeLosPasos } from './PasosDelCamino';

export interface PropsTarjetaDelCamino {
  /** `undefined` mientras se prepara: se le guarda el sitio. */
  readonly camino: CaminoDeHoy | undefined;
  /** Sin decir por cuál, por el que toque. */
  readonly alComenzar: (paso?: number) => void;
  /** Donde cada quien elige qué quiere en su camino. */
  readonly alPersonalizar: () => void;
  /** Lo que se quedó a medio escribir, una de cada tipo. */
  readonly aMedias: readonly Pendiente[];
  readonly alSeguir: (pendiente: Pendiente) => void;
  /**
   * Una sola pregunta, si la hay: qué le gustaría cuidar, o para qué quiere que le ayude. Trae su
   * propia tarjeta, y va justo debajo.
   */
  readonly invitacion?: ReactNode;
}

/** Lo que ocupan las lomas: ahí no se escribe. */
const LOMAS = 30;
const TITULO = { tamano: 28, alturaLinea: 35 };

export function TarjetaDelCamino(props: PropsTarjetaDelCamino) {
  const { aMedias, alSeguir, invitacion = null } = props;
  const { colores, espaciado, radios } = useTema();
  return (
    <View style={{ gap: espaciado.md }}>
      <View
        style={{
          borderRadius: radios.xl,
          overflow: 'hidden',
          backgroundColor: colores.fondoElevado,
          boxShadow: colores.sombraTarjeta,
        }}
      >
        <ProveedorTono tono="marino">
          <SobreLaCabecera>
            <ElCamino {...props} />
          </SobreLaCabecera>
        </ProveedorTono>
        {aMedias.length === 0 ? null : (
          <View style={{ paddingHorizontal: espaciado.ml, paddingVertical: espaciado.xs }}>
            <LoQueQuedoAMedias pendientes={aMedias} alSeguir={alSeguir} />
          </View>
        )}
      </View>
      {invitacion}
    </View>
  );
}

function fraseDe(t: TFunction, { pasos, minutos, empezado, acabado }: CaminoDeHoy): string {
  if (pasos.length === 0) return t('camino.frase.vacio');
  if (acabado) {
    return t(
      pasos.every(({ hecho }) => hecho) ? 'camino.frase.acabado' : 'camino.frase.suficiente',
    );
  }
  if (empezado) return t('camino.frase.empezado');
  // Solo lo que es estar con Dios lleva minutos.
  if (!pasos.some((paso) => 'minutos' in paso)) return t('camino.frase.soloAtender');
  return minutos === 0
    ? t('camino.frase.sinMinutos')
    : t('camino.frase.minutos', { count: minutos });
}

function ElCamino({ camino, alComenzar, alPersonalizar }: PropsTarjetaDelCamino) {
  const { t } = useTranslation();
  const { escena, esOscuro, espaciado } = useTema();
  const { width, height } = useWindowDimensions();
  const escala = Math.min(1, medidaDe(width, height).anchoDeContenido / ANCHO_DE_AMANECER);
  const vacio = camino?.pasos.length === 0;
  return (
    <View
      style={{
        gap: espaciado.md,
        paddingTop: espaciado.md,
        paddingHorizontal: espaciado.ml,
        paddingBottom: espaciado.ml + LOMAS * escala,
      }}
    >
      <Amanecer deNoche={esOscuro} cubierto escala={escala} />
      <View style={{ gap: espaciado.xs }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: espaciado.sm,
          }}
        >
          {camino === undefined || camino.acabado || vacio ? <View /> : <Cuanto camino={camino} />}
          <Pulsable
            onPress={alPersonalizar}
            accessibilityLabel={t('camino.personalizarNombre')}
            // Es el dibujo, y no su caja, lo que se alinea con lo de debajo.
            estilo={{ marginRight: -(espaciado.sm + espaciado.xs) }}
            estiloInterior={{
              width: AREA_TACTIL_MINIMA,
              height: AREA_TACTIL_MINIMA,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icono nombre="configuracion" color={escena.sobre} tamano={20} />
          </Pulsable>
        </View>
        <Texto
          nivel="tituloPrincipal"
          serif
          accessibilityRole="header"
          style={{
            color: escena.sobre,
            fontSize: TITULO.tamano,
            lineHeight: TITULO.alturaLinea,
          }}
        >
          {t('camino.titulo')}
        </Texto>
        <Texto style={{ color: escena.sobre }}>
          {camino === undefined ? t('camino.llegando') : fraseDe(t, camino)}
        </Texto>
      </View>
      {camino === undefined ? (
        <SitioDeLosPasos cuantos={MAXIMO_DE_PASOS} />
      ) : vacio ? (
        <Boton variante="cristal" etiqueta={t('camino.personalizar')} onPress={alPersonalizar} />
      ) : camino.acabado ? (
        <PasosRecorridos pasos={camino.pasos} alAbrir={alComenzar} />
      ) : (
        <>
          <PasosDelCamino pasos={camino.pasos} alAbrir={alComenzar} />
          <Boton
            color="dorado"
            etiqueta={t(camino.empezado ? 'camino.seguir' : 'camino.comenzar')}
            onPress={() => alComenzar()}
          />
        </>
      )}
    </View>
  );
}

/** «3 pasos · 10 min». Con alguno ya hecho, lo que queda. */
function Cuanto({ camino: { pasos, quedan } }: { readonly camino: CaminoDeHoy }) {
  const { t } = useTranslation();
  const { escena, espaciado, radios } = useTema();
  const porHacer = pasos.filter(estaPendiente).length;
  return (
    <View
      style={{
        flexShrink: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.xs + 2,
        paddingVertical: espaciado.xs,
        paddingHorizontal: espaciado.sm + espaciado.xs,
        borderRadius: radios.completo,
        backgroundColor: escena.cristal,
      }}
    >
      <Icono nombre="duracion" color={escena.camino.dia} tamano={14} />
      <Texto nivel="pie" style={{ flexShrink: 1, color: escena.sobre }}>
        {[t('camino.cuantos', { count: porHacer }), quedan === 0 ? null : tiempoEnCorto(t, quedan)]
          .filter(Boolean)
          .join(' · ')}
      </Texto>
    </View>
  );
}
