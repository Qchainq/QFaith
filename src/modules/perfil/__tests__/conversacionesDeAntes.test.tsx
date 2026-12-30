// Lo hablado con el Acompañante cuando ya no se ofrece. Es de quien lo escribió: tiene que
// poder encontrarlo, leerlo y borrarlo. Con el almacén, el motor y el cifrado reales.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { Mensaje } from '@modules/ia/models/conversacion';
import { crearRepositorioIa } from '@modules/ia/repositories/repositorioIa';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import es from '@shared/i18n/locales/es.json';
import * as edge from '@shared/services/ia/proveedorEdge';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { interactivosDe } from '@shared/testing/accesibilidad';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { ConversacionesDeAntes } from '../screens/ConversacionesDeAntes';
import { CopiaYDatosContenedor } from '../screens/CopiaYDatosContenedor';
import { AJUSTES_POR_DEFECTO } from '../use-cases/gestionPerfil';

const USUARIO = 'usuario-1';
const { ia } = es;
const PREGUNTA = 'Hablemos del descanso.';
const RESPUESTA = 'El Salmo 23 habla de eso.';
const UNA = es.exportacion.grupos.ia.cuantos_one.replace('{{count}}', '1');
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
});
afterEach(() => jest.restoreAllMocks());

const acompanante = (encendido: boolean) =>
  jest.replaceProperty(configuracion, 'acompanante', encendido);

type Anotado = Pick<Mensaje, 'rol' | 'texto'> &
  Partial<Pick<Mensaje, 'categoriaSeguridad' | 'cortada'>>;

async function haberHablado(
  dichos: readonly Anotado[] = [
    { rol: 'usuario', texto: PREGUNTA },
    { rol: 'asistente', texto: RESPUESTA },
  ],
): Promise<void> {
  const repositorio = crearRepositorioIa({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    claveIa: () => claveDeDominio('ia'),
    claveHash: () => clavesDerivadas().claveHash,
  });
  const { id } = await repositorio.crearConversacion({ titulo: PREGUNTA });
  for (const dicho of dichos) await repositorio.anotarMensaje({ conversacionId: id, ...dicho });
}

const conSincronizacion = (nodo: ReactNode) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      {nodo}
    </ProveedorSincronizacion>,
  );
const pulsar = async (name: string): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};

describe('en Copia y datos', () => {
  const alAbrir = jest.fn();
  const montar = () =>
    conSincronizacion(
      <CopiaYDatosContenedor
        ajustes={AJUSTES_POR_DEFECTO}
        alAbrirConversaciones={alAbrir}
        alExportar={jest.fn()}
        alCambiar={jest.fn()}
        alVolver={jest.fn()}
      />,
    );
  const seSabe = async (): Promise<void> => {
    const listar = jest.spyOn(sincronizacion.almacen, 'listar');
    montar();
    await waitFor(() => expect(listar).toHaveBeenCalledWith('ai_messages'));
    await act(async () => undefined);
  };

  it('apagado y con alguna, se dice cuántas y se llega a ellas', async () => {
    acompanante(false);
    await haberHablado();
    montar();

    expect(await screen.findByText(UNA)).toBeTruthy();
    await pulsar(ia.titulo);
    expect(alAbrir).toHaveBeenCalledTimes(1);
  });

  it('apagado y sin ninguna, no se nombra', async () => {
    acompanante(false);
    await seSabe();
    expect(screen.getByText(es.exportacion.titulo)).toBeTruthy();
    expect(screen.queryByText(ia.titulo)).toBeNull();
  });

  it('encendido, a ellas se llega desde Inicio', async () => {
    acompanante(true);
    await haberHablado();
    await seSabe();
    expect(screen.queryByText(ia.titulo)).toBeNull();
  });
});

it('se leen, se borran, y al no quedar ninguna se vuelve', async () => {
  acompanante(false);
  await haberHablado();
  const alVolver = jest.fn();
  conSincronizacion(<ConversacionesDeAntes alVolver={alVolver} />);

  await pulsar(PREGUNTA);
  expect(await screen.findByText(RESPUESTA)).toBeTruthy();
  expect(alVolver).not.toHaveBeenCalled();

  await pulsar(es.comun.masOpciones);
  await pulsar(ia.borrarMemoria);
  await pulsar(ia.borrarTodo);
  await waitFor(() => expect(alVolver).toHaveBeenCalled());
  expect(await sincronizacion.almacen.listar('ai_conversations')).toHaveLength(0);
});

