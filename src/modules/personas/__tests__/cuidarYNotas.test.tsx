// Tener a alguien más presente, y las notas protegidas: desde la ficha, con el cifrado de verdad.
// De una nota lo que más importa es dónde no se lee lo que dice.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AutenticacionLocal from 'expo-local-authentication';
import { AppState, type AppStateStatus } from 'react-native';

import { prepararIndice } from '@modules/busqueda/use-cases/indice';
import { InicioContenedor } from '@modules/inicio/screens/InicioContenedor';
import { listarPapelera } from '@modules/papelera/use-cases/papelera';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { listarPorDecidir } from '@modules/sincronizacion/use-cases/porDecidir';
import es from '@shared/i18n/locales/es.json';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { ponerEnPrimerPlano } from '@shared/testing/primerPlano';

import {
  boton,
  cabecera,
  prepararPersonas,
  pulsar,
  USUARIO,
  verParte,
  type PersonasDePrueba,
} from './fichaMontada';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  ...jest.requireActual<object>('@modules/perfil/hooks/usePerfil'),
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
}));
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  ...jest.requireActual<object>('@shared/services/auth/servicioAutenticacion'),
  tokenAcceso: async (usuarioId: string) => usuarioId,
}));

const { atencion, notas, grave } = es.acompanamiento;
const { una } = notas;
const { ficha, paraBuscar } = es.personas;
const LO_QUE_CONTO = 'Está durmiendo mal desde lo del trabajo';
const DEL_DIA = /^Nota (de hoy|del \d)/;

let todo: PersonasDePrueba;
let marta: string;
const oyentes = new Set<(estado: AppStateStatus) => void>();
const identificarse = jest.mocked(AutenticacionLocal.authenticateAsync);

