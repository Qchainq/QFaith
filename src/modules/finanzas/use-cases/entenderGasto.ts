// «Gasté 45.000 pesos en mercado»: qué fue, cuánto, en qué, cuándo y de dónde salió.
//
// Se entiende aquí, en el teléfono, con reglas escritas: lo que alguien gana y a quién le debe no
// sale de él para que otro lo interprete. A cambio no lo entiende todo, y por eso lo entendido
// siempre se enseña y se confirma antes de guardarlo.
import { diaDeLaSemanaDe, esDia, moverDia } from '@shared/i18n/calendario';
import { decimalesDe, leerCifraSuelta, VALOR_MAXIMO, type Moneda } from '@shared/i18n/dinero';
import {
  CATEGORIAS_DE_GASTO,
  CATEGORIAS_DE_INGRESO,
  type CategoriaDeSerie,
  type DestinoDeDar,
  type TipoDeMovimiento,
} from '@shared/services/contenido/finanzas';

import type { Finanzas } from '../models/finanzas';
import { algunaDe, type LenguaDelDinero } from './frases/comun';
import { EN } from './frases/en';
import { ES } from './frases/es';

const LENGUAS: Readonly<Record<string, LenguaDelDinero>> = { es: ES, en: EN };

/** Lo que no se ha dicho es `null`. */
export interface GastoEntendido {
  readonly tipo: TipoDeMovimiento | null;
  readonly valor: number | null;
  readonly moneda: Moneda | null;
  readonly dia: string | null;
  readonly categoria: string | null;
  readonly dar: DestinoDeDar | null;
  readonly cuenta: string | null;
  readonly cuentaDestino: string | null;
  readonly deudaId: string | null;
  readonly ahorroId: string | null;
  readonly descripcion: string;
}

export interface DondeSeEscribe {
  readonly idioma: string;
  readonly hoy: string;
  /** Para reconocer sus cuentas, sus deudas, sus ahorros y lo que ya apuntó otras veces. */
  readonly finanzas: Pick<Finanzas, 'ajustes' | 'cuentas' | 'deudas' | 'ahorros' | 'movimientos'>;
}

/** Sin tildes ni mayúsculas, y del mismo largo: lo que se halla en una está en el mismo sitio. */
const aplanar = (frase: string): string =>
  [...frase]
    .map((letra) => {
      const [plana = letra] = letra.normalize('NFD').toLowerCase();
      return plana.length === letra.length ? plana : letra;
    })
    .join('');

const literal = (texto: string): string => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Un trozo de la frase, por dónde empieza y dónde acaba. */
interface Trozo {
  readonly desde: number;
  readonly hasta: number;
}

const trozoDe = ({ index, 0: todo }: RegExpExecArray): Trozo => ({
  desde: index,
  hasta: index + todo.length,
});

/** Donde había algo ya entendido queda el mismo sitio, vacío: lo demás no se mueve. */
const quitar = (frase: string, { desde, hasta }: Trozo): string =>
  `${frase.slice(0, desde)}${' '.repeat(hasta - desde)}${frase.slice(hasta)}`;

// ── Cuándo ───────────────────────────────────────────────────────────────

/** El último día que ya ha pasado, u hoy: lo que se apunta ya ha sido. */
function fechaPasada(hoy: string, dia: number, mes: number | null): string | null {
  const [ano = 0, esteMes = 0] = hoy.split('-').map(Number);
  for (let atras = 0; atras < 12; atras += 1) {
    const cuenta = mes === null ? ano * 12 + esteMes - 1 - atras : (ano - atras) * 12 + mes - 1;
    const fecha = `${Math.floor(cuenta / 12)}-${String((cuenta % 12) + 1).padStart(2, '0')}-${String(
      dia,
    ).padStart(2, '0')}`;
    if (esDia(fecha) && fecha <= hoy) return fecha;
  }
  return null;
}

