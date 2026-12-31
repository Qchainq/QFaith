// El final: una pregunta para llevarse algo, el versículo de hoy y lo siguiente que hay.
//
// Sin cuentas ni felicitaciones. Quien dejó algún paso lee que por hoy es suficiente, porque lo es
// (invariante 12).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Renglon } from '@modules/agenda/models/renglon';
import { useVersiculoDelDia } from '@modules/biblia/hooks/useVersiculoDelDia';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { DeNoche, Frase, type EnElRecorrido } from '@shared/components/DeNoche';
import { verboDe } from '../components/dichoDelPaso';
import type { Paso } from '../models/camino';

export interface PropsFinalDelCamino extends Pick<EnElRecorrido, 'alAtras' | 'alCerrar'> {
  readonly hoy: string;
  readonly pasos: readonly Paso[];
  /** Lo próximo del día que tiene hora. */
  readonly siguiente: Renglon | null;
  readonly alAbrirDelDia: (renglon: Renglon) => void;
  /** Uno que ni se ha hecho ni se ha dejado. */
  readonly queda: { readonly paso: Paso; readonly alIr: () => void } | null;
}

export function FinalDelCamino({
  hoy,
  pasos,
  siguiente,
  alAbrirDelDia,
  queda,
  alAtras,
  alCerrar,
}: PropsFinalDelCamino) {
  const { t } = useTranslation();
  const { escena, espaciado } = useTema();
  const versiculo = useVersiculoDelDia(hoy);
  const enteros = pasos.length > 0 && pasos.every(({ hecho }) => hecho);
  const algo = pasos.some(({ hecho }) => hecho);
  return (
    <DeNoche
      clave="final"
      alAtras={alAtras}
      alCerrar={alCerrar}
      principal={{ etiqueta: t('camino.final.inicio'), alPulsar: alCerrar }}
      otras={
        queda === null
          ? []
          : [
              {
                etiqueta: t('camino.final.queda', { paso: verboDe(t, queda.paso) }),
                alPulsar: queda.alIr,
              },
            ]
      }
    >
      <Frase
        titulo={t(enteros ? 'camino.final.acabado' : 'camino.final.suficiente')}
        // Quien no ha hecho ninguno no tiene de dónde llevarse nada.
        texto={algo ? t('camino.final.llevate') : undefined}
      />
      {versiculo === undefined || versiculo === null ? null : (
        <View style={{ gap: espaciado.xs, maxWidth: 340, marginTop: espaciado.sm }}>
          <Texto nivel="lectura" serif selectable style={{ textAlign: 'center' }}>
            {versiculo.texto}
          </Texto>
          <Texto nivel="nota" style={{ textAlign: 'center', color: escena.sobreSecundario }}>
            {t('biblia.delDia.cita', {
              cita: versiculo.cita,
              traduccion: versiculo.atribucion,
            })}
          </Texto>
        </View>
      )}
      {siguiente === null ? null : <LoSiguiente renglon={siguiente} alAbrir={alAbrirDelDia} />}
    </DeNoche>
  );
}

function LoSiguiente({
  renglon,
  alAbrir,
}: {
  readonly renglon: Renglon;
  readonly alAbrir: (renglon: Renglon) => void;
}) {
  const { t } = useTranslation();
  const { escena, espaciado, radios } = useTema();
  const legible = useHoraLegible();
  const detalle = [renglon.hora === null ? '' : legible(renglon.hora), renglon.lugar]
    .filter((dato) => dato !== '')
    .join(' · ');
  return (
    <Pulsable
      onPress={() => alAbrir(renglon)}
      accessibilityLabel={`${t('camino.final.siguiente')}. ${renglon.titulo}. ${detalle}`}
      estilo={{ alignSelf: 'stretch', marginTop: espaciado.md }}
      estiloInterior={{
        minHeight: AREA_TACTIL_MINIMA,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.md,
        paddingVertical: espaciado.sm + espaciado.xs,
        paddingHorizontal: espaciado.ml,
        borderRadius: radios.lg,
        borderWidth: 1,
        borderColor: escena.cristalBorde,
        backgroundColor: escena.cristal,
      }}
    >
      <View style={{ flex: 1 }}>
        <Texto nivel="nota" style={{ color: escena.sobreSecundario }}>
          {t('camino.final.siguiente')}
        </Texto>
        <Texto nivel="boton" style={{ color: escena.sobre }}>
          {renglon.titulo}
        </Texto>
        <Texto nivel="nota" style={{ color: escena.sobreSecundario }}>
          {detalle}
        </Texto>
      </View>
      <Icono nombre="seguir" color={escena.sobre} tamano={20} />
    </Pulsable>
  );
}
