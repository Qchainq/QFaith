// Elegir un día tocándolo, o varios.
//
// Pasar de mes en mes vale para lo de hace poco. Para lo de hace veinte años, el
// título lleva a los años, y de ahí al mes y al día.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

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
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

const ANOS_POR_PAGINA = 20;
const LARGO_DE_UN_DIA = 'AAAA-MM-DD'.length;
/** Siete columnas no dan para la letra más grande del sistema: se pisarían los números. */
const LETRA_MAXIMA = 1.5;

export interface PropsCalendario {
  /** `AAAA-MM-DD`. Los que ya están elegidos, si hay alguno. */
  readonly elegidos: readonly string[];
  /** El mes por el que se abre es el de este día. */
  readonly empezarEn: string;
  readonly hoy: string;
  /** El primero y el último que se pueden elegir. */
  readonly desde: string;
  readonly hasta: string;
  readonly alElegir: (dia: string) => void;
  readonly tinte?: Extract<NombreTinte, 'acento' | 'oliva'>;
  /** Los que tienen algo, y cómo se dice en voz alta que lo tienen. Llevan un punto. */
  readonly marcados?: {
    readonly dias: readonly string[];
    readonly decir: (escrito: string, cual: string) => string;
  };
  /**
   * De qué colores son los puntos de cada día, cuando dicen qué clase de cosas tiene. Con
   * ellos se marcan los días y no los meses ni los años.
   */
  readonly tintes?: (dia: string) => readonly NombreTinte[];
  /** Sin su tarjeta, para lo que ya va dentro de una. */
  readonly sinTarjeta?: boolean;
  /** El mes que se está viendo, cada vez que cambia. */
  readonly alVerMes?: (mes: Mes) => void;
  /** Cuántos de los elegidos caen en el mes, o en el año, que se está viendo. */
  readonly contar?: (cuantos: number) => string;
}

type Vista = 'dias' | 'meses' | 'anos';

interface Paso {
  readonly etiqueta: string;
  /** Sin nada, no hay más por ahí. */
  readonly alPulsar?: (() => void) | undefined;
}

export function Calendario({
  elegidos,
  empezarEn,
  hoy,
  desde,
  hasta,
  alElegir,
  tinte = 'acento',
  marcados,
  contar,
  tintes,
  sinTarjeta = false,
  alVerMes,
}: PropsCalendario) {
  const { t, i18n } = useTranslation();
  const tema = useTema();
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
      tinte,
      elegida: cuantosEn(tramo) > 0,
      puntos: marcada ? (tintes?.(tramo) ?? [tinte]) : [],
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
  const { titulo, pista, alPulsarTitulo, atras, adelante, cuerpo } = vistas[vista];
  const aLaVista =
    vista === 'anos' ? 0 : cuantosEn(primerDiaDe(mes).slice(0, vista === 'dias' ? 7 : 4));

  const dentroDeLaTarjeta = (
    <>
      <View style={[styles.fila, { flexGrow: 0 }]}>
        <Flecha {...atras} icono="volver" />
        <Pulsable
          onPress={alPulsarTitulo}
          accessibilityLabel={titulo}
          accessibilityHint={pista}
          accessibilityLiveRegion="polite"
          estilo={styles.titulo}
          estiloInterior={[styles.dentro, styles.fila, { gap: tema.espaciado.xs }]}
        >
          <Texto nivel="boton">{titulo}</Texto>
          <Icono
            nombre={vista === 'anos' ? 'plegar' : 'desplegar'}
            color={tema.colores.textoSecundario}
            tamano={18}
          />
        </Pulsable>
        <Flecha {...adelante} icono="seguir" />
      </View>
      {/* Siete filas siempre, haya dentro días, meses o años: así no da saltos. */}
      <View style={{ minHeight: AREA_TACTIL_MINIMA * 7 }}>{cuerpo}</View>
      {contar === undefined ? null : (
        <View style={{ minHeight: tema.tipografia.escala.nota.alturaLinea }}>
          {/* Sin ninguno no se dice: «0 días» es un reproche con forma de dato. */}
          {aLaVista === 0 ? null : (
            <Texto nivel="nota" tono="secundario" style={styles.cuenta}>
              {contar(aLaVista)}
            </Texto>
          )}
        </View>
      )}
    </>
  );
  return sinTarjeta ? (
    <View style={{ gap: tema.espaciado.xs }}>{dentroDeLaTarjeta}</View>
  ) : (
    <Superficie relleno="sm" separacion="xs">
      {dentroDeLaTarjeta}
    </Superficie>
  );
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
  readonly puntos: readonly NombreTinte[];
  /** Donde está hoy. */
  readonly senalada: boolean;
  readonly disponible: boolean;
  readonly tinte: Extract<NombreTinte, 'acento' | 'oliva'>;
  readonly alPulsar: () => void;
}

function Casilla({
  texto,
  etiqueta,
  elegida,
  puntos,
  senalada,
  disponible,
  tinte,
  alPulsar,
}: PropsCasilla) {
  const tema = useTema();
  const relleno = tinte === 'acento' ? tema.colores.acento : tema.colores.tintes.oliva.color;
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={!disponible}
      accessibilityLabel={etiqueta}
      accessibilityState={{ selected: elegida, disabled: !disponible }}
      estilo={styles.casilla}
      estiloInterior={[
        styles.dentro,
        {
          borderRadius: tema.radios.completo,
          // Hoy, por fuera: así se ve también cuando está elegido.
          borderWidth: 1,
          borderColor: senalada ? relleno : 'transparent',
          padding: 2,
          opacity: disponible ? 1 : 0.35,
        },
      ]}
    >
      <View
        style={[
          styles.relleno,
          {
            borderRadius: tema.radios.completo,
            backgroundColor: elegida ? relleno : 'transparent',
          },
        ]}
      >
        <Texto
          nivel="etiqueta"
          maxFontSizeMultiplier={LETRA_MAXIMA}
          style={elegida ? { color: tema.colores.acentoContraste } : undefined}
        >
          {texto}
        </Texto>
        {puntos.length === 0 ? null : (
          <View style={styles.puntos}>
            <PuntosDeColor tintes={puntos} sobreAcento={elegida} />
          </View>
        )}
      </View>
    </Pulsable>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', flexGrow: 1 },
  titulo: { flex: 1 },
  casilla: { flex: 1, minHeight: AREA_TACTIL_MINIMA, justifyContent: 'center' },
  inicial: { alignItems: 'center' },
  cuenta: { textAlign: 'center' },
  relleno: { flexGrow: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  // Fuera del reparto: el número se queda en su sitio, lo tenga o no.
  puntos: { position: 'absolute', bottom: 4 },
  dentro: { minHeight: AREA_TACTIL_MINIMA, alignItems: 'center', justifyContent: 'center' },
});
