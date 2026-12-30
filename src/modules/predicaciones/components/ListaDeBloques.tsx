// Los bloques, uno debajo de otro: con un «+» entre cada dos, y la vuelta atrás donde se
// quitó alguno.
//
// Es una lista que solo tiene pintado lo que está cerca. Al mover un bloque se desplaza lo
// mismo que él, y la flecha que se acaba de tocar se queda bajo el dedo.
import {
  Children,
  memo,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
  type Ref,
} from 'react';
import { useTranslation } from 'react-i18next';
import { View, type FlatList, type LayoutChangeEvent } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { Icono } from '@shared/components/Icono';
import { Lista } from '@shared/components/Lista';
import { Pulsable } from '@shared/components/Pulsable';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, espaciado } from '@shared/theme/tokens';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

import { useEstrecho } from '../hooks/useEstrecho';
import type { Bloques } from '../use-cases/bloques';
import {
  CLAVE_DEL_PARTIDO,
  claveDeLaFila,
  claveDelQuitado,
  filasDelBosquejo,
  type FilaDelBosquejo,
  type Quitado,
} from '../use-cases/filasDelBosquejo';
import type { BloquePartido } from '../use-cases/partirBloque';
import type { NombreDelBloque } from './aspectoDelBloque';
import { TarjetaDeBloque, type AccionesDelBloque } from './TarjetaDeBloque';

const HUECO = 'xs';

export interface AccionesDeLaLista extends AccionesDelBloque {
  /** Detrás de ese; `null`, el primero. */
  readonly anadirTras: (id: string | null) => void;
  readonly deshacer: (quitado: Quitado) => void;
  readonly dejarQuitado: (quitado: Quitado) => void;
  /** Vuelve a dejar en uno el que se partió. */
  readonly juntar: () => void;
  readonly dejarPartido: () => void;
}

/** Lo que se le puede pedir desde fuera. */
export interface MandosDeLaLista {
  /** Uno va a cambiarse por el de al lado, que es `vecino`: que lo siga lo que se ve. */
  readonly pasarPor: (vecino: string, hacia: -1 | 1) => void;
  /**
   * Que se vea la fila de esa clave, en cuanto esté pintada. Si se va a escribir en él, arriba del todo: por
   * abajo sube el teclado.
   */
  readonly traer: (clave: string, paraEscribir: boolean) => void;
}

export interface PropsListaDeBloques {
  readonly bloques: Bloques;
  readonly nombres: readonly NombreDelBloque[];
  readonly quitados: readonly Quitado[];
  /** El último que se ha partido. */
  readonly partido?: BloquePartido | null;
  readonly abiertos: ReadonlySet<string>;
  readonly ordenando: boolean;
  /** Acaba de ponerse: se empieza a escribir en él. */
  readonly reciente: string | null;
  readonly conLasMias: ReadonlySet<string>;
  readonly cabeOtro: boolean;
  readonly acciones: AccionesDeLaLista;
  readonly alAnadirAlFinal: () => void;
  /** Lo que se va con lo demás al bajar, encima del primero. */
  readonly encimaDelPrimero?: ReactNode;
  /** Lo que va después del último. */
  readonly alFinal: ReactNode;
  /** Por dónde se iba, si ya se ha estado aquí. */
  readonly sitio?: Sitio | undefined;
  readonly ref?: Ref<MandosDeLaLista>;
}

