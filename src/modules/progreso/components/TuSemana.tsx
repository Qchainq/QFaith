// «Tu semana», en Inicio: cómo va lo que se cuida, lo que queda por marcar hoy y un momento para
// mirar atrás.
//
// Inicio se tiene abierto con alguien al lado. De la reflexión solo se dice que está: ni una
// palabra de lo escrito.
import { Children, Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { Renglon } from '@modules/agenda/models/renglon';
import type { MisMetas } from '@modules/metas/hooks/useMetas';
import type { MetaContada } from '@modules/metas/use-cases/avance';
import { Boton } from '@shared/components/Boton';
import { Emblema } from '@shared/components/Emblema';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useMarcadasAqui } from '../hooks/useMarcadasAqui';
import type { CosaDeLaSemana, Semana } from '../models/semana';
import { columnasDeLaSemana } from '../use-cases/columnasDeLaSemana';
import { porMarcarHoy, type PorMarcar } from '../use-cases/porMarcarHoy';
import { ColumnasDeLaSemana, SitioDeLasColumnas } from './ColumnasDeLaSemana';
import { LoPorMarcar } from './LoPorMarcar';

export interface PropsTuSemana {
  /** `undefined` mientras se cuenta, `null` si no hay nada o no se ha podido leer. */
  readonly semana: Pick<Semana, 'indicadores'> | null | undefined;
  /** `undefined` mientras no se sabe, `null` si no se han podido leer. */
  readonly metas: Pick<MisMetas, 'enInicio' | 'enMarcha' | 'cabeOtra' | 'vacia'> | null | undefined;
  /** Los de hoy, hechos o no. `null` si no se saben. */
  readonly habitos: readonly Renglon[] | null;
  readonly hoy: string;
  /** Lo que hoy es un paso del camino: por las claves de la agenda, y por las metas. */
  readonly enElCamino?: {
    readonly claves: ReadonlySet<string>;
    readonly metas: ReadonlySet<string>;
  };
  /** Si ya está la de estos días. `null` mientras no se sabe. */
  readonly reflexion: 'hecha' | 'porHacer' | null;
  readonly alMarcar: (habito: Renglon) => void;
  readonly alMarcarMeta: (contada: MetaContada) => void;
  readonly alAbrirMeta: (contada: MetaContada) => void;
  readonly alAbrirCifra: (que: CosaDeLaSemana) => void;
  readonly alVerSemana: () => void;
  readonly alReflexionar: () => void;
  readonly alPonerMeta: () => void;
}

const NADA_EN_EL_CAMINO = { claves: new Set<string>(), metas: new Set<string>() };

export function TuSemana({
  semana,
  metas,
  habitos,
  hoy,
  enElCamino = NADA_EN_EL_CAMINO,
  reflexion,
  alMarcar,
  alMarcarMeta,
  alAbrirMeta,
  alAbrirCifra,
  alVerSemana,
  alReflexionar,
  alPonerMeta,
}: PropsTuSemana) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { marcadas, anotar } = useMarcadasAqui();

  const columnas = columnasDeLaSemana(metas?.enInicio ?? [], semana?.indicadores ?? []);
  const todo = porMarcarHoy(habitos ?? [], metas?.enInicio ?? [], { hoy, marcadas });
  // Lo que ya es un paso del camino no se pide otra vez aquí abajo.
  const lista = todo.filter((uno) =>
    uno.de === 'habito'
      ? !enElCamino.claves.has(uno.clave)
      : !enElCamino.metas.has(uno.contada.meta.id),
  );
  // Con algo por hacer en el camino, no se dice que lo de hoy ya está.
  const tocaba = habitos !== null && habitos.length > 0 && todo.length === lista.length;
  const hayColumnas = columnas.length > 0;

  const marcar = (cual: PorMarcar): void => {
    anotar(cual.clave);
    if (cual.de === 'habito') alMarcar(cual.habito);
    else alMarcarMeta(cual.contada);
  };

  return (
    <Seccion
      titulo={t('semana.titulo')}
      {...(hayColumnas
        ? {
            accion: {
              etiqueta: t('semana.verMiSemana'),
              alPulsar: alVerSemana,
            },
          }
        : {})}
    >
      <PorPartes>
        {semana === undefined || metas === undefined ? (
          <SitioDeLasColumnas />
        ) : hayColumnas ? (
          <View style={{ gap: espaciado.sm }}>
            <ColumnasDeLaSemana
              columnas={columnas}
              alAbrirMeta={alAbrirMeta}
              alAbrirCifra={alAbrirCifra}
            />
            {metas !== null && metas.enInicio.length === 0 && metas.cabeOtra ? (
              <ElegirQueCuidar alPulsar={alPonerMeta} />
            ) : null}
          </View>
        ) : // Si no se ha podido leer, no se dice que no hay nada.
        metas === null ? null : (
          <View style={{ gap: espaciado.xs }}>
            <Texto nivel="texto" tono="secundario">
              {t('semana.vacia')}
            </Texto>
            {/* La primera vez, elegir la primera se ofrece más arriba, en el camino. */}
            {metas.vacia || !metas.cabeOtra ? null : <ElegirQueCuidar alPulsar={alPonerMeta} />}
          </View>
        )}
        {lista.length === 0 && !tocaba ? null : <LoPorMarcar lista={lista} alMarcar={marcar} />}
        <LaReflexion escrita={reflexion === 'hecha'} alAbrir={alReflexionar} />
      </PorPartes>
    </Seccion>
  );
}

/** En una sola tarjeta, con una raya fina entre lo que hay. Lo que no hay no deja la suya. */
function PorPartes({ children }: { readonly children: ReactNode }) {
  const { colores } = useTema();
  return (
    <Superficie relleno="md" separacion="sm">
      {Children.toArray(children).map((parte, cual) => (
        <Fragment key={cual}>
          {cual === 0 ? null : (
            <View
              style={{ height: StyleSheet.hairlineWidth, backgroundColor: colores.separador }}
            />
          )}
          {parte}
        </Fragment>
      ))}
    </Superficie>
  );
}

/** Lo hecho se cuenta igual sin metas, pero sin ellas no hay un «de cuántos». */
function ElegirQueCuidar({ alPulsar }: { readonly alPulsar: () => void }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <View style={{ alignItems: 'center', marginBottom: -espaciado.sm }}>
      <Boton
        compacto
        variante="texto"
        color="oliva"
        icono="anadir"
        etiqueta={t('semana.elegirQueCuidar')}
        onPress={alPulsar}
      />
    </View>
  );
}

function LaReflexion({
  escrita,
  alAbrir,
}: {
  /** Mientras no se sabe se pregunta: al abrirla sale lo que ya hubiera. */
  readonly escrita: boolean;
  readonly alAbrir: () => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const titulo = t(escrita ? 'semana.reflexion.escrita' : 'semana.reflexion.pregunta');
  const detalle = t(escrita ? 'semana.reflexion.volver' : 'semana.reflexion.detalle');
  return (
    <Pulsable
      onPress={alAbrir}
      accessibilityLabel={`${t('semana.reflexion.titulo')}. ${titulo}`}
      accessibilityHint={detalle}
      estiloInterior={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm,
      }}
    >
      <Emblema icono="reflexion" tinte="azul" tamano="pequeno" />
      <View style={{ flex: 1 }}>
        <Texto nivel="etiqueta">{t('semana.reflexion.titulo')}</Texto>
        <Texto nivel="pie" tono="secundario">
          {titulo}
        </Texto>
      </View>
      <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
    </Pulsable>
  );
}
