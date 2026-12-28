// Elegir un día tocándolo.
//
// Pasar de mes en mes vale para lo de hace poco. Para lo de hace veinte años, el
// título lleva a los años, y de ahí al mes y al día.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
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
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

const ANOS_POR_PAGINA = 20;
/** Siete columnas no dan para la letra más grande del sistema: se pisarían los números. */
const LETRA_MAXIMA = 1.5;

export interface PropsCalendario {
  /** `AAAA-MM-DD`. El que ya está elegido, si lo hay. */
  readonly elegido: string | null;
  readonly hoy: string;
  /** El primero y el último que se pueden elegir. */
  readonly desde: string;
  readonly hasta: string;
  readonly alElegir: (dia: string) => void;
}

type Vista = 'dias' | 'meses' | 'anos';

interface Paso {
  readonly etiqueta: string;
  /** Sin nada, no hay más por ahí. */
  readonly alPulsar?: (() => void) | undefined;
}

export function Calendario({ elegido, hoy, desde, hasta, alElegir }: PropsCalendario) {
  const { t, i18n } = useTranslation();
  const tema = useTema();
  const idioma = i18n.language;
  const escribir = useMemo(() => escrituraDelCalendario(idioma), [idioma]);
  const empieza = useMemo(() => inicioDeLaSemana(idioma), [idioma]);

  const dentro = (dia: string): string => (dia < desde ? desde : dia > hasta ? hasta : dia);
  const [mes, setMes] = useState<Mes>(() => mesDe(dentro(elegido ?? hoy)));
  const [vista, setVista] = useState<Vista>('dias');

  const seLlega = (a: Mes): boolean => ultimoDiaDe(a) >= desde && primerDiaDe(a) <= hasta;
  const irA = (a: Mes): (() => void) | undefined => (seLlega(a) ? () => setMes(a) : undefined);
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
    return ano < primerAno || ano > ultimoAno ? undefined : () => setMes(enElAno(ano));
  };
  const deAnoEnAno = (cuantos: 1 | -1): (() => void) | undefined => {
    const ano = mes.ano + cuantos;
    return ano < primerAno || ano > ultimoAno ? undefined : () => setMes(enElAno(ano));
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
                    etiqueta={
                      dia === hoy
                        ? t('calendario.hoy', { dia: escribir.dia(dia) })
                        : escribir.dia(dia)
                    }
                    elegida={dia === elegido}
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
                etiqueta={escribir.nombreDelMes(numero)}
                elegida={elegido !== null && esElMes(elegido, este)}
                senalada={esElMes(hoy, este)}
                disponible={seLlega(este)}
                alPulsar={() => {
                  setMes(este);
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
              etiqueta={String(ano)}
              elegida={elegido !== null && mesDe(elegido).ano === ano}
              senalada={mesDe(hoy).ano === ano}
              disponible={ano >= primerAno && ano <= ultimoAno}
              alPulsar={() => {
                setMes(enElAno(ano));
                setVista('meses');
              }}
            />
          ))}
        </View>
      )),
    },
  };
  const { titulo, pista, alPulsarTitulo, atras, adelante, cuerpo } = vistas[vista];

  return (
    <Superficie relleno="sm" separacion="xs">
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
    </Superficie>
  );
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
  /** Donde está hoy. */
  readonly senalada: boolean;
  readonly disponible: boolean;
  readonly alPulsar: () => void;
}

function Casilla({ texto, etiqueta, elegida, senalada, disponible, alPulsar }: PropsCasilla) {
  const tema = useTema();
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
          borderWidth: 1,
          borderColor: elegida || senalada ? tema.colores.acento : 'transparent',
          backgroundColor: elegida ? tema.colores.acento : 'transparent',
          opacity: disponible ? 1 : 0.35,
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
    </Pulsable>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', flexGrow: 1 },
  titulo: { flex: 1 },
  casilla: { flex: 1, minHeight: AREA_TACTIL_MINIMA, justifyContent: 'center' },
  inicial: { alignItems: 'center' },
  dentro: { minHeight: AREA_TACTIL_MINIMA, alignItems: 'center', justifyContent: 'center' },
});
