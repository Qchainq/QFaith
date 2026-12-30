// Elegir un día tocándolo, o varios.
//
// Pasar de mes en mes vale para lo de hace poco. Para lo de hace veinte años, el
// título lleva a los años, y de ahí al mes y al día.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { PuntosDeColor } from '@shared/components/PuntosDeColor';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import {
  escrituraDelCalendario,
  inicioDeLaSemana,
  mesDe,
  moverMes,
  primerDiaDe,
  semanasDe,
  ultimoDiaDe,
  type Mes,
} from '@shared/i18n/calendario';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

const ANOS_POR_PAGINA = 20;
const LARGO_DE_UN_DIA = 'AAAA-MM-DD'.length;
/** El círculo de un día. La casilla que se toca es más grande. */
const LADO_DEL_DIA = 38;
const ALTO_DE_LAS_INICIALES = 30;
/** Siete columnas no dan para la letra más grande del sistema: se pisarían los números. */
const LETRA_MAXIMA = 1.5;

export interface PropsUsoDeCalendario {
  /** `AAAA-MM-DD`. Los que ya están elegidos, si hay alguno. */
  readonly elegidos: readonly string[];
  /** El mes por el que se abre es el de este día. */
  readonly empezarEn: string;
  readonly hoy: string;
  /** El primero y el último que se pueden elegir. */
  readonly desde: string;
  readonly hasta: string;
  readonly alElegir: (dia: string) => void;
  /** Los que tienen algo, y cómo se dice en voz alta que lo tienen. */
  readonly marcados?: {
    readonly dias: readonly string[];
    readonly decir: (escrito: string, cual: string) => string;
  };
  /**
   * De qué colores son los puntos de cada día, cuando dicen qué clase de cosas tiene. Con
   * ellos se marcan los días y no los meses ni los años.
   */
  readonly tintes?: (dia: string) => readonly NombreTinte[];
  /** El mes que se está viendo, cada vez que cambia. */
  readonly alVerMes?: (mes: Mes) => void;
}

export interface PropsCalendario extends PropsUsoDeCalendario {
  /**
   * `fuera`: el mes encabeza la tarjeta en vez de ir dentro, cuando el calendario es lo que
   * se ha venido a ver. `sin`: ya va dentro de una.
   */
  readonly tarjeta?: 'dentro' | 'fuera' | 'sin';
  /** Cuántos de los elegidos caen en el mes, o en el año, que se está viendo. */
  readonly contar?: (cuantos: number) => string;
}

type Vista = 'dias' | 'meses' | 'anos';

export interface Paso {
  readonly etiqueta: string;
  /** Sin nada, no hay más por ahí. */
  readonly alPulsar?: (() => void) | undefined;
}

export interface UsoDeCalendario {
  /** El mes, el año o los años que se están viendo. */
  readonly titulo: string;
  /** Qué hace tocar el título: sin él no se llega a hace veinte años. */
  readonly pista: string;
  readonly alPulsarTitulo: () => void;
  readonly eligiendoAno: boolean;
  readonly atras: Paso;
  readonly adelante: Paso;
  readonly cuerpo: ReactNode;
  /** De los elegidos, los que se están viendo. */
  readonly aLaVista: number;
}

