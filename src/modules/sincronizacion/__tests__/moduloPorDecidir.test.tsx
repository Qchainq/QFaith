// Decidir entre dos versiones, por pantalla y con dos dispositivos de verdad.
//
// Lo que importa no es que el botón llame a algo, sino cómo quedan los dos
// dispositivos después: iguales, y sin que haya desaparecido nada que la
// persona no eligiera perder.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AutenticacionLocal from 'expo-local-authentication';
import * as AlmacenSeguro from 'expo-secure-store';
import { Image, StyleSheet, Text } from 'react-native';

import {
  AJUSTES_DE_PARTIDA,
  PERFIL_DE_PARTIDA,
} from '@modules/perfil/repositories/repositorioCuenta';
import { guardarCopia, type CambioSinEnviar } from '@shared/database/copiaDeCuenta';
import type { Metadatos } from '@shared/database/tipos';
import { abrirContenido } from '@shared/services/contenido/abrirContenido';
import { DOMINIO_POR_TIPO, type TipoContenido } from '@shared/services/contenido/catalogo';
import { cifrar } from '@shared/services/crypto/servicioCriptografia';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import es from '@shared/i18n/locales/es.json';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import type { RepositorioPerfil } from '@shared/services/supabase/repositorioPerfil';
import type { PuertoRemoto } from '@shared/services/sync/puertoRemoto';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { ponerEnPrimerPlano } from '@shared/testing/primerPlano';
import { renderizar } from '@shared/testing/renderizar';
import { coloresClaro } from '@shared/theme/tokens';
import { llaveDePrueba } from '@shared/testing/llave';

import { PorDecidirContenedor } from '../screens/PorDecidirContenedor';
import { ProveedorSincronizacion } from '../services/contextoSincronizacion';
import { crearSincronizacionDePrueba } from './sincronizacionDePrueba';

const USUARIO = 'usuario-1';
const ID = '22222222-2222-4222-8222-222222222222';
const PETICION: Metadatos = { status: 'active', category_code: null };

function dispositivo(remoto: PuertoRemoto, nombre: string) {
  const sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto,
    dispositivoId: nombre,
  });
  const { motor, almacen } = sincronizacion;
  return {
    sincronizacion,
    motor,
    escribir: (tipo: TipoContenido, contenido: object, metadatos: Metadatos = {}, id = ID) =>
      motor.registrarCambioLocal({
        id,
        tipoEntidad: tipo,
        metadatos,
        sobre: cifrar({
          contenido: JSON.stringify(contenido),
          clave: claveDeDominio(DOMINIO_POR_TIPO[tipo]),
          claveHash: clavesDerivadas().claveHash,
          vinculo: { usuarioId: USUARIO, tipoEntidad: tipo, entidadId: id },
        }),
      }),
    borrar: (tipo: TipoContenido) => motor.registrarEliminacionLocal(tipo, ID),
    /** Los títulos que se leen, con una marca en los que están en la papelera. */
    titulos: async (tipo: TipoContenido) =>
      (await almacen.listar(tipo, { incluirEliminados: true }))
        .map(({ id, sobre, eliminadoEn }) => {
          const abierto = abrirContenido(
            { usuarioId: USUARIO, claveDeDominio },
            { tipo, id, sobre },
          );
          const titulo = abierto.legible
            ? (abierto.contenido as { titulo: string }).titulo
            : 'ilegible';
          return eliminadoEn === null ? titulo : `${titulo} (papelera)`;
        })
        .sort(),
    metadatos: async (tipo: TipoContenido) => (await almacen.obtener(tipo, ID))?.metadatos,
  };
}

let servidor: ReturnType<typeof crearServidorEnMemoria>;
let movil: ReturnType<typeof dispositivo>;
let tableta: ReturnType<typeof dispositivo>;
const alVolver = jest.fn();

/** El perfil y los ajustes, tal y como están en el servidor. */
let enLaCuenta: Record<string, unknown>;
const repositorioPerfil = {
  leerPerfil: async () => enLaCuenta,
  leerAjustes: async () => enLaCuenta,
  guardarPerfil: async (_: string, cambios: object) => Object.assign(enLaCuenta, cambios),
  guardarAjustes: async (_: string, cambios: object) => Object.assign(enLaCuenta, cambios),
} as unknown as RepositorioPerfil;

