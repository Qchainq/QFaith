// Lo que se tiene delante al hablar: una parte por pantalla, y nada que distraiga.
//
// Es el mismo en el ensayo y en el púlpito: se ensaya con lo que se va a usar.
//
// Se usa de pie, con nervios y a un metro. Por eso se pasa tocando donde sea, un toque de más
// no se lleva nada por delante, y nada de lo que hay aquí se cierra ni se termina sin querer.
import { NavigationRouteContext } from '@react-navigation/native';
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAhora } from '@modules/agenda/hooks/useAhora';
import { HojaDeLetra } from '@modules/biblia/components/HojaDeLetra';
import { TextoDelPasaje } from '@modules/biblia/components/TextoDelPasaje';
import { usePasajesAMano } from '@modules/biblia/hooks/useTextoDelPasaje';
import { Aviso } from '@shared/components/Aviso';
import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { BotonesDeCabecera } from '@shared/components/BotonesDeCabecera';
import { CapaEncima, type Encima } from '@shared/components/CapaEncima';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { ContextoHuecos } from '@shared/components/huecos';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Interruptor } from '@shared/components/Interruptor';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { horaDe } from '@shared/i18n/horas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useAtras } from '@shared/navigation/atras';
import { GuardiaDeRuta } from '@shared/navigation/GuardiaDeRuta';
import type { Bloque } from '@shared/services/contenido/predicacion';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { useMientrasSeLee } from '@shared/services/seguridad/lectura';
import { useMarco } from '@shared/state/estadoMarco';
import { ANCHO_MAXIMO_LECTURA } from '@shared/theme/dimensiones';
import { ProveedorAtril, useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, tipografia } from '@shared/theme/tokens';

import type { ConCronometro } from '../hooks/useCronometro';
import type { GustosDelAtril } from '../hooks/useGustosDelAtril';
import { DEBAJO_DE_LO_ESCRITO, usePasarPagina } from '../hooks/usePasarPagina';
import {
  alSalirPregunta,
  estaEnPausa,
  msDelBloque,
  msEnTotal,
  relojLegible,
  type Cronometro,
} from '../models/cronometro';
import type { Predicacion } from '../models/predicacion';
import {
  loLlenoDe,
  loQueQueda,
  pasajesParaDar,
  posicionDe,
  segundosPrevistos,
  SOLO_LA_IDEA,
} from '../use-cases/pulpito';
import {
  ASPECTO_DEL_BLOQUE,
  comoSeVen,
  nombresDeLosBloques,
  type ParteQueSeVe,
} from './aspectoDelBloque';
import { useMedidaDelAtril } from './letraDelAtril';
import { useMinutosDe } from './minutosDe';
import { TextoDelAtril } from './TextoDelAtril';

/** Lo de arriba y lo de abajo acompaña: con la letra al máximo se comería lo que se dice. */
const LETRA_DE_LO_QUE_ACOMPANA = 1.3;
const ESTRECHO = 360;
const TAMANO_DE_LA_PAUSA = 18;
/** «10:41 AM», «12:05» y «Quedan 23 min», con la letra de siempre. */
const ANCHO_DE_LOS_TIEMPOS = 236;
/** Más bajo que esto es un teléfono tumbado: el alto es lo que falta. */
const ALTO_DE_TUMBADO = 500;
/** Los botones de pasar, que se buscan sin mirar. */
const ALTO_DE_PASAR = AREA_TACTIL_MINIMA + 24;
/** Una palabra larga de la Biblia: que en un pasaje tampoco se parta ninguna. */
const PALABRA_LARGA = [{ titulo: '', texto: 'm'.repeat(15) }];

