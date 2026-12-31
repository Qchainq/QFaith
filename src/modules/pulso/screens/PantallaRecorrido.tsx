// Lo que viene después de decir cómo se está: un rato, de una cosa en una. Pantalla pura.
//
// Se puede pasar cualquier parte, verlas todas juntas, volver y salir: nada de esto se
// comprueba, ni se cuenta, ni se vuelve a preguntar (invariante 12). Y si lo que se contó, o
// cómo se está al final, pide a una persona, eso va delante de lo demás.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HojaHablarAhora, TarjetaHablarAhora } from '@modules/ayuda/components/HablarAhora';
import type { Pasaje } from '@modules/biblia/hooks/usePasaje';
import { Boton } from '@shared/components/Boton';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import type { Referencia } from '@shared/services/contenido/referencia';
import { medidaDe } from '@shared/theme/dimensiones';
import { ProveedorTono, useTema } from '@shared/theme/ProveedorTema';

import { TONO_DE } from '../components/aspecto';
import { CabeceraDelAnimo } from '../components/CabeceraDelAnimo';
import { CambiarOContar } from '../components/recorrido/CambiarOContar';
import { MarcoDelPaso, PorDondeSeVa } from '../components/recorrido/MarcoDelPaso';
import { OracionGuiada } from '../components/recorrido/OracionGuiada';
import { PorSiQuieresHablar } from '../components/recorrido/ParaNoEstarASolas';
import { PasoAccion } from '../components/recorrido/PasoAccion';
import { PasoDespues } from '../components/recorrido/PasoDespues';
import { PasoLectura } from '../components/recorrido/PasoLectura';
import { PasoMemorizar } from '../components/recorrido/PasoMemorizar';
import { PasoReflexion } from '../components/recorrido/PasoReflexion';
import { TodoJunto } from '../components/recorrido/TodoJunto';
import { acompanamientoDe, type Despues, type EstadoPulso } from '../models/pulso';
import { alLado, pasosDelPulso, TODO, type DondeSeVa } from '../models/recorrido';

/** Lo que se hace desde aquí y lleva a otro sitio. Lo que no se dé, no se ofrece. */
export interface HaciaFuera {
  /** Abre un pasaje en la Biblia. */
  readonly alLeer: (pasaje: Referencia) => void;
  /** Abre la agenda con una tarea nueva, ya escrita. */
  readonly alApuntarPaso?: ((texto: string) => void) | undefined;
  /** Abre una entrada nueva del diario. */
  readonly alEscribir?: (() => void) | undefined;
  /** Donde se le puede pedir hablar a quien le acompaña. Solo se ofrece si lo hay. */
  readonly alAbrirMiProceso?: (() => void) | undefined;
}

export interface PropsPantallaRecorrido extends HaciaFuera {
  readonly estado: EstadoPulso;
  /** El día, si no es hoy. */
  readonly otroDia: string | null;
  readonly donde: DondeSeVa;
  readonly alIr: (donde: DondeSeVa) => void;
  /** El que se lleva. `undefined` mientras se busca, `null` si no se puede tener. */
  readonly versiculo: Pasaje | null | undefined;
  /** Si el versículo está entre los favoritos. `null` si todavía no se sabe. */
  readonly guardado: boolean | null;
  readonly alGuardarVersiculo: () => void;
  readonly alCompartirVersiculo: () => void;
  readonly despues: Despues | null;
  readonly alDecirDespues: (despues: Despues) => void;
  /** Lo que contó hace pensar que lo está pasando muy mal. */
  readonly necesitaAyuda: boolean;
  readonly fallo: string | null;
  readonly alCambiar: () => void;
  /** Contar algo de cómo se está. `undefined` si la nota no se puede abrir aquí. */
  readonly alContar?: (() => void) | undefined;
  /** Dejarlo a medias. `null` si no hay a dónde salir. */
  readonly alCerrar: (() => void) | null;
  /** Ya está. */
  readonly alTerminar: (() => void) | null;
}

export function PantallaRecorrido(props: PropsPantallaRecorrido) {
  return (
    <ProveedorTono tono={TONO_DE[props.estado]}>
      <Dentro {...props} />
    </ProveedorTono>
  );
}