beforeEach(async () => {
  todo = await prepararPersonas();
  marta = await todo.ponerPersona('Marta');
  ponerEnPrimerPlano();
  identificarse.mockClear();
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const estado = (cual: AppStateStatus): Promise<void> =>
  act(async () => [...oyentes].forEach((oyente) => oyente(cual)));
const sobreMarta = async (fila: string): Promise<void> => {
  todo.montar();
  // Arriba puede salir también, entre a quienes buscar.
  const enLaLista = await screen.findByLabelText('Marta');
  await act(async () => void fireEvent.press(enLaLista));
  await cabecera('Marta');
  await verParte('Sobre Marta');
  await pulsar(fila);
};
const escribir = async (etiqueta: string | RegExp, texto: string): Promise<void> => {
  const campo = await screen.findByLabelText(etiqueta);
  await act(async () => void fireEvent.changeText(campo, texto));
};
const elegir = (titulo: string, opcion: string): Promise<void> => pulsar(`${titulo}: ${opcion}`);
const elegidas = (titulo: string): readonly string[] =>
  screen
    .getAllByRole('button', { selected: true })
    .map(({ props }) => props.accessibilityLabel as string)
    .filter((nombre) => nombre.startsWith(titulo));
const seVeBien = (): void => {
  const vistos = interactivosDe(screen.UNSAFE_root);
  expect(sinNombre(vistos)).toEqual([]);
  expect(sinRol(vistos)).toEqual([]);
  expect(demasiadoPequenos(vistos)).toEqual([]);
};
// Dentro de `act`: mientras se lee, la pantalla sigue a lo suyo.
const laAtencion = () =>
  act(async () => (await todo.registros()).find((registro) => registro.clase === 'atencion'));
const lasNotas = () =>
  act(async () => (await todo.registros()).filter((registro) => registro.clase === 'nota'));

describe('tenerle más presente', () => {
  it('se pone sin explicar nada, y entonces sale entre las primeras', async () => {
    await sobreMarta(ficha.sobre.atencion);
    await cabecera(atencion.titulo);
    expect(await screen.findByText(/^Solo lo ves tú/)).toBeTruthy();
    seVeBien();
    await pulsar(es.comun.guardar);
    await cabecera('Marta');
    // Dos semanas, si no se dice otra cosa.
    expect(await laAtencion()).toMatchObject({
      desde: '2026-12-29',
      hasta: '2027-01-12',
      motivo: '',
    });
    await pulsar(es.comun.volver);
    expect(await cabecera(paraBuscar.titulo)).toBeTruthy();
    expect(screen.getByText(paraBuscar.atencion)).toBeTruthy();
  });

  it('se cambia hasta cuándo y por qué, sin mover desde cuándo', async () => {
    await todo.anotar({
      clase: 'atencion',
      personaId: marta,
      desde: '2026-12-20',
      hasta: '2027-01-03',
      motivo: 'Cambió de trabajo',
    });
    await sobreMarta(ficha.sobre.atencion);
    // La fecha que ya tenía sigue ahí, aunque no sea ninguna de las de ahora.
    expect((await screen.findByLabelText(atencion.motivo)).props.value).toBe('Cambió de trabajo');
    expect(elegidas(atencion.cuanto.titulo)).toEqual([
      `${atencion.cuanto.titulo}: Hasta el 3 de enero`,
    ]);
    await elegir(atencion.cuanto.titulo, atencion.cuanto.sinFecha);
    expect(screen.getByText(atencion.cuanto.seQueda)).toBeTruthy();
    await escribir(atencion.motivo, 'Empieza otro trabajo');
    await pulsar(es.comun.guardar);
    await cabecera('Marta');
    expect(await laAtencion()).toMatchObject({
      desde: '2026-12-20',
      hasta: null,
      motivo: 'Empieza otro trabajo',
    });
  });

  it('se quita, y de lo que se escribió no queda nada', async () => {
    await todo.anotar({
      clase: 'atencion',
      personaId: marta,
      desde: '2026-12-20',
      hasta: null,
      motivo: 'Cambió de trabajo',
    });
    await sobreMarta(ficha.sobre.atencion);
    await pulsar(atencion.quitar);
    await cabecera('Marta');
    expect(await laAtencion()).toMatchObject({ desde: null, hasta: null, motivo: '' });
  });

  it('la de otra temporada no vuelve: se empieza de nuevas', async () => {
    await todo.anotar({
      clase: 'atencion',
      personaId: marta,
      desde: '2026-06-01',
      hasta: '2026-06-15',
      motivo: 'Lo de junio',
    });
    await sobreMarta(ficha.sobre.atencion);
    expect((await screen.findByLabelText(atencion.motivo)).props.value).toBe('');
    expect(boton(atencion.quitar)).toBeNull();
  });

  it('si lo escrito puede ser grave ofrece la guía, y se puede guardar igual', async () => {
    await sobreMarta(ficha.sobre.atencion);
    await cabecera(atencion.titulo);
    expect(screen.queryByText(grave.texto)).toBeNull();
    await escribir(atencion.motivo, 'Su esposo le pega');
    expect(await screen.findByText(grave.texto)).toBeTruthy();
    await pulsar(grave.guia);
    await cabecera(es.acompanamiento.guia.titulo);
    await pulsar(es.comun.cerrar);
    // Lo escrito sigue debajo.
    expect((await screen.findByLabelText(atencion.motivo)).props.value).toBe('Su esposo le pega');
    await pulsar(es.comun.guardar);
    await waitFor(async () => expect(await laAtencion()).toMatchObject({ hasta: '2027-01-12' }));
  });
});

const guardarUna = async (texto = LO_QUE_CONTO): Promise<void> => {
  await pulsar(notas.nueva);
  await escribir(una.texto, texto);
  await pulsar(es.comun.guardar);
  await screen.findByRole('button', { name: DEL_DIA });
};

describe('las notas protegidas', () => {
  it('no se abren sin identificarse, ni para ver que las hay', async () => {
    identificarse.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    await sobreMarta(ficha.sobre.notas);
    await cabecera(es.arca.titulo);
    expect(boton(notas.nueva)).toBeNull();
    await pulsar(es.arca.identificarme);
    expect(await screen.findByText(notas.vacio.titulo)).toBeTruthy();
    seVeBien();
  });

  it('se escribe con la fecha de repasarla puesta, y en la lista solo se ve el día', async () => {
    await sobreMarta(ficha.sobre.notas);
    await pulsar(notas.nueva);
    expect(await screen.findByText(una.consejo)).toBeTruthy();
    expect(screen.getByText(/30 de marzo de 2027/)).toBeTruthy();
    // Nada dicho de antemano: se piensa, o se guarda sin decirlo.
    const sabe = '¿Sabe Marta que lo apuntas?';
    expect(screen.queryAllByRole('button', { selected: true })).toEqual([]);
    await escribir(una.texto, LO_QUE_CONTO);
    await elegir(sabe, una.sabe.todaviaNo);
    expect(screen.getByText(una.sabe.ayuda.todaviaNo)).toBeTruthy();
    seVeBien();
    await pulsar(es.comun.guardar);

    expect(await screen.findByRole('button', { name: DEL_DIA })).toBeTruthy();
    expect(screen.queryByText(new RegExp(LO_QUE_CONTO))).toBeNull();
    seVeBien();
    // De la lista a la nota y de vuelta se sigue dentro.
    expect(identificarse).toHaveBeenCalledTimes(1);
    expect(await lasNotas()).toEqual([
      expect.objectContaining({ personaId: marta, dia: '2026-12-29', repasar: '2027-03-30' }),
    ]);

    await pulsar(DEL_DIA);
    expect((await screen.findByLabelText(una.texto)).props.value).toBe(LO_QUE_CONTO);
    expect(identificarse).toHaveBeenCalledTimes(1);
  });

  it('al salir de ellas y volver a entrar se pide otra vez', async () => {
    await sobreMarta(ficha.sobre.notas);
    await guardarUna();
    await pulsar(es.comun.volver);
    await cabecera('Marta');
    await pulsar(ficha.sobre.notas);
    await screen.findByRole('button', { name: DEL_DIA });
    expect(identificarse).toHaveBeenCalledTimes(2);
  });

  it('al dejar la aplicación se cierran, y lo que se escribía sigue debajo', async () => {
    await sobreMarta(ficha.sobre.notas);
    await pulsar(notas.nueva);
    await escribir(una.texto, LO_QUE_CONTO);

    // Mientras se pide la cara o la huella, el sistema dice `inactive`: eso no las cierra.
    await estado('inactive');
    expect(boton(es.arca.identificarme)).toBeNull();

    await estado('background');
    await estado('active');
    // Se pide con el botón: al volver puede estar pidiéndose ya para entrar en la aplicación.
    expect(await screen.findByText(es.arca.titulo)).toBeTruthy();
    expect(identificarse).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText(una.texto)).toBeNull();

    await pulsar(es.arca.identificarme);
    expect((await screen.findByLabelText(una.texto)).props.value).toBe(LO_QUE_CONTO);
    expect(identificarse).toHaveBeenCalledTimes(2);
  });

  it('lo que quedó a medias no se anuncia fuera, y dentro se sigue', async () => {
    const primera = todo.montar();
    await pulsar('Marta');
    await verParte('Sobre Marta');
    await pulsar(ficha.sobre.notas);
    await pulsar(notas.nueva);
    await escribir(una.texto, LO_QUE_CONTO);
    await estado('background');
    primera.unmount();
    // Queda en el teléfono, cifrado como lo que iba a ser.
    const [pendiente] = await todo.almacen.listarBorradores();
    if (pendiente === undefined) throw new Error('No se guardó');
    const guardado = await todo.almacen.obtenerBorrador(pendiente.tipo, pendiente.clave);
    expect(JSON.stringify(guardado)).not.toContain('durmiendo');

    const inicio = todo.montarOtra(<Inicio />);
    await screen.findByText(es.inicio.accesos.personas);
    // Se da tiempo a que lleguen los borradores.
    await act(async () => void (await todo.almacen.listarBorradores()));
    expect(screen.queryByText(es.borradores.pendiente)).toBeNull();
    inicio.unmount();

    await sobreMarta(ficha.sobre.notas);
    await pulsar(notas.aMedias);
    expect((await screen.findByLabelText(una.texto)).props.value).toBe(LO_QUE_CONTO);
  });

  it('al llegar su día se pregunta, y seguir guardándola la deja para más adelante', async () => {
    await sobreMarta(ficha.sobre.notas);
    await guardarUna();
    screen.unmount();
    jest.setSystemTime(new Date('2027-03-30T14:41:00.000Z'));

    await sobreMarta(ficha.sobre.notas);
    expect(await screen.findByText(notas.tocaRepasar)).toBeTruthy();
    await pulsar(DEL_DIA);
    expect(await screen.findByText(una.repasarAhora)).toBeTruthy();
    await pulsar(una.seguir);
    await screen.findByRole('button', { name: DEL_DIA });
    expect(screen.queryByText(notas.tocaRepasar)).toBeNull();
    const [nota] = await lasNotas();
    expect(nota).toMatchObject({ dia: '2026-12-29', repasar: '2027-06-29' });
    await pulsar(DEL_DIA);
    expect((await screen.findByLabelText(una.texto)).props.value).toBe(LO_QUE_CONTO);
  });

  it('si puede ser grave ofrece la guía sin impedir guardar', async () => {
    await sobreMarta(ficha.sobre.notas);
    await pulsar(notas.nueva);
    await escribir(una.texto, 'Dice que su padrastro abusa de ella');
    expect(await screen.findByText(grave.texto)).toBeTruthy();
    await pulsar(es.comun.guardar);
    expect(await screen.findByRole('button', { name: DEL_DIA })).toBeTruthy();
    // Fuera de la nota no se dice que haya nada así.
    expect(screen.queryByText(grave.texto)).toBeNull();
  });

  it('lo que dice no sale al buscar, ni en la papelera, ni al decidir entre dos versiones', async () => {
    await sobreMarta(ficha.sobre.notas);
    await guardarUna();
    const { almacen, motor } = todo;
    const llave = {
      almacen,
      motor,
      usuarioId: USUARIO,
      claveDeDominio,
      claveHash: () => clavesDerivadas().claveHash,
    };
    const { documentos, ilegibles } = await prepararIndice(llave);
    expect(ilegibles).toBe(0);
    expect(documentos.map(({ destino }) => destino)).toHaveLength(1);
    expect(JSON.stringify(documentos)).not.toMatch(/durmiendo/);

    // Otro teléfono cambió la misma nota: se dice que hay dos, y no qué pone en ellas.
    const [nota] = await lasNotas();
    if (nota === undefined) throw new Error('No se guardó');
    const registro = await almacen.obtener('accompaniment_records', nota.id);
    if (registro === null) throw new Error('No está');
    await almacen.guardar({ ...registro, estado: 'conflicto' });
    await almacen.guardarConflicto({
      id: 'conflicto-1',
      tipoEntidad: 'accompaniment_records',
      entidadId: nota.id,
      versionLocal: registro.version,
      versionRemota: registro.version + 1,
      sobreLocal: registro.sobre,
      sobreRemoto: registro.sobre,
      usuarioId: USUARIO,
      creadoEn: '2026-12-29T14:41:00.000Z',
    });
    const porDecidir = await listarPorDecidir(llave);
    expect(porDecidir).toHaveLength(1);
    expect(JSON.stringify(porDecidir)).not.toMatch(/durmiendo/);
    await almacen.eliminarConflicto('conflicto-1');
    await almacen.guardar(registro);

    await pulsar(DEL_DIA);
    await pulsar(una.eliminar);
    await pulsar(una.eliminarConfirmar);
    expect(await screen.findByText(notas.vacio.titulo)).toBeTruthy();
    const papelera = await listarPapelera(llave, new Date());
    expect(papelera).toHaveLength(1);
    expect(JSON.stringify(papelera)).not.toMatch(/durmiendo/);
  });

  it('sin bloqueo en el teléfono, se dice', async () => {
    jest.mocked(AutenticacionLocal.getEnrolledLevelAsync).mockResolvedValue(0);
    await sobreMarta(ficha.sobre.notas);
    expect(await screen.findByText(notas.sinBloqueo)).toBeTruthy();
    jest.mocked(AutenticacionLocal.getEnrolledLevelAsync).mockResolvedValue(3);
  });
});

const nada = () => undefined;
const sinIglesia = { misIglesias: async () => [], misMembresias: async () => [] } as never;
const Inicio = () => (
  <InicioContenedor
    repositorioIglesia={sinIglesia}
    alAbrir={nada}
    alAbrirPersona={nada}
    alAbrirPerfil={nada}
    alAbrirPulso={nada}
    alBuscar={nada}
    alAbrirPorDecidir={nada}
    alAbrirDelDia={nada}
    alVerAgenda={nada}
    alOrganizar={nada}
    alSeguir={nada}
    alLeer={nada}
    alIrA={nada}
    alAbrirProgreso={nada}
    alAbrirMetas={nada}
    alExplorar={nada}
    alApuntar={nada}
    alCambiarAccesos={nada}
    alPersonalizar={nada}
    alComenzar={nada}
    alReflexionar={nada}
  />
);