export function ListaDeBloques({
  bloques,
  nombres,
  quitados,
  partido = null,
  abiertos,
  ordenando,
  reciente,
  conLasMias,
  cabeOtro,
  acciones,
  alAnadirAlFinal,
  encimaDelPrimero = null,
  alFinal,
  sitio: suSitio,
  ref,
}: PropsListaDeBloques) {
  const { t } = useTranslation();
  const tema = useTema();
  const quieto = useMovimientoReducido();
  const filas = useMemo(
    () => filasDelBosquejo(bloques, quitados, partido),
    [bloques, quitados, partido],
  );

  const total = bloques.length;
  const conMasAlPrincipio = !ordenando && cabeOtro && total > 0;
  const hayPrincipio = conMasAlPrincipio || encimaDelPrimero !== null;

  const lista = useRef<FlatList<FilaDelBosquejo>>(null);
  /** Por dónde se va. Lo pone la lista al desplazarse. */
  const deNuevas = useRef(0);
  const sitio = suSitio ?? deNuevas;
  const altos = useRef(new Map<string, number>());
  const altoDelPrincipio = useRef(0);
  /** Lo de arriba ha cambiado y aún no se sabe lo que mide. */
  const midiendoElPrincipio = useRef(false);
  /** Lo que se ve de la lista, sin contar lo que tapa la barra de abajo. */
  const seVe = useRef(0);
  const porMover = useRef(0);
  /** El que hay que enseñar en cuanto se sepa lo que mide. */
  const porTraer = useRef<{ readonly cual: string; readonly arriba: boolean } | null>(null);

  const irA = useCallback((y: number, animated = false): void => {
    lista.current?.scrollToOffset({ offset: Math.max(0, y), animated });
  }, []);

  /** Dónde empieza el primero. */
  const dondeEmpieza = useCallback(
    (): number =>
      tema.espaciado.ml + (hayPrincipio ? altoDelPrincipio.current + espaciado[HUECO] : 0),
    [hayPrincipio, tema],
  );

  /** Lo justo para que se vea entero, o su principio si no cabe. */
  const colocar = useCallback((): void => {
    if (porTraer.current === null) return;
    if (hayPrincipio && midiendoElPrincipio.current) return;
    const { cual, arriba } = porTraer.current;
    let y = dondeEmpieza();
    for (const fila of filas) {
      const alto = altos.current.get(claveDeLaFila(fila));
      if (claveDeLaFila(fila) !== cual) {
        y += (alto ?? 0) + espaciado[HUECO];
        continue;
      }
      if (alto === undefined) return;
      porTraer.current = null;
      // Debajo de lo que tapa el tiempo, y con un poco de aire.
      const principio = y - tema.espaciado.ml - tema.espaciado.md;
      const paraVerlo = Math.min(y + alto + tema.espaciado.md - seVe.current, principio);
      if (arriba) irA(principio);
      else if (principio < sitio.current) irA(principio, !quieto);
      else if (paraVerlo > sitio.current) irA(paraVerlo, !quieto);
      return;
    }
  }, [dondeEmpieza, filas, hayPrincipio, irA, quieto, sitio, tema]);

  // Partir el bosquejo quita de arriba el aviso que lo ofrecía. Con lo que medía antes, «Deshacer»
  // quedaría fuera de la vista.
  const avisosArriba = Children.toArray(encimaDelPrimero).length;
  const habiaArriba = useRef(avisosArriba);
  useLayoutEffect(() => {
    if (habiaArriba.current === avisosArriba) return;
    habiaArriba.current = avisosArriba;
    midiendoElPrincipio.current = true;
  }, [avisosArriba]);

  // Antes de que se vea el cambio: si no, el bloque se iría de debajo del dedo y volvería.
  useLayoutEffect(() => {
    if (porMover.current === 0) return;
    irA(sitio.current + porMover.current);
    porMover.current = 0;
  }, [bloques, irA, sitio]);

  // Al ponerse a ordenar, las tarjetas encogen: se sigue delante de la que se estaba mirando,
  // y al volver, también.
  const ordenaba = useRef(ordenando);
  useLayoutEffect(() => {
    if (ordenaba.current === ordenando) return;
    ordenaba.current = ordenando;
    let y = dondeEmpieza();
    let mirada: string | undefined;
    for (const fila of filas) {
      y += (altos.current.get(claveDeLaFila(fila)) ?? 0) + espaciado[HUECO];
      if (fila.que !== 'bloque') continue;
      if (y > sitio.current + espaciado.xxl) mirada ??= fila.bloque.id;
      altos.current.delete(fila.bloque.id);
    }
    if (mirada !== undefined) porTraer.current = { cual: mirada, arriba: true };
  }, [dondeEmpieza, filas, ordenando, sitio]);

  useImperativeHandle(
    ref,
    () => ({
      pasarPor: (vecino, hacia) => {
        const suyo = altos.current.get(vecino);
        if (suyo !== undefined) porMover.current = hacia * (suyo + espaciado[HUECO]);
      },
      traer: (clave, paraEscribir) => {
        porTraer.current = { cual: clave, arriba: paraEscribir };
        // Lo que medía plegado no sirve: se espera a su nueva medida.
        altos.current.delete(clave);
      },
    }),
    [],
  );

  const alMedir = useCallback(
    (cual: string, alto: number): void => {
      altos.current.set(cual, alto);
      if (porTraer.current?.cual === cual) colocar();
    },
    [colocar],
  );

  return (
    <View
      style={{ flex: 1 }}
      onLayout={({ nativeEvent }) => {
        // La lista empieza un poco más arriba: lo que se desplaza pasa por debajo del tiempo.
        seVe.current = nativeEvent.layout.height + tema.espaciado.ml;
      }}
    >
      <Lista
        ref={lista}
        sitio={sitio}
        separacion={HUECO}
        data={filas}
        keyExtractor={claveDeLaFila}
        // Android quita de la ventana lo que no se ve, y con ello el campo en el que se escribe.
        removeClippedSubviews={false}
        windowSize={9}
        initialNumToRender={12}
        alPrincipio={
          hayPrincipio ? (
            <View
              // Lo de arriba no se queda bajo lo que se desvanece.
              style={{
                gap: espaciado[HUECO],
                paddingTop: encimaDelPrimero === null ? 0 : espaciado.sm,
              }}
              onLayout={({ nativeEvent }) => {
                altoDelPrincipio.current = nativeEvent.layout.height;
                midiendoElPrincipio.current = false;
                colocar();
              }}
            >
              {encimaDelPrimero}
              {conMasAlPrincipio ? (
                <PonerAqui
                  etiqueta={t('predicaciones.porBloques.anadirAlPrincipio')}
                  alPulsar={() => acciones.anadirTras(null)}
                />
              ) : null}
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          if (item.que === 'quitado') {
            return <AvisoDeQuitado quitado={item.quitado} acciones={acciones} alMedir={alMedir} />;
          }
          if (item.que === 'partido') {
            return (
              <AvisoConVuelta
                texto={t('predicaciones.porBloques.partir.hecho', {
                  count: item.partido.partes.length,
                })}
                deshacer={t('predicaciones.porBloques.partir.juntar')}
                dejarlo={t('predicaciones.porBloques.partir.dejarlo')}
                alDeshacer={acciones.juntar}
                alDejarlo={acciones.dejarPartido}
                alMedir={(alto) => alMedir(CLAVE_DEL_PARTIDO, alto)}
              />
            );
          }
          const { bloque, puesto } = item;
          const { parte = '', entero = '' } = nombres[puesto] ?? {};
          return (
            <FilaConBloque
              bloque={bloque}
              parte={parte}
              entero={entero}
              abierto={abiertos.has(bloque.id)}
              ordenando={ordenando}
              esElPrimero={puesto === 0}
              esElUltimo={puesto === total - 1}
              reciente={reciente === bloque.id}
              conLasMias={conLasMias.has(bloque.id)}
              conMas={!ordenando && cabeOtro && puesto < total - 1}
              acciones={acciones}
              alMedir={alMedir}
            />
          );
        }}
        ListFooterComponent={
          <View style={{ gap: tema.espaciado.md, paddingTop: tema.espaciado.md }}>
            {ordenando || !cabeOtro ? null : (
              <Boton
                variante="secundario"
                icono="anadir"
                etiqueta={t('predicaciones.porBloques.anadir')}
                onPress={alAnadirAlFinal}
              />
            )}
            {alFinal}
          </View>
        }
      />
    </View>
  );
}