beforeEach(async () => {
  alVolver.mockClear();
  useEstadoSincronizacion.getState().reiniciar();
  enLaCuenta = { ...PERFIL_DE_PARTIDA, ...AJUSTES_DE_PARTIDA };
  for (const parte of ['perfil', 'ajustes'] as const) {
    await guardarCopia(parte, USUARIO, { fila: enLaCuenta, cambios: {} });
  }
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({
    usuarioId: USUARIO,
    llave: llaveDePrueba(),
  });
  servidor = crearServidorEnMemoria();
  movil = dispositivo(servidor, 'movil');
  tableta = dispositivo(servidor, 'tableta');
});

const montar = () =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="movil"
      construir={async () => movil.sincronizacion}
    >
      <PorDecidirContenedor alVolver={alVolver} repositorioPerfil={repositorioPerfil} />
    </ProveedorSincronizacion>,
  );

const pulsar = async (nombre: string) =>
  fireEvent.press(await screen.findByRole('button', { name: nombre }));

/** Los dos tienen lo mismo; la tableta cambia y sube primero, el móvil choca. */
async function chocar(enLaTableta: () => Promise<unknown>, enElMovil: () => Promise<unknown>) {
  await tableta.motor.sincronizar();
  await enLaTableta();
  await tableta.motor.sincronizar();
  await enElMovil();
  await movil.motor.sincronizar();
}

async function chocarEnElTexto() {
  await movil.escribir('prayers', { titulo: 'Antes' }, PETICION);
  await movil.motor.sincronizar();
  await chocar(
    () => tableta.escribir('prayers', { titulo: 'De la tableta' }, PETICION),
    () => movil.escribir('prayers', { titulo: 'Del móvil' }, PETICION),
  );
}

async function sincronizarLosDos() {
  await movil.motor.sincronizar();
  await tableta.motor.sincronizar();
}

describe('las dos versiones dicen cosas distintas', () => {
  beforeEach(async () => {
    await chocarEnElTexto();
    montar();
    await pulsar('Ver las dos versiones');
    await screen.findByText('De la tableta');
    expect(screen.getByText('Del móvil')).toBeTruthy();
  });

  it('quedarse con la de este dispositivo la lleva al otro', async () => {
    await pulsar('Quedarme con la de este dispositivo');
    // Nada se ha decidido todavía: la otra se perdería.
    expect(await movil.motor.conflictosPendientes()).toHaveLength(1);
    await pulsar('Sí, quedarme con esta');

    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    await sincronizarLosDos();
    expect(await movil.titulos('prayers')).toEqual(['Del móvil']);
    expect(await tableta.titulos('prayers')).toEqual(['Del móvil']);
  });

  it('quedarse con la del otro la trae aquí', async () => {
    await pulsar('Quedarme con la del otro dispositivo');
    await pulsar('Sí, quedarme con esta');

    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    await sincronizarLosDos();
    expect(await movil.titulos('prayers')).toEqual(['De la tableta']);
    expect(await tableta.titulos('prayers')).toEqual(['De la tableta']);
  });

  it('conservar las dos deja dos, legibles en ambos', async () => {
    await pulsar('Conservar las dos');

    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    await sincronizarLosDos();
    const dos = ['De la tableta', 'Del móvil'];
    expect(await movil.titulos('prayers')).toEqual(dos);
    expect(await tableta.titulos('prayers')).toEqual(dos);
  });

  it('arrepentirse antes de confirmar no decide nada', async () => {
    await pulsar('Quedarme con la del otro dispositivo');
    await pulsar('Cerrar');

    expect(
      screen.getByRole('button', { name: 'Quedarme con la del otro dispositivo' }),
    ).toBeTruthy();
    expect(await movil.motor.conflictosPendientes()).toHaveLength(1);
  });

  it('volver lleva a la lista, y de ahí a donde estaba', async () => {
    await pulsar('Volver');
    expect(await screen.findByText('Cambios por decidir')).toBeTruthy();
    await pulsar('Volver');
    expect(alVolver).toHaveBeenCalledTimes(1);
  });

  it('si mientras elige llega otra versión, la ve antes de decidir nada', async () => {
    await pulsar('Quedarme con la de este dispositivo');
    await tableta.escribir('prayers', { titulo: 'De la tableta, corregido' }, PETICION);
    await tableta.motor.sincronizar();
    await movil.motor.sincronizar();

    expect(await screen.findByText('De la tableta, corregido')).toBeTruthy();
    expect(screen.getByText(es.porDecidir.dosVersiones.haLlegadoOtra)).toBeTruthy();
    // Iba a confirmar que perdía la otra, y la otra ya no es la que había leído.
    expect(screen.queryByRole('button', { name: 'Sí, quedarme con esta' })).toBeNull();

    await pulsar('Conservar las dos');
    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    expect(await movil.titulos('prayers')).toEqual(['De la tableta, corregido', 'Del móvil']);
  });

  it('y si elige antes de que la pantalla se entere, no se decide: se le enseña', async () => {
    await tableta.escribir('prayers', { titulo: 'De la tableta, corregido' }, PETICION);
    await tableta.motor.sincronizar();
    // La pantalla no se refresca sola a tiempo: sigue con la de antes delante.
    const alLlegar = jest.spyOn(movil.sincronizacion.almacen, 'listarConflictos');
    const deAntes = await movil.motor.conflictosPendientes();
    alLlegar.mockResolvedValue(deAntes);
    await movil.motor.sincronizar();
    alLlegar.mockRestore();
    await pulsar('Conservar las dos');

    expect(await screen.findByText(es.porDecidir.dosVersiones.haLlegadoOtra)).toBeTruthy();
    expect(screen.getByText('De la tableta, corregido')).toBeTruthy();
    expect(await movil.titulos('prayers')).toEqual(['Del móvil']);
  });

  it('el aviso se apaga al decidir', async () => {
    useEstadoSincronizacion.getState().anotarPorDecidir(1);
    await pulsar('Conservar las dos');
    await waitFor(() => expect(useEstadoSincronizacion.getState().porDecidir).toBe(0));
  });
});

