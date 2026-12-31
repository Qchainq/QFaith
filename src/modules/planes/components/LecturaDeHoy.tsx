// Lo primero que se ve al abrir un plan: qué toca leer, y nada más que decidir.
//
// Leída la de hoy lo dice y enseña la siguiente. El plan no manda parar: quien tenga ganas
// sigue leyendo, y lo de mañana se corre solo.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Icono } from '@shared/components/Icono';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { enumerar } from '@shared/i18n/enumerar';
import { diaEnFrase } from '@shared/i18n/fechas';
import { nombreDeLibro } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import type { PorDondeVa } from '../models/lectura';
import { detalleDeLectura, nombreDeLectura } from '../models/nombreDeLectura';
import type { DiaPlan } from '../models/plan';

/** La última que se ha leído hoy, si hay alguna. */
export interface LeidaHoy {
  readonly dia: DiaPlan;
  /** Los libros que se han terminado con ella. */
  readonly libros: readonly string[];
  /** Ya hay algo escrito en ella. */
  readonly escrito: boolean;
}

/** La que toca. */
export interface LaQueToca {
  readonly dia: DiaPlan;
  readonly cuando: string;
  /** Por qué capítulo se va. `null` si no se lee abriendo la Biblia. */
  readonly va: PorDondeVa | null;
}

export interface PropsLecturaDeHoy {
  /** `null` si ya no queda ninguna con lectura. */
  readonly toca: LaQueToca | null;
  readonly leidaHoy: LeidaHoy | null;
  /** En pausa o dejado: se dice que espera, y se puede retomar. */
  readonly parado: 'paused' | 'abandoned' | null;
  /** De otra vez que se empezó: ya se está leyendo de nuevo, y esta solo se relee. */
  readonly reemplazada: boolean;
  readonly hoy: string;
  readonly ocupado: boolean;
  readonly alLeer: (numero: number) => void;
  /** La abre por dentro, que es donde se escribe. */
  readonly alAbrir: (numero: number) => void;
  readonly alMarcar: (numero: number) => void;
  readonly alDeshacer: (numero: number) => void;
  readonly alRetomar: () => void;
}

export function LecturaDeHoy(props: PropsLecturaDeHoy) {
  const { toca, leidaHoy, parado } = props;
  if (parado !== null) return <Parado {...props} parado={parado} />;
  if (leidaHoy !== null) return <YaLeida {...props} leidaHoy={leidaHoy} />;
  return toca === null ? null : <Toca {...props} toca={toca} />;
}

function Encabezado({
  etiqueta,
  hecho = false,
  dia,
  va = null,
}: {
  readonly etiqueta: string;
  readonly hecho?: boolean;
  readonly dia: DiaPlan;
  readonly va?: PorDondeVa | null;
}) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const detalle = detalleDeLectura(t, i18n.language, dia, va);
  return (
    <View style={{ gap: espaciado.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs + 2 }}>
        {hecho ? <Icono nombre="hecho" color={colores.tintes.oliva.color} tamano={16} /> : null}
        <Texto
          nivel="etiqueta"
          accessibilityLiveRegion="polite"
          style={{ flexShrink: 1, color: colores.tintes.oliva.color }}
        >
          {etiqueta}
        </Texto>
      </View>
      <Texto nivel="tituloSecundario" serif accessibilityRole="header">
        {nombreDeLectura(t, i18n.language, dia)}
      </Texto>
      {detalle === '' || hecho ? null : (
        <Texto nivel="nota" tono="secundario">
          {detalle}
        </Texto>
      )}
    </View>
  );
}