interface PropsFilaConBloque extends React.ComponentProps<typeof TarjetaDeBloque> {
  /** Debajo lleva el «+» para poner otro. */
  readonly conMas: boolean;
  readonly acciones: AccionesDeLaLista;
  readonly alMedir: (cual: string, alto: number) => void;
}

const FilaConBloque = memo(function FilaConBloque({
  conMas,
  alMedir,
  acciones,
  ...tarjeta
}: PropsFilaConBloque) {
  const { t } = useTranslation();
  const { id } = tarjeta.bloque;
  return (
    <View
      style={{ gap: espaciado[HUECO] }}
      onLayout={({ nativeEvent }: LayoutChangeEvent) => alMedir(id, nativeEvent.layout.height)}
    >
      <TarjetaDeBloque {...tarjeta} acciones={acciones} />
      {conMas ? (
        <PonerAqui
          etiqueta={t('predicaciones.porBloques.anadirTras', { bloque: tarjeta.entero })}
          alPulsar={() => acciones.anadirTras(id)}
        />
      ) : null}
    </View>
  );
});

/** Lo que se ve de él. El dedo tiene más sitio, por encima de las tarjetas de al lado. */
const LADO_DEL_MAS = 26;

function PonerAqui({
  etiqueta,
  alPulsar,
}: {
  readonly etiqueta: string;
  readonly alPulsar: () => void;
}) {
  const { colores, radios } = useTema();
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={etiqueta}
      hitSlop={(AREA_TACTIL_MINIMA - LADO_DEL_MAS) / 2}
      estilo={{ alignSelf: 'center', zIndex: 1 }}
      estiloInterior={{
        width: LADO_DEL_MAS * 2,
        height: LADO_DEL_MAS,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radios.completo,
      }}
    >
      <Icono nombre="anadir" color={colores.acento} tamano={16} />
    </Pulsable>
  );
}

