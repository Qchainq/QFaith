// Fotos y archivos en el formulario del que cuelgan, por pantalla.
//
// Se recorre desde el Diario, la Oración y el Memorial de verdad: lo que hace falta
// saber es qué pasa con una foto cuando se guarda, cuando se sale sin guardar, cuando se
// retoma un borrador y cuando la aplicación se bloquea con la galería abierta.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { DiarioContenedor } from '@modules/diario/screens/DiarioContenedor';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { OracionContenedor } from '@modules/oracion/screens/OracionContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { ErrorApp } from '@shared/errores/erroresApp';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  desbloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import type {
  ArchivoElegido,
  DeDonde,
  QueSePuedeElegir,
} from '@shared/services/storage/selectorDeArchivos';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import type { PorSeguir } from '@shared/navigation/tipos';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { ponerEnPrimerPlano } from '@shared/testing/primerPlano';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { TIPO_ARCHIVO } from '../use-cases/adjuntosDe';

const { archivos, diario, oracion } = es;
const USUARIO = 'usuario-1';
const SECRETO = 'La última carta que me escribió mi padre.';

type Entregar = (elegido: ArchivoElegido) => Promise<void>;
/** Lo que hace el teléfono al pulsar cada botón. */
const mockElegir = jest.fn<Promise<void>, [DeDonde, QueSePuedeElegir, Entregar]>();
jest.mock('@shared/services/storage/selectorDeArchivosExpo', () => ({
  selectorDeArchivosExpo: {
    elegir: (deDonde: DeDonde, admite: QueSePuedeElegir, alTener: Entregar) =>
      mockElegir(deDonde, admite, alTener),
  },
}));

const mockCarpeta = {
  escrito: new Map<string, { contenido: unknown; tipo: string }>(),
  resultado: 'abre' as 'abre' | 'cierra' | 'falla',
};
jest.mock('@shared/services/storage/selectorDeCarpetaExpo', () => ({
  selectorDeCarpetaExpo: {
    elegir: async () => {
      if (mockCarpeta.resultado === 'cierra') return null;
      if (mockCarpeta.resultado === 'falla') throw new Error('sin permiso');
      return {
        crear: (nombre: string, tipo: string) => ({
          escribir: (contenido: unknown) =>
            void mockCarpeta.escrito.set(nombre, { contenido, tipo }),
          borrar: () => undefined,
        }),
      };
    },
  },
}));

const bytes = (texto: string): Uint8Array => new TextEncoder().encode(texto);
const FOTO: ArchivoElegido = {
  tipo: 'image/jpeg',
  nombre: '',
  miniatura: 'bWluaQ==',
  contenido: bytes('una foto'),
};
const CARTA: ArchivoElegido = {
  tipo: 'application/pdf',
  nombre: 'carta-de-mi-padre.pdf',
  miniatura: '',
  contenido: bytes(SECRETO),
};
const alElegir = (...elegidos: readonly ArchivoElegido[]): void => {
  mockElegir.mockImplementationOnce(async (_deDonde, _admite, alTener) => {
    for (const elegido of elegidos) await alTener(elegido);
  });
};

let servidor: ServidorEnMemoria;
let sobresClaves: Awaited<ReturnType<typeof inicializarCuenta>>['sobresClaves'];
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  ({ sobresClaves } = await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() }));
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
  ponerEnPrimerPlano();
  mockElegir.mockReset().mockResolvedValue(undefined);
  mockCarpeta.escrito.clear();
  mockCarpeta.resultado = 'abre';

  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({ usuarioId: USUARIO, remoto: servidor });
});
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const construir = async (): Promise<Sincronizacion> => sincronizacion;
const conTodo = (pantalla: ReactElement) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    {pantalla}
  </ProveedorSincronizacion>
);
let montada: ReturnType<typeof renderizar>;
const montar = (pantalla: ReactElement = <DiarioContenedor />) =>
  (montada = renderizar(conTodo(pantalla)));