function cuandoFue(
  plana: string,
  lengua: LenguaDelDinero,
  hoy: string,
): { readonly dia: string; readonly trozo: Trozo } | null {
  const { fechas, sueltos, dias, meses } = lengua;
  const cuantos = (dicho = ''): number => sueltos[dicho] ?? Number(dicho);
  const haceTantos = (por: number) => (hallado: RegExpExecArray) =>
    moverDia(hoy, -cuantos(hallado[1]) * por);
  const reglas: readonly (readonly [RegExp, (hallado: RegExpExecArray) => string | null])[] = [
    [fechas.anteayer, () => moverDia(hoy, -2)],
    [fechas.ayer, () => moverDia(hoy, -1)],
    [fechas.haceDias, haceTantos(1)],
    [fechas.haceSemanas, haceTantos(7)],
    [
      fechas.diaYMes,
      ({ groups = {} }) =>
        fechaPasada(
          hoy,
          Number(groups.dia ?? groups.dia2),
          meses.indexOf(groups.mes ?? groups.mes2 ?? '') + 1,
        ),
    ],
    [
      fechas.conBarra,
      ([, uno, otro]) =>
        fechas.elDiaVaDelante
          ? fechaPasada(hoy, Number(uno), Number(otro))
          : fechaPasada(hoy, Number(otro), Number(uno)),
    ],
    [
      fechas.diaDeLaSemana,
      ([, dicho = '']) => {
        const pasados = (diaDeLaSemanaDe(hoy) - dias.indexOf(dicho) - 1 + 7) % 7;
        // «El lunes», dicho en lunes, es el de la semana pasada: para hoy se dice hoy.
        return moverDia(hoy, -(pasados === 0 ? 7 : pasados));
      },
    ],
    [fechas.soloElDia, ([, dicho]) => fechaPasada(hoy, Number(dicho), null)],
    [fechas.hoy, () => hoy],
  ];
  for (const [casa, leer] of reglas) {
    const hallado = casa.exec(plana);
    const dia = hallado === null ? null : leer(hallado);
    if (hallado !== null && dia !== null) return { dia, trozo: trozoDe(hallado) };
  }
  return null;
}

// ── Cuánto ───────────────────────────────────────────────────────────────

interface Cantidad {
  readonly valor: number;
  readonly moneda: Moneda | null;
  /** Lleva el símbolo o el nombre de la moneda, o dice «mil»: no hay duda de que es dinero. */
  readonly segura: boolean;
  readonly trozo: Trozo;
}

/** Lo más pequeño que se paga con una moneda sin céntimos: «2 libros» no son dos pesos. */
const LO_MENOS_SIN_CENTIMOS = 50;

function cantidadesEn(plana: string, lengua: LenguaDelDinero, suya: Moneda): readonly Cantidad[] {
  const { sueltos, multiplican, entre, medio, monedas, deAhi } = lengua;
  const cualquiera = (unas: readonly string[]): string =>
    [...unas]
      .sort((una, otra) => otra.length - una.length)
      .map(literal)
      .join('|');
  const numero = `\\d[\\d.,]*\\d|\\d|\\b(?:${cualquiera([...Object.keys(sueltos), medio])})\\b`;
  const multiplo = `(?:${cualquiera(Object.keys(multiplican))})\\b`;
  const parte = `(?:${numero})(?:\\s*${multiplo})*`;
  const seguidas = `\\s+(?:(?:${cualquiera(entre)})\\s+)?`;
  const nombres = cualquiera([...Object.keys(monedas), ...deAhi]);
  const patron = new RegExp(
    `(?<simbolo>[$€£]|\\bs/|\\bbs\\.?)?\\s*(?<cifra>(?:${parte}|\\b${multiplo})(?:${seguidas}(?:${parte}|${multiplo}))*)(?:\\s*(?:de\\s+)?(?<nombre>${nombres})\\b)?`,
    'g',
  );

  return [...plana.matchAll(patron)].flatMap((hallado): readonly Cantidad[] => {
    const { simbolo, cifra = '', nombre } = hallado.groups ?? {};
    const dicha =
      nombre !== undefined && Object.hasOwn(monedas, nombre)
        ? (monedas[nombre] ?? null)
        : simbolo === '€'
          ? 'EUR'
          : simbolo === '£'
            ? 'GBP'
            : null;
    const leida = cuantoEs(cifra, lengua, dicha ?? suya);
    if (leida === null) return [];
    const segura = simbolo !== undefined || nombre !== undefined || leida.conMultiplo;
    if (!segura && decimalesDe(dicha ?? suya) === 0 && leida.valor < LO_MENOS_SIN_CENTIMOS)
      return [];
    // En letra y sin nada que lo diga, «una» o «dos» son cuántas cosas, no cuánto dinero.
    if (!segura && !/\d/.test(cifra)) return [];
    return [{ valor: leida.valor, moneda: dicha, segura, trozo: trozoDe(hallado) }];
  });
}