function Dentro({
  estado,
  otroDia,
  donde,
  alIr,
  versiculo,
  guardado,
  alGuardarVersiculo,
  alCompartirVersiculo,
  despues,
  alDecirDespues,
  necesitaAyuda,
  fallo,
  alCambiar,
  alContar,
  alCerrar,
  alTerminar,
  alLeer,
  alApuntarPaso,
  alEscribir,
  alAbrirMiProceso,
}: PropsPantallaRecorrido) {
  const { t } = useTranslation();
  const { colores, espaciado, tono } = useTema();
  const legible = useFechaLegible();
  const [hablando, setHablando] = useState(false);
  const alHablar = (): void => setHablando(true);
  const hoja = hablando ? <HojaHablarAhora alCerrar={() => setHablando(false)} /> : null;

  const acompanamiento = acompanamientoDe(estado);
  const pasos = pasosDelPulso(otroDia !== null);
  const { en, suelto = false } = donde;
  const titulo = t(otroDia === null ? `pulso.hoy.${estado}` : `pulso.eseDia.${estado}`);
  const cabecera = (bajo?: ReactNode) => (
    <CabeceraDelAnimo
      estado={estado}
      titulo={titulo}
      {...(otroDia === null ? {} : { fecha: legible(otroDia) })}
      bajo={bajo}
    />
  );

  if (en === 'todo') {
    return (
      <PantallaBase
        titulo={titulo}
        seCierra
        propia={{ color: colores.tonos[tono].cabecera, pintada: cabecera() }}
        fallo={fallo}
        {...(hoja === null ? {} : { pie: hoja })}
      >
        <TodoJunto
          estado={estado}
          despues={despues}
          pasos={pasos}
          conAlguien={necesitaAyuda || despues === 'pesa'}
          alAbrir={(paso) => alIr({ en: paso, suelto: true })}
          alCambiar={alCambiar}
          alContar={alContar}
          alHablar={alHablar}
          alAbrirMiProceso={alAbrirMiProceso}
        />
      </PantallaBase>
    );
  }

  const porCual = suelto ? null : { cual: pasos.indexOf(en) + 1, de: pasos.length };
  const antes = alLado(donde, -1, pasos);
  const alAtras = antes === null ? null : () => alIr(antes);
  const alSeguir = (): void => alIr(alLado(donde, 1, pasos) ?? TODO);

  if (en === 'oracion') {
    return (
      <View style={styles.entera}>
        <View
          style={styles.entera}
          accessibilityElementsHidden={hablando}
          importantForAccessibility={hablando ? 'no-hide-descendants' : 'auto'}
        >
          <OracionGuiada
            oracion={t(acompanamiento.claveOracion)}
            porCual={porCual}
            alAcabar={alSeguir}
            alAtras={alAtras ?? alSeguir}
            alCerrar={alCerrar}
            {...(necesitaAyuda ? { alHablar } : {})}
          />
        </View>
        {hoja === null ? null : <SobreLaNoche>{hoja}</SobreLaNoche>}
      </View>
    );
  }

  const seguir = (
    <Boton
      etiqueta={t(suelto ? 'comun.volver' : 'pulso.recorrido.seguir')}
      variante={suelto ? 'secundario' : 'primario'}
      onPress={alSeguir}
    />
  );
  // Va antes que nada de lo que se ha preparado: una lectura no puede ponerse delante.
  const antesQueNada =
    necesitaAyuda && !(en === 'despues' && despues === 'pesa') ? (
      <TarjetaHablarAhora alPulsar={alHablar} />
    ) : null;

  const terminar = (): void => {
    // Al volver, se encuentra lo que se preparó, y no el final.
    alIr(TODO);
    alTerminar?.();
  };

  return (
    <MarcoDelPaso
      paso={en}
      porCual={porCual}
      alAtras={alAtras}
      alCerrar={alCerrar}
      fallo={fallo}
      {...(en === 'lectura'
        ? {
            titulo,
            pintada: cabecera(porCual === null ? undefined : <PorDondeSeVa {...porCual} />),
          }
        : {})}
      pie={
        <>
          {en === 'despues' ? (
            // Sale: el «atrás» de esta parte es la de antes, y no puede quedarse con la salida.
            <BotonDeSalida
              etiqueta={t(despues === null ? 'pulso.ahora.saltar' : 'pulso.ahora.terminar')}
              variante={despues === null ? 'secundario' : 'primario'}
              onPress={terminar}
            />
          ) : (
            seguir
          )}
          {hoja}
        </>
      }
    >
      {antesQueNada}
      {en === 'lectura' ? (
        <>
          {/* Lo primero: quien tocó una sin querer no tiene que buscar cómo cambiarla. */}
          {suelto ? null : <CambiarOContar alCambiar={alCambiar} alContar={alContar} />}
          <PasoLectura referencia={acompanamiento.lectura} alLeer={alLeer} />
          {acompanamiento.sugerirHablarConAlguien && !necesitaAyuda ? (
            <PorSiQuieresHablar alHablar={alHablar} />
          ) : null}
          {suelto ? null : (
            <View style={{ gap: espaciado.sm }}>
              <Boton
                variante="texto"
                compacto
                etiqueta={t('pulso.recorrido.todoJunto')}
                onPress={() => alIr(TODO)}
              />
              <NotaPrivada texto={t('pulso.noEsDiagnostico')} />
            </View>
          )}
        </>
      ) : en === 'reflexion' ? (
        <PasoReflexion
          reflexion={t(acompanamiento.claveReflexion)}
          pregunta={t(acompanamiento.clavePregunta)}
          alEscribir={alEscribir}
        />
      ) : en === 'accion' ? (
        <PasoAccion
          accion={t(acompanamiento.claveAccion)}
          alEscribir={acompanamiento.seEscribe ? alEscribir : undefined}
          alApuntar={
            alApuntarPaso === undefined
              ? undefined
              : () => alApuntarPaso(t(acompanamiento.clavePaso))
          }
        />
      ) : en === 'memorizar' ? (
        <PasoMemorizar
          referencia={acompanamiento.memorizar}
          versiculo={versiculo}
          guardado={guardado}
          alGuardar={alGuardarVersiculo}
          alCompartir={alCompartirVersiculo}
          alLeer={alLeer}
        />
      ) : (
        <PasoDespues
          despues={despues}
          alResponder={alDecirDespues}
          alHablar={alHablar}
          alAbrirMiProceso={alAbrirMiProceso}
          alEscribir={alEscribir}
        />
      )}
    </MarcoDelPaso>
  );
}

/** La noche llena la pantalla y no tiene pie: la hoja sube por encima, desde abajo. */
function SobreLaNoche({ children }: { readonly children: ReactNode }) {
  const { espaciado } = useTema();
  const { bottom } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { lateral } = medidaDe(width, height);
  return (
    <View
      style={[
        styles.sobreLaNoche,
        {
          maxHeight: height * 0.85,
          paddingHorizontal: lateral,
          paddingBottom: bottom + espaciado.sm,
        },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  entera: { flex: 1 },
  sobreLaNoche: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
