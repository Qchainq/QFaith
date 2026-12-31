// «¿Qué compromisos tienes esta semana?»: los que ya están, y los que se añaden escribiéndolos
// como se dirían. Lo que se entiende se ve antes de añadirlo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe, escrituraDelCalendario } from '@shared/i18n/calendario';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { useTema } from '@shared/theme/ProveedorTema';

import { claveDe, type Renglon } from '../../models/renglon';
import type { Entendido } from '../../use-cases/entenderFrase';
import { conCompromiso } from '../../use-cases/organizar/contestarSemana';
import type { FormularioSemana } from '../../use-cases/organizar/formularioSemana';
import type { DeUnDia } from '../../use-cases/organizar/paraLaSemana';
import { TINTE_DE, useDeQueHoraAQueHora } from '../aspecto';
import { CampoParaAnadir } from './CampoParaAnadir';
import { useDiaCorto, useElDia, type PropsPregunta } from './comun';
import { FilaDeSemana } from './FilaDeSemana';

type Compromiso = FormularioSemana['compromisos'][number];

export interface PropsPreguntaCompromisos extends PropsPregunta {
  /** Los que ya están en la agenda. */
  readonly yaEstan: readonly DeUnDia[];
  readonly entender: (frase: string) => Entendido;
  readonly alAbrir: (renglon: Renglon) => void;
}

/** Los que se ven sin pedir más: lo que falta por añadir no puede quedar debajo de treinta. */
const A_LA_VISTA = 6;

type Linea =
  | { readonly dia: string; readonly hora: string | null; readonly renglon: Renglon }
  | { readonly dia: string; readonly hora: string | null; readonly nuevo: Compromiso };