/** El calendario por piezas, para la pantalla que lleva el mes en su cabecera. */
export function useCalendario({
  elegidos,
  empezarEn,
  hoy,
  desde,
  hasta,
  alElegir,
  marcados,
  tintes,
  alVerMes,
}: PropsUsoDeCalendario): UsoDeCalendario {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const escribir = useMemo(() => escrituraDelCalendario(idioma), [idioma]);
  const empieza = useMemo(() => inicioDeLaSemana(idioma), [idioma]);

  const dentro = (dia: string): string => (dia < desde ? desde : dia > hasta ? hasta : dia);
  const [mes, setMes] = useState<Mes>(() => mesDe(dentro(empezarEn)));
  const verMes = (cual: Mes): void => {
    setMes(cual);
    alVerMes?.(cual);
  };
  const [vista, setVista] = useState<Vista>('dias');

  const cuantosEn = useMemo(() => contarPorTramos(elegidos), [elegidos]);
  const marcadosEn = useMemo(() => contarPorTramos(marcados?.dias ?? []), [marcados?.dias]);
  /** Lo que comparten un día, un mes y un año: si están elegidos y si tienen algo. */
  const estado = (tramo: string, etiqueta: string) => {
    const marcada =
      marcados !== undefined &&
      marcadosEn(tramo) > 0 &&
      (tintes === undefined || tramo.length === LARGO_DE_UN_DIA);
    return {
      elegida: cuantosEn(tramo) > 0,
      marcada: marcada && tintes === undefined,
      puntos: marcada ? (tintes?.(tramo) ?? []) : [],
      etiqueta: marcada ? marcados.decir(etiqueta, tramo) : etiqueta,
    };
  };

  const seLlega = (a: Mes): boolean => ultimoDiaDe(a) >= desde && primerDiaDe(a) <= hasta;
  const irA = (a: Mes): (() => void) | undefined => (seLlega(a) ? () => verMes(a) : undefined);
  /** El mismo mes de otro año, o el más cercano que se pueda. */
  const enElAno = (ano: number): Mes => mesDe(dentro(primerDiaDe({ ano, mes: mes.mes })));

  const primerAno = mesDe(desde).ano;
  const ultimoAno = mesDe(hasta).ano;
  // Se cuentan desde el final: lo reciente sale junto, y no con años por venir.
  const finDePagina =
    ultimoAno - Math.floor((ultimoAno - mes.ano) / ANOS_POR_PAGINA) * ANOS_POR_PAGINA;
  const anos = Array.from(
    { length: ANOS_POR_PAGINA },
    (_, i) => finDePagina - ANOS_POR_PAGINA + 1 + i,
  );
  const pagina = (haciaDonde: 1 | -1): (() => void) | undefined => {
    const ano = haciaDonde === 1 ? finDePagina + 1 : finDePagina - ANOS_POR_PAGINA;
    return ano < primerAno || ano > ultimoAno ? undefined : () => verMes(enElAno(ano));
  };
  const deAnoEnAno = (cuantos: 1 | -1): (() => void) | undefined => {
    const ano = mes.ano + cuantos;
    return ano < primerAno || ano > ultimoAno ? undefined : () => verMes(enElAno(ano));
  };

  const vistas: Record<
    Vista,
    {
      readonly titulo: string;
      readonly pista: string;
      readonly alPulsarTitulo: () => void;
      readonly atras: Paso;
      readonly adelante: Paso;
      readonly cuerpo: ReactNode;
    }
  > = {
    dias: {
      titulo: escribir.mes(mes),
      pista: t('calendario.otroAno'),
      alPulsarTitulo: () => setVista('anos'),
      atras: { etiqueta: t('calendario.mesAnterior'), alPulsar: irA(moverMes(mes, -1)) },
      adelante: { etiqueta: t('calendario.mesSiguiente'), alPulsar: irA(moverMes(mes, 1)) },
      cuerpo: (
        <>
          {/* Cada día dice el suyo: leídas sueltas, estas letras no dicen nada. */}
          <View
            style={styles.fila}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {escribir.inicialesDeLaSemana(empieza).map((inicial, i) => (
              <View key={i} style={[styles.casilla, styles.inicial]}>
                <Texto nivel="nota" tono="tenue" maxFontSizeMultiplier={LETRA_MAXIMA}>
                  {inicial}
                </Texto>
              </View>
            ))}
          </View>
          {semanasDe(mes, empieza).map((semana, i) => (
            <View key={i} style={styles.fila}>
              {semana.map((dia, columna) =>
                dia === null ? (
                  <View key={columna} style={styles.casilla} />
                ) : (
                  <Casilla
                    key={columna}
                    texto={String(Number(dia.slice(8)))}
                    {...estado(
                      dia,
                      dia === hoy
                        ? t('calendario.hoy', { dia: escribir.dia(dia) })
                        : escribir.dia(dia),
                    )}
                    senalada={dia === hoy}
                    disponible={dia >= desde && dia <= hasta}
                    alPulsar={() => alElegir(dia)}
                  />
                ),
              )}
            </View>
          ))}
        </>
      ),
    },
    meses: {
      titulo: String(mes.ano),
      pista: t('calendario.otroAno'),
      alPulsarTitulo: () => setVista('anos'),
      atras: { etiqueta: t('calendario.anoAnterior'), alPulsar: deAnoEnAno(-1) },
      adelante: { etiqueta: t('calendario.anoSiguiente'), alPulsar: deAnoEnAno(1) },
      cuerpo: enFilas(
        Array.from({ length: 12 }, (_, i) => i + 1),
        3,
      ).map((fila) => (
        <View key={fila[0]} style={styles.fila}>
          {fila.map((numero) => {
            const este = { ano: mes.ano, mes: numero };
            return (
              <Casilla
                key={numero}
                texto={escribir.mesCorto(numero)}
                {...estado(primerDiaDe(este).slice(0, 7), escribir.nombreDelMes(numero))}
                senalada={esElMes(hoy, este)}
                disponible={seLlega(este)}
                alPulsar={() => {
                  verMes(este);
                  setVista('dias');
                }}
              />
            );
          })}
        </View>
      )),
    },
    anos: {
      titulo: t('calendario.tramo', { desde: anos[0], hasta: finDePagina }),
      pista: t('calendario.volverAlMes'),
      alPulsarTitulo: () => setVista('dias'),
      atras: { etiqueta: t('calendario.anosAnteriores'), alPulsar: pagina(-1) },
      adelante: { etiqueta: t('calendario.anosSiguientes'), alPulsar: pagina(1) },
      cuerpo: enFilas(anos, 4).map((fila) => (
        <View key={fila[0]} style={styles.fila}>
          {fila.map((ano) => (
            <Casilla
              key={ano}
              texto={String(ano)}
              {...estado(String(ano), String(ano))}
              senalada={mesDe(hoy).ano === ano}
              disponible={ano >= primerAno && ano <= ultimoAno}
              alPulsar={() => {
                verMes(enElAno(ano));
                setVista('meses');
              }}
            />
          ))}
        </View>
      )),
    },
  };
  const { cuerpo, ...arriba } = vistas[vista];
  return {
    ...arriba,
    eligiendoAno: vista === 'anos',
    aLaVista: vista === 'anos' ? 0 : cuantosEn(primerDiaDe(mes).slice(0, vista === 'dias' ? 7 : 4)),
    // Lo mismo de alto siempre, haya dentro días, meses o años: así no da saltos.
    cuerpo: (
      <View style={{ minHeight: ALTO_DE_LAS_INICIALES + AREA_TACTIL_MINIMA * 6 }}>{cuerpo}</View>
    ),
  };
}

