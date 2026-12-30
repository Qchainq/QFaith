// Lo que conviene saber antes de ponerse a hablar, en el ensayo y en el púlpito: cómo se va a
// ver, que la pantalla no se apague y si los pasajes se abrirán.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { HojaDeLetra } from '@modules/biblia/components/HojaDeLetra';
import { SinApagarse } from '@modules/biblia/components/SinApagarse';
import { Boton } from '@shared/components/Boton';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Interruptor } from '@shared/components/Interruptor';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import type { Bloque } from '@shared/services/contenido/predicacion';
import { useSinApagarse } from '@shared/services/seguridad/lectura';
import { ProveedorAtril, useTema } from '@shared/theme/ProveedorTema';

import type { GustosDelAtril } from '../hooks/useGustosDelAtril';
import type { Predicacion } from '../models/predicacion';
import { cuantasSinEscribir, pasajesParaDar } from '../use-cases/pulpito';
import { comoSeVen } from './aspectoDelBloque';
import { AvisoDeLosPasajes } from './AvisoDeLosPasajes';
import { useMedidaDelAtril } from './letraDelAtril';
import { TextoDelAtril } from './TextoDelAtril';

export interface PropsAntesDeEmpezar {
  readonly predicacion: Predicacion;
  readonly partes: readonly Bloque[];
  readonly gustos: GustosDelAtril;
  readonly letra: number;
  /** Abre la letra, para cambiarla. */
  readonly alVerLetra: () => void;
}

export function AntesDeEmpezar({
  predicacion,
  partes,
  gustos,
  letra,
  alVerLetra,
}: PropsAntesDeEmpezar) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { claro, conVacias, elegir } = gustos;
  const sinEscribir = useMemo(() => cuantasSinEscribir(predicacion), [predicacion]);
  const [losPasajes] = useState(() => pasajesParaDar(predicacion, partes));
  return (
    <View style={{ gap: espaciado.md }}>
      <ProveedorAtril claro={claro}>
        <Muestra partes={partes} letra={letra} alPulsar={alVerLetra} />
      </ProveedorAtril>
      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {t('predicaciones.pulpito.antes.como')}
      </Texto>
      <AvisoDeLosPasajes pasajes={losPasajes} />
      <GrupoFilas>
        <SinApagarse />
        <Interruptor
          etiqueta={t('predicaciones.pulpito.fondoClaro')}
          explicacion={t('predicaciones.pulpito.fondoClaroAyuda')}
          valor={claro}
          alCambiar={(valor) => elegir({ claro: valor })}
        />
        {sinEscribir === 0 ? null : (
          <Interruptor
            etiqueta={t('predicaciones.pulpito.conVacias')}
            explicacion={t('predicaciones.pulpito.conVaciasAyuda', { count: sinEscribir })}
            valor={conVacias}
            alCambiar={(valor) => elegir({ conVacias: valor })}
          />
        )}
      </GrupoFilas>
    </View>
  );
}

/** Los primeros renglones, con la letra y el fondo con los que se van a ver. */
function Muestra({
  partes,
  letra,
  alPulsar,
}: {
  readonly partes: readonly Bloque[];
  readonly letra: number;
  readonly alPulsar: () => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const seVen = useMemo(() => comoSeVen(t, partes), [partes, t]);
  const laDeVerdad = useMedidaDelAtril(seVen, letra);
  // En la tarjeta hay menos sitio: con la letra muy grande, una palabra larga se partiría.
  const primeras = useMemo(() => seVen.slice(0, 1), [seVen]);
  const laQueCabe = useMedidaDelAtril(primeras, letra, espaciado.lg);
  const medida = laQueCabe.tamano < laDeVerdad.tamano ? laQueCabe : laDeVerdad;
  const primera = seVen[0];
  if (primera === undefined) return null;
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={t('predicaciones.pulpito.antes.muestra')}
      accessibilityHint={t('biblia.letra.titulo')}
      estiloInterior={{
        padding: espaciado.lg,
        borderRadius: radios.lg,
        borderWidth: 1,
        borderColor: colores.fichaBorde,
        backgroundColor: colores.fondo,
        gap: espaciado.md,
      }}
    >
      <TextoDelAtril parte={primera} medida={medida} renglones={3} />
      <Texto nivel="etiqueta" tono="acento">
        {t('predicaciones.pulpito.antes.letra')}
      </Texto>
    </Pulsable>
  );
}

export interface PropsPieDeAntes {
  readonly letra: number;
  readonly alCambiarLetra: (letra: number) => void;
  /** Está abierta la letra. */
  readonly conLetra: boolean;
  readonly alCerrarLetra: () => void;
  readonly etiqueta: string;
  readonly pista?: string;
  readonly deshabilitado?: boolean;
  readonly alEmpezar: () => void;
}

/**
 * «Empezar», y lo que se abre en su sitio.
 *
 * Que no se apague lo elige cada uno, y de entrada no está elegido. A quien va a hablar se le
 * pregunta aquí: enterarse con la pantalla negra y la gente delante es tarde.
 */
export function PieDeAntes({
  letra,
  alCambiarLetra,
  conLetra,
  alCerrarLetra,
  etiqueta,
  pista,
  deshabilitado = false,
  alEmpezar,
}: PropsPieDeAntes) {
  const { t } = useTranslation();
  const [sinApagarse, elegir] = useSinApagarse();
  const [preguntando, setPreguntando] = useState(false);
  if (conLetra) {
    return (
      <HojaDeLetra
        letra={letra}
        alCambiar={alCambiarLetra}
        traduccion={null}
        alVerTraducciones={() => undefined}
        alCerrar={alCerrarLetra}
      />
    );
  }
  if (preguntando) {
    return (
      <HojaInferior
        titulo={t('predicaciones.pulpito.encendida.pregunta')}
        alCerrar={() => setPreguntando(false)}
      >
        <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
          {t('biblia.letra.sinApagarseAyuda')}
        </Texto>
        <Boton
          etiqueta={t('predicaciones.pulpito.encendida.si')}
          onPress={() => {
            elegir(true);
            alEmpezar();
          }}
        />
        <Boton
          variante="texto"
          etiqueta={t('predicaciones.pulpito.encendida.no')}
          onPress={alEmpezar}
        />
      </HojaInferior>
    );
  }
  return (
    <Boton
      icono="reproducir"
      etiqueta={etiqueta}
      {...(pista === undefined ? {} : { accessibilityHint: pista })}
      deshabilitado={deshabilitado}
      onPress={() => (sinApagarse ? alEmpezar() : setPreguntando(true))}
    />
  );
}
