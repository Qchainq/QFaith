// Con qué horas se cuenta cada día. Casi todo el mundo lleva la misma vida de lunes a viernes: se
// dice una vez, y quien tenga un miércoles distinto los ve sueltos.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import type { Jornada } from '@shared/services/contenido/agenda';
import { useTema } from '@shared/theme/ProveedorTema';

import type { ContenidoHorario } from '../../models/organizacion';
import { useDeQueHoraAQueHora } from '../aspecto';
import { HorasDeUnDia } from './HorasDeUnDia';

export interface PropsHorasDeLaSemana {
  readonly horario: Pick<ContenidoHorario, 'jornadas' | 'descanso'>;
  readonly deEntrada: Jornada;
  readonly alCambiar: (jornadas: (Jornada | null)[]) => void;
}

const ENTRE_SEMANA = [1, 2, 3, 4, 5];
const FIN_DE_SEMANA = [6, 7];

const laMisma = (una: Jornada | null, otra: Jornada | null): boolean =>
  una?.desde === otra?.desde && una?.hasta === otra?.hasta;

export function HorasDeLaSemana({ horario, deEntrada, alCambiar }: PropsHorasDeLaSemana) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const deQueHoraAQueHora = useDeQueHoraAQueHora();
  const { diaDeLaSemana, diaEnFrase } = escrituraDelCalendario(i18n.language);
  const { jornadas, descanso } = horario;
  const deEse = (dia: number): Jornada | null => jornadas[dia - 1] ?? null;
  const iguales = ENTRE_SEMANA.every((dia) => laMisma(deEse(dia), deEse(1)));
  const [sueltos, setSueltos] = useState(!iguales);
  const [abierto, setAbierto] = useState<number | null>(null);
  // Si desde otro teléfono se cambió uno, se ven los cinco.
  const deUnoEnUno = sueltos || !iguales;

  const poner = (cuales: readonly number[], jornada: Jornada | null): void =>
    alCambiar(
      Array.from({ length: jornadas.length }, (_, i) =>
        cuales.includes(i + 1) ? jornada : (jornadas[i] ?? null),
      ),
    );

  const fila = (cuales: readonly number[]) => {
    const [dia = 1] = cuales;
    const juntos = cuales.length > 1;
    const jornada = deEse(dia);
    const horas =
      jornada === null
        ? t('agenda.organizar.horario.no')
        : deQueHoraAQueHora({ hora: jornada.desde, horaFin: jornada.hasta });
    const descansa = descanso !== null && cuales.includes(descanso);
    const nombre = juntos ? t('agenda.organizar.horario.deLunesAViernes') : diaDeLaSemana(dia);
    return (
      <FilaDesplegable
        key={cuales.join()}
        icono={descansa && !juntos ? 'hoja' : 'duracion'}
        nombre={nombre}
        valor={nombre}
        detalle={
          !descansa
            ? (horas ?? '')
            : juntos
              ? t('agenda.organizar.horario.menosElDeDescanso', {
                  horas,
                  dia: diaEnFrase(descanso),
                })
              : t('agenda.organizar.horario.descansas')
        }
        vacia={jornada === null}
        abierta={abierto === dia}
        alAlternar={() => setAbierto(abierto === dia ? null : dia)}
      >
        <HorasDeUnDia
          cuento={t(`agenda.organizar.horario.${juntos ? 'cuentoConEsos' : 'cuento'}`)}
          jornada={jornada}
          deEntrada={deEntrada}
          alCambiar={(nueva) => poner(cuales, nueva)}
        />
      </FilaDesplegable>
    );
  };

  return (
    <View style={{ gap: espaciado.sm }}>
      <GrupoFilas>
        {(deUnoEnUno ? ENTRE_SEMANA.map((dia) => [dia]) : [ENTRE_SEMANA]).map(fila)}
        {FIN_DE_SEMANA.map((dia) => fila([dia]))}
      </GrupoFilas>
      <Boton
        variante="texto"
        etiqueta={t(
          `agenda.organizar.horario.${deUnoEnUno ? 'igualar' : 'sueltos'}`,
          deUnoEnUno ? { dia: diaEnFrase(1) } : {},
        )}
        onPress={() => {
          setAbierto(null);
          setSueltos(!deUnoEnUno);
          if (!iguales) poner(ENTRE_SEMANA, deEse(1));
        }}
      />
    </View>
  );
}
