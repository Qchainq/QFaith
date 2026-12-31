// Un pasaje de los diez temas, distinto cada día. El texto es el de la Biblia de la aplicación, en
// la traducción que lee la persona; si no se puede tener, se ve dónde está y se abre igual.
import { useTranslation } from 'react-i18next';

import { usePasaje } from '@modules/biblia/hooks/usePasaje';
import { Emblema } from '@shared/components/Emblema';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { referenciaLegible } from '@shared/services/contenido/referencia';

import { useEnFinanzas } from '../../services/contextoFinanzas';
import { temaDelDia } from '../../use-cases/proximoPaso';

const RENGLONES = 5;

export function PalabraDeHoy() {
  const { t } = useTranslation();
  const { hoy, ir } = useEnFinanzas();
  const { id, pasaje, icono, tinte } = temaDelDia(hoy);
  const leido = usePasaje(pasaje) ?? null;
  const cita = leido?.cita ?? referenciaLegible(t, pasaje);
  const tema = t(`finanzas.mayordomia.temas.${id}.titulo`);
  return (
    <TarjetaPulsable
      separacion="sm"
      etiqueta={`${t('finanzas.resumen.palabra')}. ${leido === null ? '' : `${leido.texto} `}${cita}`}
      pista={t('finanzas.resumen.abrirTema', { tema })}
      alPulsar={() => ir({ nombre: 'tema', tema: id })}
    >
      <Emblema icono={icono} tinte={tinte} />
      <Texto nivel="nota" tono="secundario">
        {`${t('finanzas.resumen.palabra')} · ${tema}`}
      </Texto>
      {leido === null ? (
        <Texto nivel="subtitulo" serif>
          {cita}
        </Texto>
      ) : (
        <>
          <Texto nivel="lectura" serif numberOfLines={RENGLONES}>
            {leido.texto}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {t('biblia.delDia.cita', { cita, traduccion: leido.atribucion })}
          </Texto>
        </>
      )}
    </TarjetaPulsable>
  );
}
