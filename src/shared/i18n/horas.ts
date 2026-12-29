// Las horas como las lee cada persona: «6:30 a. m.» o «18:30», según tenga puesto el teléfono.
//
// En los datos siempre son `HH:MM`, y así se escriben. Esto es solo para enseñarlas.
import { getCalendars } from 'expo-localization';

/** El teléfono puede no saberlo, y entonces no hay quien dude con las de veinticuatro. */
const conDocena = (): boolean => getCalendars()[0]?.uses24hourClock === false;

/** La hora de un instante donde esté el teléfono. */
export function horaDe(instante: string): string {
  const cuando = new Date(instante);
  const con2 = (valor: number): string => String(valor).padStart(2, '0');
  return `${con2(cuando.getHours())}:${con2(cuando.getMinutes())}`;
}

export function horaLegible(hora: string, idioma: string): string {
  if (!/^\d{2}:\d{2}$/.test(hora) || !conDocena()) return hora;
  return new Intl.DateTimeFormat(idioma, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    // La hora ya está decidida; aquí solo se escribe.
    timeZone: 'UTC',
  }).format(new Date(`2026-01-01T${hora}:00.000Z`));
}
