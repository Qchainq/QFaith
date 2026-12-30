// Lo que se elige en una hoja aparte mientras se escribe el bosquejo: qué es un bloque,
// cuánto dura y con qué pasajes va.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { SeccionPasajes } from '@modules/biblia/components/SeccionPasajes';
import { pasajesPorAnadir } from '@modules/biblia/use-cases/enlazarPasajes';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Fila } from '@shared/components/Fila';
import { Icono } from '@shared/components/Icono';
import { Opciones } from '@shared/components/Opciones';
import { Texto } from '@shared/components/Texto';
import { minutosLegibles } from '@shared/i18n/minutos';
import {
  CLASES_DE_BLOQUE,
  MAXIMO_DE_MINUTOS,
  type Bloque,
  type ClaseDeBloque,
} from '@shared/services/contenido/predicacion';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { duracionDe, enMinutos } from '../use-cases/duracion';
import { ASPECTO_DEL_BLOQUE } from './aspectoDelBloque';

export interface PropsClasesDeBloque {
  /** La que ya tiene, si se está cambiando. */
  readonly puesta?: ClaseDeBloque;
  readonly alElegir: (clase: ClaseDeBloque) => void;
  /** «Una ilustración tuya», cuando se añade y hay alguna apuntada. */
  readonly alTraerUnaMia?: (() => void) | undefined;
}

export function ClasesDeBloque({ puesta, alElegir, alTraerUnaMia }: PropsClasesDeBloque) {
  const { t } = useTranslation();
  const { colores } = useTema();
  return (
    <View>
      {alTraerUnaMia === undefined ? null : (
        <Fila
          icono="guardado"
          tinte="arcilla"
          titulo={t('predicaciones.porBloques.unaMia.nombre')}
          detalle={t('predicaciones.porBloques.unaMia.detalle')}
          alPulsar={alTraerUnaMia}
        />
      )}
      {CLASES_DE_BLOQUE.map((clase) => (
        <Fila
          key={clase}
          {...ASPECTO_DEL_BLOQUE[clase]}
          titulo={t(`predicaciones.bloques.${clase}.nombre`)}
          detalle={t(`predicaciones.bloques.${clase}.ayuda`)}
          {...(puesta === undefined ? {} : { elegida: clase === puesta })}
          fin={
            clase === puesta ? (
              <Icono nombre="hecho" color={colores.acento} tamano={20} />
            ) : (
              <View />
            )
          }
          alPulsar={() => alElegir(clase)}
        />
      ))}
    </View>
  );
}

export interface PropsElegirMinutos {
  /** De qué son, para el lector de pantalla. */
  readonly titulo: string;
  readonly minutos: number | null;
  readonly ofrecidos: readonly number[];
  /** Cómo se llama no poner ninguno. */
  readonly sinPoner: string;
  readonly alElegir: (minutos: number | null) => void;
  /** Lo que se puede hacer con ellos, o cómo se calculan. */
  readonly children?: ReactNode;
}

/** De un toque los de siempre, y escrito cualquier otro. */
export function ElegirMinutos({
  titulo,
  minutos,
  ofrecidos,
  sinPoner,
  alElegir,
  children,
}: PropsElegirMinutos) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [escrito, setEscrito] = useState(() =>
    minutos === null || ofrecidos.includes(minutos) || !Number.isInteger(minutos)
      ? ''
      : String(minutos),
  );
  // Los que se midieron en el ensayo no son redondos: se ofrecen tal cual, en su sitio.
  const [medidos] = useState(() =>
    minutos === null || Number.isInteger(minutos) ? [] : [minutos],
  );
  return (
    <View style={{ gap: espaciado.md }}>
      <View accessibilityRole="radiogroup" accessibilityLabel={titulo}>
        <Opciones
          opciones={[
            { valor: null, etiqueta: sinPoner },
            ...[...ofrecidos, ...medidos]
              .sort((uno, otro) => uno - otro)
              .map((valor) => ({ valor, etiqueta: minutosLegibles(t, valor) })),
          ]}
          valor={minutos}
          alElegir={(elegido) => {
            setEscrito('');
            alElegir(elegido);
          }}
        />
      </View>
      <CampoTexto
        etiqueta={t('predicaciones.porBloques.tiempo.otros')}
        placeholder={t('predicaciones.porBloques.tiempo.otros')}
        enPildora="historial"
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={String(MAXIMO_DE_MINUTOS).length}
        value={escrito}
        onChangeText={(texto) => {
          const cifras = texto.replace(/\D/g, '');
          setEscrito(cifras);
          const numero = Number(cifras);
          if (numero > 0) alElegir(Math.min(numero, MAXIMO_DE_MINUTOS));
        }}
      />
      {children}
    </View>
  );
}

/** De dónde sale el tiempo de un bloque al que no se le han puesto minutos. */
export function ComoSeCalcula({ bloque }: { readonly bloque: Bloque }) {
  const { t } = useTranslation();
  const { clase, pasajes } = bloque;
  const conLectura = clase === 'lectura' && pasajes.length > 0;
  const { segundos } = duracionDe({ ...bloque, minutos: null });
  if (segundos === 0) return null;
  const count = enMinutos(segundos);
  return (
    <>
      <NotaDeLaHoja>
        {conLectura
          ? t('predicaciones.porBloques.conLaLectura', { count })
          : t('predicaciones.porBloques.porLoEscritoAyuda', { count })}
      </NotaDeLaHoja>
      {conLectura || pasajes.length === 0 ? null : (
        <NotaDeLaHoja>{t('predicaciones.porBloques.sinSusPasajes')}</NotaDeLaHoja>
      )}
    </>
  );
}

export function NotaDeLaHoja({ children }: { readonly children: string }) {
  return (
    <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
      {children}
    </Texto>
  );
}

export interface PropsPasajesDelBloque {
  readonly pasajes: readonly Referencia[];
  readonly alCambiar: (pasajes: readonly Referencia[]) => void;
}

export function PasajesDelBloque({ pasajes, alCambiar }: PropsPasajesDelBloque) {
  const { t } = useTranslation();
  const [pasaje, setPasaje] = useState('');
  const aMedias = useRef<() => void>(() => undefined);
  useEffect(() => {
    aMedias.current = () => {
      const [uno, ...otros] = pasajesPorAnadir(t, { pasajes, pasaje });
      if (uno !== undefined && otros.length === 0) alCambiar([...pasajes, uno]);
    };
  });
  // Escribirlo y cerrar la hoja también es ponerlo, si se sabe cuál es.
  useEffect(() => () => aMedias.current(), []);
  return (
    <SeccionPasajes
      escritos={{ pasajes, pasaje }}
      escribiendo={pasajes.length === 0}
      alCambiar={(cambio) => {
        if (cambio.pasaje !== undefined) setPasaje(cambio.pasaje);
        if (cambio.pasajes !== undefined) alCambiar(cambio.pasajes);
      }}
    />
  );
}
