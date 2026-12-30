// Una meta en marcha, en la lista: dicha entera, con su anillo y cuánto lleva.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Ficha } from '@shared/components/Ficha';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import { unaPorDia } from '../models/meta';
import { loDeHoyEn, sePuedeApuntar, type MetaContada } from '../use-cases/avance';
import { frasesDeMeta } from '../use-cases/frases';
import { Anillo } from './Anillo';
import { ASPECTO_DE_META } from './aspecto';

export interface PropsTarjetaDeMeta {
  readonly contada: MetaContada;
  readonly hoy: string;
  /** Qué sitio tiene en la lista: los anillos se llenan uno detrás de otro. */
  readonly puesto: number;
  readonly alAbrir: () => void;
  /** En las de días: pone lo de hoy, o lo quita si ya estaba. */
  readonly alMarcarHoy: () => void;
  /** En las que cuentan cada vez: una más. Lo apuntado se quita dentro, donde se ve. */
  readonly alSumar: () => void;
}

const LADO = 84;
const ENTRE_UNO_Y_OTRO = 90;

export function TarjetaDeMeta({
  contada,
  hoy,
  puesto,
  alAbrir,
  alMarcarHoy,
  alSumar,
}: PropsTarjetaDeMeta) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const apilada = esLetraGrande(useWindowDimensions().fontScale);
  const { meta } = contada;
  const { icono, tono } = ASPECTO_DE_META[meta.clase];
  const {
    entera,
    nombre,
    avance: lleva,
    cuando,
    aviso,
    paraOir,
  } = frasesDeMeta(t, i18n.language, contada);
  const { hecho, cuanto, llego } = contada.avance;
  // «En los últimos siete días» solo dice algo de lo que ya hay. El día para el que es, siempre.
  const sinEmpezar = hecho === 0 && contada.hasta === null;
  const deHoy = loDeHoyEn(contada, hoy);
  const deUnEncuentro = meta.clase === 'personas';
  const apuntarlo = unaPorDia(meta) ? (
    deHoy === null ? null : (
      <Ficha
        icono={deHoy === 'puesto' ? 'hecho' : 'anadir'}
        etiqueta={t('metas.lista.hoySi')}
        nombre={t('metas.hoySi', { nombre })}
        elegida={deHoy === 'puesto'}
        alPulsar={alMarcarHoy}
      />
    )
  ) : sePuedeApuntar(contada) ? (
    <Ficha
      icono="anadir"
      etiqueta={t(deUnEncuentro ? 'metas.una.otroEncuentro' : 'metas.una.unaMas')}
      {...(deUnEncuentro ? {} : { nombre: t('metas.lista.unaMas', { nombre }) })}
      accion
      alPulsar={alSumar}
    />
  ) : null;
  return (
    <Superficie relleno="md" separacion="sm">
      <Pulsable
        onPress={alAbrir}
        accessibilityLabel={paraOir}
        estiloInterior={{
          flexDirection: apilada ? 'column' : 'row',
          alignItems: apilada ? 'flex-start' : 'center',
          gap: apilada ? espaciado.sm : espaciado.md,
        }}
      >
        <Anillo
          lado={LADO}
          hecho={hecho}
          cuanto={cuanto}
          llego={llego}
          tono={tono}
          icono={icono}
          espera={puesto * ENTRE_UNO_Y_OTRO}
        />
        <View style={{ gap: 3, ...(apilada ? { alignSelf: 'stretch' } : { flex: 1 }) }}>
          <Texto nivel="subtitulo" serif>
            {entera}
          </Texto>
          {lleva === null ? null : (
            <Texto nivel="etiqueta" tono="acento">
              {lleva}
            </Texto>
          )}
          {cuando === null || sinEmpezar ? null : (
            <Texto nivel="nota" tono="secundario">
              {cuando}
            </Texto>
          )}
          {aviso === null ? null : (
            <Texto nivel="nota" tono="secundario">
              {aviso}
            </Texto>
          )}
        </View>
      </Pulsable>
      {apuntarlo === null ? null : (
        <View style={{ alignItems: apilada ? 'flex-start' : 'flex-end' }}>{apuntarlo}</View>
      )}
    </Superficie>
  );
}