/** «45.000», «45 mil», «2 millones 300 mil», «cuarenta y cinco mil», «millón y medio». */
function cuantoEs(
  cifra: string,
  { sueltos, multiplican, entre, medio }: LenguaDelDinero,
  moneda: Moneda,
): { readonly valor: number; readonly conMultiplo: boolean } | null {
  const unidad = 10 ** decimalesDe(moneda);
  let total = 0;
  let grupo: number | null = null;
  let ultimo = 0;
  let conMultiplo = false;
  const palabras = cifra.match(/\d[\d.,]*\d|\d|[a-z]+/g) ?? [];
  for (const [i, palabra] of palabras.entries()) {
    if (entre.includes(palabra)) continue;
    const multiplo = Object.hasOwn(multiplican, palabra) ? multiplican[palabra] : undefined;
    if (multiplo !== undefined) {
      conMultiplo = true;
      if (multiplo === 100) {
        grupo = (grupo ?? 1) * 100;
        continue;
      }
      total += (grupo ?? 1) * multiplo;
      grupo = null;
      ultimo = multiplo;
      continue;
    }
    if (palabra === medio) {
      const despues = palabras[i + 1];
      // «Medio millón», o «millón y medio».
      if (despues !== undefined && Object.hasOwn(multiplican, despues)) grupo = 0.5;
      else total += ultimo / 2;
      continue;
    }
    const enLetra = Object.hasOwn(sueltos, palabra) ? sueltos[palabra] : undefined;
    if (enLetra !== undefined) {
      grupo = (grupo ?? 0) + enLetra;
      continue;
    }
    const seguido = palabras[i + 1];
    if (seguido !== undefined && Object.hasOwn(multiplican, seguido)) {
      // «1,5 millones»: delante de «millones», una coma es una coma.
      const suelta = /^\d+[.,]\d{1,2}$/.test(palabra)
        ? Number(palabra.replace(',', '.'))
        : Number(palabra.replace(/[.,]/g, ''));
      grupo = (grupo ?? 0) + suelta;
      continue;
    }
    const exacta = leerCifraSuelta(palabra, moneda);
    if (exacta === null) return null;
    grupo = (grupo ?? 0) + exacta / unidad;
  }
  // «Dos millones trescientos» son dos millones trescientos mil.
  if (grupo !== null) total += ultimo === 1e6 && grupo < 1000 ? grupo * 1000 : grupo;
  const valor = Math.round(total * unidad);
  return valor > 0 && valor <= VALOR_MAXIMO ? { valor, conMultiplo } : null;
}

const laMejor = (cantidades: readonly Cantidad[]): Cantidad | null =>
  [...cantidades].sort(
    (una, otra) => Number(otra.segura) - Number(una.segura) || otra.valor - una.valor,
  )[0] ?? null;

// ── Con qué, y para qué ──────────────────────────────────────────────────

interface ConNombre {
  readonly id: string;
  readonly nombre: string;
}

/** Los que se nombran, en el orden en que se dicen. Entre dos iguales, el nombre más largo. */
function nombrados<T extends ConNombre>(
  plana: string,
  unos: readonly T[],
): readonly { readonly cual: T; readonly trozo: Trozo }[] {
  const hallados = [...unos]
    .sort((uno, otro) => otro.nombre.length - uno.nombre.length)
    .flatMap((cual) => {
      const nombre = aplanar(cual.nombre).trim();
      if (nombre.length < 2) return [];
      const hallado = new RegExp(`(?<![a-z0-9])${literal(nombre)}(?![a-z0-9])`).exec(plana);
      return hallado === null ? [] : [{ cual, trozo: trozoDe(hallado) }];
    });
  const sinPisarse: (typeof hallados)[number][] = [];
  for (const uno of hallados) {
    const pisa = sinPisarse.some(
      ({ trozo }) => uno.trozo.desde < trozo.hasta && trozo.desde < uno.trozo.hasta,
    );
    if (!pisa) sinPisarse.push(uno);
  }
  return sinPisarse.sort((uno, otro) => uno.trozo.desde - otro.trozo.desde);
}

/** La de una palabra conocida; si hay varias, la que se dijo primero. */
function categoriaPorPalabras(
  plana: string,
  { categorias }: LenguaDelDinero,
  de: 'gasto' | 'ingreso',
): CategoriaDeSerie | null {
  const cuales: readonly CategoriaDeSerie[] =
    de === 'gasto' ? CATEGORIAS_DE_GASTO : CATEGORIAS_DE_INGRESO;
  return (
    cuales
      .flatMap((categoria) => {
        const palabras = categorias[categoria];
        const hallado = palabras === undefined ? null : algunaDe(palabras).exec(plana);
        return hallado === null
          ? []
          : [{ categoria, donde: hallado.index, largo: hallado[0].length }];
      })
      .sort((una, otra) => una.donde - otra.donde || otra.largo - una.largo)
      .map(({ categoria }) => categoria)[0] ?? null
  );
}

const mayuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Lo que queda después de quitar lo entendido, sin preposiciones colgando. */
function loQueQueda(escrita: string, plana: string, { verbos, sobra }: LenguaDelDinero): string {
  let resto = plana;
  for (const verbo of plana.matchAll(verbos)) resto = quitar(resto, trozoDe(verbo));
  // Se busca en la plana y se corta la escrita: las tildes son de quien escribe.
  const trozos = [...resto.matchAll(/\S(?:[^\S\n]?\S+)*/g)].map((hallado) => {
    const { desde } = trozoDe(hallado);
    let [texto] = hallado;
    let inicio = desde;
    for (let antes = ''; antes !== texto;) {
      antes = texto;
      const delante = /^[,.;:\s]+/.exec(texto)?.[0] ?? '';
      inicio += delante.length;
      texto = texto.slice(delante.length);
      const colgando = sobra.exec(texto);
      if (colgando?.index === 0) {
        inicio += colgando[0].length;
        texto = texto.slice(colgando[0].length);
      } else if (colgando !== null) {
        texto = texto.slice(0, colgando.index);
      }
      texto = texto.replace(/[,.;:\s]+$/, '');
    }
    return escrita.slice(inicio, inicio + texto.length);
  });
  return mayuscula(
    trozos
      // «…en Bancolombia»: reconocida la cuenta, el «en» se queda solo.
      .filter((uno) => uno.length > 1 && ` ${aplanar(uno)}`.replace(sobra, '') !== '')
      .join(' ')
      .trim(),
  );
}

/** En qué lo puso la última vez que escribió lo mismo. */
const comoLaOtraVez = (
  descripcion: string,
  { movimientos }: DondeSeEscribe['finanzas'],
  tipo: 'gasto' | 'ingreso',
): string | null => {
  const dicha = aplanar(descripcion);
  if (dicha === '') return null;
  return (
    movimientos.find((uno) => uno.tipo === tipo && aplanar(uno.descripcion) === dicha)?.categoria ??
    null
  );
};

export function entenderGasto(
  frase: string,
  { idioma, hoy, finanzas }: DondeSeEscribe,
): GastoEntendido {
  const escrita = frase.normalize('NFC').replace(/\s+/g, ' ').trim();
  const lengua = LENGUAS[idioma.slice(0, 2)] ?? ES;
  const plana = aplanar(escrita);
  let resto = plana;

  const cuando = cuandoFue(resto, lengua, hoy);
  if (cuando !== null) resto = quitar(resto, cuando.trozo);

  const abiertas = finanzas.cuentas.filter(({ cerrada }) => !cerrada);
  const cuentas = nombrados(resto, abiertas);
  for (const { trozo } of cuentas) resto = quitar(resto, trozo);
  const deudas = nombrados(
    resto,
    finanzas.deudas.map((una) => ({ ...una, nombre: una.acreedor })),
  );
  const [deuda] = deudas;
  const [ahorro] = nombrados(
    resto,
    finanzas.ahorros.filter(({ cerrado }) => !cerrado),
  );

  const cantidad = laMejor(cantidadesEn(resto, lengua, finanzas.ajustes.moneda));
  if (cantidad !== null) resto = quitar(resto, cantidad.trozo);

  const dado = lengua.dar.find(({ casa }) => casa.test(plana)) ?? null;
  const enEfectivo = lengua.efectivo.exec(resto);
  const deLoSuyo = cuentas.length + (enEfectivo === null ? 0 : 1);
  const porVerbo = lengua.pasa.test(plana)
    ? deLoSuyo >= 2
      ? 'traspaso'
      : 'gasto'
    : (lengua.tipos.find(({ casa }) => casa.test(plana))?.tipo ?? null);
  const dicho = queEs({
    porVerbo,
    esDar: dado !== null,
    tieneDeuda: deuda !== undefined,
    tieneAhorro: ahorro !== undefined,
    cuentas: cuentas.length,
  });

  const efectivo = abiertas.find((una) => una.tipo === 'efectivo')?.id ?? null;
  if (enEfectivo !== null) resto = quitar(resto, trozoDe(enEfectivo));
  const { cuenta, cuentaDestino } = deQueCuentas(dicho, cuentas, plana, {
    efectivo: enEfectivo === null ? null : efectivo,
  });

  if (dicho === 'pago' && deuda !== undefined) resto = quitar(resto, deuda.trozo);
  if (dicho === 'aporte' && ahorro !== undefined) resto = quitar(resto, ahorro.trozo);
  const descripcion = loQueQueda(escrita, resto, lengua);

  // «Taxi 12.000», sin verbo: lo que más se apunta es lo que se gasta.
  const supuesto = dicho === null && cantidad !== null ? 'gasto' : dicho;
  const conCategoria = supuesto === 'gasto' || supuesto === 'ingreso' ? supuesto : null;
  const propia = nombrados(
    plana,
    finanzas.ajustes.categorias.filter(({ retirada, de }) => !retirada && de === conCategoria),
  )[0]?.cual.id;
  const categoria =
    conCategoria === null
      ? null
      : conCategoria === 'gasto' && dado !== null
        ? 'generosidad'
        : (propia ??
          comoLaOtraVez(descripcion, finanzas, conCategoria) ??
          categoriaPorPalabras(plana, lengua, conCategoria));

  // Si ni así se sabe en qué, no se dice que lo sea.
  const tipo = dicho ?? (categoria === null ? null : supuesto);

  // Una tarjeta suya que se nombra al comprar: se debe, no sale de ninguna cuenta.
  const conTarjeta = tipo === 'gasto' && deuda?.cual.tipo === 'tarjeta' ? deuda.cual.id : null;
  const paraQue = Object.entries(lengua.ahorros).find(([, palabras]) =>
    algunaDe(palabras).test(plana),
  )?.[0];
  return {
    tipo,
    valor: cantidad?.valor ?? null,
    moneda: cantidad?.moneda ?? null,
    dia: cuando?.dia ?? null,
    categoria,
    dar: categoria === 'generosidad' ? (dado?.dar ?? null) : null,
    cuenta: conTarjeta === null ? cuenta : null,
    cuentaDestino,
    deudaId:
      conTarjeta ??
      (tipo === 'pago' || tipo === 'prestamo'
        ? (deuda?.cual.id ??
          (lengua.tarjeta.test(plana) ? unicaTarjeta(finanzas) : null) ??
          (finanzas.deudas.length === 1 ? (finanzas.deudas[0]?.id ?? null) : null))
        : null),
    ahorroId:
      tipo === 'aporte'
        ? (ahorro?.cual.id ??
          finanzas.ahorros.find(({ para, cerrado }) => !cerrado && para === paraQue)?.id ??
          null)
        : null,
    descripcion,
  };
}