it('si solo cambian los pasajes enlazados se ven, y se pueden conservar las dos', async () => {
  const con = (libro: string) => ({
    titulo: 'Por el viaje',
    pasajes: [{ libro, capitulo: 3, versiculoInicio: 16, versiculoFin: null }],
  });
  await movil.escribir('prayers', { titulo: 'Por el viaje' }, PETICION);
  await movil.motor.sincronizar();
  await chocar(
    () => tableta.escribir('prayers', con('JHN'), PETICION),
    () => movil.escribir('prayers', con('REV'), PETICION),
  );
  montar();
  await pulsar('Ver las dos versiones');

  expect(await screen.findByText('Pasajes: Juan 3:16')).toBeTruthy();
  expect(screen.getByText('Pasajes: Apocalipsis 3:16')).toBeTruthy();
  // Son algo que la persona puso: elegir una es perder la otra.
  await pulsar('Conservar las dos');
  expect(await screen.findByText('Todo está decidido')).toBeTruthy();
  expect(await movil.titulos('prayers')).toEqual(['Por el viaje', 'Por el viaje']);
});

it('de dos fotos de perfil se ven las dos: con palabras no se sabría cuál elegir', async () => {
  const con = (foto: string) => ({ clase: 'retrato', foto });
  await movil.escribir('agenda_plans', con('QW50ZXM='));
  await movil.motor.sincronizar();
  await chocar(
    () => tableta.escribir('agenda_plans', con('T3RyYQ==')),
    () => movil.escribir('agenda_plans', con('RXN0YQ==')),
  );
  montar();
  await screen.findByRole('header', { name: es.contenido.tipos.agenda_retrato });
  await pulsar('Ver las dos versiones');

  expect(await screen.findAllByRole('image', { name: 'Foto: puesta' })).toHaveLength(2);
  expect(screen.UNSAFE_getAllByType(Image).map(({ props }) => props.source)).toEqual([
    { uri: 'data:image/jpeg;base64,RXN0YQ==' },
    { uri: 'data:image/jpeg;base64,T3RyYQ==' },
  ]);
  // Solo hay una, y la otra se pierde: se pregunta antes.
  expect(screen.queryByText('Conservar las dos')).toBeNull();
  await pulsar('Quedarme con la del otro dispositivo');
  await pulsar('Sí, quedarme con esta');
  expect(await screen.findByText('Todo está decidido')).toBeTruthy();
});

