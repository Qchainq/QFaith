// Lo que lee el grupo esta semana, y las de antes y las de después: para volver a lo que se
// contó de otra lectura, o para ver qué viene.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe, inicioDeLaSemana, moverDia } from '@shared/i18n/calendario';
import { diaYMesCorto } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import {
  cuandoTerminaElGrupo,
  lecturasDelGrupoEntre,
  type CalendarioDelGrupo,
} from '../models/grupo';
import { textoDeLectura } from '../models/lectura';

export interface PropsSemanaDelGrupo {
  readonly calendario: CalendarioDelGrupo;
  readonly hoy: string;
  /** Las que ha leído quien mira. */
  readonly leidas: ReadonlySet<number>;
  readonly alAbrir: (numero: number) => void;
}

const principioDeLaSemana = (dia: string, idioma: string): string =>
  moverDia(dia, -((diaDeLaSemanaDe(dia) - inicioDeLaSemana(idioma) + 7) % 7));

export function SemanaDelGrupo({ calendario, hoy, leidas, alAbrir }: PropsSemanaDelGrupo) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const frases = useFrasesDelGrupo(hoy);
  const idioma = i18n.language;
  const esta = principioDeLaSemana(hoy, idioma);
  const limites = useMemo(
    () => ({
      primera: principioDeLaSemana(calendario.empieza, idioma),
      ultima: principioDeLaSemana(cuandoTerminaElGrupo(calendario), idioma),
    }),
    [calendario, idioma],
  );
  // Antes de empezar se ven las primeras, y al acabar las últimas.
  const [desde, setDesde] = useState(
    esta < limites.primera ? limites.primera : esta > limites.ultima ? limites.ultima : esta,
  );
  const hasta = moverDia(desde, 6);
  const suyas = lecturasDelGrupoEntre(calendario, desde, hasta);

  return (
    <View style={{ gap: espaciado.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs }}>
        <Texto
          nivel="subtitulo"
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={{ flex: 1 }}
        >
          {desde === esta
            ? t('planes.grupo.semana.titulo')
            : t('planes.grupo.semana.otra', {
                desde: diaYMesCorto(desde, idioma),
                hasta: diaYMesCorto(hasta, idioma),
              })}
        </Texto>
        <BotonDeIcono
          icono="volver"
          etiqueta={t('planes.grupo.semana.anterior')}
          inactivo={desde <= limites.primera}
          alPulsar={() => setDesde(moverDia(desde, -7))}
        />
        <BotonDeIcono
          icono="seguir"
          etiqueta={t('planes.grupo.semana.siguiente')}
          inactivo={desde >= limites.ultima}
          alPulsar={() => setDesde(moverDia(desde, 7))}
        />
      </View>
      {suyas.length === 0 ? (
        <CajaPunteada texto={t('planes.grupo.semana.sinLecturas')} />
      ) : (
        <GrupoFilas>
          {suyas.map(({ numero, dia }) => {
            const escrito = frases.enLista(dia);
            const leida = leidas.has(numero);
            return (
              <Fila
                key={numero}
                icono={leida ? 'hecho' : dia === hoy ? 'amanecer' : 'lectura'}
                tinte={leida ? 'oliva' : dia === hoy ? 'dorado' : 'neutro'}
                titulo={textoDeLectura(t, calendario.lecturas[numero - 1] ?? '')}
                detalle={leida ? t('planes.grupo.semana.leida', { dia: escrito }) : escrito}
                alPulsar={() => alAbrir(numero)}
              />
            );
          })}
        </GrupoFilas>
      )}
    </View>
  );
}
