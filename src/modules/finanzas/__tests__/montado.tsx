// Las finanzas de verdad, con su almacén y su cifrado, para probar una pantalla como se usa: se
// siembra lo que haga falta, se abre por donde se quiera, y al final se mira lo guardado.
//
//     beforeEach(estrenar);
//     await sembrar(contenido.cuenta({ nombre: 'Banco' }));
//     montar({ clave: claveDeParte('cuentas') });
import { act, fireEvent, screen } from '@testing-library/react-native';

import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { ProveedorVolver } from '@shared/navigation/volver';
import type { PorSeguir } from '@shared/navigation/tipos';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar } from '@shared/testing/renderizar';

import {
  AJUSTES_DE_SERIE,
  type ContenidoAhorro,
  type ContenidoCuenta,
  type ContenidoDeuda,
  type ContenidoFijo,
  type ContenidoFinanzas,
  type ContenidoMovimiento,
  type ContenidoPresupuesto,
  type Finanzas,
} from '../models/finanzas';
import {
  crearRepositorioFinanzas,
  type RepositorioFinanzas,
} from '../repositories/repositorioFinanzas';
import { FinanzasContenedor } from '../screens/FinanzasContenedor';
import { abrirLibro, type Libro } from '../use-cases/libro';
import { repartir } from '../use-cases/repartir';
import * as datos from './datosDePrueba';

/** Sábado. Las 16:00 en Bogotá. */
export const HOY = '2026-08-15';

let aparato: Aparato;
let puerto: ReturnType<typeof puertoDePrueba>;
export let repositorio: RepositorioFinanzas;

export async function estrenar(): Promise<void> {
  fingirHoy(`${HOY}T21:00:00.000Z`);
  aparato = await (await prepararCuenta())('telefono');
  puerto = puertoDePrueba();
  // Lo que se avisa sale de los ajustes de la persona: los formularios con aviso piden sesión.
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'telefono');
  repositorio = crearRepositorioFinanzas({
    ...aparato,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('finanzas'),
  });
  afuera.mockReset();
  alRegresar.mockReset();
  // Los primeros pasos ya están hechos, si no se dice otra cosa.
  await repositorio.cambiarAjustes((los) => ({ ...los, empezo: '2026-01-01' }));
}

const sinLoDeGuardado = <T extends object>(
  uno: T,
): Omit<T, 'id' | 'creadoEn' | 'actualizadoEn'> => {
  const { id, creadoEn, actualizadoEn, ...contenido } = uno as T & Record<string, unknown>;
  void [id, creadoEn, actualizadoEn];
  return contenido as unknown as Omit<T, 'id' | 'creadoEn' | 'actualizadoEn'>;
};

/** Lo que se guarda, con lo que haga falta ya puesto. */
export const contenido = {
  cuenta: (suyo: Partial<ContenidoCuenta> = {}): ContenidoCuenta =>
    sinLoDeGuardado(datos.cuenta('Banco', suyo)),
  movimiento: (
    tipo: ContenidoMovimiento['tipo'],
    valor: number,
    dia: string = HOY,
    suyo: Partial<ContenidoMovimiento> = {},
  ): ContenidoMovimiento => sinLoDeGuardado(datos.movimiento(tipo, valor, dia, suyo)),
  fijo: (suyo: Partial<ContenidoFijo> = {}): ContenidoFijo =>
    sinLoDeGuardado(datos.fijo('Arriendo', suyo)),
  deuda: (suyo: Partial<ContenidoDeuda> = {}): ContenidoDeuda =>
    sinLoDeGuardado(datos.deuda('Banco Central', suyo)),
  ahorro: (suyo: Partial<ContenidoAhorro> = {}): ContenidoAhorro =>
    sinLoDeGuardado(datos.ahorro('Vacaciones', suyo)),
  presupuesto: (mes = '2026-08', suyo: Partial<ContenidoPresupuesto> = {}): ContenidoPresupuesto =>
    sinLoDeGuardado(datos.presupuesto(mes, suyo)),
  ajustes: AJUSTES_DE_SERIE,
};

/** Lo guarda y da su identificador. */
export const sembrar = async (uno: ContenidoFinanzas): Promise<string> =>
  (await repositorio.guardar({ contenido: uno })).id;

/** Lo que ha quedado guardado, ya contado. */
export async function guardadas(): Promise<{ readonly finanzas: Finanzas; readonly libro: Libro }> {
  const finanzas = repartir((await repositorio.leer()).todos);
  return { finanzas, libro: abrirLibro(finanzas) };
}

/** Como si el teléfono se quedara sin sitio: desde ahora, nada de lo que se guarde se guarda. */
export const sinPoderGuardar = (): void =>
  void jest.spyOn(aparato.almacen, 'guardar').mockRejectedValue(new Error('disco lleno'));

export const afuera = jest.fn();
export const alRegresar = jest.fn();

/** Abre el módulo. Sin nada, por la portada. */
export function montar(porSeguir?: PorSeguir) {
  return renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="telefono"
      construir={async () => aparato}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(puerto.puerto)}>
        <ProveedorVolver alVolver={alRegresar}>
          <FinanzasContenedor porSeguir={porSeguir} alRegresar={alRegresar} afuera={afuera} />
        </ProveedorVolver>
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
}

/** El último con ese nombre: el que está más abajo suele ser el que se busca. */
export async function pulsar(name: string | RegExp): Promise<void> {
  const uno = (await screen.findAllByRole('button', { name })).at(-1)!;
  await act(async () => void fireEvent.press(uno));
}

export async function escribirEn(etiqueta: string | RegExp, texto: string): Promise<void> {
  const campo = await screen.findByLabelText(etiqueta);
  await act(async () => void fireEvent.changeText(campo, texto));
}