/** El «+» de la barra, con la lista delante. */
async function nuevoEn(titulo: string, pantalla: ReactElement): Promise<void> {
  await screen.findByRole('header', { name: titulo });
  await act(async () => montada.rerender(conTodo(pantalla)));
}

const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const boton = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(boton));
};
const escribir = async (etiqueta: string | RegExp, texto: string): Promise<void> =>
  void fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
const fichas = (opciones?: { incluirEliminados: boolean }) =>
  sincronizacion.almacen.listar(TIPO_ARCHIVO, opciones);
const entradas = () => sincronizacion.almacen.listar('journal_entries');

async function entradaConFoto(): Promise<void> {
  await pulsar(diario.escribir);
  await escribir('Título', 'La despedida');
  await escribir(/Qué quieres recordar/, 'Fuimos al mar.');
  alElegir(FOTO);
  await pulsar('Elegir fotos');
  await screen.findByRole('button', { name: 'Foto 1 de 1' });
}

describe('añadir', () => {
  it('dice que es solo para uno antes de añadir nada', async () => {
    // Quien va a añadir la foto de alguien que murió merece saberlo antes de
    // decidirse, no después.
    montar();
    await pulsar(diario.escribir);
    expect(await screen.findByText(diario.soloTu)).toBeTruthy();
  });

  it('cada botón abre lo suyo, y pide solo lo que se puede guardar', async () => {
    montar();
    await pulsar(diario.escribir);

    for (const boton of ['Elegir fotos', 'Hacer una foto', 'Audio o documento']) {
      await pulsar(boton);
      await waitFor(() =>
        expect(screen.getByRole('button', { name: boton }).props.accessibilityState).toMatchObject({
          disabled: false,
        }),
      );
    }

    expect(mockElegir.mock.calls.map(([deDonde]) => deDonde)).toEqual([
      'fotos',
      'camara',
      'documento',
    ]);
    expect(mockElegir.mock.calls[0]?.[1].tipos).not.toContain('video/mp4');
  });

  it('las fotos salen en pequeño y lo demás por su nombre', async () => {
    montar();
    await pulsar(diario.escribir);
    alElegir(FOTO, { ...FOTO, contenido: bytes('otra') }, CARTA);
    await pulsar('Elegir fotos');

    expect(await screen.findByRole('button', { name: 'Foto 2 de 2' })).toBeTruthy();
    expect(screen.getByText('carta-de-mi-padre.pdf')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).toContain('data:image/jpeg;base64,bWluaQ==');
  });

  it('un nombre raro del mismo formato también entra', async () => {
    montar();
    await pulsar(diario.escribir);
    alElegir({ ...CARTA, tipo: 'audio/x-m4a', nombre: '' });
    await pulsar('Audio o documento');

    expect(await screen.findByText('Audio')).toBeTruthy();
    expect((await fichas())[0]?.metadatos.mime_type).toBe('audio/m4a');
  });

  it('lo que no se admite se dice, y no deja nada a medias', async () => {
    montar();
    await pulsar(diario.escribir);
    alElegir({ ...CARTA, tipo: 'video/mp4' });
    await pulsar('Audio o documento');

    expect(
      await screen.findByText('Ese tipo de archivo todavía no se puede adjuntar.'),
    ).toBeTruthy();
    expect(await fichas()).toHaveLength(0);
  });

  it('lo que el teléfono no deja se explica', async () => {
    montar();
    await pulsar(diario.escribir);
    mockElegir.mockRejectedValueOnce(
      new ErrorApp({
        codigo: 'SIN_PERMISO_DE_CAMARA',
        categoria: 'validacion',
        claveMensaje: 'errores.archivos.sinCamara',
        puedeReintentarse: false,
      }),
    );
    await pulsar('Hacer una foto');

    expect(await screen.findByText(/cámara/)).toBeTruthy();
  });

  it('ni el contenido, ni el nombre, ni la miniatura llegan al servidor en claro', async () => {
    montar();
    await entradaConFoto();
    alElegir(CARTA);
    await pulsar('Audio o documento');
    await screen.findByText('carta-de-mi-padre.pdf');
    await pulsar('Guardar');
    await screen.findByText('La despedida');

    await sincronizacion.motor.sincronizar();

    expect(servidor.filas()).toHaveLength(3);
    const enElServidor = JSON.stringify(servidor.filas());
    for (const suyo of [SECRETO, 'carta-de-mi-padre', FOTO.miniatura, 'La despedida']) {
      expect(enElServidor).not.toContain(suyo);
    }
  });

  it('si la aplicación se bloquea con la galería abierta, espera en vez de fallar', async () => {
    montar();
    await pulsar(diario.escribir);
    mockElegir.mockImplementationOnce(async (_deDonde, _admite, alTener) => {
      bloquear();
      useEstadoSesion.getState().bloquear();
      await alTener(FOTO);
    });
    await pulsar('Elegir fotos');
    expect(await fichas()).toHaveLength(0);

    await act(async () => {
      await desbloquear(USUARIO, sobresClaves);
      useEstadoSesion
        .getState()
        .abrirSesion({ id: USUARIO, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
    });

    expect(await screen.findByRole('button', { name: 'Foto 1 de 1' })).toBeTruthy();
  });
});

describe('de qué cuelgan', () => {
  it('de la entrada que se guarda, y siguen ahí al volver a abrirla', async () => {
    montar();
    await entradaConFoto();
    await pulsar('Guardar');
    await pulsar('La despedida');

    expect(await screen.findByRole('button', { name: 'Foto 1 de 1' })).toBeTruthy();
    const [entrada] = await entradas();
    expect((await fichas())[0]?.metadatos).toMatchObject({
      owner_type: 'journal',
      owner_id: entrada?.id,
    });
  });

  it('también en una petición y en un memorial', async () => {
    const avisos = crearServicioNotificaciones(puertoDePrueba().puerto);
    const enOracion = (porSeguir?: PorSeguir) => (
      <ProveedorNotificaciones servicio={avisos}>
        <OracionContenedor porSeguir={porSeguir} />
      </ProveedorNotificaciones>
    );
    const { unmount } = montar(enOracion());
    await nuevoEn(oracion.titulo, enOracion({ clave: 'nuevo' }));
    await escribir(oracion.campoTitulo, 'Por el viaje');
    alElegir(FOTO);
    await pulsar('Elegir fotos');
    await screen.findByRole('button', { name: 'Foto 1 de 1' });
    await pulsar('Guardar');
    await pulsar(/^Por el viaje/);
    expect(await screen.findByRole('button', { name: 'Foto 1 de 1' })).toBeTruthy();
    unmount();

    montar(<MemorialContenedor />);
    await nuevoEn(es.memorial.titulo, <MemorialContenedor porSeguir={{ clave: 'nuevo' }} />);
    await escribir(es.memorial.campoTitulo, 'La respuesta');
    alElegir(FOTO);
    await pulsar('Elegir fotos');
    await screen.findByRole('button', { name: 'Foto 1 de 1' });
    await pulsar('Guardar');
    await pulsar(/^La respuesta/);
    expect(await screen.findByRole('button', { name: 'Foto 1 de 1' })).toBeTruthy();

    const [peticion] = await sincronizacion.almacen.listar('prayers');
    const [memorial] = await sincronizacion.almacen.listar('memorials');
    expect(
      (await fichas()).map(({ metadatos }) => [metadatos.owner_type, metadatos.owner_id]).sort(),
    ).toEqual([
      ['memorial', memorial?.id],
      ['prayer', peticion?.id],
    ]);
  });
});

describe('salir sin guardar', () => {
  it('una foto sola ya es algo que se perdería: se pregunta', async () => {
    montar();
    await pulsar(diario.escribir);
    alElegir(FOTO);
    await pulsar('Elegir fotos');
    await screen.findByRole('button', { name: 'Foto 1 de 1' });

    await pulsar(es.comun.cerrar);
    expect(await screen.findByText('¿Salir sin guardar?')).toBeTruthy();
    await pulsar('Salir sin guardar');

    await waitFor(async () => expect(await fichas()).toHaveLength(0));
    // A la papelera, como todo: nunca se borra en el acto.
    expect(await fichas({ incluirEliminados: true })).toHaveLength(1);
  });

  it('de una entrada que ya estaba guardada no se toca nada', async () => {
    montar();
    await entradaConFoto();
    await pulsar('Guardar');
    await pulsar('La despedida');
    await screen.findByRole('button', { name: 'Foto 1 de 1' });
    await escribir('Título', 'Otra cosa');

    await pulsar(es.comun.cerrar);
    await pulsar('Salir sin guardar');
    await screen.findByText('La despedida');

    expect(await fichas()).toHaveLength(1);
  });

  it('la que se estaba preparando al salir no se queda sin dueño', async () => {
    montar();
    await pulsar(diario.escribir);
    let soltar: () => Promise<void> = async () => undefined;
    mockElegir.mockImplementationOnce(
      (_deDonde, _admite, alTener) =>
        new Promise((listo) => {
          soltar = async () => {
            await alTener(FOTO);
            listo();
          };
        }),
    );
    await pulsar('Elegir fotos');
    expect(await screen.findByText(archivos.anadiendo)).toBeTruthy();
    await pulsar(es.comun.cerrar);
    await pulsar('Salir sin guardar');
    await screen.findByRole('button', { name: diario.escribir });

    await act(soltar);

    expect(await fichas({ incluirEliminados: true })).toHaveLength(0);
  });

  it('quitar la única foto deja el formulario como estaba: ya no se pregunta', async () => {
    montar();
    await pulsar(diario.escribir);
    alElegir(FOTO);
    await pulsar('Elegir fotos');
    await pulsar('Foto 1 de 1');
    await pulsar('Quitar');
    await esperarQueSeVaya(() => screen.queryByRole('button', { name: 'Foto 1 de 1' }));

    await pulsar(es.comun.cerrar);

    expect(await screen.findByRole('button', { name: diario.escribir })).toBeTruthy();
    expect(screen.queryByText('¿Salir sin guardar?')).toBeNull();
  });
});

describe('dejarlo a medias', () => {
  it('al retomarlo la foto sigue ahí, y se guarda con ella', async () => {
    const { unmount } = montar();
    await pulsar(diario.escribir);
    alElegir(FOTO);
    await pulsar('Elegir fotos');
    await screen.findByRole('button', { name: 'Foto 1 de 1' });
    // El sistema cierra la aplicación: nadie ha decidido nada.
    unmount();
    await waitFor(async () =>
      expect(await sincronizacion.almacen.listarBorradores()).toHaveLength(1),
    );

    montar();
    await pulsar(diario.escribir);
    expect(await screen.findByRole('button', { name: 'Foto 1 de 1' })).toBeTruthy();
    await escribir('Título', 'La despedida');
    await escribir(/Qué quieres recordar/, 'Fuimos al mar.');
    await pulsar('Guardar');
    await screen.findByText('La despedida');

    const [entrada] = await entradas();
    expect((await fichas())[0]?.metadatos.owner_id).toBe(entrada?.id);
  });
});

describe('verla en grande', () => {
  const abrirla = async (): Promise<void> => {
    montar();
    await entradaConFoto();
    await pulsar('Foto 1 de 1');
    await screen.findByRole('header', { name: 'Foto 1 de 1' });
  };

  it('se enseña entera, y al cerrar lo que se escribía sigue ahí', async () => {
    await abrirla();
    const entera = `data:image/jpeg;base64,${Buffer.from('una foto').toString('base64')}`;
    await waitFor(() => expect(JSON.stringify(screen.toJSON())).toContain(entera));

    await pulsar('Cerrar');

    expect(await screen.findByDisplayValue('La despedida')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toContain(entera);
  });

  it('si no se puede abrir se dice, y se puede volver a pedir', async () => {
    montar();
    await entradaConFoto();
    const noSeAbre = 'No pudimos abrir este contenido. Puede que esté dañado.';
    const leer = jest
      .spyOn(sincronizacion.almacenamientoLocal, 'leer')
      .mockResolvedValueOnce(new Uint8Array([1, 2, 3]));
    await pulsar('Foto 1 de 1');
    expect(await screen.findByText(noSeAbre)).toBeTruthy();

    leer.mockRestore();
    await pulsar('Reintentar');

    await esperarQueSeVaya(() => screen.queryByText(noSeAbre));
  });

  it('la copia que se guarda fuera es la de verdad, y avisa de que sale sin cifrar', async () => {
    await abrirla();
    expect(screen.getByText('La copia sale de Agenda de Líder sin cifrar.')).toBeTruthy();

    await pulsar('Guardar una copia');

    expect(await screen.findByText('La copia está en la carpeta que elegiste.')).toBeTruthy();
    const [[nombre, { contenido, tipo }] = ['', { contenido: null, tipo: '' }]] = [
      ...mockCarpeta.escrito,
    ];
    expect(nombre).toMatch(/^agenda-de-lider-foto-\d{4}-\d\d-\d\d\.jpg$/);
    expect(tipo).toBe('image/jpeg');
    expect(contenido).toEqual(FOTO.contenido);
  });

  it('arrepentirse al elegir la carpeta no es un fallo ni una copia', async () => {
    mockCarpeta.resultado = 'cierra';
    await abrirla();
    await pulsar('Guardar una copia');
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Guardar una copia' }).props.accessibilityState,
      ).toMatchObject({ busy: false }),
    );

    expect(screen.queryByText('La copia está en la carpeta que elegiste.')).toBeNull();
    expect(screen.queryByText(/No hemos podido guardar la copia/)).toBeNull();
  });

  it('si la carpeta no deja, se dice', async () => {
    mockCarpeta.resultado = 'falla';
    await abrirla();
    await pulsar('Guardar una copia');

    expect(await screen.findByText(/No hemos podido guardar la copia/)).toBeTruthy();
  });

  it('un documento no se enseña aquí, pero se puede guardar con su nombre', async () => {
    montar();
    await pulsar(diario.escribir);
    alElegir(CARTA);
    await pulsar('Audio o documento');
    await pulsar('carta-de-mi-padre.pdf');
    await pulsar('Guardar una copia');
    await screen.findByText('La copia está en la carpeta que elegiste.');

    expect([...mockCarpeta.escrito.keys()]).toEqual(['carta-de-mi-padre.pdf']);
  });
});

describe('quitar', () => {
  it('desaparece y va a la papelera', async () => {
    montar();
    await entradaConFoto();
    await pulsar('Foto 1 de 1');
    await pulsar('Quitar');

    await esperarQueSeVaya(() => screen.queryByRole('button', { name: 'Foto 1 de 1' }));
    // Se vuelve al formulario, con lo que se estaba escribiendo.
    expect(screen.getByDisplayValue('La despedida')).toBeTruthy();
    expect(await fichas()).toHaveLength(0);
    expect(await fichas({ incluirEliminados: true })).toHaveLength(1);
  });

  it('borrar la entrada se lleva sus fotos', async () => {
    montar();
    await entradaConFoto();
    await pulsar('Guardar');
    await pulsar('La despedida');
    await pulsar('Eliminar');
    await screen.findByRole('button', { name: diario.escribir });

    expect(await fichas()).toHaveLength(0);
  });
});