export function AvisoDeQuitado({
  quitado,
  acciones,
  alMedir,
}: {
  readonly quitado: Quitado;
  readonly acciones: Pick<AccionesDeLaLista, 'deshacer' | 'dejarQuitado'>;
  readonly alMedir?: (cual: string, alto: number) => void;
}) {
  const { t } = useTranslation();
  const { nombre } = quitado;
  return (
    <AvisoConVuelta
      texto={t('predicaciones.porBloques.quitado', { bloque: nombre })}
      deshacer={t('predicaciones.porBloques.deshacerCual', { bloque: nombre })}
      dejarlo={t('predicaciones.porBloques.dejarQuitado', { bloque: nombre })}
      alDeshacer={() => acciones.deshacer(quitado)}
      alDejarlo={() => acciones.dejarQuitado(quitado)}
      alMedir={(alto) => alMedir?.(claveDelQuitado(quitado.bloque.id), alto)}
    />
  );
}

/** Lo que se acaba de hacer, en su sitio, con su vuelta atrás. */
function AvisoConVuelta({
  texto,
  deshacer,
  dejarlo,
  alDeshacer,
  alDejarlo,
  alMedir,
}: {
  readonly texto: string;
  /** Lo que dicen los dos botones a quien no los ve. */
  readonly deshacer: string;
  readonly dejarlo: string;
  readonly alDeshacer: () => void;
  readonly alDejarlo: () => void;
  readonly alMedir: (alto: number) => void;
}) {
  const { t } = useTranslation();
  const { colores, radios } = useTema();
  const estrecho = useEstrecho();
  return (
    <View
      onLayout={({ nativeEvent }) => alMedir(nativeEvent.layout.height)}
      style={{
        flexDirection: 'row',
        flexWrap: estrecho ? 'wrap' : 'nowrap',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: espaciado.sm,
        paddingLeft: espaciado.md,
        paddingRight: espaciado.xs,
        paddingVertical: espaciado.xs,
        borderRadius: radios.lg,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colores.textoTenue,
      }}
    >
      <Texto
        nivel="nota"
        tono="secundario"
        numberOfLines={2}
        style={estrecho ? { width: '100%', paddingTop: espaciado.sm } : { flex: 1 }}
      >
        {texto}
      </Texto>
      <Boton
        variante="texto"
        compacto
        icono="atrasar"
        etiqueta={t('predicaciones.porBloques.deshacer')}
        accessibilityLabel={deshacer}
        onPress={alDeshacer}
      />
      <BotonDeIcono icono="cerrar" etiqueta={dejarlo} alPulsar={alDejarlo} />
    </View>
  );
}
