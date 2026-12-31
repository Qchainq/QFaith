// Qué se hace con algo que quedó acordado: ponerle día, o llevarlo a la próxima reunión.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CampoDeDia } from '@shared/components/CampoDeDia';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { useTema } from '@shared/theme/ProveedorTema';

import { seRepite } from '../../models/apunte';
import type { Encuentro } from '../../models/encuentro';
import type { DeQue } from '../../use-cases/encuentros';
import { sePuedeLlevar, type Compromiso } from '../../use-cases/organizar/compromisos';
import type { Proxima } from '../../use-cases/ver/proxima';
import { useDiaEnMedio, useParaCuando, useTituloDeEncuentro } from '../aspecto';

export interface PropsHojaDeCompromiso {
  readonly compromiso: Compromiso;
  readonly hoy: string;
  /** Las próximas veces que se puede hablar de ello, la más cercana primero. */
  readonly proximas: readonly Proxima[];
  /** La reunión en la que ya se va a hablar. */
  readonly seHablaEn: Encuentro | null;
  readonly alPonerDia: (dia: string) => void;
  readonly alLlevar: (a: DeQue) => void;
  readonly alNoLlevar: (a: Encuentro) => void;
  readonly alAbrir: () => void;
  readonly alVerReunion: (id: string) => void;
}

/** Con dos se puede elegir. Más atrás ya no es «la próxima». */
const COMO_MUCHO = 2;

/** Va dentro de una hoja. */
export function HojaDeCompromiso({
  compromiso,
  hoy,
  proximas,
  seHablaEn,
  alPonerDia,
  alLlevar,
  alNoLlevar,
  alAbrir,
  alVerReunion,
}: PropsHojaDeCompromiso) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const tituloDe = useTituloDeEncuentro();
  const paraCuando = useParaCuando(hoy);
  const enMedio = useDiaEnMedio(hoy);
  const { apunte, de } = compromiso;
  const cuando = (dia: string, hora: string | null = null): string =>
    paraCuando({ dia, hora }) ?? '';
  return (
    <View style={{ gap: espaciado.md }}>
      {seRepite(apunte) ? null : (
        <CampoDeDia
          etiqueta={t('agenda.organizar.compromisos.hoja.paraCuando')}
          valor={apunte.fecha ?? ''}
          alCambiar={(dia) => {
            // Tocar el que tiene puesto lo dejaría sin día, y para eso está su formulario.
            if (dia !== '') alPonerDia(dia);
          }}
        />
      )}
      <GrupoFilas>
        {seHablaEn !== null ? (
          <Fila
            icono="cerrar"
            titulo={t('agenda.organizar.compromisos.hoja.quitar', {
              reunion: tituloDe(seHablaEn),
            })}
            detalle={cuando(seHablaEn.dia)}
            alPulsar={() => alNoLlevar(seHablaEn)}
          />
        ) : !sePuedeLlevar(compromiso) ? null : (
          proximas.slice(0, COMO_MUCHO).map(({ de: otra, hora }) => (
            <Fila
              key={`${otra.apunteId}/${otra.dia}`}
              icono="pasoA"
              tinte="arcilla"
              titulo={t('agenda.organizar.compromisos.hoja.llevar', { reunion: tituloDe(otra) })}
              detalle={t('agenda.organizar.compromisos.hoja.queda', {
                cuando: cuando(otra.dia, hora),
              })}
              alPulsar={() => alLlevar(otra)}
            />
          ))
        )}
        {de === null ? null : (
          <Fila
            icono="reunion"
            titulo={t('agenda.organizar.compromisos.hoja.verReunion', { reunion: tituloDe(de) })}
            detalle={t('agenda.organizar.compromisos.hoja.deDonde', {
              dia: enMedio(de.dia),
            })}
            alPulsar={() => alVerReunion(de.id)}
          />
        )}
        <Fila
          icono="tarea"
          titulo={t('agenda.organizar.compromisos.hoja.abrir')}
          alPulsar={alAbrir}
        />
      </GrupoFilas>
    </View>
  );
}
