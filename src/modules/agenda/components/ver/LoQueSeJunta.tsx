// Dos cosas a la vez, o tan seguidas que no da tiempo a llegar: una línea, y desde ella se cambia.
//
// Se dice y no se impide. Y si está bien así, se dice una vez y no se vuelve a contar.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoPulsable } from '@shared/components/AvisoPulsable';
import { Boton } from '@shared/components/Boton';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { claveDe, type Renglon } from '../../models/renglon';
import type { Choque } from '../../use-cases/organizar/choques';
import { claveDeChoque } from '../../use-cases/ver/elDia';
import { useDeQueHoraAQueHora } from '../aspecto';
import { useDuracionLegible } from '../organizar/aspecto';

/** Cuál de las tres cosas es. Si no se sabe cuánto dura una, solo «puede que se junten». */
const comoEs = ({ clase, quizas }: Choque) =>
  quizas && clase === 'encima' ? ('quizas' as const) : clase;

/** «Café con Marta» y «Reunión» coinciden 30 min. */
export function useChoqueLegible(): (choque: Choque) => string {
  const { t } = useTranslation();
  const duracion = useDuracionLegible();
  return (choque) =>
    t(`agenda.ver.choque.${comoEs(choque)}`, {
      uno: choque.uno.titulo,
      otro: choque.otro.titulo,
      cuanto: duracion(choque.minutos),
    });
}

/** Con varios no se hace una lista: el día se ha venido a mirar, y esto se abre si se quiere. */
export function LineaDeChoques({
  choques,
  alAbrir,
}: {
  readonly choques: readonly Choque[];
  readonly alAbrir: () => void;
}) {
  const { t } = useTranslation();
  const [primero] = choques;
  if (primero === undefined) return null;
  return (
    <AvisoPulsable
      icono="duracion"
      tinte="neutro"
      texto={
        choques.length === 1
          ? t(`agenda.ver.choque.linea.${comoEs(primero)}`, {
              uno: primero.uno.titulo,
              otro: primero.otro.titulo,
            })
          : t('agenda.ver.choque.varios', { count: choques.length })
      }
      alPulsar={alAbrir}
    />
  );
}

export interface PropsLosChoques {
  readonly choques: readonly Choque[];
  readonly alCambiar: (renglon: Renglon) => void;
  readonly alDejar: (choque: Choque) => void;
}

/** Va dentro de una hoja. */
export function LosChoques({ choques, alCambiar, alDejar }: PropsLosChoques) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useChoqueLegible();
  const horas = useDeQueHoraAQueHora();
  return (
    <View style={{ gap: tema.espaciado.ml }}>
      {choques.map((choque) => (
        <View key={claveDeChoque(choque)} style={{ gap: tema.espaciado.sm }}>
          <Texto nivel="nota" tono="secundario">
            {`${legible(choque)} ${t('agenda.ver.choque.queHacer')}`}
          </Texto>
          <GrupoFilas>
            {[choque.uno, choque.otro].map((renglon) => (
              <Fila
                key={claveDe(renglon)}
                icono="calendario"
                titulo={renglon.titulo}
                detalle={horas(renglon) ?? t('agenda.todoElDia')}
                alPulsar={() => alCambiar(renglon)}
              />
            ))}
          </GrupoFilas>
          <Boton
            variante="texto"
            etiqueta={t('agenda.ver.choque.asi')}
            onPress={() => alDejar(choque)}
          />
        </View>
      ))}
    </View>
  );
}
