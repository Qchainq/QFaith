// Mandar a alguien cuándo se puede, viendo antes lo que va a leer.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { diaDeLaSemanaEnFrase, diaYMesCorto, nombreDelDia } from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { compartirTexto } from '@shared/services/compartir/texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { DiaLibre } from '../../use-cases/organizar/cuandoPuedo';
import { textoDeLosHuecos } from '../../use-cases/ver/compartirHuecos';

/** Tres días bastan para quedar. Los demás se añaden de un toque. */
const DE_ENTRADA = 3;

export interface PropsMandarHuecos {
  readonly dias: readonly DiaLibre[];
  readonly alAcabar: () => void;
}

/** Va dentro de una hoja. */
export function MandarHuecos({ dias, alAcabar }: PropsMandarHuecos) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const legible = useHoraLegible();
  const { error, enMarcha, intentar } = useIntento();
  const [elegidos, setElegidos] = useState<readonly string[]>(() =>
    dias.slice(0, DE_ENTRADA).map(({ dia }) => dia),
  );
  const texto = useMemo(
    () =>
      textoDeLosHuecos(
        t,
        i18n.language,
        legible,
        dias.filter(({ dia }) => elegidos.includes(dia)),
      ),
    [t, i18n.language, legible, dias, elegidos],
  );
  return (
    <>
      {dias.length === 1 ? null : (
        <View style={{ gap: espaciado.sm }}>
          <Rotulo texto={t('agenda.organizar.cuandoPuedo.hoja.elige')} />
          <Fichas enLinea>
            {dias.map(({ dia }) => {
              const puesto = elegidos.includes(dia);
              const corto = `${nombreDelDia(dia, i18n.language).slice(0, 3)} ${diaYMesCorto(dia, i18n.language)}`;
              return (
                <Ficha
                  key={dia}
                  etiqueta={corto}
                  nombre={diaDeLaSemanaEnFrase(dia, i18n.language)}
                  elegida={puesto}
                  alPulsar={() =>
                    setElegidos(
                      puesto ? elegidos.filter((otro) => otro !== dia) : [...elegidos, dia],
                    )
                  }
                />
              );
            })}
          </Fichas>
        </View>
      )}
      <View style={{ gap: espaciado.sm }}>
        <Rotulo texto={t('agenda.organizar.cuandoPuedo.hoja.seManda')} />
        <Superficie tinte="neutro" relleno="md">
          <Texto accessibilityLiveRegion="polite" tono={texto === '' ? 'secundario' : 'principal'}>
            {texto === '' ? t('agenda.organizar.cuandoPuedo.hoja.ninguno') : texto}
          </Texto>
        </Superficie>
      </View>
      <Texto nivel="nota" tono="secundario">
        {t('agenda.organizar.cuandoPuedo.hoja.aviso')}
      </Texto>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      <Boton
        icono="compartir"
        etiqueta={t('agenda.organizar.cuandoPuedo.hoja.accion')}
        cargando={enMarcha}
        deshabilitado={texto === ''}
        onPress={() => {
          void intentar(
            () => compartirTexto(texto),
            'agenda.organizar.cuandoPuedo.hoja.fallo',
          ).then((bien) => {
            if (bien) alAcabar();
          });
        }}
      />
    </>
  );
}
