// Las metas con su almacén y su cifrado: de una pantalla a otra, a medias, y en dos teléfonos.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar } from '@shared/testing/renderizar';

import { claveDeSugerida } from '../models/clave';
import type { ContenidoMeta } from '../models/meta';
import { crearRepositorioMetas, TIPO_META } from '../repositories/repositorioMetas';
import { MetasContenedor, type PropsMetasContenedor } from '../screens/MetasContenedor';
import { apuntar } from '../use-cases/gestionMetas';
import { juntarMetasDeOtroTelefono } from '../use-cases/juntarMetas';
import { contenidoDeMeta, HOY, marcasDe } from './metaDePrueba';

const { borradores, comun, errores, memorial, metas: textos } = es;
const AYER = '2026-08-14';

let telefono: Aparato;
let tableta: Aparato;
const oyentes = new Set<(estado: AppStateStatus) => void>();

beforeEach(async () => {
  fingirHoy(`${HOY}T21:00:00.000Z`);
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
  const estrenar = await prepararCuenta();
  telefono = await estrenar('telefono');
  tableta = await estrenar('tableta');
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const delAparato = (aparato: Aparato) => ({
  ...aparato,
  usuarioId: USUARIO,
  clave: () => claveDeDominio('habito'),
});
const repo = (aparato: Aparato) => crearRepositorioMetas(delAparato(aparato));
const poner = async (cambio: Partial<ContenidoMeta> = {}): Promise<string> =>
  (await repo(telefono).guardar({ contenido: contenidoDeMeta(cambio) })).id;

const alIrA = jest.fn();
/** Lo que llega con la pantalla ya abierta: un aviso, o algo encontrado al buscar. */
let llegar: (porSeguir: PorSeguir) => Promise<void>;
const montar = (props: Partial<PropsMetasContenedor> = {}, aparato = telefono) => {
  alIrA.mockReset();
  let pedir: (porSeguir: PorSeguir) => void = () => undefined;
  llegar = (porSeguir) => act(async () => pedir(porSeguir));
  function ConLoPedido() {
    const [pedido, setPedido] = useState(props.porSeguir);
    pedir = setPedido;
    return <MetasContenedor alIrA={alIrA} {...props} porSeguir={pedido} />;
  }
  return renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="telefono"
      construir={async () => aparato}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(puertoDePrueba().puerto)}>
        <ConLoPedido />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
};
const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = (await screen.findAllByRole('button', { name })).at(-1)!;
  await act(async () => void fireEvent.press(uno));
};
const enElMenu = async (accion: string): Promise<void> => {
  await pulsar(comun.masOpciones);
  await pulsar(accion);
};
const dice = (texto: string | RegExp) => screen.findByText(texto);
const lleno = async (): Promise<never> => {
  throw new Error('SQLITE_FULL: database or disk is full');
};

describe('por dónde se entra', () => {
  it('una sugerencia abre la meta ya puesta: guardar, y al volver está en la lista', async () => {
    montar({ porSeguir: { clave: claveDeSugerida('leer') } });
    await dice('Leer la Biblia 4 días por semana');
    await pulsar(textos.escribir.guardar);
    await screen.findByRole('button', { name: /^Leer la Biblia 4 días por semana/ });
    expect(await repo(telefono).leer()).toMatchObject({ todos: [{ clase: 'leer', cuanto: 4 }] });
  });

  it('una que ya está se abre directamente, y al cerrarla se vuelve a donde se estaba', async () => {
    const alRegresar = jest.fn();
    const id = await poner({ marcas: marcasDe(AYER) });
    montar({ porSeguir: { clave: id, regresar: true }, alRegresar });
    await screen.findByRole('header', { name: 'Caminar, 3 días por semana' });
    await pulsar(comun.volver);
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
  });

  it('con algo escrito, lo que se pide espera a que se cierre', async () => {
    const id = await poner();
    montar({ porSeguir: { clave: claveDeSugerida('leer') } });
    fireEvent.changeText(await screen.findByLabelText(/¿Por qué la quieres\?/), 'Por mi abuela');
    await llegar({ clave: id });
    expect(screen.getByDisplayValue('Por mi abuela')).toBeTruthy();
    await pulsar(textos.escribir.guardar);
    await screen.findByRole('header', { name: 'Caminar, 3 días por semana' });
  });

  it('la que ya no está lo dice, y se ven las demás', async () => {
    await poner();
    montar({ porSeguir: { clave: 'la-que-se-fue' } });
    await dice(textos.lista.yaNoEsta);
    expect(screen.getByRole('button', { name: /^Caminar/ })).toBeTruthy();
  });

  it('de ir a hacerlo se encarga quien la abrió, con lo suyo', async () => {
    const id = await poner({ clase: 'leer', titulo: '' });
    montar({ porSeguir: { clave: id } });
    await pulsar(textos.una.hacerlo.leer);
    expect(alIrA).toHaveBeenCalledWith('leer', null);
  });
});