it('si no se puede guardar la decisión, se dice y siguen las dos', async () => {
  await chocarEnElTexto();
  jest.spyOn(movil.sincronizacion.motor, 'resolverConflicto').mockRejectedValue(new Error('disco'));
  montar();
  await pulsar('Ver las dos versiones');
  await pulsar('Conservar las dos');

  expect(await screen.findByText(/No pudimos guardar tu decisión/)).toBeTruthy();
  expect(screen.queryByText(/disco/)).toBeNull();
  expect(screen.getByText('De la tableta')).toBeTruthy();
  expect(screen.getByText('Del móvil')).toBeTruthy();
});

it('de cada una se dice cuándo se escribió, y se resalta solo lo que cambia', async () => {
  await movil.escribir('prayers', { titulo: 'Por Marta' }, PETICION);
  await movil.motor.sincronizar();
  await chocar(
    () => tableta.escribir('prayers', { titulo: 'Por Marta y Luis' }, PETICION),
    () => movil.escribir('prayers', { titulo: 'Por Marta y Rosa' }, PETICION),
  );
  montar();
  await pulsar('Ver las dos versiones');
  expect(await screen.findByText('Lo resaltado es lo único que cambia.')).toBeTruthy();

  const resaltado = coloresClaro.subrayados.amarillo;
  const conFondo = screen.UNSAFE_root.findAllByType(Text).filter(
    (uno) => StyleSheet.flatten(uno.props.style)?.backgroundColor === resaltado,
  );
  expect(conFondo.map((uno) => uno.props.children)).toEqual(['Rosa', 'Luis']);
  // Las dos acaban de escribirse, y se ve en las dos.
  expect(screen.getAllByText(/^Hoy, /)).toHaveLength(2);
});

describe('solo cambian los datos', () => {
  beforeEach(async () => {
    const con = (category_code: string | null) => ({ ...PETICION, category_code });
    await movil.escribir('prayers', { titulo: 'La misma' }, con(null));
    await movil.motor.sincronizar();
    await chocar(
      () => tableta.escribir('prayers', { titulo: 'La misma' }, con('familia')),
      () => movil.escribir('prayers', { titulo: 'La misma' }, con('salud')),
    );
    montar();
    await pulsar('Ver las dos versiones');
  });

  it('se enseña lo que cambia y nada más', async () => {
    expect(await screen.findByText('Categoría: Salud')).toBeTruthy();
    expect(screen.getByText('Categoría: Familia')).toBeTruthy();
    expect(screen.queryByText(/Estado:/)).toBeNull();
    // Tener dos peticiones idénticas no le sirve a nadie.
    expect(screen.queryByText('Conservar las dos')).toBeNull();
  });

  it('no hace falta confirmar: no se pierde nada escrito', async () => {
    await pulsar('Quedarme con la del otro dispositivo');
    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    expect(await movil.metadatos('prayers')).toMatchObject({ category_code: 'familia' });
  });
});

it('de un hábito al que se le han puesto días distintos se ven los días', async () => {
  const conDias = (dias: readonly number[]) => ({
    frequency: 'weekly',
    schedule_config: { dias },
  });
  const habito = { titulo: 'Leer un rato', descripcion: '' };
  await movil.escribir('habits', habito, conDias([1]));
  await movil.motor.sincronizar();
  await chocar(
    () => tableta.escribir('habits', habito, conDias([1, 3])),
    () => movil.escribir('habits', habito, conDias([])),
  );
  montar();
  await pulsar('Ver las dos versiones');

  expect(await screen.findByText('Qué días: Lunes, Miércoles')).toBeTruthy();
  expect(screen.getByText('Qué días: Sin poner')).toBeTruthy();
});

it('de una cita que se ha pasado a dos horas distintas se ven las dos horas', async () => {
  const cita = (hora: string) => ({
    clase: 'cita',
    titulo: 'Reunión',
    fecha: '2026-12-30',
    hora,
    personas: ['Marta'],
    notas: '',
  });
  await movil.escribir('agenda_items', cita('17:00'));
  await movil.motor.sincronizar();
  await chocar(
    () => tableta.escribir('agenda_items', cita('18:00')),
    () => movil.escribir('agenda_items', cita('19:30')),
  );
  montar();
  await pulsar('Ver las dos versiones');

  expect(await screen.findByText(/18:00/)).toBeTruthy();
  expect(screen.getByText(/19:30/)).toBeTruthy();
  // Lo que es igual en las dos no se repite.
  expect(screen.queryByText(/30 de diciembre/)).toBeNull();

  await pulsar('Quedarme con la del otro dispositivo');
  await pulsar('Sí, quedarme con esta');
  await waitFor(async () => {
    const guardada = await movil.sincronizacion.almacen.obtener('agenda_items', ID);
    expect(guardada?.estado).not.toBe('conflicto');
  });
});

