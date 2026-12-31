// Una cosa del día: a qué hora, qué es y, si se marca, su círculo.
//
// Se marca en el círculo y se abre en lo escrito. Lo hecho no se tacha ni se esconde: se ve
// que está hecho, y ya.
//
// Casi todo cabe en dos renglones, y lo que se ha dicho de más —de qué es, cuánto corre— va en
// el segundo, donde ya se leía si era una cita. Solo la hora de salir lleva el suyo: es lo único
// que se busca con prisa. Un rato apartado se distingue por su dibujo, donde las tareas llevan el
// círculo.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { CIRCULO, CirculoDeCasilla } from '@shared/components/Casilla';
import { Emblema } from '@shared/components/Emblema';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { letraMaximaDe, Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

import { claveDe, type Renglon } from '../models/renglon';
import { useDeQueHoraAQueHora } from './aspecto';
import {
  ICONO_DE_BLOQUE,
  TINTE_DE_BLOQUE,
  tinteDelRenglon,
  useDuracionLegible,
} from './organizar/aspecto';

export interface PropsRenglones {
  readonly renglones: readonly Renglon[];
  readonly alAbrir: (renglon: Renglon) => void;
  readonly alMarcar: (renglon: Renglon) => void;
  /** En una lista de tareas se dice para cuándo son, y no hay columna de horas. */
  readonly cuando?: (renglon: Renglon) => string | null;
  /** Por su clave, a qué hora hay que salir hacia lo que tiene camino. */
  readonly salidas?: ReadonlyMap<string, string>;
}

/** Algo por hacer que no es de ninguna hora. */
export const esSinHora = ({ hora, hecho }: Renglon): boolean => hora === null && hecho !== null;

export function Renglones({ renglones, ...resto }: PropsRenglones) {
  // Con una sola hora que decir hay columna para todos, y lo escrito queda alineado.
  const conHoras = resto.cuando === undefined && !renglones.every(esSinHora);
  return (
    <GrupoFilas>
      {renglones.map((renglon) => (
        <RenglonDeAgenda key={claveDe(renglon)} renglon={renglon} conHoras={conHoras} {...resto} />
      ))}
    </GrupoFilas>
  );
}

/** Cabe «Todo el día» en dos líneas, y las horas de todos quedan alineadas. */
const ANCHO_DE_LA_HORA = 58;
const LETRA_DE_LA_HORA = 1.4;

/** Lo normal y lo que puede esperar no llevan nada: el orden ya lo dice. */
const BANDERA: Readonly<Partial<Record<NonNullable<Renglon['prioridad']>, NombreTinte>>> = {
  urgente: 'arcilla',
  importante: 'dorado',
};

/** Una suelta, para ponerla en una tarjeta con otras cosas. */
export function RenglonDeAgenda({
  renglon,
  conHoras,
  alAbrir,
  alMarcar,
  cuando,
  salidas,
}: Omit<PropsRenglones, 'renglones'> & {
  readonly renglon: Renglon;
  readonly conHoras: boolean;
}) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useHoraLegible(true);
  const enFrase = useHoraLegible();
  const deQueHoraAQueHora = useDeQueHoraAQueHora();
  const duracion = useDuracionLegible();
  // La columna crece con las cifras: si no, «20:00» se partiría.
  const deLaPersona = Math.max(1, useWindowDimensions().fontScale);
  const letra = Math.min(LETRA_DE_LA_HORA, deLaPersona);
  const { de, titulo, hora, horaFin, lugar, encargadaA, hecho, tramo } = renglon;
  const { porTratar, deQue, cancelado, ambito, bloque, lleva, espera } = renglon;
  // De lo hecho ya no importa cuánto corría.
  const prioridad = hecho === true ? undefined : renglon.prioridad;
  const bandera = prioridad === undefined ? undefined : BANDERA[prioridad];
  const salida = salidas?.get(claveDe(renglon));
  const queEs = (): string | null => {
    if (bloque !== undefined) return t('agenda.ver.rato');
    // De qué parte de la vida es dice más que «Cita», y ocupa lo mismo.
    if (ambito !== undefined) return t(`agenda.ambitos.${ambito}`);
    // Entre tareas no hace falta decir que lo es.
    return cuando !== undefined && de === 'tarea' ? null : t(`agenda.origen.${de}`);
  };

  const aQueHora = esSinHora(renglon)
    ? t('agenda.sinHora')
    : renglon.pagado !== undefined
      ? t(renglon.pagado ? 'agenda.pago.pagado' : 'agenda.pago.porPagar')
      : hora === null
        ? horaFin === null
          ? t('agenda.todoElDia')
          : t('agenda.hasta', { hora: legible(horaFin) })
        : legible(hora);
  const detalle = [
    cancelado === true ? t('agenda.cancelado') : null,
    bandera === undefined ? null : t(`agenda.prioridades.${prioridad}`),
    queEs(),
    deQue ?? null,
    encargadaA === '' ? null : encargadaA,
    cuando?.(renglon) ?? null,
    hora === null || horaFin === null ? null : deQueHoraAQueHora(renglon),
    lleva === undefined ? null : duracion(lleva),
    tramo === null ? null : t('agenda.tramo', { ...tramo }),
    lugar === '' ? null : lugar,
    porTratar === undefined ? null : t('agenda.porTratar', { count: porTratar }),
    espera === undefined ? null : t('agenda.tareas.espera', { titulo: espera }),
  ]
    .filter((uno) => uno !== null)
    .join(' · ');
  const haySalida = salida === undefined ? null : t('agenda.ver.sal', { hora: enFrase(salida) });
  const pista = [haySalida, detalle].filter((uno) => uno !== null && uno !== '').join(' · ');

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pulsable
        onPress={() => alAbrir(renglon)}
        accessibilityLabel={conHoras ? `${aQueHora}, ${titulo}` : titulo}
        {...(pista === '' ? {} : { accessibilityHint: pista })}
        estilo={{ flex: 1 }}
        estiloInterior={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: tema.espaciado.sm + tema.espaciado.xs,
          minHeight: AREA_TACTIL_MINIMA,
          paddingVertical: tema.espaciado.sm + 2,
        }}
      >
        {!conHoras ? null : (
          <Texto
            nivel="nota"
            tono="secundario"
            maxFontSizeMultiplier={LETRA_DE_LA_HORA}
            style={{ width: ANCHO_DE_LA_HORA * letra }}
          >
            {aQueHora}
          </Texto>
        )}
        <View
          style={{
            width: 4,
            alignSelf: 'stretch',
            borderRadius: tema.radios.completo,
            backgroundColor: tema.colores.tintes[tinteDelRenglon(renglon)].vivo,
          }}
        />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', gap: tema.espaciado.xs + 2 }}>
            {bandera === undefined ? null : (
              <View
                style={{
                  // A media altura de la primera línea, sea del tamaño que sea.
                  height:
                    tema.tipografia.escala.boton.alturaLinea *
                    Math.min(letraMaximaDe('boton'), deLaPersona),
                  justifyContent: 'center',
                }}
              >
                <Icono nombre="bandera" color={tema.colores.tintes[bandera].color} tamano={14} />
              </View>
            )}
            <Texto nivel="boton" style={{ flexShrink: 1 }}>
              {titulo}
            </Texto>
          </View>
          {detalle === '' ? null : (
            <Texto nivel="nota" tono="secundario">
              {detalle}
            </Texto>
          )}
          {haySalida === null ? null : (
            <Texto nivel="nota" tono="acento">
              {haySalida}
            </Texto>
          )}
        </View>
        {bloque === undefined ? null : (
          <Emblema
            icono={ICONO_DE_BLOQUE[bloque]}
            tinte={TINTE_DE_BLOQUE[bloque]}
            tamano="pequeno"
          />
        )}
      </Pulsable>
      {hecho === null ? null : (
        <Pulsable
          onPress={() => alMarcar(renglon)}
          accessibilityRole="checkbox"
          accessibilityLabel={titulo}
          accessibilityState={{ checked: hecho }}
          estiloInterior={{
            minHeight: AREA_TACTIL_MINIMA,
            // El círculo queda al ras del borde, y se puede tocar también a su izquierda.
            width: CIRCULO + tema.espaciado.md,
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <CirculoDeCasilla marcado={hecho} />
        </Pulsable>
      )}
    </View>
  );
}