function Toca({
  toca: { dia, cuando, va },
  hoy,
  ocupado,
  alLeer,
  alMarcar,
}: PropsLecturaDeHoy & { readonly toca: LaQueToca }) {
  const { t } = useTranslation();
  const frases = useFrasesDelPlan(hoy);
  const marcar = {
    etiqueta: t('planes.propio.plan.marcar'),
    deshabilitado: ocupado,
    onPress: () => alMarcar(dia.numero),
  };
  return (
    <Superficie separacion="md">
      <Encabezado
        dia={dia}
        va={va}
        etiqueta={
          cuando === hoy
            ? t('planes.propio.plan.hoy')
            : `${t('planes.propio.plan.proxima')} · ${frases.cuando(cuando)}`
        }
      />
      {va?.acabada === true ? (
        // Todos sus capítulos marcados: lo que queda es darla por leída.
        <Boton icono="hecho" {...marcar} />
      ) : (
        <>
          <Boton
            icono="lectura"
            etiqueta={t(
              va?.aMedias === true
                ? 'planes.propio.plan.seguirLeyendo'
                : 'planes.propio.tarjeta.leer',
            )}
            onPress={() => alLeer(dia.numero)}
          />
          <Boton variante="texto" compacto {...marcar} />
        </>
      )}
    </Superficie>
  );
}

function YaLeida({
  toca,
  leidaHoy: { dia, libros, escrito },
  hoy,
  ocupado,
  alLeer,
  alAbrir,
  alDeshacer,
}: PropsLecturaDeHoy & { readonly leidaHoy: LeidaHoy }) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const visto = toca === null ? null : diaEnFrase(toca.cuando, i18n.language, hoy);
  return (
    <Superficie separacion="md">
      <Encabezado hecho dia={dia} etiqueta={t('planes.propio.plan.leida')} />
      <View style={{ gap: espaciado.xs }}>
        {libros.length === 0 ? null : (
          <Texto>
            {t('planes.propio.plan.terminasteLibro', {
              libros: enumerar(
                libros.map((libro) => nombreDeLibro(t, libro)),
                i18n.language,
              ),
            })}
          </Texto>
        )}
        {toca === null || visto === null ? null : (
          <Texto tono="secundario">
            {t(`planes.propio.plan.siguiente.${visto.cual === 'ayer' ? 'hoy' : visto.cual}`, {
              lectura: nombreDeLectura(t, i18n.language, toca.dia),
              ...(visto.cual === 'otro' ? { dia: visto.escrito } : {}),
            })}
          </Texto>
        )}
      </View>
      {toca === null ? null : (
        <Boton
          variante="secundario"
          icono="lectura"
          etiqueta={t('planes.propio.plan.seguirLeyendo')}
          onPress={() => alLeer(toca.dia.numero)}
        />
      )}
      {/* Quien acaba en la Biblia vuelve aquí sin haber pasado por donde se escribe. */}
      <Boton
        variante="texto"
        compacto
        icono="editar"
        etiqueta={t(escrito ? 'planes.loQueEscribiste' : 'planes.propio.plan.recordar')}
        onPress={() => alAbrir(dia.numero)}
      />
      <Boton
        variante="texto"
        compacto
        etiqueta={t('planes.propio.plan.deshacer')}
        deshabilitado={ocupado}
        onPress={() => alDeshacer(dia.numero)}
      />
    </Superficie>
  );
}

function Parado({
  toca,
  parado,
  reemplazada,
  ocupado,
  alRetomar,
}: PropsLecturaDeHoy & { readonly parado: 'paused' | 'abandoned' }) {
  const { t } = useTranslation();
  return (
    <Superficie separacion="md">
      {toca === null || reemplazada ? null : (
        <Encabezado dia={toca.dia} etiqueta={t('planes.propio.plan.proxima')} />
      )}
      <Texto nivel="nota" tono="secundario">
        {t(reemplazada ? 'planes.parado.deOtraVez' : `planes.parado.${parado}`)}
      </Texto>
      {reemplazada ? null : (
        <Boton etiqueta={t('planes.retomar')} deshabilitado={ocupado} onPress={alRetomar} />
      )}
    </Superficie>
  );
}