it('de alguien a quien se quiere ver cada cierto tiempo, se ve cada cuánto en las dos', async () => {
  const rosa = (cadaCuanto: string | null) => ({ nombre: 'Rosa', cumple: '01-14', cadaCuanto });
  await movil.escribir('people', rosa(null));
  await movil.motor.sincronizar();
  await chocar(
    () => tableta.escribir('people', rosa('mes')),
    () => movil.escribir('people', rosa('semana')),
  );
  montar();
  await pulsar('Ver las dos versiones');

  expect(await screen.findByText('Cada cuánto quiero verle: Cada mes')).toBeTruthy();
  expect(screen.getByText('Cada cuánto quiero verle: Cada semana')).toBeTruthy();
  expect(screen.queryByText(/14 de enero/)).toBeNull();

  await pulsar('Quedarme con la del otro dispositivo');
  await pulsar('Sí, quedarme con esta');
  await waitFor(async () => {
    const { sobre, estado } = (await movil.sincronizacion.almacen.obtener('people', ID))!;
    expect(estado).not.toBe('conflicto');
    expect(
      abrirContenido({ usuarioId: USUARIO, claveDeDominio }, { tipo: 'people', id: ID, sobre }),
    ).toMatchObject({ legible: true, contenido: { cadaCuanto: 'mes' } });
  });
});

describe('una de las dos se borró', () => {
  async function borrarAlliYEscribirAqui() {
    await movil.escribir('memorials', { titulo: 'Antes' });
    await movil.motor.sincronizar();
    await chocar(
      () => tableta.borrar('memorials'),
      () => movil.escribir('memorials', { titulo: 'Con más detalle' }),
    );
    montar();
    await pulsar('Ver las dos versiones');
  }

  it('conservarlo lo devuelve al otro dispositivo', async () => {
    await borrarAlliYEscribirAqui();
    expect(
      await screen.findByText(/Lo borraste en otro dispositivo el \d{1,2} de \p{L}+ de \d{4}/u),
    ).toBeTruthy();
    expect(screen.queryByText('Conservar las dos')).toBeNull();

    await pulsar('Conservarlo');
    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    await sincronizarLosDos();
    expect(await movil.titulos('memorials')).toEqual(['Con más detalle']);
    expect(await tableta.titulos('memorials')).toEqual(['Con más detalle']);
  });

  it('dejarlo en la papelera guarda ahí lo último que se escribió', async () => {
    await borrarAlliYEscribirAqui();
    await pulsar('Dejarlo en la papelera');
    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    await sincronizarLosDos();
    expect(await movil.titulos('memorials')).toEqual(['Con más detalle (papelera)']);
    expect(await tableta.titulos('memorials')).toEqual(['Con más detalle (papelera)']);
  });

  it('si se borró aquí, conservarlo trae la del otro', async () => {
    await movil.escribir('memorials', { titulo: 'Antes' });
    await movil.motor.sincronizar();
    await chocar(
      () => tableta.escribir('memorials', { titulo: 'Con más detalle' }),
      () => movil.borrar('memorials'),
    );
    montar();
    await pulsar('Ver las dos versiones');
    expect(
      await screen.findByText(/Lo borraste en este dispositivo el \d{1,2} de \p{L}+ de \d{4}/u),
    ).toBeTruthy();
    expect(screen.queryByText('Conservar las dos')).toBeNull();

    await pulsar('Conservarlo');
    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    await sincronizarLosDos();
    expect(await movil.titulos('memorials')).toEqual(['Con más detalle']);
    expect(await tableta.titulos('memorials')).toEqual(['Con más detalle']);
  });
});

