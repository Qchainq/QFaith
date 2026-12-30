// La pestaña de la Biblia con el almacén, el cifrado y las pantallas de verdad. Quien la
// use pone delante su servidor: `jest.mock('@shared/services/supabase/rest', …)`.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useQueryClient } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';

import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { guardarCopia } from '@shared/database/copiaDeCuenta';
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import type { BorradorNota, EstiloSubrayado, NotaBiblica } from '../models/biblia';
import { crearRepositorioLecturas } from '../repositories/repositorioLecturas';
import { crearRepositorioMarcasBiblicas } from '../repositories/repositorioMarcasBiblicas';
import { crearRepositorioNotasBiblicas } from '../repositories/repositorioNotasBiblicas';
import { BibliaContenedor, type PropsBibliaContenedor } from '../screens/BibliaContenedor';
import { empezarDeNuevo } from './servidorDeBiblias';

export const USUARIO = 'usuario-1';
/** La de la prueba que está corriendo. */
export const cuenta = {} as { sincronizacion: Sincronizacion; servidor: ServidorEnMemoria };

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  empezarDeNuevo();
  cuenta.servidor = crearServidorEnMemoria();
  cuenta.sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: cuenta.servidor,
    dispositivoId: 'dispositivo-1',
  });
  // Lo que se elige al leer, como el tamaño de la letra, va con la cuenta.
  await guardarCopia('ajustes', USUARIO, { fila: {}, cambios: {} });
  useEstadoSesion.getState().abrirSesion({ id: USUARIO, correo: 'a@ejemplo.invalid' }, 'd-1');
});
afterEach(() => {
  act(() => useEstadoSesion.getState().cerrarSesion());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const deps = () => ({
  almacen: cuenta.sincronizacion.almacen,
  motor: cuenta.sincronizacion.motor,
  usuarioId: USUARIO,
  claveNotas: () => claveDeDominio('notaBiblica'),
  claveHash: () => clavesDerivadas().claveHash,
});
export const lasMarcas = () => crearRepositorioMarcasBiblicas(deps());
export const lasNotas = () => crearRepositorioNotasBiblicas(deps());
export const lasLecturas = () => crearRepositorioLecturas(deps());

// Nadie toca dos cosas en el mismo milisegundo, y aquí empatarían.
const unInstante = () => new Promise((listo) => setTimeout(listo, 3));
const EL_CAPITULO = { traduccionId: 't1', libro: 'RUT', capitulo: 3 };
/** Lo deja puesto sin pasar por la pantalla. En Rut 3, si no se dice otra cosa. */
export const unaNota = async (
  texto: string,
  donde: Partial<BorradorNota> = {},
): Promise<NotaBiblica> => {
  await unInstante();
  const { versiculoInicio = null } = donde;
  return lasNotas().guardar({
    ...EL_CAPITULO,
    texto,
    versiculoInicio,
    versiculoFin: versiculoInicio,
    ...donde,
  });
};
export const unFavorito = async (versiculo: number, donde: Partial<typeof EL_CAPITULO> = {}) => {
  await unInstante();
  return lasMarcas().marcar({ ...EL_CAPITULO, versiculo, ...donde });
};
export const leido = async (donde: Partial<typeof EL_CAPITULO> = {}) => {
  await unInstante();
  return lasMarcas().marcar({ ...EL_CAPITULO, versiculo: null, ...donde });
};
export const unSubrayado = async (
  versiculo: number,
  donde: Partial<typeof EL_CAPITULO & { estilo: EstiloSubrayado; versiculoFin: number }> = {},
) => {
  await unInstante();
  return lasMarcas().subrayar({
    ...EL_CAPITULO,
    versiculoInicio: versiculo,
    versiculoFin: versiculo,
    estilo: 'amarillo',
    ...donde,
  });
};

const construir = async (): Promise<Sincronizacion> => cuenta.sincronizacion;
export const alBuscar = jest.fn();
export const conCuenta = (dentro: ReactNode): ReactElement => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    {dentro}
  </ProveedorSincronizacion>
);
export const laPestana = (porSeguir?: PorSeguir, mas: PropsBibliaContenedor = {}) =>
  conCuenta(<BibliaContenedor porSeguir={porSeguir} alBuscar={alBuscar} {...mas} />);
export const montar = (porSeguir?: PorSeguir) => renderizar(laPestana(porSeguir));

/** Con cómo volver a pedirlo todo, que es lo que pasa al desbloquear. */
export function montarConRefresco(): () => Promise<void> {
  let releer = async (): Promise<void> => undefined;
  const ConAcceso = () => {
    const consultas = useQueryClient();
    releer = () => consultas.invalidateQueries();
    return laPestana();
  };
  renderizar(<ConAcceso />);
  return () =>
    act(async () => {
      await releer();
      // Lo que se pinta va un paso por detrás de lo que se pide.
      await new Promise((seguir) => setTimeout(seguir, 50));
    });
}

type Nombre = string | RegExp;
export const boton = (name: Nombre) => screen.queryByRole('button', { name });
export const esperarBoton = (name: Nombre) => screen.findByRole('button', { name });
export const pulsar = async (
  name: Nombre,
  papel: 'button' | 'tab' | 'radio' | 'header' = 'button',
) => {
  const uno = await screen.findByRole(papel, { name });
  await act(async () => void fireEvent.press(uno));
};
type Testamento = 'antiguo' | 'nuevo';
/** De la portada a los libros. */
export const verLibros = (cual: Testamento = 'antiguo') => pulsar(es.biblia[`${cual}Testamento`]);
/** Desde la portada. Por el que se va dice además el capítulo. */
export const abrirLibro = async (nombre: string, cual?: Testamento): Promise<void> => {
  await verLibros(cual);
  await pulsar(new RegExp(`^${nombre}(,|$)`));
};
/** Es la única que lleva el buscador. */
export const enLaPortada = () => esperarBoton(es.biblia.buscar);
export const vasPor = (libro: string, numero: number) =>
  es.biblia.vasPor.replace('{{libro}}', libro).replace('{{numero}}', String(numero));
/** Lo que se lee: «t1 RUT 3», y su versículo. */
export const elTexto = (deCual: string, versiculo = 1) =>
  screen.findByText(`Texto ${deCual} v${versiculo}.`);
export const noSeLee = (deCual: string, versiculo = 1) =>
  screen.queryByText(`Texto ${deCual} v${versiculo}.`) === null;
export const tocar = async (deCual: string, versiculo: number): Promise<void> => {
  const uno = await elTexto(deCual, versiculo);
  await act(async () => void fireEvent.press(uno));
};
export const titulo = (name: string) => screen.findByRole('header', { name });
export const escribir = async (texto: string): Promise<void> => {
  const campo = await screen.findByLabelText(es.biblia.nota.campo);
  await act(async () => void fireEvent.changeText(campo, texto));
};
export const escrito = async (): Promise<string> =>
  (await screen.findByLabelText(es.biblia.nota.campo)).props.value;
/** «Capítulo siguiente: Rut 4». */
export const siguiente = (cual: string) => `${es.biblia.capituloSiguiente}: ${cual}`;
export const anterior = (cual: string) => `${es.biblia.capituloAnterior}: ${cual}`;
export const capitulo = (numero: number) =>
  es.biblia.capitulos.uno.replace('{{numero}}', String(numero));
export const capituloLeido = (numero: number) =>
  es.biblia.capitulos.leido.replace('{{numero}}', String(numero));