export function PreguntaCompromisos({
  valores,
  cambiar,
  dias,
  hoy,
  yaEstan,
  entender,
  alAbrir,
}: PropsPreguntaCompromisos) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const [todos, setTodos] = useState(false);
  const diaCorto = useDiaCorto();
  const elDia = useElDia(hoy, dias);
  const legible = useHoraLegible(true);
  const deQueHoraAQueHora = useDeQueHoraAQueHora();
  const { diaDeLaSemana } = escrituraDelCalendario(i18n.language);
  const { compromisos, frase } = valores;
  const dicho = frase.trim() === '' ? null : entender(frase);

  const anadir = (dia: string | null): void => {
    if (dicho === null) return;
    cambiar(conCompromiso(valores, dicho, dia, generarUuid()));
  };

  const lineas = [
    ...yaEstan.flatMap(({ dia, renglones }) =>
      renglones.map((renglon): Linea => ({ dia, hora: renglon.hora, renglon })),
    ),
    ...compromisos.map((nuevo): Linea => ({ dia: nuevo.dia ?? '', hora: nuevo.hora, nuevo })),
  ].sort(
    (uno, otro) =>
      // Lo que va «cuando quepa», al final.
      Number(uno.dia === '') - Number(otro.dia === '') ||
      uno.dia.localeCompare(otro.dia) ||
      (uno.hora ?? '').localeCompare(otro.hora ?? ''),
  );
  // Lo que se acaba de añadir se ve siempre: si no, parecería que no se ha añadido.
  const deAntes = lineas.filter((una) => 'renglon' in una);
  const escondidas = todos ? 0 : Math.max(0, deAntes.length - A_LA_VISTA);
  const alaVista = new Set(deAntes.slice(0, todos ? undefined : A_LA_VISTA));
  const visibles = lineas.filter((una) => 'nuevo' in una || alaVista.has(una));

  return (
    <>
      <View style={{ gap: espaciado.sm }}>
        <CampoParaAnadir
          etiqueta={t('agenda.organizar.semana.compromisos.campo')}
          ejemplo={t('agenda.organizar.semana.compromisos.ejemplo')}
          anadir={t('agenda.organizar.semana.compromisos.anadir')}
          escrito={frase}
          inactivo={dicho === null || dicho.fecha === null}
          alEscribir={(escrita) => cambiar({ frase: escrita })}
          alAnadir={() => {
            if (dicho !== null && dicho.fecha !== null) anadir(dicho.fecha);
          }}
        />
        {dicho === null ? (
          <Texto nivel="nota" tono="secundario">
            {t('agenda.organizar.semana.compromisos.ayuda')}
          </Texto>
        ) : dicho.fecha !== null ? (
          <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
            {[
              t('agenda.organizar.semana.compromisos.entendido', {
                titulo: dicho.titulo,
                cuando: [elDia(dicho.fecha), dicho.hora === null ? null : legible(dicho.hora)]
                  .filter((uno) => uno !== null)
                  .join(', '),
              }),
              dias.includes(dicho.fecha) || dicho.repeticion !== null
                ? null
                : t('agenda.organizar.semana.compromisos.fuera'),
            ]
              .filter((uno) => uno !== null)
              .join(' ')}
          </Texto>
        ) : (
          <View style={{ gap: espaciado.sm }}>
            <Texto nivel="etiqueta" accessibilityLiveRegion="polite">
              {t('agenda.organizar.semana.compromisos.queDia', { titulo: dicho.titulo })}
            </Texto>
            <Fichas>
              {dias.map((dia) => (
                <Ficha
                  key={dia}
                  accion
                  etiqueta={diaDeLaSemana(diaDeLaSemanaDe(dia))}
                  nombre={t('agenda.organizar.semana.compromisos.ponerEl', {
                    titulo: dicho.titulo,
                    dia: elDia(dia),
                  })}
                  alPulsar={() => anadir(dia)}
                />
              ))}
              {/* Con hora, la hora es de un día. */}
              {dicho.hora !== null ? null : (
                <Ficha
                  accion
                  etiqueta={t('agenda.organizar.semana.compromisos.cuandoQuepa')}
                  alPulsar={() => anadir(null)}
                />
              )}
            </Fichas>
          </View>
        )}
      </View>

      {lineas.length === 0 ? (
        <Superficie>
          <Texto tono="secundario" style={{ textAlign: 'center' }}>
            {t('agenda.organizar.semana.compromisos.nada')}
          </Texto>
        </Superficie>
      ) : (
        <View style={{ gap: espaciado.sm }}>
          <GrupoFilas>
            {visibles.map((una) =>
              'renglon' in una ? (
                <FilaDeSemana
                  key={`${una.dia}${claveDe(una.renglon)}`}
                  cuando={diaCorto(una.dia)}
                  cuandoDebajo={una.hora === null ? null : legible(una.hora)}
                  tinte={TINTE_DE[una.renglon.de]}
                  titulo={una.renglon.titulo}
                  detalle={
                    [
                      una.renglon.de === 'cita' ? null : t(`agenda.origen.${una.renglon.de}`),
                      una.renglon.lugar === '' ? null : una.renglon.lugar,
                    ]
                      .filter((uno) => uno !== null)
                      .join(' · ') || null
                  }
                  alPulsar={() => alAbrir(una.renglon)}
                />
              ) : (
                <FilaDeSemana
                  key={una.nuevo.id}
                  cuando={
                    una.dia === ''
                      ? t('agenda.organizar.semana.compromisos.sinDia')
                      : diaCorto(una.dia)
                  }
                  cuandoDebajo={una.hora === null ? null : legible(una.hora)}
                  tinte={TINTE_DE[una.nuevo.clase]}
                  titulo={una.nuevo.titulo}
                  detalle={una.nuevo.horaFin === null ? null : deQueHoraAQueHora(una.nuevo)}
                  marca={t('agenda.organizar.semana.nuevo')}
                  quitar={{
                    nombre: t('agenda.organizar.semana.quitar', { titulo: una.nuevo.titulo }),
                    alPulsar: () =>
                      cambiar({ compromisos: compromisos.filter(({ id }) => id !== una.nuevo.id) }),
                  }}
                />
              ),
            )}
          </GrupoFilas>
          {escondidas === 0 ? null : (
            <Boton
              variante="texto"
              etiqueta={t('agenda.organizar.semana.compromisos.verMas', { count: escondidas })}
              onPress={() => setTodos(true)}
            />
          )}
        </View>
      )}
    </>
  );
}