describe('lo que el servidor no quiere', () => {
  let rechaza: boolean;

  beforeEach(async () => {
    rechaza = true;
    movil = dispositivo(
      {
        ...servidor,
        enviar: async (cambios) =>
          rechaza
            ? cambios.map(({ id }) => ({
                estado: 'rechazado' as const,
                id,
                motivo: '23505',
                reintentable: false,
              }))
            : servidor.enviar(cambios),
      },
      'movil',
    );
    await movil.escribir('prayers', { titulo: 'No llegó' }, PETICION);
    await movil.motor.sincronizar();
    montar();
    await screen.findByText('No llegó');
    expect(screen.queryByText(/23505/)).toBeNull();
  });

  it('intentarlo de nuevo lo sube', async () => {
    rechaza = false;
    await pulsar('Intentarlo de nuevo');
    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    await sincronizarLosDos();
    expect(await tableta.titulos('prayers')).toEqual(['No llegó']);
  });

  it('moverlo a la papelera no lo destruye', async () => {
    await pulsar('Moverlo a la papelera');
    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    expect(await movil.titulos('prayers')).toEqual(['No llegó (papelera)']);
  });
});

it('de un día de un hábito se dice de cuál es y qué día', async () => {
  const HABITO = '33333333-3333-4333-8333-333333333333';
  const dia = { habit_id: HABITO, completion_date: '2026-08-01', completed: true };
  await movil.escribir('habits', { titulo: 'Leer un salmo' }, {}, HABITO);
  await movil.escribir('habit_logs', { nota: '' }, dia);
  await movil.motor.sincronizar();
  await chocar(
    () => tableta.escribir('habit_logs', { nota: 'Por la tarde' }, dia),
    () => movil.escribir('habit_logs', { nota: 'Por la mañana' }, dia),
  );
  montar();

  expect(
    await screen.findByText('Día de un hábito · Día: 1 de agosto de 2026 · De «Leer un salmo»'),
  ).toBeTruthy();
  await pulsar('Ver las dos versiones');
  expect(await screen.findAllByText('Día: 1 de agosto de 2026')).toHaveLength(2);
  // Dos veces el mismo día no puede existir.
  expect(screen.queryByText('Conservar las dos')).toBeNull();
});

it('en la lista no se lee nada de lo que está en el Arca', async () => {
  const arca = { entry_type: 'general', is_ark_protected: true };
  await movil.escribir('journal_entries', { titulo: 'Antes' }, arca);
  await movil.motor.sincronizar();
  await chocar(
    () => tableta.escribir('journal_entries', { titulo: 'Reservado A' }, arca),
    () => movil.escribir('journal_entries', { titulo: 'Reservado B' }, arca),
  );
  montar();

  expect(await screen.findByText('Protegida con el Arca')).toBeTruthy();
  expect(screen.queryByText(/Reservado/)).toBeNull();

  // Para comparar las dos hay que leerlas, y eso pide identificarse.
  ponerEnPrimerPlano();
  jest
    .mocked(AutenticacionLocal.authenticateAsync)
    .mockResolvedValueOnce({ success: false, error: 'user_cancel' });
  await pulsar('Ver las dos versiones');
  expect(await screen.findByText(/No hemos podido confirmar que eres tú/)).toBeTruthy();
  expect(screen.queryByText(/Reservado/)).toBeNull();
  await pulsar('Identificarme');
  expect(await screen.findByText(/Reservado A/)).toBeTruthy();
});

it('si no se puede abrir ninguna, no se dice que sean iguales ni se ofrece duplicar', async () => {
  await chocarEnElTexto();
  const { almacen } = movil.sincronizacion;
  const registro = await almacen.obtener('prayers', ID);
  const [conflicto] = await movil.motor.conflictosPendientes();
  if (registro === null || conflicto === undefined) throw new Error('tenía que haber un conflicto');
  const estropeado = { ...registro.sobre, encryptedPayload: 'AAAA' };
  await almacen.guardar({ ...registro, sobre: estropeado });
  await almacen.guardarConflicto({ ...conflicto, sobreRemoto: estropeado });

  montar();
  await pulsar('Ver las dos versiones');

  expect(
    await screen.findByRole('button', { name: 'Quedarme con la de este dispositivo' }),
  ).toBeTruthy();
  expect(screen.queryByText('Conservar las dos')).toBeNull();
  expect(screen.queryByText(/Lo resaltado/)).toBeNull();
  expect(screen.queryByText(/Se leen igual/)).toBeNull();
});