describe('lo que se deja a medias', () => {
  /** El sistema la cierra: al dejar de estar delante ya tiene que haber quedado. */
  const matar = async (montada: { unmount: () => void }): Promise<void> => {
    await act(async () => oyentes.forEach((oyente) => oyente('background')));
    await waitFor(async () =>
      expect(await telefono.almacen.listarBorradores()).not.toHaveLength(0),
    );
    montada.unmount();
  };
  const elPorque = () => screen.findByLabelText(/¿Por qué la quieres\?/);

  it('sigue ahí, cifrado, y se dice que falta guardarlo', async () => {
    const montada = montar({ porSeguir: { clave: claveDeSugerida('leer') } });
    fireEvent.changeText(await elPorque(), 'Por mi abuela');
    await matar(montada);
    const [borrador] = await telefono.almacen.listarBorradores();
    expect(JSON.stringify(borrador)).not.toMatch(/abuela/);

    montar({ porSeguir: { clave: claveDeSugerida('leer') } });
    await dice(borradores.recuperado);
    expect((await elPorque()).props.value).toBe('Por mi abuela');
    await pulsar(textos.escribir.guardar);
    await screen.findByRole('button', { name: /^Leer la Biblia/ });
    await waitFor(async () => expect(await telefono.almacen.listarBorradores()).toEqual([]));
  });

  it('empezar otra distinta no lo pisa', async () => {
    const montada = montar({ porSeguir: { clave: claveDeSugerida('leer') } });
    fireEvent.changeText(await elPorque(), 'Por mi abuela');
    await matar(montada);

    montar({ porSeguir: { clave: claveDeSugerida('diario') } });
    await dice('Escribir en el diario 2 días por semana');
    expect(screen.queryByText(borradores.recuperado)).toBeNull();
    expect((await elPorque()).props.value).toBe('');
    expect(await telefono.almacen.listarBorradores()).toHaveLength(1);
  });

  it('tocar una clase para ver cómo es, y cerrar, no pregunta nada', async () => {
    montar({ porSeguir: { clave: CLAVE_NUEVO } });
    await pulsar(new RegExp(`^${textos.clases.diario}`));
    await dice('Escribir en el diario 2 días por semana');
    await pulsar(comun.cerrar);
    await dice(textos.lista.queEs);
    expect(await telefono.almacen.listarBorradores()).toEqual([]);
  });
});

describe('cuando el teléfono no puede guardar', () => {
  it('se dice, no parece hecho, y se puede repetir', async () => {
    const id = await poner();
    montar({ porSeguir: { clave: id } });
    await screen.findByRole('button', { name: textos.lista.hoySi });
    const espia = jest.spyOn(telefono.motor, 'registrarCambioLocal').mockImplementation(lleno);
    await pulsar(textos.lista.hoySi);
    await dice(errores.cambio);
    expect(screen.queryByText('1 de 3 días')).toBeNull();
    espia.mockRestore();
    await pulsar(textos.lista.hoySi);
    await dice('1 de 3 días');
    expect(screen.queryByText(errores.cambio)).toBeNull();
  });

  it('si el recuerdo se guarda y solo falla anotarlo, no se dice que ha fallado', async () => {
    const id = await poner({ cumplida: HOY });
    montar({ porSeguir: { clave: id } });
    await pulsar(textos.una.guardarRecuerdo);
    await screen.findByLabelText(memorial.campoTitulo);
    const { registrarCambioLocal } = telefono.motor;
    jest
      .spyOn(telefono.motor, 'registrarCambioLocal')
      .mockImplementation(async (cambio) =>
        cambio.tipoEntidad === TIPO_META ? lleno() : registrarCambioLocal(cambio),
      );
    await pulsar(memorial.guardar);
    // Lo peor que pasa es que se vuelva a ofrecer.
    await screen.findByRole('button', { name: textos.una.guardarRecuerdo });
    expect(screen.queryByText(errores.guardar)).toBeNull();
    expect(await telefono.almacen.listar('memorials')).toHaveLength(1);
  });
});

describe('con dos teléfonos', () => {
  const ronda = async (aparato: Aparato): Promise<void> => {
    await aparato.motor.sincronizar();
    await juntarMetasDeOtroTelefono(delAparato(aparato));
  };
  const igualar = async (): Promise<void> => {
    for (const aparato of [telefono, tableta, tableta, telefono]) await ronda(aparato);
  };

  it('lo que se apunta en uno sale en el otro, sumado a lo suyo', async () => {
    const id = await poner();
    await igualar();
    await apuntar(repo(tableta), { id, dia: AYER });

    const montada = montar({ porSeguir: { clave: id } });
    await pulsar(textos.lista.hoySi);
    await dice('1 de 3 días');
    await act(igualar);
    expect(await repo(telefono).obtener(id)).toEqual(await repo(tableta).obtener(id));
    await act(async () => montada.unmount());

    montar({ porSeguir: { clave: id } }, tableta);
    await dice('2 de 3 días');
  });

  it('la que se eliminó en el otro ya no está, y se dice', async () => {
    const id = await poner();
    await igualar();
    await repo(tableta).eliminar(id);
    await ronda(tableta);
    await ronda(telefono);
    montar({ porSeguir: { clave: id } });
    await dice(textos.lista.yaNoEsta);
  });
});

it('eliminada, se vuelve a la lista sin ella', async () => {
  const id = await poner();
  montar({ porSeguir: { clave: id } });
  await enElMenu(textos.una.eliminar);
  await dice(textos.una.eliminarPregunta);
  await pulsar(textos.una.eliminar);
  await dice(textos.lista.queEs);
  // Y no se dice que «ya no está»: la acaba de quitar quien la mira.
  expect(screen.queryByText(textos.lista.yaNoEsta)).toBeNull();
  expect((await telefono.almacen.obtener(TIPO_META, id))?.eliminadoEn).not.toBeNull();
});
