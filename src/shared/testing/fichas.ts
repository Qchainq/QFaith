// Lo que se pone de uno en uno, como lo haría una persona: tocar «+», escribir y seguir.
// Con la aplicación en español.
import { fireEvent, screen } from '@testing-library/react-native';

import { CampoDeNombres } from '@shared/components/CampoDeNombres';
import es from '@shared/i18n/locales/es.json';

/** Donde se escribe. El botón que lo abre se llama igual. */
export const campoAbierto = (etiqueta: string) => {
  const campo = screen
    .getAllByLabelText(etiqueta)
    .find(({ props }) => props.onChangeText !== undefined);
  if (campo === undefined) throw new Error(`«${etiqueta}» no está abierto para escribir`);
  return campo;
};

const abrir = (nombre: string): void =>
  void fireEvent.press(screen.getByRole('button', { name: nombre }));

/** «Ana, Luis», en el campo de personas de una petición o de un recuerdo. */
export function ponerPersonas(nombres: string): void {
  abrir(es.oracion.nombreDePersona);
  fireEvent.changeText(campoAbierto(es.oracion.nombreDePersona), nombres);
  fireEvent(campoAbierto(es.oracion.nombreDePersona), 'blur');
}

export const personasPuestas = (etiqueta: string): string =>
  screen.UNSAFE_getAllByType(CampoDeNombres).find(({ props }) => props.etiqueta === etiqueta)?.props
    .valor ?? '';

/** «campo, familia», en una entrada del diario. */
export function ponerEtiquetas(nombres: string): void {
  abrir(es.diario.nuevaEtiqueta);
  fireEvent.changeText(campoAbierto(es.diario.nuevaEtiqueta), `${nombres},`);
}

const QUITAR_ETIQUETA = es.diario.quitarEtiqueta.replace('{{nombre}}', '');
export const etiquetasPuestas = (): string =>
  screen
    .queryAllByRole('button', { name: new RegExp(`^${QUITAR_ETIQUETA}`) })
    .map(({ props }) => (props.accessibilityLabel as string).slice(QUITAR_ETIQUETA.length))
    .join(', ');