export interface PropsAtril {
  readonly predicacion: Predicacion;
  /** Las que se dan. No cambian mientras se habla, aunque se edite en otro teléfono. */
  readonly partes: readonly Bloque[];
  readonly gustos: GustosDelAtril;
  readonly cronometro: Cronometro;
  readonly reloj: Pick<ConCronometro, 'ahora' | 'empezar' | 'pausar' | 'seguir' | 'irA'>;
  /** La letra elegida al leer. */
  readonly letra: number;
  readonly alCambiarLetra: (letra: number) => void;
  /** Guarda lo que duró y se va. Lanza si no se puede guardar. */
  readonly alTerminar: () => Promise<void>;
  /** Se va, y no queda nada apuntado. */
  readonly alSalir: () => void;
}

export function Atril(props: PropsAtril) {
  const { claro } = props.gustos;
  return (
    <ProveedorAtril claro={claro}>
      <Dentro {...props} />
    </ProveedorAtril>
  );
}

type LoQueSeAbre = 'indice' | 'salir' | { readonly pasaje: Referencia };

function Dentro({
  predicacion,
  partes,
  cronometro,
  reloj,
  letra,
  alCambiarLetra,
  alTerminar,
  alSalir,
  gustos,
}: PropsAtril) {
  const { t } = useTranslation();
  const { claro, elegir } = gustos;
  const { colores, espaciado } = useTema();
  const margenes = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const enRuta = useContext(NavigationRouteContext) !== undefined;
  const [abierto, setAbierto] = useState<LoQueSeAbre | null>(null);
  const [conLetra, setConLetra] = useState(false);
  const { error, enMarcha, intentar } = useIntento();
  useMientrasSeLee(true);
  useMarco({
    arriba: claro ? 'dark' : 'light',
    abajo: claro ? 'dark' : 'light',
    sinPestanas: true,
  });

  const { predicacionId, para } = cronometro;
  const posicion = posicionDe(partes, cronometro.bloqueId);
  const parte = partes[posicion] as Bloque;
  const siguiente = partes[posicion + 1];
  const nombres = nombresDeLosBloques(t, partes);
  const minutosDe = useMinutosDe();
  const nombreDe = (cual: number): string => nombres[cual]?.entero ?? '';

  // La que se tenía delante ya no está: el tiempo se le apunta a la que se ve.
  const { irA } = reloj;
  useEffect(() => {
    if (cronometro.bloqueId !== parte.id) irA(parte.id);
  }, [cronometro.bloqueId, parte.id, irA]);

  const [losPasajes] = useState(() => pasajesParaDar(predicacion, partes));
  // Se quedan a mano mientras se habla: abrir uno no puede hacer esperar.
  usePasajesAMano(losPasajes);

  const seVen = useMemo(() => comoSeVen(t, partes), [partes, t]);
  const medida = useMedidaDelAtril(seVen, letra);
  const paraPasajes = useMedidaDelAtril(PALABRA_LARGA, letra);
  const pagina = usePasarPagina({
    ids: partes.map(({ id }) => id),
    id: parte.id,
    alPasar: irA,
    ancho: width,
    solape: medida.alturaLinea * 1.5,
  });

  // Quien no ve la pantalla tiene que saber que ha pasado, y a cuál.
  const sonDe = { numero: posicion + 1, total: partes.length };
  const seDice = `${nombreDe(posicion)}. ${t('predicaciones.pulpito.cual', sonDe)}`;
  const dicha = useRef(parte.id);
  useEffect(() => {
    if (dicha.current === parte.id) return;
    dicha.current = parte.id;
    AccessibilityInfo.announceForAccessibility(seDice);
  }, [parte.id, seDice]);

  const pedirSalir = (): void => {
    if (alSalirPregunta(cronometro, Date.now())) setAbierto('salir');
    else alSalir();
  };
  useAtras(() => {
    if (abierto !== null) setAbierto(null);
    else pedirSalir();
    return true;
  });

  const enPausa = estaEnPausa(cronometro);
  const lleva = msEnTotal(cronometro, reloj.ahora);
  const tumbado = width > height && height < ALTO_DE_TUMBADO;
  const lado = Math.max(espaciado.md, margenes.left, margenes.right);
  // Lo que se abre no se estira en una tableta. Un pasaje sí: se lee desde lejos.
  const ladoDeHoja = Math.max(lado, (width - ANCHO_MAXIMO_LECTURA) / 2);
  const cerrar = (): void => setAbierto(null);

  const tiempo = (
    <Tiempo
      lleva={lleva}
      previstos={segundosPrevistos(predicacion, partes)}
      enPausa={enPausa}
      alPausar={reloj.pausar}
      alSeguir={reloj.seguir}
    />
  );
  const lleno = loLlenoDe(parte, msDelBloque(cronometro, parte.id, reloj.ahora));

  const encima = ((): Encima | null => {
    if (abierto === null) return null;
    if (abierto === 'salir') {
      return {
        titulo: t('predicaciones.pulpito.terminar.titulo'),
        comoHoja: true,
        alCerrar: cerrar,
        contenido: (
          <>
            {error === null ? null : <Aviso clase="error" texto={t(error)} />}
            <Texto tono="secundario" style={{ textAlign: 'center' }}>
              {t('predicaciones.pulpito.terminar.llevas', { tiempo: relojLegible(lleva) })}
            </Texto>
            <Boton
              etiqueta={t(`predicaciones.pulpito.terminar.si.${para}`)}
              cargando={enMarcha}
              onPress={() => void intentar(alTerminar, 'errores.guardar')}
            />
            <Boton
              variante="secundario"
              etiqueta={t('predicaciones.pulpito.terminar.no')}
              onPress={cerrar}
            />
            <Boton
              variante="texto"
              etiqueta={t('predicaciones.pulpito.terminar.sinApuntar')}
              deshabilitado={enMarcha}
              onPress={alSalir}
            />
          </>
        ),
      };
    }
    if (abierto === 'indice') {
      const { idea, pasajes } = predicacion;
      return {
        titulo: predicacion.titulo,
        alCerrar: cerrar,
        contenido: (
          <Desplazable separacion="lg">
            {idea.trim() === '' || parte.id === SOLO_LA_IDEA ? null : (
              <Texto nivel="lectura" serif>
                {idea.trim()}
              </Texto>
            )}
            {pasajes.length === 0 ? null : (
              <GrupoFilas>
                {pasajes.map((pasaje) => (
                  <Fila
                    key={claveDeReferencia(pasaje)}
                    icono="biblia"
                    titulo={referenciaLegible(t, pasaje)}
                    alPulsar={() => setAbierto({ pasaje })}
                  />
                ))}
              </GrupoFilas>
            )}
            <GrupoFilas>
              {partes.map((una, cual) => {
                const minutos = minutosDe(una);
                const { icono, tinte } = ASPECTO_DEL_BLOQUE[una.clase];
                return (
                  <Fila
                    key={una.id}
                    icono={icono}
                    tinte={tinte}
                    titulo={una.id === SOLO_LA_IDEA ? una.titulo : nombreDe(cual)}
                    elegida={cual === posicion}
                    {...(cual === posicion ? { detalle: t('predicaciones.pulpito.aqui') } : {})}
                    {...(minutos === '' ? {} : { valor: minutos })}
                    alPulsar={() => {
                      pagina.irA(una.id);
                      cerrar();
                    }}
                  />
                );
              })}
            </GrupoFilas>
            <BotonConPregunta
              etiqueta={t('predicaciones.pulpito.aCero.accion')}
              pregunta={t('predicaciones.pulpito.aCero.pregunta')}
              confirmar={t('predicaciones.pulpito.aCero.confirmar')}
              alConfirmar={() => {
                reloj.empezar({ predicacionId, para, bloqueId: parte.id });
                cerrar();
              }}
            />
          </Desplazable>
        ),
      };
    }
    const { pasaje } = abierto;
    return {
      titulo: referenciaLegible(t, pasaje),
      alCerrar: cerrar,
      contenido: (
        <View style={{ flex: 1, gap: espaciado.md }}>
          <View style={{ flex: 1 }}>
            <ContextoHuecos.Provider value={{ lateral: lado, reservado: 0 }}>
              <Desplazable>
                <TextoDelPasaje
                  pasaje={pasaje}
                  letra={
                    paraPasajes.tamano / (tipografia.escala.lectura.tamano * Math.min(fontScale, 2))
                  }
                />
              </Desplazable>
            </ContextoHuecos.Provider>
          </View>
          <Boton etiqueta={t('predicaciones.pulpito.cerrarPasaje')} onPress={cerrar} />
        </View>
      ),
    };
  })();

  const tapada = encima !== null;
  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }} onAccessibilityEscape={pedirSalir}>
      {enRuta ? (
        // El gesto de volver desde el borde sacaría de aquí a mitad de una frase.
        <GuardiaDeRuta cerrada alSalir={pedirSalir} />
      ) : null}
      <View
        style={{ flex: 1 }}
        accessibilityElementsHidden={tapada}
        importantForAccessibility={tapada ? 'no-hide-descendants' : 'auto'}
      >
        <View
          style={{
            paddingTop: margenes.top + espaciado.xs,
            paddingHorizontal: lado,
            gap: espaciado.xs,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: tumbado ? espaciado.lg : espaciado.sm,
            }}
          >
            <BotonesDeCabecera
              botones={[{ icono: 'cerrar', etiqueta: t('comun.cerrar'), alPulsar: pedirSalir }]}
            />
            {tumbado ? <View style={{ flex: 1 }}>{tiempo}</View> : null}
            {partes.length === 1 ? null : (
              <Texto
                nivel="etiqueta"
                tono="secundario"
                maxFontSizeMultiplier={LETRA_DE_LO_QUE_ACOMPANA}
              >
                {t('predicaciones.pulpito.cual', sonDe)}
              </Texto>
            )}
            <BotonesDeCabecera
              botones={[
                {
                  icono: 'indice',
                  etiqueta: t('predicaciones.pulpito.indice'),
                  alPulsar: () => setAbierto('indice'),
                },
                {
                  icono: 'letra',
                  etiqueta: t('biblia.letra.titulo'),
                  alPulsar: () => setConLetra(!conLetra),
                },
              ]}
            />
          </View>
          {tumbado ? null : tiempo}
          <View style={{ height: espaciado.xs, justifyContent: 'center' }}>
            {lleno === null ? null : (
              <BarraDeProgreso
                fina
                etiqueta={t('predicaciones.pulpito.deEstaParte')}
                parte={lleno}
              />
            )}
          </View>
        </View>

        <View style={{ flex: 1 }} {...pagina.gestos}>
          <ScrollView
            // Cada parte empieza por su principio, o por donde se iba.
            key={parte.id}
            {...pagina.cuerpo}
            scrollEventThrottle={32}
            showsVerticalScrollIndicator={pagina.quedaDebajo}
            indicatorStyle={claro ? 'black' : 'white'}
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <Pressable
              // No es un botón, es la pantalla entera: para quien no ve o usa teclado están
              // los de abajo.
              accessible={false}
              focusable={false}
              onPress={pagina.alTocar}
              // Un pulgar apoyado mientras se habla no es un toque.
              onLongPress={() => undefined}
              style={{
                flexGrow: 1,
                paddingHorizontal: medida.lateral,
                paddingTop: tumbado ? espaciado.sm : espaciado.md,
                paddingBottom: DEBAJO_DE_LO_ESCRITO,
              }}
            >
              <TextoDelAtril
                parte={seVen[posicion] as ParteQueSeVe}
                medida={medida}
                alAbrir={(pasaje) => setAbierto({ pasaje })}
              />
            </Pressable>
          </ScrollView>
        </View>

        <View
          style={{
            flexShrink: conLetra ? 1 : 0,
            paddingHorizontal: conLetra ? ladoDeHoja : lado,
            paddingTop: espaciado.sm,
            paddingBottom: Math.max(margenes.bottom, espaciado.sm),
          }}
        >
          {conLetra ? (
            <HojaDeLetra
              letra={letra}
              alCambiar={alCambiarLetra}
              traduccion={null}
              alVerTraducciones={() => undefined}
              alCerrar={() => setConLetra(false)}
            >
              <Interruptor
                etiqueta={t('predicaciones.pulpito.fondoClaro')}
                explicacion={t('predicaciones.pulpito.fondoClaroAyuda')}
                valor={claro}
                alCambiar={(valor) => elegir({ claro: valor })}
              />
            </HojaDeLetra>
          ) : (
            <Pasar
              hayAnterior={posicion > 0 || pagina.quedaEncima}
              quedaDebajo={pagina.quedaDebajo}
              siguiente={siguiente === undefined ? null : nombreDe(posicion + 1)}
              alAnterior={pagina.atras}
              alSiguiente={pagina.alante}
              alTerminar={() => setAbierto('salir')}
            />
          )}
        </View>
      </View>
      {encima === null ? null : (
        <CapaEncima
          {...encima}
          arriba={margenes.top + espaciado.sm}
          abajo={Math.max(margenes.bottom, espaciado.sm)}
          lateral={typeof abierto === 'string' ? ladoDeHoja : lado}
        />
      )}
    </View>
  );
}