describe('solo para leer', () => {
  const nombres = () => interactivosDe(screen.UNSAFE_root).map(({ nombre }) => nombre);
  const montar = () => conSincronizacion(<ConversacionesDeAntes alVolver={jest.fn()} />);
  beforeEach(() => void acompanante(false));

  it('no hay con qué escribir ni nada que pida una respuesta', async () => {
    const proveedor = jest.spyOn(edge, 'crearProveedorEdge');
    const red = jest.spyOn(globalThis, 'fetch');
    // A medias y sin contestar: justo cuando, encendido, se ofrece seguir y reintentar.
    await haberHablado([
      { rol: 'usuario', texto: PREGUNTA },
      { rol: 'asistente', texto: RESPUESTA, cortada: true },
      { rol: 'usuario', texto: '¿Y el 91?' },
    ]);
    montar();

    await screen.findByRole('button', { name: PREGUNTA });
    expect(nombres()).toEqual([es.comun.volver, es.comun.masOpciones, PREGUNTA]);
    // Se dice por qué: si no, se buscaría dónde escribir.
    expect(screen.getByText(ia.deAntes.descripcion)).toBeTruthy();

    await pulsar(PREGUNTA);
    expect(await screen.findByText(ia.deAntes.cortada)).toBeTruthy();
    expect(screen.queryByLabelText(ia.campoMensaje)).toBeNull();
    expect(nombres()).toEqual([es.comun.volver, es.comun.masOpciones]);
    await pulsar(es.comun.masOpciones);
    expect(screen.queryByText(ia.nuevaConversacion)).toBeNull();
    expect(screen.getByText(ia.borrarMemoria)).toBeTruthy();

    expect(proveedor).not.toHaveBeenCalled();
    expect(red).not.toHaveBeenCalled();
  });

  it('la ayuda que ya había sigue ahí, con su enlace', async () => {
    await haberHablado([
      { rol: 'usuario', texto: 'ya no quiero seguir viviendo' },
      { rol: 'asistente', texto: ia.crisis, categoriaSeguridad: 'crisis' },
      { rol: 'usuario', texto: '¿Qué dice la Biblia del suicidio?' },
      { rol: 'asistente', texto: RESPUESTA },
    ]);
    montar();
    await pulsar(PREGUNTA);

    expect(await screen.findByText(ia.crisis)).toBeTruthy();
    expect(screen.getByText(ia.avisoCrisis)).toBeTruthy();
    expect(screen.getByText(ia.ayudaAlLado)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: es.ayuda.ahora.escribir })).toHaveLength(2);
  });

  it('de una conversación se vuelve a la lista', async () => {
    await haberHablado();
    const alVolver = jest.fn();
    conSincronizacion(<ConversacionesDeAntes alVolver={alVolver} />);
    await pulsar(PREGUNTA);
    await screen.findByText(RESPUESTA);

    await pulsar(es.comun.volver);
    expect(await screen.findByRole('button', { name: PREGUNTA })).toBeTruthy();
    expect(alVolver).not.toHaveBeenCalled();
    await pulsar(es.comun.volver);
    expect(alVolver).toHaveBeenCalledTimes(1);
  });

  it('si no se pudieron abrir, se dice y se puede volver a probar', async () => {
    await haberHablado();
    const listar = jest
      .spyOn(sincronizacion.almacen, 'listar')
      .mockRejectedValue(new Error('disco'));
    montar();
    expect(await screen.findByText(ia.errores.carga)).toBeTruthy();

    listar.mockRestore();
    await pulsar(es.comun.reintentar);
    expect(await screen.findByRole('button', { name: PREGUNTA })).toBeTruthy();
  });

  it('si no se pudieron borrar, se dice y siguen ahí', async () => {
    await haberHablado();
    montar();
    await screen.findByRole('button', { name: PREGUNTA });
    jest.spyOn(sincronizacion.almacen, 'listar').mockRejectedValue(new Error('disco'));

    await pulsar(es.comun.masOpciones);
    await pulsar(ia.borrarMemoria);
    await pulsar(ia.borrarTodo);
    expect(await screen.findByText(ia.errores.borrado)).toBeTruthy();
  });
});