describe('el perfil y los ajustes', () => {
  /** Cambiado aquí a `aqui` y en otro dispositivo a `alli`. */
  async function chocarEn(
    parte: 'perfil' | 'ajustes',
    columna: string,
    aqui: CambioSinEnviar['ahora'],
    alli: CambioSinEnviar['ahora'],
  ): Promise<void> {
    const antes = enLaCuenta[columna] as CambioSinEnviar['antes'];
    const fila = { ...enLaCuenta };
    enLaCuenta[columna] = alli;
    await guardarCopia(parte, USUARIO, { fila, cambios: { [columna]: { antes, ahora: aqui } } });
  }

  /** Primero el de aquí y después el del otro, cada uno con su botón. */
  const seLeen = (aqui: string, alli: string): void => {
    const { cuenta } = es.porDecidir;
    const donde = screen.getAllByText(new RegExp(`^(${cuenta.aqui}|${cuenta.alli})$`));
    expect(donde.map((uno) => uno.props.children)).toEqual([cuenta.aqui, cuenta.alli]);
    const botones = screen.getAllByRole('button', { name: /^Dejar «/ });
    expect(botones.map((uno) => uno.props.accessibilityLabel)).toEqual([
      `Dejar «${aqui}»`,
      `Dejar «${alli}»`,
    ]);
    expect(screen.getByText(aqui)).toBeTruthy();
    expect(screen.getByText(alli)).toBeTruthy();
  };

  it('se elige aquí mismo, viendo los dos valores, y lo de aquí va al servidor', async () => {
    await chocarEn('ajustes', 'theme', 'dark', 'light');
    montar();

    expect(await screen.findByText('Tu perfil y tus ajustes')).toBeTruthy();
    expect(screen.queryByText('Todo está decidido')).toBeNull();
    expect(screen.getByText('Tema')).toBeTruthy();
    seLeen('Oscuro', 'Claro');
    expect(enLaCuenta.theme).toBe('light');
    await pulsar('Dejar «Oscuro»');

    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    await waitFor(() => expect(enLaCuenta.theme).toBe('dark'));
  });

  it('o lo del otro, y entonces el servidor no se toca', async () => {
    await chocarEn('perfil', 'display_name', 'Ana', 'Ana María');
    montar();
    await pulsar('Dejar «Ana María»');

    expect(await screen.findByText('Todo está decidido')).toBeTruthy();
    expect(enLaCuenta.display_name).toBe('Ana María');
  });

  it.each([
    ['perfil', 'display_name', 'Ana', 'Ani', 'Nombre', 'Ana', 'Ani'],
    ['perfil', 'country_code', 'ES', 'MX', 'País', 'España', 'México'],
    ['perfil', 'birth_year', 1990, 1991, 'Año de nacimiento', '1990', '1991'],
    [
      'ajustes',
      'auto_lock_seconds',
      0,
      300,
      'Bloquear tras un rato sin usarla',
      'No bloquear por inactividad',
      '5 minutos',
    ],
    ['ajustes', 'quiet_from_minute', 0, 1380, 'Sin avisos desde', '00:00', '23:00'],
    ['ajustes', 'max_spiritual_per_day', 2, 1, 'Avisos al día, como mucho', '2', '1'],
  ] as const)('%s.%s se lee en palabras', async (parte, columna, aqui, alli, nombre, uno, otro) => {
    await chocarEn(parte, columna, aqui, alli);
    montar();

    expect(await screen.findByText(nombre)).toBeTruthy();
    seLeen(uno, otro);
  });

  it('vaciarlo en uno de los dos también se dice en palabras', async () => {
    enLaCuenta.country_code = 'ES';
    await chocarEn('perfil', 'country_code', null, 'MX');
    montar();

    await screen.findByText('País');
    seLeen('sin rellenar', 'México');
  });

  it('si no se puede guardar la elección, lo dice y sigue ahí', async () => {
    await chocarEn('ajustes', 'theme', 'dark', 'light');
    montar();
    await screen.findByText('Tema');
    jest.mocked(AlmacenSeguro.setItemAsync).mockRejectedValueOnce(new Error('sin sitio'));
    await pulsar('Dejar «Claro»');

    expect(await screen.findByText(/No pudimos guardar tu decisión/)).toBeTruthy();
    expect(screen.getByText('Tema')).toBeTruthy();
  });
});
