// Fechas como las lee una persona: «27 de diciembre de 2026», no «2026-12-27».
//
// En los datos hay dos cosas distintas que se llaman fecha. Un **día** que la
// persona eligió («2026-12-27»), que es el mismo en cualquier parte del mundo,
// y un **instante** en UTC, cuyo día depende de dónde esté el teléfono. Cortar
// el instante por la «T» daba el día de Londres: a quien escribe de noche en
// América le salía el de mañana.
const con2 = (valor: number): string => String(valor).padStart(2, '0');

/** El día del calendario, en el huso del teléfono si lo que llega es un instante. */
export function diaDe(valor: string): string {
  if (!valor.includes('T')) return valor;
  const instante = new Date(valor);
  if (Number.isNaN(instante.getTime())) return valor;
  return `${instante.getFullYear()}-${con2(instante.getMonth() + 1)}-${con2(instante.getDate())}`;
}

export function fechaLegible(valor: string, idioma: string): string {
  const dia = new Date(`${diaDe(valor)}T00:00:00.000Z`);
  // Lo que no se entiende se enseña tal cual: es mejor que ocultarlo.
  if (Number.isNaN(dia.getTime())) return valor;
  return new Intl.DateTimeFormat(idioma, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    // El día ya está decidido; aquí solo se escribe.
    timeZone: 'UTC',
  }).format(dia);
}

/** «27 de diciembre», y si es de otro año, «27 dic 2025»: para donde no cabe más. */
export function fechaBreve(dia: string, idioma: string, hoy: string): string {
  const deEsteAno = dia.slice(0, 4) === hoy.slice(0, 4);
  return new Intl.DateTimeFormat(idioma, {
    day: 'numeric',
    ...(deEsteAno ? { month: 'long' } : { month: 'short', year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(`${dia}T00:00:00.000Z`));
}

/** «30 nov», donde no cabe más. */
export const diaYMesCorto = (dia: string, idioma: string): string =>
  new Intl.DateTimeFormat(idioma, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${dia}T00:00:00.000Z`),
  );

/** «domingo, 27 de diciembre», para seguir una frase. En inglés va siempre en mayúscula. */
export function diaDeLaSemanaEnFrase(dia: string, idioma: string): string {
  return new Intl.DateTimeFormat(idioma, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${dia}T00:00:00.000Z`));
}

/** «Domingo, 27 de diciembre»: el de hoy, que no necesita decir el año. */
export function diaDeLaSemanaLegible(dia: string, idioma: string): string {
  const escrito = diaDeLaSemanaEnFrase(dia, idioma);
  // En español los días van en minúscula, pero esto encabeza una línea.
  return escrito.charAt(0).toLocaleUpperCase(idioma) + escrito.slice(1);
}

/** «Viernes», al principio de una línea: el día ya se ve al lado. */
export function nombreDelDia(dia: string, idioma: string): string {
  const escrito = new Intl.DateTimeFormat(idioma, { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${dia}T00:00:00.000Z`),
  );
  return escrito.charAt(0).toLocaleUpperCase(idioma) + escrito.slice(1);
}

/** Un instante, en la hora de quien lo lee: «27 de diciembre de 2026, 18:30». */
export function fechaYHoraLegible(instante: string, idioma: string): string {
  const cuando = new Date(instante);
  if (Number.isNaN(cuando.getTime())) return instante;
  return new Intl.DateTimeFormat(idioma, { dateStyle: 'long', timeStyle: 'short' }).format(cuando);
}

/** «dic», debajo del número del día. Si es de otro año, «dic 2025». */
export function mesCorto(dia: string, idioma: string, hoy: string): string {
  return new Intl.DateTimeFormat(idioma, {
    month: 'short',
    ...(dia.slice(0, 4) === hoy.slice(0, 4) ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(`${dia}T00:00:00.000Z`));
}

/** Un día visto desde hoy. `escrito` va dentro de una frase: «Para el {{dia}}». */
export type DiaDesdeHoy =
  | { readonly cual: 'hoy' | 'manana' | 'ayer' }
  | { readonly cual: 'otro'; readonly escrito: string };

/**
 * «Hoy», «mañana», «ayer», y a menos de una semana por su nombre: «sábado». Más lejos, la
 * fecha: «el sábado» ya sería otro.
 */
export function diaDesdeHoy(dia: string, idioma: string, hoy: string): DiaDesdeHoy {
  const lejos = Math.round((Date.parse(dia) - Date.parse(hoy)) / 86_400_000);
  if (lejos === 0) return { cual: 'hoy' };
  if (lejos === 1) return { cual: 'manana' };
  if (lejos === -1) return { cual: 'ayer' };
  return {
    cual: 'otro',
    escrito:
      Math.abs(lejos) < 7
        ? new Intl.DateTimeFormat(idioma, { weekday: 'long', timeZone: 'UTC' }).format(
            new Date(`${dia}T00:00:00.000Z`),
          )
        : fechaBreve(dia, idioma, hoy),
  };
}
