// Recorrido del módulo Iglesia por pantalla.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { derivarParDeCompartir } from '@shared/services/crypto/comparticion';
import { generarClaveMaestra } from '@shared/services/crypto/servicioCriptografia';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
  parDeCompartir,
} from '@shared/services/keys/servicioClaves';
import type { RepositorioComparticion } from '@shared/services/supabase/repositorioComparticion';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import {
  crearIglesiaEnMemoria,
  errorDeRed,
  type IglesiaEnMemoria,
} from '@shared/testing/iglesiaEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { IglesiaContenedor } from '../screens/IglesiaContenedor';
import { compartirPeticion } from '../use-cases/compartirPeticion';

const MARTA = 'usuario-marta';
const CODIGO = 'iglesia-de-prueba';

const mockPerfil: { nombre: string | null } = { nombre: null };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  usePerfil: () => ({ data: mockPerfil }),
}));

let iglesia: IglesiaEnMemoria;

beforeEach(async () => {
  iglesia = crearIglesiaEnMemoria();
  mockPerfil.nombre = 'Marta';
  bloquear();
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: MARTA, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: MARTA, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
});

afterAll(() => {
  useEstadoSesion.getState().cerrarSesion();
});

const repositorio = (): RepositorioIglesia => iglesia.para(MARTA).iglesia;
const montar = (
  cambios: Partial<RepositorioIglesia> = {},
  alCompartir: Partial<RepositorioComparticion> = {},
) => {
  const { iglesia: repo, comparticion } = iglesia.para(MARTA);
  return renderizar(
    <IglesiaContenedor
      repositorio={{ ...repo, ...cambios }}
      comparticion={{ ...comparticion, ...alCompartir }}
    />,
  );
};
const pulsar = async (nombre: string): Promise<void> =>
  void fireEvent.press(await screen.findByRole('button', { name: nombre }));
const escribir = async (etiqueta: string, texto: string): Promise<void> =>
  void fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
const miMembresia = () => iglesia.datos.membresias.find((una) => una.user_id === MARTA);
const estaDentro = (role = 'member'): void => iglesia.entra(MARTA, 'Marta', role);
const conEvento = (location: string | null = null): void =>
  void iglesia.datos.eventos.push({
    id: 'evento-1',
    church_id: 'iglesia-1',
    title: 'Vigilia de oración',
    description: null,
    location,
    starts_at: '2026-09-01T19:00:00.000Z',
    ends_at: null,
    capacity: null,
    registration_required: true,
    status: 'scheduled',
  });
const conMentora = (status = 'active'): void => {
  iglesia.entra('elisa', 'Elisa', 'mentor');
  iglesia.datos.mentorias.push({
    id: 'mentoria-1',
    mentor_user_id: 'elisa',
    mentee_user_id: MARTA,
    status,
  });
};

describe('la garantía', () => {
  it('se lee antes de decidir nada, no en un aviso legal', async () => {
    montar();

    expect(
      await screen.findByText(/nunca puede ver tu diario, tus oraciones privadas/),
    ).toBeTruthy();
  });

  it('el estado vacío no presiona para unirse a nada', async () => {
    montar();

    // «nada de lo tuyo depende de esto» es la frase que importa: sin iglesia
    // la aplicación sigue siendo entera.
    expect(await screen.findByText(/nada de lo tuyo depende de esto/)).toBeTruthy();
  });
});