function unicaTarjeta({ deudas }: DondeSeEscribe['finanzas']): string | null {
  const tarjetas = deudas.filter(({ tipo }) => tipo === 'tarjeta');
  return tarjetas.length === 1 ? (tarjetas[0]?.id ?? null) : null;
}

function queEs({
  porVerbo,
  esDar,
  tieneDeuda,
  tieneAhorro,
  cuentas,
}: {
  readonly porVerbo: TipoDeMovimiento | null;
  readonly esDar: boolean;
  readonly tieneDeuda: boolean;
  readonly tieneAhorro: boolean;
  readonly cuentas: number;
}): TipoDeMovimiento | null {
  // Dar es un gasto, se diga como se diga; menos lo que se recibe de otro.
  if (esDar && porVerbo !== 'ingreso' && porVerbo !== 'aporte') return 'gasto';
  if (porVerbo === 'aporte' && !tieneAhorro && cuentas >= 2) return 'traspaso';
  return porVerbo ?? (tieneDeuda ? 'pago' : null);
}

/** De qué cuenta sale y a cuál llega. «De X a Y», «a Y desde X»: manda la palabra de delante. */
function deQueCuentas(
  tipo: TipoDeMovimiento | null,
  cuentas: readonly { readonly cual: ConNombre; readonly trozo: Trozo }[],
  plana: string,
  { efectivo }: { readonly efectivo: string | null },
): Pick<GastoEntendido, 'cuenta' | 'cuentaDestino'> {
  const [una, otra] = cuentas;
  if (tipo !== 'traspaso') {
    return { cuenta: una?.cual.id ?? efectivo, cuentaDestino: null };
  }
  const vaA = ({ trozo }: { readonly trozo: Trozo }): boolean =>
    /\b(?:a|al|para|hacia|to|into)(?: (?:mi|la|el|my|the))? $/.test(plana.slice(0, trozo.desde));
  if (una === undefined) return { cuenta: null, cuentaDestino: efectivo };
  if (otra === undefined) {
    return vaA(una)
      ? { cuenta: efectivo, cuentaDestino: una.cual.id }
      : { cuenta: una.cual.id, cuentaDestino: efectivo };
  }
  return vaA(una) && !vaA(otra)
    ? { cuenta: otra.cual.id, cuentaDestino: una.cual.id }
    : { cuenta: una.cual.id, cuentaDestino: otra.cual.id };
}
