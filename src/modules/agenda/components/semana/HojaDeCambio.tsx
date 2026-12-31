// Cambiar una cosa de la semana que se propone: a qué día va, a qué hora, o que esta vez no. Lo
// que se elige se ve detrás al momento, con todo lo demás ya acomodado.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { CampoHora } from '@shared/components/CampoHora';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Opciones } from '@shared/components/Opciones';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe, escrituraDelCalendario } from '@shared/i18n/calendario';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { leerHora } from '@shared/services/notificaciones/programacion';

import type { Ajuste } from '../../use-cases/organizar/planificar';

export interface PropsHojaDeCambio {
  readonly titulo: string;
  /** Los que quedan de la semana. */
  readonly dias: readonly string[];
  /** Dónde está, o `null` si no ha cabido. */
  readonly dia: string | null;
  /** `null` si no tiene, o si no ha cabido. */
  readonly hora: string | null;
  /** Va a una hora: una tarea se hace cuando se puede. */
  readonly conHora: boolean;
  /** A cuáles cabría ese día. */
  readonly horas: readonly string[];
  readonly seMueve: boolean;
  /** Se le ha dicho ese día y no le queda sitio. */
  readonly noCabe: boolean;
  readonly alCambiar: (ajuste: Ajuste) => void;
  /** A la pregunta de la que salió, para lo que aquí no se cambia. */
  readonly alIrASuPregunta: () => void;
  readonly alCerrar: () => void;
}

export function HojaDeCambio({
  titulo,
  dias,
  dia,
  hora,
  conHora,
  horas,
  seMueve,
  noCabe,
  alCambiar,
  alIrASuPregunta,
  alCerrar,
}: PropsHojaDeCambio) {
  const { t, i18n } = useTranslation();
  const legible = useHoraLegible();
  const { diaDeLaSemana } = escrituraDelCalendario(i18n.language);
  // Lo que se teclea, mientras no sea una hora, no mueve nada.
  const [escrita, setEscrita] = useState<string | null>(null);

  return (
    <HojaInferior titulo={titulo} alCerrar={alCerrar}>
      {!seMueve ? (
        <Texto nivel="nota" tono="secundario">
          {t('agenda.organizar.semana.propuesta.hoja.deVarios')}
        </Texto>
      ) : (
        <Opciones<string>
          titulo={t('agenda.organizar.semana.queDia')}
          opciones={dias.map((valor) => ({
            valor,
            etiqueta: diaDeLaSemana(diaDeLaSemanaDe(valor)),
          }))}
          valor={dia ?? ''}
          alElegir={(elegido) => alCambiar({ dia: elegido })}
        />
      )}
      {!noCabe ? null : (
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {t('agenda.organizar.semana.propuesta.hoja.noCabe')}
        </Texto>
      )}
      {!conHora ? null : (
        <>
          {!seMueve || horas.length === 0 ? null : (
            <Opciones<string>
              titulo={t('agenda.organizar.semana.queHora')}
              opciones={horas.map((valor) => ({ valor, etiqueta: legible(valor) }))}
              valor={hora ?? ''}
              alElegir={(elegida) => {
                setEscrita(null);
                alCambiar({ hora: elegida });
              }}
            />
          )}
          <CampoHora
            etiqueta={t(
              `agenda.organizar.semana.${seMueve && horas.length > 0 ? 'propuesta.hoja.otraHora' : 'queHora'}`,
            )}
            valor={escrita ?? hora ?? ''}
            alCambiar={(nueva) => {
              setEscrita(nueva);
              // «1» ya es una hora, y no es la que se quiere.
              const leida = nueva.trim().length < 3 ? null : leerHora(nueva);
              if (leida !== null) alCambiar({ hora: leida });
            }}
          />
        </>
      )}
      {seMueve ? null : (
        <Boton
          variante="secundario"
          etiqueta={t('agenda.organizar.semana.propuesta.hoja.suPregunta')}
          onPress={alIrASuPregunta}
        />
      )}
      <Boton
        variante="texto"
        destructivo
        etiqueta={t('agenda.organizar.semana.propuesta.hoja.quitar')}
        onPress={() => alCambiar({ quitada: true })}
      />
    </HojaInferior>
  );
}