describe('unirse', () => {
  const buscar = async (codigo: string): Promise<void> => {
    await escribir('Código de la iglesia', codigo);
    await pulsar('Buscar por código');
  };

  it('un código que no existe lo dice, y no deja nada a medias', async () => {
    montar();
    await buscar('no-existe');

    expect(await screen.findByText('No hay ninguna iglesia con ese código.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Solicitar unirme' })).toBeNull();
  });

  it('se pide con el nombre del perfil, y queda pendiente: no es un acto unilateral', async () => {
    montar();
    await buscar(CODIGO);
    expect(await screen.findByDisplayValue('Marta')).toBeTruthy();
    // Lo encontrado queda a la vista, sin el saludo de quien no tiene iglesia encima.
    expect(screen.queryByText(/Todavía no perteneces/)).toBeNull();
    await pulsar('Solicitar unirme');

    expect(await screen.findByText(/Tu solicitud está pendiente/)).toBeTruthy();
    expect(miMembresia()).toMatchObject({ display_name: 'Marta', membership_status: 'pending' });
    // Sin estar dentro no hay grupos, eventos ni nada que compartan.
    expect(screen.queryByText('Eventos')).toBeNull();
    expect(screen.queryByText('Compartidas contigo')).toBeNull();
  });

  it('se puede pedir con otro nombre, pero no sin ninguno', async () => {
    mockPerfil.nombre = null;
    montar();
    await buscar(CODIGO);

    const unirme = await screen.findByRole('button', { name: 'Solicitar unirme' });
    expect(unirme.props.accessibilityState).toMatchObject({ disabled: true });
    await escribir('Con qué nombre te verán', 'Marta R.');
    await pulsar('Solicitar unirme');

    await waitFor(() => expect(miMembresia()?.display_name).toBe('Marta R.'));
  });

  it('escribir otro código descarta el resultado anterior', async () => {
    // Sin esto se podría acabar solicitando entrar en una iglesia distinta de
    // la que se acaba de teclear.
    montar();
    await buscar(CODIGO);
    await screen.findByRole('button', { name: 'Solicitar unirme' });

    await escribir('Código de la iglesia', 'otra-cosa');

    expect(screen.queryByRole('button', { name: 'Solicitar unirme' })).toBeNull();
  });

  it('una solicitud se retira sin preguntas', async () => {
    estaDentro();
    miMembresia()!.membership_status = 'pending';
    montar();

    await pulsar('Retirar la solicitud');
    await waitFor(() => expect(miMembresia()?.membership_status).toBe('left'));
  });

  it('salir no necesita el permiso de nadie, y antes se cuenta qué pasa', async () => {
    estaDentro();
    montar();

    await pulsar('Salir de esta iglesia');
    expect(await screen.findByText(/se retirará lo que hayas compartido allí/)).toBeTruthy();
    expect(miMembresia()?.membership_status).toBe('active');
    await pulsar('Cancelar');
    expect(screen.queryByText(/se retirará lo que hayas compartido allí/)).toBeNull();

    await pulsar('Salir de esta iglesia');
    await pulsar('Sí, salir de esta iglesia');
    await waitFor(() => expect(miMembresia()?.membership_status).toBe('left'));
  });

  it('quien no fue aceptado lo ve, y no parece dentro', async () => {
    estaDentro();
    miMembresia()!.membership_status = 'inactive';
    montar();

    expect(await screen.findByText(/no formas parte de esta iglesia/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cambiar cómo me ven' })).toBeNull();
  });

  it('el nombre con el que le ven se cambia desde aquí', async () => {
    iglesia.entra(MARTA, null);
    montar();
    expect(await screen.findByText(/No has puesto con qué nombre te ven/)).toBeTruthy();

    await pulsar('Cambiar cómo me ven');
    await escribir('Con qué nombre te verán', 'Otra cosa');
    await pulsar('Cancelar');
    expect(miMembresia()?.display_name).toBeNull();

    await pulsar('Cambiar cómo me ven');
    await escribir('Con qué nombre te verán', 'Marta R.');
    await pulsar('Guardar');

    expect(await screen.findByText('Tu nombre aquí: Marta R.')).toBeTruthy();
    expect(screen.queryByLabelText('Con qué nombre te verán')).toBeNull();
  });
});

describe('contestar a quien lo pide', () => {
  beforeEach(() => {
    estaDentro('leader');
    iglesia.entra('ana', 'Ana');
    iglesia.datos.membresias.push({
      id: 'de-pablo',
      church_id: 'iglesia-1',
      user_id: 'pablo',
      role: 'member',
      membership_status: 'pending',
      joined_at: null,
      display_name: 'Pablo',
    });
    iglesia.datos.mentorias.push({
      id: 'de-ana',
      mentor_user_id: MARTA,
      mentee_user_id: 'ana',
      status: 'pending',
    });
  });

  it('se ve quién y qué, y cada respuesta es de una sola', async () => {
    montar();
    expect(await screen.findByText('Quiere entrar en Iglesia de prueba')).toBeTruthy();
    expect(screen.getByText('Te pide que le acompañes')).toBeTruthy();

    // Con el lector de pantalla, de quién es cada botón.
    const deQuien = (nombre: string) =>
      screen.getAllByRole('button', { name: nombre }).map((boton) => boton.props.accessibilityHint);
    expect(deQuien('Aceptar')).toEqual(['Pablo', 'Ana']);

    fireEvent.press(screen.getAllByRole('button', { name: 'Aceptar' })[0]!);
    await esperarQueSeVaya(() => screen.queryByText('Quiere entrar en Iglesia de prueba'));
    fireEvent.press(await screen.findByRole('button', { name: 'No aceptar' }));
    await esperarQueSeVaya(() => screen.queryByText('Esperan tu respuesta'));

    const { membresias, mentorias } = iglesia.datos;
    expect(membresias.find((una) => una.user_id === 'pablo')?.membership_status).toBe('active');
    expect(mentorias[0]?.status).toBe('rejected');
  });

  it('un acompañamiento aceptado pasa a verse abajo, con su nombre', async () => {
    montar();
    await screen.findByText('Te pide que le acompañes');
    fireEvent.press(screen.getAllByRole('button', { name: 'Aceptar' })[1]!);

    expect(await screen.findByText('Le acompañas')).toBeTruthy();
    await pulsar('Terminar');
    expect(await screen.findByText('Dejarás de ver lo que te ha compartido.')).toBeTruthy();
    await pulsar('Sí, terminar');
    await waitFor(() => expect(iglesia.datos.mentorias[0]?.status).toBe('ended'));
  });
});

describe('grupos', () => {
  beforeEach(() => {
    estaDentro();
    iglesia.grupo('g1', 'Jóvenes');
  });

  it('se pide entrar, se espera y se sale', async () => {
    montar();
    await pulsar('Pedir entrar');
    expect(await screen.findByText(/Has pedido entrar/)).toBeTruthy();

    iglesia.datos.deGrupo[0]!.status = 'active';
    screen.unmount();
    montar();
    await pulsar('Salir del grupo');
    expect(await screen.findByText(/Se retirará lo que hayas compartido/)).toBeTruthy();
    await pulsar('Sí, salir del grupo');

    expect(await screen.findByRole('button', { name: 'Pedir entrar' })).toBeTruthy();
    expect(iglesia.datos.deGrupo[0]?.status).toBe('left');
  });
});

describe('eventos', () => {
  it('apuntarse y desapuntarse funciona en los dos sentidos', async () => {
    estaDentro();
    conEvento('Salón principal');
    montar();

    await pulsar('Apuntarme');
    await waitFor(() => expect(iglesia.datos.inscripciones).toHaveLength(1));
    await pulsar('Ya no puedo ir');
    await waitFor(() => expect(iglesia.datos.inscripciones).toHaveLength(0));
  });
});

describe('acompañamiento', () => {
  it('se le pide a alguien con un encargo, y espera a que conteste', async () => {
    estaDentro();
    iglesia.entra('elisa', 'Elisa', 'mentor');
    iglesia.entra('ana', 'Ana');
    montar();

    await pulsar('Pedir a alguien que me acompañe');
    expect(await screen.findByRole('button', { name: 'Elisa' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ana' })).toBeNull();
    await pulsar('Elisa');

    expect(await screen.findByText(/Todavía no ha contestado/)).toBeTruthy();
    expect(iglesia.datos.mentorias[0]).toMatchObject({ status: 'pending', mentee_user_id: MARTA });

    // Ya se le ha pedido: no se ofrece otra vez.
    await pulsar('Pedir a alguien que me acompañe');
    expect(await screen.findByText(/no hay nadie más a quien pedírselo/)).toBeTruthy();
  });

  it('terminarlo es cosa de una sola persona, y se cuenta qué deja de verse', async () => {
    estaDentro();
    conMentora();
    montar();

    expect(await screen.findByText('Te acompaña')).toBeTruthy();
    await pulsar('Terminar');
    expect(await screen.findByText('Dejará de ver lo que le has compartido.')).toBeTruthy();
    await pulsar('Sí, terminar');

    await waitFor(() => expect(iglesia.datos.mentorias[0]?.status).toBe('ended'));
  });
});

/** Alguien comparte con Marta, con toda la iglesia. */
const comparte = async (quien: string, titulo: string): Promise<void> => {
  iglesia.datos.nube.add(titulo);
  await compartirPeticion(iglesia.para(quien).comparticion, {
    usuarioId: quien,
    peticionId: titulo,
    contenido: { titulo, detalle: 'Que lleguen bien.' },
    camino: { via: 'church', id: 'iglesia-1' },
    personas: [{ usuarioId: MARTA, publicaBase64: parDeCompartir().publicaBase64 }],
    caducaEn: null,
    subir: async () => undefined,
  });
};

describe('las peticiones que comparten otras personas', () => {
  const deAna = (titulo: string): Promise<void> => comparte('ana', titulo);

  beforeEach(() => {
    estaDentro();
    iglesia.entra('ana', 'Ana');
  });

  it('se leen aquí, con quién y por dónde', async () => {
    await deAna('Por el viaje');
    montar();

    expect(await screen.findByText('Por el viaje')).toBeTruthy();
    expect(screen.getByText('Que lleguen bien.')).toBeTruthy();
    expect(screen.getByText('Ana')).toBeTruthy();
    expect(screen.getByText(/^Con toda la iglesia · /)).toBeTruthy();
  });

  it('sin ninguna, se dice dónde aparecerán', async () => {
    montar();
    expect(
      await screen.findByText('Cuando alguien comparta una oración contigo, la leerás aquí.'),
    ).toBeTruthy();
  });

  it('las que no se abren se cuentan, y no parece que no haya ninguna', async () => {
    await deAna('Por el viaje');
    const [copia] = iglesia.datos.copias;
    const otra = derivarParDeCompartir(generarClaveMaestra()).publicaBase64;
    iglesia.datos.copias = [{ ...copia!, encrypted_content_key: otra }];
    montar();

    expect(await screen.findByText('Hay 1 que este dispositivo no puede abrir.')).toBeTruthy();
    expect(screen.queryByText(/Cuando alguien comparta/)).toBeNull();
  });
});

describe('no querer recibir', () => {
  beforeEach(async () => {
    estaDentro();
    iglesia.entra('ana', 'Ana', 'mentor');
    iglesia.entra('pablo', 'Pablo');
    iglesia.datos.claves.set('ana', parDeCompartir().publicaBase64);
    await comparte('ana', 'Por el viaje');
    await comparte('pablo', 'Por la mudanza');
    await comparte('ana', 'Por el examen');
  });

  /** Abre las opciones de una de las tres, por su título. */
  const abrir = async (titulo: string): Promise<void> => {
    await screen.findByText(titulo);
    const boton = screen
      .getAllByRole('button', { name: 'Más opciones' })
      .find((uno) => uno.props.accessibilityHint === titulo);
    fireEvent.press(boton!);
  };
  const titulos = (): readonly string[] =>
    ['Por el examen', 'Por la mudanza', 'Por el viaje'].filter(
      (titulo) => screen.queryByText(titulo) !== null,
    );

  it('las opciones están, pero no son lo primero que se ve', async () => {
    montar();
    await abrir('Por la mudanza');
    expect(screen.getAllByRole('button', { name: 'Quitar de mi lista' })).toHaveLength(1);
    await pulsar('Cerrar');
    expect(screen.queryByRole('button', { name: 'Quitar de mi lista' })).toBeNull();
  });

  it('quitar una se avisa antes, y no quita las demás de esa persona', async () => {
    montar();
    await abrir('Por el viaje');
    await pulsar('Quitar de mi lista');
    expect(await screen.findByText(/no se puede volver atrás/)).toBeTruthy();
    expect(iglesia.datos.quitadas.size).toBe(0);
    await pulsar('Quitarla');

    expect(await screen.findByText('Quitada de tu lista.')).toBeTruthy();
    expect(titulos()).toEqual(['Por el examen', 'Por la mudanza']);
    expect(screen.queryByText('De quién no recibes')).toBeNull();
  });

  it('dejar de recibir quita todo lo de esa persona, y se puede deshacer', async () => {
    iglesia.datos.mentorias.push({
      id: 'mentoria-1',
      mentor_user_id: 'ana',
      mentee_user_id: MARTA,
      status: 'active',
    });
    montar();
    expect(await screen.findByText('Te acompaña')).toBeTruthy();
    await abrir('Por el viaje');
    await pulsar('Dejar de recibir de esta persona');
    // Todo lo que va a pasar, antes de que pase.
    expect(await screen.findByText(/ni le llegará lo que compartas tú/)).toBeTruthy();
    await pulsar('Dejar de recibir');

    expect(await screen.findByText(/Ya no recibirás lo que comparta esa persona/)).toBeTruthy();
    expect(titulos()).toEqual(['Por la mudanza']);
    expect(screen.queryByText('Te acompaña')).toBeNull();
    expect(screen.getByText('De quién no recibes')).toBeTruthy();

    // Tampoco se propone pedirle que acompañe.
    await pulsar('Pedir a alguien que me acompañe');
    expect(await screen.findByText(/no hay nadie más a quien pedírselo/)).toBeTruthy();

    await pulsar('Volver a recibir');
    expect(await screen.findByText(/^Vuelves a recibir/)).toBeTruthy();
    expect(titulos()).toHaveLength(3);
    expect(screen.queryByText('De quién no recibes')).toBeNull();
    expect(iglesia.datos.bloqueos).toEqual([]);
  });

  it('quien envía no nota nada, y quien recibe no la ve', async () => {
    montar();
    await abrir('Por el viaje');
    await pulsar('Dejar de recibir de esta persona');
    await pulsar('Dejar de recibir');
    await screen.findByText('De quién no recibes');

    const { comparticion } = iglesia.para('ana');
    const aQuien = await comparticion.destinatarios({ via: 'church', id: 'iglesia-1' });
    expect(aQuien.map((una) => una.user_id)).toContain(MARTA);
    await comparte('ana', 'Por mi hermano');
    expect(iglesia.datos.copias.some((una) => una.prayer_id === 'Por mi hermano')).toBe(true);
    const mia = iglesia.para(MARTA).comparticion;
    expect((await mia.recibidas(MARTA)).map((una) => una.prayer_id)).toEqual(['Por la mudanza']);
    // Y al revés: a Ana no se le envía.
    expect(
      (await mia.destinatarios({ via: 'church', id: 'iglesia-1' })).map((una) => una.user_id),
    ).toEqual(['pablo']);
  });

  it('avisar dice qué llega y qué no, y pide un motivo', async () => {
    montar();
    await abrir('Por el viaje');
    await pulsar('Avisar de un abuso');

    expect(await screen.findByText(/no podemos leerlo/)).toBeTruthy();
    expect(screen.getByText(/Esto no es un servicio de urgencias/)).toBeTruthy();
    const enviar = () => screen.getByRole('button', { name: 'Enviar aviso' });
    expect(enviar().props.accessibilityState).toMatchObject({ disabled: true });
    await pulsar('Qué pasa: Engaña o pide dinero');
    await pulsar('Enviar aviso');

    expect(await screen.findByText(/^Aviso enviado\./)).toBeTruthy();
    expect(iglesia.datos.avisos).toEqual([{ de: MARTA, sobre: 'ana', motivo: 'fraud' }]);
    // De entrada se deja también de recibir.
    expect(titulos()).toEqual(['Por la mudanza']);
    expect(screen.getByText('De quién no recibes')).toBeTruthy();
  });

  it('se puede avisar de una y seguir recibiendo de esa persona', async () => {
    montar();
    await abrir('Por el viaje');
    await pulsar('Avisar de un abuso');
    await pulsar('Qué pasa: Otra cosa');
    fireEvent(screen.getByLabelText('Dejar de recibir de esta persona'), 'valueChange', false);
    await pulsar('Enviar aviso');

    await screen.findByText(/^Aviso enviado\./);
    expect(titulos()).toEqual(['Por el examen', 'Por la mudanza']);
    expect(iglesia.datos.bloqueos).toEqual([]);
  });

  it('la confirmación se va al hacer otra cosa: ya no habla de lo último', async () => {
    iglesia.grupo('g1', 'Jóvenes');
    montar();
    await abrir('Por la mudanza');
    await pulsar('Quitar de mi lista');
    await pulsar('Quitarla');
    await screen.findByText('Quitada de tu lista.');
    await pulsar('Pedir entrar');

    await esperarQueSeVaya(() => screen.queryByText('Quitada de tu lista.'));
  });

  it('no se dice que está hecho con la oración todavía delante', async () => {
    const { recibidas } = iglesia.para(MARTA).comparticion;
    let soltar: () => void = () => undefined;
    let veces = 0;
    montar(
      {},
      {
        recibidas: async (id) => {
          veces += 1;
          if (veces > 1) await new Promise<void>((seguir) => (soltar = seguir));
          return recibidas(id);
        },
      },
    );
    await abrir('Por el viaje');
    await pulsar('Quitar de mi lista');
    await pulsar('Quitarla');
    await waitFor(() => expect(veces).toBe(2));
    expect(screen.queryByText('Quitada de tu lista.')).toBeNull();

    await act(async () => soltar());
    expect(await screen.findByText('Quitada de tu lista.')).toBeTruthy();
    expect(titulos()).toEqual(['Por el examen', 'Por la mudanza']);
  });

  it('un fallo se dice ya, sin esperar a traerlo todo otra vez', async () => {
    const { recibidas } = iglesia.para(MARTA).comparticion;
    let veces = 0;
    montar(
      {},
      {
        // Sin red, volver a preguntar tarda en rendirse.
        recibidas: (id) => ((veces += 1) === 1 ? recibidas(id) : new Promise(() => undefined)),
        dejarDeRecibir: () => Promise.reject(errorDeRed()),
      },
    );
    await abrir('Por el viaje');
    await pulsar('Dejar de recibir de esta persona');
    await pulsar('Dejar de recibir');

    expect(await screen.findByText(/conexión/)).toBeTruthy();
    expect(veces).toBe(2);
  });

  it('si no sale, sigue ahí con lo elegido y no se dice que se ha hecho', async () => {
    montar({}, { avisarDeAbuso: () => Promise.reject(errorDeRed()) });
    await abrir('Por el viaje');
    await pulsar('Avisar de un abuso');
    await pulsar('Qué pasa: Otra cosa');
    await pulsar('Enviar aviso');

    expect(await screen.findByText(/Necesitas conexión|Sin conexión|conexión/)).toBeTruthy();
    expect(screen.queryByText(/^Aviso enviado/)).toBeNull();
    expect(titulos()).toHaveLength(3);
    expect(
      screen.getByRole('button', { name: 'Qué pasa: Otra cosa' }).props.accessibilityState,
    ).toMatchObject({ selected: true });
  });

  it('de quien ya no está en la iglesia no se sabe el nombre, y se puede volver a recibir', async () => {
    iglesia.datos.bloqueos.push({ de: MARTA, a: 'alguien-que-se-fue' });
    montar();
    expect(await screen.findByText('Alguien que ya no está en tu iglesia')).toBeTruthy();
    expect(screen.queryByText(/alguien-que-se-fue/)).toBeNull();
    await pulsar('Volver a recibir');
    await waitFor(() => expect(iglesia.datos.bloqueos).toEqual([]));
  });

  it('si no se sabe de quién no se recibe, se dice', async () => {
    montar({}, { sinRecibirDe: () => Promise.reject(errorDeRed()) });
    expect(await screen.findByText('Por el viaje')).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });
});

describe('cuando no hay conexión', () => {
  const SIN_CONEXION = /^Parece que no hay conexión/;
  /** Falla mientras no se diga lo contrario. */
  const red = { caida: true };
  const conRed =
    <P extends readonly unknown[], R>(de: (...args: P) => Promise<R>) =>
    async (...args: P): Promise<R> => {
      if (red.caida) throw errorDeRed();
      return de(...args);
    };

  beforeEach(() => {
    red.caida = true;
    conEvento();
  });

  it('no poder buscar no es que no exista', async () => {
    montar({ buscarPorCodigo: conRed(repositorio().buscarPorCodigo) });
    const campo = await screen.findByLabelText('Código de la iglesia');
    fireEvent.changeText(campo, CODIGO);
    await pulsar('Buscar por código');

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText('No hay ninguna iglesia con ese código.')).toBeNull();

    red.caida = false;
    await pulsar('Buscar por código');
    expect(await screen.findByRole('button', { name: 'Solicitar unirme' })).toBeTruthy();
    expect(screen.queryByText(SIN_CONEXION)).toBeNull();
  });

  it('una búsqueda que falla no deja en pantalla lo que dio la anterior', async () => {
    red.caida = false;
    montar({ buscarPorCodigo: conRed(repositorio().buscarPorCodigo) });
    fireEvent.changeText(await screen.findByLabelText('Código de la iglesia'), 'no-existe');
    await pulsar('Buscar por código');
    await screen.findByText('No hay ninguna iglesia con ese código.');

    red.caida = true;
    await pulsar('Buscar por código');

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText('No hay ninguna iglesia con ese código.')).toBeNull();
  });

  it('escribir otro código quita el aviso', async () => {
    montar({ buscarPorCodigo: conRed(repositorio().buscarPorCodigo) });
    const campo = await screen.findByLabelText('Código de la iglesia');
    fireEvent.changeText(campo, CODIGO);
    await pulsar('Buscar por código');
    await screen.findByText(SIN_CONEXION);

    fireEvent.changeText(campo, 'otra');

    expect(screen.queryByText(SIN_CONEXION)).toBeNull();
  });

  it('un código mal escrito dice qué le pasa', async () => {
    montar();
    fireEvent.changeText(await screen.findByLabelText('Código de la iglesia'), 'con espacios !');
    await pulsar('Buscar por código');

    expect(await screen.findByText('Ese código no tiene la forma correcta.')).toBeTruthy();
    expect(screen.queryByText('No hay ninguna iglesia con ese código.')).toBeNull();
  });

  it('pedir unirse conserva la iglesia encontrada para repetirlo', async () => {
    montar({ solicitarIngreso: conRed(repositorio().solicitarIngreso) });
    fireEvent.changeText(await screen.findByLabelText('Código de la iglesia'), CODIGO);
    await pulsar('Buscar por código');
    await pulsar('Solicitar unirme');

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    red.caida = false;
    await pulsar('Solicitar unirme');
    expect(await screen.findByText(/Tu solicitud está pendiente/)).toBeTruthy();
  });

  it.each([
    { boton: 'Salir de esta iglesia', si: 'Sí, salir de esta iglesia', metodo: 'abandonar' },
    { boton: 'Apuntarme', si: null, metodo: 'inscribirse' },
    { boton: 'Pedir entrar', si: null, metodo: 'pedirGrupo' },
    { boton: 'Terminar', si: 'Sí, terminar', metodo: 'terminarMentoria' },
  ] as const)('«$boton» se avisa y no parece hecho', async ({ boton, si, metodo }) => {
    estaDentro();
    conMentora();
    iglesia.grupo('g1', 'Jóvenes');
    montar({ [metodo]: conRed(repositorio()[metodo] as () => Promise<never>) });
    const hacerlo = async (): Promise<void> => {
      await pulsar(boton);
      if (si !== null) await pulsar(si);
    };
    await hacerlo();

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.getByRole('button', { name: boton })).toBeTruthy();

    red.caida = false;
    await hacerlo();
    await esperarQueSeVaya(() => screen.queryByRole('button', { name: boton }));
    expect(screen.queryByText(SIN_CONEXION)).toBeNull();
  });

  it('un nombre que no se guarda sigue escrito', async () => {
    estaDentro();
    montar({ cambiarNombre: conRed(repositorio().cambiarNombre) });
    await pulsar('Cambiar cómo me ven');
    await escribir('Con qué nombre te verán', 'Marta R.');
    await pulsar('Guardar');

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.getByDisplayValue('Marta R.')).toBeTruthy();
  });

  it('no se le dice «no perteneces a ninguna» a quien no se ha podido preguntar', async () => {
    estaDentro();
    montar({ misMembresias: conRed(repositorio().misMembresias) });

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText(/Todavía no perteneces/)).toBeNull();

    red.caida = false;
    await pulsar('Reintentar');
    expect(await screen.findByText('Iglesia de prueba')).toBeTruthy();
  });

  it.each([
    { que: 'los eventos', metodo: 'eventos', vacio: 'No hay eventos anunciados.' },
    {
      que: 'los acompañamientos',
      metodo: 'mentorias',
      vacio: 'No tienes ningún acompañamiento en marcha.',
    },
  ] as const)('$que sin traer no son que no haya', async ({ metodo, vacio }) => {
    estaDentro();
    montar({ [metodo]: conRed(repositorio()[metodo] as () => Promise<never>) });

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText(vacio)).toBeNull();
    // Lo demás sigue sirviendo.
    expect(screen.getByText('Iglesia de prueba')).toBeTruthy();

    red.caida = false;
    await pulsar('Reintentar');
    await esperarQueSeVaya(() => screen.queryByText(SIN_CONEXION));
  });

  it('los grupos sin traer también se dicen', async () => {
    estaDentro();
    montar({ grupos: conRed(repositorio().grupos) });

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(await screen.findByText('Vigilia de oración')).toBeTruthy();
  });
});
