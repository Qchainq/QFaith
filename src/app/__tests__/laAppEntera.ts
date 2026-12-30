// Moverse por la aplicación entera como lo hace una persona: por la barra, el «+», los
// accesos de Inicio y su retrato.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';

type Papel = 'button' | 'tab' | 'checkbox' | 'radio' | 'switch' | 'header';

/** Lo último con ese nombre: lo que queda debajo sigue montado. */
export async function pulsar(name: string | RegExp, papel: Papel = 'button'): Promise<void> {
  const uno = (await screen.findAllByRole(papel, { name })).at(-1)!;
  await act(async () => void fireEvent.press(uno));
}
export async function escribir(etiqueta: string | RegExp, texto: string): Promise<void> {
  const campo = (await screen.findAllByLabelText(etiqueta)).at(-1)!;
  await act(async () => void fireEvent.changeText(campo, texto));
}

export const irA = (cual: keyof typeof es.navegacion) => pulsar(es.navegacion[cual], 'tab');
/** Mira cuál está delante: las demás pestañas siguen montadas. */
export const estaEn = (cual: keyof typeof es.navegacion) =>
  waitFor(() =>
    expect(
      screen.getByRole('tab', { name: es.navegacion[cual] }).props.accessibilityState.selected,
    ).toBe(true),
  );

/** Con el «+», desde donde se esté. */
export async function crear(que: Exclude<keyof typeof es.crear, 'abrir'>): Promise<void> {
  await pulsar(es.crear.abrir);
  await pulsar(es.crear[que].titulo);
}

/** Uno de los redondos de Inicio. */
export const abrir = (modulo: keyof typeof es.inicio.accesos) => pulsar(es[modulo].titulo);
export const abrirPerfil = () => pulsar(es.inicio.abrirPerfil);
export const enInicio = () => screen.findByRole('button', { name: es.inicio.abrirPerfil });

export async function cerrarSesion(): Promise<void> {
  await abrirPerfil();
  await pulsar(es.perfil.cuenta.titulo);
  await pulsar(es.perfil.cerrarSesion);
  // Lo pregunta antes, y contesta otro botón con el mismo nombre.
  await screen.findByText(es.perfil.cuenta.cerrarPregunta);
  await pulsar(es.perfil.cerrarSesion);
}

/** El botón dice con qué se identifica cada cual. */
export const desbloquear = () => pulsar(/^Abrir/);