export function Calendario({ tarjeta = 'dentro', contar, ...uso }: PropsCalendario) {
  const { espaciado, tipografia } = useTema();
  const letraGrande = esLetraGrande(useWindowDimensions().fontScale);
  const { titulo, pista, alPulsarTitulo, eligiendoAno, atras, adelante, cuerpo, aLaVista } =
    useCalendario(uso);

  const elMes = (
    <Pulsable
      onPress={alPulsarTitulo}
      accessibilityLabel={titulo}
      accessibilityHint={pista}
      accessibilityLiveRegion="polite"
      estilo={tarjeta === 'fuera' ? { flexShrink: 1 } : styles.titulo}
      estiloInterior={[
        styles.dentro,
        styles.fila,
        { gap: espaciado.xs },
        tarjeta === 'fuera' ? { justifyContent: 'flex-start' } : null,
      ]}
    >
      <Texto nivel="subtitulo" style={styles.elMes}>
        {titulo}
      </Texto>
      <Desplegar abierto={eligiendoAno} />
    </Pulsable>
  );
  // Sin ninguno no se dice: «0 días» es un reproche con forma de dato.
  const cuenta =
    contar === undefined || aLaVista === 0 ? null : (
      <Texto
        nivel={tarjeta === 'fuera' ? 'etiqueta' : 'nota'}
        tono={tarjeta === 'fuera' ? 'acento' : 'secundario'}
        style={tarjeta === 'fuera' ? null : styles.cuenta}
      >
        {contar(aLaVista)}
      </Texto>
    );

  if (tarjeta === 'fuera') {
    return (
      <View style={{ gap: espaciado.xs }}>
        <View style={[styles.fila, { flexGrow: 0, gap: espaciado.sm }]}>
          {elMes}
          <View style={styles.aLaDerecha}>{letraGrande ? null : cuenta}</View>
          <View style={[styles.fila, { flexGrow: 0, marginRight: -espaciado.sm }]}>
            <Flecha {...atras} icono="volver" />
            <Flecha {...adelante} icono="seguir" />
          </View>
        </View>
        {/* En un teléfono pequeño no caben las dos cosas, y se montaba en el mes. */}
        {letraGrande ? cuenta : null}
        <Superficie relleno="sm">{cuerpo}</Superficie>
      </View>
    );
  }
  const dentroDeLaTarjeta = (
    <>
      <View style={[styles.fila, { flexGrow: 0 }]}>
        <Flecha {...atras} icono="volver" />
        {elMes}
        <Flecha {...adelante} icono="seguir" />
      </View>
      {cuerpo}
      {contar === undefined ? null : (
        <View style={{ minHeight: tipografia.escala.nota.alturaLinea }}>{cuenta}</View>
      )}
    </>
  );
  return tarjeta === 'sin' ? (
    <View style={{ gap: espaciado.xs }}>{dentroDeLaTarjeta}</View>
  ) : (
    <Superficie relleno="sm" separacion="xs">
      {dentroDeLaTarjeta}
    </Superficie>
  );
}

