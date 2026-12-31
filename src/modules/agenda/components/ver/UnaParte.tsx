// Lo que hay detrás de una barra: qué se hizo con esas horas, y apartar un rato más si se quiere.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { moverDia } from '@shared/i18n/calendario';
import { nombreDelDia } from '@shared/i18n/fechas';
import type { Ambito } from '@shared/services/contenido/agenda';

import { useDonde } from '../../hooks/useOrganizar';
import type { ContenidoHorario } from '../../models/organizacion';
import { claveDe, type Renglon } from '../../models/renglon';
import { buscarHuecos, type Ahora, type Hueco } from '../../use-cases/organizar/huecos';
import type { LoQueHay } from '../../use-cases/reunirDias';
import { useDeQueHoraAQueHora } from '../aspecto';
import { ICONO_DE_AMBITO } from '../organizar/aspecto';

const LO_QUE_SE_APARTA = 60;
/** Los que mira `buscarHuecos`: lo que hay en ellos tiene que estar leído. */
const DIAS_QUE_SE_MIRAN = 30;

export interface PropsUnaParte {
  readonly ambito: Ambito;
  readonly renglones: readonly Renglon[];
  /** Desde qué día se busca sitio. */
  readonly desde: string;
  readonly hay: LoQueHay;
  readonly horario: ContenidoHorario;
  readonly cuando: Ahora;
  readonly alAbrir: (renglon: Renglon) => void;
  /** Con el primer hueco que haya, o sin ninguno si no se encuentra. */
  readonly alApartar: (hueco: Hueco | undefined) => void;
}

/** Va dentro de una hoja. */
export function UnaParte({
  ambito,
  renglones,
  desde,
  hay,
  horario,
  cuando,
  alAbrir,
  alApartar,
}: PropsUnaParte) {
  const { t, i18n } = useTranslation();
  const horas = useDeQueHoraAQueHora();
  const donde = useDonde(hay, horario, cuando, {
    desde,
    hasta: moverDia(desde, DIAS_QUE_SE_MIRAN),
  });
  return (
    <>
      {renglones.length === 0 ? (
        <CajaPunteada texto={t('agenda.organizar.reparto.nada')} />
      ) : (
        <GrupoFilas>
          {renglones.map((renglon) => (
            <Fila
              key={claveDe(renglon)}
              icono={ICONO_DE_AMBITO[ambito]}
              titulo={renglon.titulo}
              // Todo es de la misma semana: con cómo se llama el día basta.
              detalle={[nombreDelDia(renglon.dia, i18n.language), horas(renglon)]
                .filter((parte) => parte !== null)
                .join(' · ')}
              alPulsar={() => alAbrir(renglon)}
            />
          ))}
        </GrupoFilas>
      )}
      <Boton
        icono="anadir"
        etiqueta={t('agenda.organizar.reparto.apartar')}
        onPress={() => alApartar(buscarHuecos(donde, { dia: desde, minutos: LO_QUE_SE_APARTA })[0])}
      />
    </>
  );
}
