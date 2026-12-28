// Elegir un día en una prueba como lo haría una persona: abrir, buscar el año, el mes y
// tocar el día. Con la aplicación en español.
import { fireEvent, screen } from '@testing-library/react-native';

import { CampoFecha } from '@shared/components/CampoFecha';
import { escrituraDelCalendario, mesDe } from '@shared/i18n/calendario';
import { fechaLegible } from '@shared/i18n/fechas';
import es from '@shared/i18n/locales/es.json';

const literal = (texto: string): string => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pulsar = (name: string | RegExp): void =>
  void fireEvent.press(screen.getByRole('button', { name }));

/** De los últimos veinte años, que son los que salen al pedir otro año. */
export function elegirDia(etiqueta: string, dia: string): void {
  const { ano, mes } = mesDe(dia);
  pulsar(new RegExp(`^${literal(etiqueta)}: `));
  fireEvent.press(screen.getByA11yHint(es.calendario.otroAno));
  pulsar(String(ano));
  pulsar(escrituraDelCalendario('es').nombreDelMes(mes));
  // El suyo dice también el día de la semana: «Sábado, 14 de marzo de 2026».
  pulsar(new RegExp(`, ${literal(fechaLegible(dia, 'es'))}`));
}

/** El que tiene puesto un campo, o vacío. */
export const diaElegido = (etiqueta: string): string =>
  screen.UNSAFE_getAllByType(CampoFecha).find(({ props }) => props.etiqueta === etiqueta)?.props
    .valor ?? '';