/** Al lado del mes: dice que se puede tocar. */
function Desplegar({ abierto }: { readonly abierto: boolean }) {
  const { textoSecundario } = useTema().colores;
  return <Icono nombre={abierto ? 'plegar' : 'desplegar'} color={textoSecundario} tamano={18} />;
}

/** Cada día es también su mes y su año: «2026-12-28», «2026-12» y «2026». */
function contarPorTramos(dias: readonly string[]): (tramo: string) => number {
  const cuantos = new Map<string, number>();
  for (const dia of dias) {
    for (const tramo of [dia, dia.slice(0, 7), dia.slice(0, 4)]) {
      cuantos.set(tramo, (cuantos.get(tramo) ?? 0) + 1);
    }
  }
  return (tramo) => cuantos.get(tramo) ?? 0;
}

const esElMes = (dia: string, { ano, mes }: Mes): boolean => {
  const suyo = mesDe(dia);
  return suyo.ano === ano && suyo.mes === mes;
};

const enFilas = (numeros: readonly number[], columnas: number): readonly (readonly number[])[] =>
  Array.from({ length: numeros.length / columnas }, (_, i) =>
    numeros.slice(i * columnas, (i + 1) * columnas),
  );

function Flecha({ etiqueta, alPulsar, icono }: Paso & { readonly icono: NombreIcono }) {
  const tema = useTema();
  const inactiva = alPulsar === undefined;
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={inactiva}
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: inactiva }}
      estiloInterior={[
        styles.dentro,
        { minWidth: AREA_TACTIL_MINIMA, opacity: inactiva ? 0.3 : 1 },
      ]}
    >
      <Icono nombre={icono} color={tema.colores.acento} tamano={22} />
    </Pulsable>
  );
}

interface PropsCasilla {
  readonly texto: string;
  readonly etiqueta: string;
  readonly elegida: boolean;
  /** Tiene algo. */
  readonly marcada: boolean;
  readonly puntos: readonly NombreTinte[];
  /** Donde está hoy. */
  readonly senalada: boolean;
  readonly disponible: boolean;
  readonly alPulsar: () => void;
}

function Casilla({
  texto,
  etiqueta,
  elegida,
  marcada,
  puntos,
  senalada,
  disponible,
  alPulsar,
}: PropsCasilla) {
  const { colores, radios } = useTema();
  const { relleno, sobreRelleno, tintes } = colores;
  // Un día es un círculo. Un mes o un año no cabe en él, y es una píldora.
  const esUnDia = texto.length <= 2;
  const { fondo, color } = elegida
    ? { fondo: relleno, color: sobreRelleno }
    : marcada
      ? tintes.acento
      : { fondo: 'transparent', color: colores.textoPrincipal };
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={!disponible}
      accessibilityLabel={etiqueta}
      accessibilityState={{ selected: elegida, disabled: !disponible }}
      estilo={styles.casilla}
      estiloInterior={[styles.dentro, { opacity: disponible ? 1 : 0.45 }]}
    >
      <View
        style={[
          esUnDia ? styles.dia : styles.mesOAno,
          {
            borderRadius: radios.completo,
            // Hoy, por fuera: así se ve también cuando está elegido.
            borderWidth: 1.5,
            borderColor: senalada ? relleno : 'transparent',
            padding: 1.5,
          },
        ]}
      >
        <View style={[styles.relleno, { borderRadius: radios.completo, backgroundColor: fondo }]}>
          <Texto nivel="etiqueta" maxFontSizeMultiplier={LETRA_MAXIMA} style={{ color }}>
            {texto}
          </Texto>
          {puntos.length === 0 ? null : (
            <View style={styles.puntos}>
              <PuntosDeColor tintes={puntos} sobreAcento={elegida} />
            </View>
          )}
        </View>
      </View>
    </Pulsable>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', flexGrow: 1 },
  titulo: { flex: 1 },
  casilla: { flex: 1, minHeight: AREA_TACTIL_MINIMA, justifyContent: 'center' },
  inicial: { alignItems: 'center', minHeight: ALTO_DE_LAS_INICIALES },
  // Con la letra grande baja a otro renglón, y no empuja la flecha fuera.
  elMes: { flexShrink: 1 },
  cuenta: { textAlign: 'center' },
  aLaDerecha: { flexGrow: 1, alignItems: 'flex-end' },
  dia: { width: LADO_DEL_DIA, height: LADO_DEL_DIA },
  mesOAno: { alignSelf: 'stretch', height: LADO_DEL_DIA, marginHorizontal: 2 },
  relleno: { flexGrow: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  // Fuera del reparto: el número se queda en su sitio, lo tenga o no.
  puntos: { position: 'absolute', bottom: 3 },
  dentro: { minHeight: AREA_TACTIL_MINIMA, alignItems: 'center', justifyContent: 'center' },
});
