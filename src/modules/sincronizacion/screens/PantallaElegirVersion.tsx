// Las dos versiones de lo mismo, para elegir. Pantalla pura.
//
// Elegir una hace desaparecer la otra, y es lo único de la aplicación que no
// pasa por la papelera. Por eso se confirma cuando se perdería algo escrito, y
// por eso «conservar las dos» va antes que ninguna cuando se puede.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { ContenidoDescrito } from '@shared/components/ContenidoDescrito';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';

import type { DosVersiones, VersionParaElegir } from '../use-cases/porDecidir';

type Cual = 'local' | 'remota';

export interface PropsPantallaElegirVersion {
  readonly versiones: DosVersiones;
  readonly guardando: boolean;
  readonly falloAlGuardar: boolean;
  readonly alElegir: (quedarseCon: Cual | 'ambas') => void;
  readonly alVolver: () => void;
}

export function PantallaElegirVersion({
  versiones,
  guardando,
  falloAlGuardar,
  alElegir,
  alVolver,
}: PropsPantallaElegirVersion) {
  const { t } = useTranslation();
  const legible = useFechaLegible();
  const [confirmando, setConfirmando] = useState<Cual | null>(null);

  const { local, remota, cambiaLoEscrito, puedenSerDos } = versiones;
  // Con una borrada no hay nada que perder: lo que se deje va a la papelera, y
  // lo que se conserva es la única que queda.
  const hayUnaBorrada = local.borradaEn !== null || remota.borradaEn !== null;
  const iguales = !hayUnaBorrada && !cambiaLoEscrito && local.datosDistintos.length === 0;

  const elegir = (cual: Cual): void => {
    if (cambiaLoEscrito && !hayUnaBorrada) setConfirmando(cual);
    else alElegir(cual);
  };

  const etiquetaDe = (cual: Cual, version: VersionParaElegir): string => {
    if (version.borradaEn !== null) return t('porDecidir.dosVersiones.borrar');
    if (hayUnaBorrada) return t('porDecidir.dosVersiones.conservar');
    return t(
      cual === 'local'
        ? 'porDecidir.dosVersiones.quedarseLocal'
        : 'porDecidir.dosVersiones.quedarseRemota',
    );
  };

  const tarjeta = (cual: Cual, version: VersionParaElegir) => {
    const { identidad } = version.contenido;
    // El que lo identifica se enseña siempre, aunque en las dos sea el mismo.
    const datos =
      identidad === null || version.datosDistintos.some((dato) => dato.campo === identidad.campo)
        ? version.datosDistintos
        : [identidad, ...version.datosDistintos];

    return (
      <Superficie separacion="sm">
        <Texto nivel="etiqueta" tono="acento" accessibilityRole="header">
          {t(`porDecidir.dosVersiones.${cual}`)}
        </Texto>
        {version.borradaEn === null ? (
          <ContenidoDescrito contenido={version.contenido} datos={datos} />
        ) : (
          <Texto tono="secundario">
            {t(
              cual === 'local'
                ? 'porDecidir.dosVersiones.borradaAqui'
                : 'porDecidir.dosVersiones.borradaAlli',
              { fecha: legible(version.borradaEn) },
            )}
          </Texto>
        )}
        {confirmando === cual ? (
          <>
            <Texto accessibilityLiveRegion="polite">{t('porDecidir.dosVersiones.confirmar')}</Texto>
            <Boton
              etiqueta={t('porDecidir.dosVersiones.confirmarSi')}
              onPress={() => alElegir(cual)}
              cargando={guardando}
            />
            <Boton
              variante="texto"
              etiqueta={t('comun.cancelar')}
              onPress={() => setConfirmando(null)}
              deshabilitado={guardando}
            />
          </>
        ) : (
          <Boton
            variante="secundario"
            etiqueta={etiquetaDe(cual, version)}
            onPress={() => elegir(cual)}
            deshabilitado={guardando}
          />
        )}
      </Superficie>
    );
  };

  return (
    <PantallaBase titulo={t(`contenido.tipos.${versiones.tipo}`)} alVolver={alVolver}>
      <Desplazable separacion="ml">
        {versiones.de === null ? null : (
          <Texto tono="secundario">{t('contenido.de', { titulo: versiones.de })}</Texto>
        )}
        {iguales && <Texto tono="secundario">{t('porDecidir.dosVersiones.iguales')}</Texto>}
        {!iguales && !hayUnaBorrada && !cambiaLoEscrito && (
          <Texto tono="secundario">{t('porDecidir.dosVersiones.mismoTexto')}</Texto>
        )}

        {puedenSerDos && (
          <>
            <Boton
              etiqueta={t('porDecidir.dosVersiones.ambas')}
              onPress={() => alElegir('ambas')}
              deshabilitado={guardando}
            />
            <Texto nivel="nota" tono="secundario">
              {t('porDecidir.dosVersiones.ambasNota')}
            </Texto>
          </>
        )}

        {falloAlGuardar && <Aviso clase="error" texto={t('porDecidir.error')} />}

        {tarjeta('local', local)}
        {tarjeta('remota', remota)}
      </Desplazable>
    </PantallaBase>
  );
}
