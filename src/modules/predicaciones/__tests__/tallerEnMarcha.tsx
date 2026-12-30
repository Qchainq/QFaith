// Una predicación con su bosquejo por partes, y sus pantallas con el almacén, el cifrado y la
// Biblia de verdad debajo. Quien lo use pone delante su servidor de Biblias:
//
//   jest.mock('@shared/services/supabase/rest', () => jest.requireActual(
//     '@modules/biblia/__tests__/servidorDeBiblias'));
import { act, fireEvent, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { conCuenta, cuenta, USUARIO } from '@modules/biblia/__tests__/pestanaBiblia';
import { fuera } from '@modules/biblia/__tests__/servidorDeBiblias';
import { crearRepositorioBorradores } from '@modules/borradores/repositories/repositorioBorradores';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import { registrarActividad } from '@shared/services/seguridad/actividad';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar } from '@shared/testing/renderizar';

import { usePredicaciones } from '../hooks/usePredicaciones';
import type { ContenidoPredicacion, Predicacion } from '../models/predicacion';
import { crearRepositorioPredicaciones } from '../repositories/repositorioPredicaciones';
import { bloque, predicacion } from './predicacionDePrueba';

/** Domingo, a las once de la mañana en Bogotá. */
export const LAS_ONCE = '2027-01-10T16:00:00.000Z';

const claveHash = () => clavesDerivadas().claveHash;
export const elRepositorio = () =>
  crearRepositorioPredicaciones({
    motor: cuenta.sincronizacion.motor,
    almacen: cuenta.sincronizacion.almacen,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('agenda'),
    claveHash,
  });
export const losBorradores = () =>
  crearRepositorioBorradores({
    almacen: cuenta.sincronizacion.almacen,
    usuarioId: USUARIO,
    claveDeDominio,
    claveHash,
  });

export const juan3 = { libro: 'JHN', capitulo: 3, versiculoInicio: 2, versiculoFin: 4 } as const;
export const PARTES = [
  bloque('uno', {
    clase: 'introduccion',
    titulo: 'Una voz',
    texto: 'Cuántas voces has oído hoy.',
    minutos: 4,
  }),
  bloque('dos', {
    titulo: 'Las llama',
    texto: 'No llama al rebaño.',
    minutos: 8,
    pasajes: [juan3],
  }),
  bloque('tres', { clase: 'conclusion', titulo: '', texto: 'Vuelve a la pregunta.', minutos: 3 }),
];

/** La deja guardada, y devuelve cuál es. */
export async function yaPreparada(cambio: Partial<ContenidoPredicacion> = {}): Promise<string> {
  fuera.libros = fuera.libros.map((libro) => ({ ...libro, capitulos: 10 }));
  const {
    id: _,
    creadoEn: __,
    actualizadoEn: ___,
    ...contenido
  } = predicacion({ bloques: PARTES, pasajes: [juan3], minutos: 15, pasos: [], ...cambio });
  return (await elRepositorio().guardar({ contenido })).id;
}
export const comoQuedo = async (id: string): Promise<Predicacion> =>
  (await elRepositorio().obtener(id))!;

/** Su pantalla, con ella tal como esté guardada en cada momento. */
export function montarCon(id: string, pantalla: (una: Predicacion) => ReactElement) {
  function Abierta() {
    const una = usePredicaciones().data?.todos.find((otra) => otra.id === id);
    return una === undefined ? null : pantalla(una);
  }
  return renderizar(conCuenta(<Abierta />));
}

/** El latido del cronómetro. Lo demás que espera, como `waitFor`, sigue con el reloj de verdad. */
const UN_LATIDO = 1000;
const latidos = new Map<object, () => void>();
/** Que sea otro momento, y que el cronómetro solo ande cuando se le diga. */
export function pararElReloj(instante = LAS_ONCE): void {
  fingirHoy(instante);
  // Acaba de tocarla: si no, llevaría desde siempre sin que nadie la tocara.
  registrarActividad();
  latidos.clear();
  const { setInterval: deVerdad, clearInterval: quitarDeVerdad } = globalThis;
  jest.spyOn(globalThis, 'setInterval').mockImplementation(((
    hacer: () => void,
    cada?: number,
    ...mas: unknown[]
  ) => {
    if (cada !== UN_LATIDO) return deVerdad(hacer, cada, ...mas);
    const suyo = {};
    latidos.set(suyo, hacer);
    return suyo;
  }) as typeof setInterval);
  jest.spyOn(globalThis, 'clearInterval').mockImplementation((cual) => {
    if (typeof cual === 'object' && latidos.delete(cual)) return;
    quitarDeVerdad(cual);
  });
}
export const pasan = (segundos: number): Promise<void> =>
  act(async () => {
    jest.setSystemTime(Date.now() + segundos * 1000);
    latidos.forEach((latir) => latir());
  });

/** Con el tiempo justo para que no se tome por el mismo toque. */
export async function tocarEn(lado: 'izquierda' | 'derecha', texto: string): Promise<void> {
  jest.setSystemTime(Date.now() + 400);
  await tocarSinEsperar(lado, texto);
}
export async function tocarSinEsperar(lado: 'izquierda' | 'derecha', texto: string): Promise<void> {
  const donde = screen.getByText(texto);
  await act(
    async () =>
      void fireEvent.press(donde, { nativeEvent: { pageX: lado === 'derecha' ? 700 : 20 } }),
  );
}