/** La hora, lo que se lleva y lo que queda. Se mira de reojo: ni color ni aviso al pasarse. */
function Tiempo({
  lleva,
  previstos,
  enPausa,
  alPausar,
  alSeguir,
}: {
  readonly lleva: number;
  readonly previstos: number | null;
  readonly enPausa: boolean;
  readonly alPausar: () => void;
  readonly alSeguir: () => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const { width } = useWindowDimensions();
  const alLado = width < ESTRECHO ? espaciado.sm : espaciado.md;
  // En un renglón siempre: si al llegar a los diez minutos pasara a dos, lo que se está
  // leyendo se movería.
  const paraEllos = width - espaciado.md * 2 - (TAMANO_DE_LA_PAUSA + alLado * 2 + espaciado.sm * 3);
  const letraMaxima = Math.max(
    1,
    Math.min(paraEllos / ANCHO_DE_LOS_TIEMPOS, LETRA_DE_LO_QUE_ACOMPANA),
  );
  const horaLegible = useHoraLegible();
  const ahora = useAhora();
  const queda = previstos === null ? null : loQueQueda(previstos, lleva);
  const pequeno = {
    nivel: 'boton',
    tono: 'secundario',
    maxFontSizeMultiplier: letraMaxima,
  } as const;
  const enElReloj = relojLegible(lleva);
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        columnGap: espaciado.sm,
      }}
    >
      <Texto {...pequeno}>{horaLegible(horaDe(ahora.toISOString()))}</Texto>
      <Pulsable
        onPress={enPausa ? alSeguir : alPausar}
        accessibilityLabel={t(
          enPausa ? 'predicaciones.pulpito.seguirContando' : 'predicaciones.pulpito.pausar',
          { tiempo: enElReloj },
        )}
        estiloInterior={{
          minHeight: AREA_TACTIL_MINIMA,
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaciado.sm,
          paddingHorizontal: alLado,
          borderRadius: radios.completo,
          backgroundColor: enPausa ? colores.ficha : 'transparent',
        }}
      >
        <Icono
          nombre={enPausa ? 'reproducir' : 'pausar'}
          color={enPausa ? colores.acento : colores.textoSecundario}
          tamano={TAMANO_DE_LA_PAUSA}
        />
        <Texto
          {...pequeno}
          tono={enPausa ? 'acento' : 'principal'}
          // Que no bailen las cifras a cada segundo.
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {enElReloj}
        </Texto>
      </Pulsable>
      {enPausa ? (
        // En el sitio de lo que queda: si no cupiera, lo que se lee se movería.
        <Texto {...pequeno} tono="acento">
          {t('predicaciones.pulpito.enPausa')}
        </Texto>
      ) : queda === null ? (
        // Para que lo que se lleva se quede en su sitio.
        <View />
      ) : 'quedan' in queda ? (
        <Texto {...pequeno}>{t('predicaciones.pulpito.quedan', { count: queda.quedan })}</Texto>
      ) : (
        <Texto
          {...pequeno}
          accessibilityLabel={t('predicaciones.pulpito.deMasDicho', { count: queda.deMas })}
        >
          {t('predicaciones.pulpito.deMas', { count: queda.deMas })}
        </Texto>
      )}
    </View>
  );
}

/** Lo que viene, que también es el botón de ir. */
function Pasar({
  hayAnterior,
  quedaDebajo,
  siguiente,
  alAnterior,
  alSiguiente,
  alTerminar,
}: {
  readonly hayAnterior: boolean;
  readonly quedaDebajo: boolean;
  /** Cómo se llama la que viene, o `null` si es la última. */
  readonly siguiente: string | null;
  readonly alAnterior: () => void;
  readonly alSiguiente: () => void;
  readonly alTerminar: () => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const viene =
    siguiente === null
      ? t('predicaciones.pulpito.esLaUltima')
      : t('predicaciones.pulpito.despues', { parte: siguiente });
  const caja = {
    minHeight: ALTO_DE_PASAR,
    justifyContent: 'center',
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.fichaBorde,
    backgroundColor: colores.ficha,
  } as const;
  const conDos = (arriba: string, abajo: string, icono: NombreIcono): ReactNode => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
      <View style={{ flex: 1 }}>
        <Texto
          nivel="nota"
          tono="secundario"
          numberOfLines={1}
          maxFontSizeMultiplier={LETRA_DE_LO_QUE_ACOMPANA}
        >
          {arriba}
        </Texto>
        <Texto nivel="boton" numberOfLines={2} maxFontSizeMultiplier={LETRA_DE_LO_QUE_ACOMPANA}>
          {abajo}
        </Texto>
      </View>
      <Icono nombre={icono} color={colores.textoPrincipal} tamano={24} />
    </View>
  );
  const [nombre, dentro, alPulsar] = quedaDebajo
    ? [
        t('predicaciones.pulpito.sigueDebajo'),
        conDos(viene, t('predicaciones.pulpito.sigueDebajo'), 'bajar'),
        alSiguiente,
      ]
    : siguiente === null
      ? [
          t('predicaciones.pulpito.terminar.accion'),
          conDos(viene, t('predicaciones.pulpito.terminar.accion'), 'hecho'),
          alTerminar,
        ]
      : [
          t('predicaciones.pulpito.siguiente', { parte: siguiente }),
          conDos(t('predicaciones.pulpito.loQueViene'), siguiente, 'seguir'),
          alSiguiente,
        ];
  return (
    <View style={{ flexDirection: 'row', gap: espaciado.sm }}>
      <Pulsable
        onPress={alAnterior}
        disabled={!hayAnterior}
        accessibilityLabel={t('predicaciones.pulpito.anterior')}
        accessibilityState={{ disabled: !hayAnterior }}
        estiloInterior={{
          ...caja,
          width: ALTO_DE_PASAR,
          flexGrow: 1,
          alignItems: 'center',
          opacity: hayAnterior ? 1 : 0.4,
        }}
      >
        <Icono nombre="volver" color={colores.textoPrincipal} tamano={26} />
      </Pulsable>
      <Pulsable
        onPress={alPulsar}
        accessibilityLabel={nombre}
        estilo={{ flex: 1 }}
        estiloInterior={{
          ...caja,
          paddingHorizontal: espaciado.md,
          paddingVertical: espaciado.sm,
        }}
      >
        {dentro}
      </Pulsable>
    </View>
  );
}
