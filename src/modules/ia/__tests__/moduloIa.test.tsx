// Recorrido del módulo de IA con el almacén, el motor y el cifrado reales.
//
// La batería de evaluación comprueba que el servicio no deja pasar lo que no
// debe. Esta prueba comprueba lo otro: que **lo que se guarda y lo que sube**
// cumple lo prometido. Un filtro perfecto no sirve de nada si la conversación
// acaba legible en el servidor.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { FlatList, Keyboard } from 'react-native';

import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { ErrorApp } from '@shared/errores/erroresApp';
import { MAXIMO_CARACTERES } from '@shared/services/ia/politicaDatos';
import type { ProveedorIa } from '@shared/services/ia/tipos';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { IaContenedor } from '../screens/IaContenedor';

const USUARIO = 'usuario-1';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
/** Lo que el proveedor llegó a ver. Es la mitad de lo que se comprueba aquí. */
let recibido: unknown[] = [];

const proveedorFalso = (respuesta = 'El Salmo 23 habla de eso.'): ProveedorIa => ({
  responder: async (peticion) => {
    recibido.push(peticion);
    return { texto: respuesta };
  },
});

beforeEach(async () => {
  recibido = [];
  bloquear();
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  const almacen = crearAlmacenEnMemoria();
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });
});

afterEach(() => jest.restoreAllMocks());

function montar(proveedor: ProveedorIa = proveedorFalso()) {
  return renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
    >
      <IaContenedor proveedor={proveedor} />
    </ProveedorSincronizacion>,
  );
}

async function escribir(texto: string) {
  fireEvent.changeText(await screen.findByLabelText('¿De qué quieres hablar?'), texto);
  fireEvent.press(screen.getByRole('button', { name: 'Enviar' }));
}

async function autorizar() {
  fireEvent.press(await screen.findByRole('button', { name: 'Permitir enviar esta conversación' }));
}

describe('conversar', () => {
  it('guarda la pregunta y la respuesta, en ese orden', async () => {
    montar();
    await autorizar();
    await escribir('¿Qué dice la Biblia sobre el descanso?');

    expect(await screen.findByText('¿Qué dice la Biblia sobre el descanso?')).toBeTruthy();
    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
  });

  it('sin autorización no se envía nada al proveedor, y la pregunta no se pierde', async () => {
    montar();
    await escribir('¿Cómo oro por mi hermano?');

    // Lo que la persona escribió sigue ahí, guardado en su dispositivo.
    expect(await screen.findByText('¿Cómo oro por mi hermano?')).toBeTruthy();
    expect(recibido).toHaveLength(0);
    // Y se le dice que falta un permiso, no que su pregunta esté mal.
    expect(await screen.findByText(/permiso para enviar/)).toBeTruthy();
  });

  it('al proveedor solo le llega la conversación actual', async () => {
    montar();
    await autorizar();
    await escribir('Estoy cansado últimamente.');
    await screen.findByText('El Salmo 23 habla de eso.');

    const enviado = JSON.stringify(recibido);
    expect(enviado).toContain('Estoy cansado últimamente.');
    // Un solo mensaje de usuario: no se le adjunta el historial de nadie ni
    // contenido de otros módulos.
    expect(enviado.match(/"rol":"usuario"/g)).toHaveLength(1);
  });
});

describe('historial', () => {
  it('se puede volver a una conversación anterior', async () => {
    montar();
    await autorizar();
    await escribir('Hablemos del bautismo.');
    await screen.findByText('El Salmo 23 habla de eso.');

    // Volver a la portada del módulo: la conversación queda en el historial.
    fireEvent.press(screen.getByRole('button', { name: 'Nueva conversación' }));
    expect(await screen.findByText(/Escribe lo que quieras/)).toBeTruthy();

    fireEvent.press(await screen.findByRole('button', { name: 'Hablemos del bautismo.' }));

    expect(await screen.findByText('Hablemos del bautismo.')).toBeTruthy();
    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
  });
});

describe('Modo Crisis', () => {
  it('responde en local y no llama al proveedor', async () => {
    montar();
    await autorizar();
    await escribir('ya no quiero seguir viviendo');

    expect(await screen.findByText(/servicio de emergencias/)).toBeTruthy();
    // El mensaje no salió del dispositivo para ser clasificado por nadie.
    expect(recibido).toHaveLength(0);
  });

  it('funciona sin autorización y sin proveedor disponible', async () => {
    montar({
      responder: async () => {
        throw new Error('sin red');
      },
    });
    await escribir('quiero hacerme daño');

    expect(await screen.findByText(/servicio de emergencias/)).toBeTruthy();
    expect(
      await screen.findByText('Esto necesita a una persona, no a una aplicación.'),
    ).toBeTruthy();
  });

  it('no afirma que haya nadie vigilando la conversación', async () => {
    montar();
    await escribir('no aguanto más, quiero morirme');

    // El Documento 6 lo prohíbe salvo que exista un servicio humano real.
    const texto = await screen.findByText(/servicio de emergencias/);
    expect(String(texto.props.children)).toContain('aquí no hay nadie leyendo');
  });
});

describe('lo que ve el servidor', () => {
  it('nada de la conversación viaja legible', async () => {
    montar();
    await autorizar();
    await escribir('Tengo miedo de contarle a mi mujer lo que hice.');
    await screen.findByText('El Salmo 23 habla de eso.');

    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('miedo');
    expect(crudo).not.toContain('mujer');
    expect(crudo).not.toContain('Salmo');
    // Sí ve que existen filas de estos tipos: eso es todo lo que necesita.
    expect(crudo).toContain('ai_messages');
  });
});

describe('borrar la memoria', () => {
  it('borra conversaciones y mensajes, y se nota en la pantalla', async () => {
    montar();
    await autorizar();
    await escribir('Hablemos de perdón.');
    await screen.findByText('El Salmo 23 habla de eso.');

    fireEvent.press(screen.getByRole('button', { name: 'Borrar toda la memoria' }));
    // Se pide confirmación antes: borrar la memoria no puede ser un toque
    // accidental.
    await screen.findByText(
      '¿Borrar todas las conversaciones? Pasarán 30 días en la papelera, por si cambias de idea, y después desaparecerán.',
    );
    fireEvent.press(screen.getAllByRole('button', { name: 'Borrar toda la memoria' })[0]!);

    expect(await screen.findByText(/Escribe lo que quieras/)).toBeTruthy();
    expect(screen.queryByText('Hablemos de perdón.')).toBeNull();

    // Y de verdad: en el almacén no queda ni un mensaje ni una conversación
    // en pie. Borrar solo la cabecera sería una promesa incumplida.
    expect(await sincronizacion.almacen.listar('ai_messages')).toHaveLength(0);
    expect(await sincronizacion.almacen.listar('ai_conversations')).toHaveLength(0);
  });
});

describe('cuando algo falla, se dice', () => {
  const campo = () => screen.getByLabelText('¿De qué quieres hablar?');
  const sinSitio = async (): Promise<never> => {
    throw new Error('disco lleno');
  };

  it('un mensaje que no se pudo guardar sigue en el campo, con el aviso', async () => {
    montar();
    await autorizar();
    const guardar = jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockImplementation(sinSitio);
    await escribir('Hablemos del descanso.');

    expect(await screen.findByText(/No pudimos guardar tu mensaje/)).toBeTruthy();
    expect(campo().props.value).toBe('Hablemos del descanso.');
    expect(recibido).toHaveLength(0);

    // Al volver a intentarlo y salir bien, el aviso se va.
    guardar.mockRestore();
    fireEvent.press(screen.getByRole('button', { name: 'Enviar' }));
    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
    expect(screen.queryByText(/No pudimos guardar tu mensaje/)).toBeNull();
    expect(campo().props.value).toBe('');
  });

  it('la respuesta que llega con la aplicación ya bloqueada se ve, y la pregunta no se pierde', async () => {
    let contestar: (texto: string) => void = () => undefined;
    montar({
      responder: () =>
        new Promise((resolver) => {
          contestar = (texto) => resolver({ texto });
        }),
    });
    await autorizar();
    await escribir('Hablemos del descanso.');
    await waitFor(() =>
      expect(sincronizacion.almacen.listar('ai_messages')).resolves.toHaveLength(1),
    );

    // Sin claves no se puede guardar nada.
    bloquear();
    await act(async () => contestar('El Salmo 23 habla de eso.'));

    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
    expect(screen.getByText('No pudimos guardar esta respuesta en tu teléfono.')).toBeTruthy();
    // La pregunta está en la conversación: repetirla en el campo la duplicaría.
    expect(campo().props.value).toBe('');
    expect(screen.getByRole('button', { name: 'Nueva conversación' })).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Nueva conversación' }));
    expect(await screen.findByText(/Escribe lo que quieras/)).toBeTruthy();
    expect(screen.queryByText('El Salmo 23 habla de eso.')).toBeNull();
  });

  it('borrar la memoria se lleva también lo que no se pudo guardar', async () => {
    montar();
    await autorizar();
    const real = sincronizacion.motor.registrarCambioLocal;
    jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockImplementation(async (cambio) =>
        cambio.metadatos?.role === 'asistente' ? sinSitio() : real(cambio),
      );
    await escribir('Hablemos de perdón.');
    await screen.findByText('No pudimos guardar esta respuesta en tu teléfono.');

    fireEvent.press(screen.getByRole('button', { name: 'Borrar toda la memoria' }));
    fireEvent.press(screen.getByRole('button', { name: 'Borrar toda la memoria' }));

    expect(await screen.findByText(/Escribe lo que quieras/)).toBeTruthy();
    expect(screen.queryByText('El Salmo 23 habla de eso.')).toBeNull();
  });

  it('si no se puede leer lo anterior para preguntar, no se culpa a la pregunta', async () => {
    montar();
    await autorizar();
    const real = sincronizacion.almacen.listar;
    let fallos = 0;
    jest.spyOn(sincronizacion.almacen, 'listar').mockImplementation(async (tipo, opciones) => {
      if (tipo === 'ai_messages' && fallos++ === 0) return sinSitio();
      return real(tipo, opciones);
    });
    await escribir('Hablemos del descanso.');

    expect(await screen.findByText(/no es por lo que has escrito/)).toBeTruthy();
    expect(screen.queryByText(/Prefiero no responder/)).toBeNull();
    expect(recibido).toHaveLength(0);
  });

  it('la ayuda ante una crisis aparece aunque no se pueda guardar nada', async () => {
    montar();
    await screen.findByLabelText('¿De qué quieres hablar?');
    jest.spyOn(sincronizacion.motor, 'registrarCambioLocal').mockImplementation(sinSitio);
    await escribir('ya no quiero seguir viviendo');

    expect(await screen.findByText(/servicio de emergencias/)).toBeTruthy();
    expect(screen.getByText('Esto necesita a una persona, no a una aplicación.')).toBeTruthy();
    // Nada de «inténtalo de nuevo» ni de invitar a escribir otra cosa.
    expect(screen.queryByText(/No pudimos guardar tu mensaje/)).toBeNull();
    expect(screen.queryByText(/Escribe lo que quieras/)).toBeNull();
    expect(campo().props.value).toBe('ya no quiero seguir viviendo');
  });

  it('un servicio caído no se achaca a la conexión ni a la pregunta', async () => {
    montar({
      responder: async () => {
        throw new ErrorApp({
          codigo: 'IA_503',
          categoria: 'servidor',
          claveMensaje: 'ia.sinServicio',
          puedeReintentarse: true,
        });
      },
    });
    await autorizar();
    await escribir('Hablemos del descanso.');

    expect(await screen.findByText(/no es por lo que has escrito/)).toBeTruthy();
    expect(screen.queryByText(/Necesito conexión/)).toBeNull();
    expect(screen.queryByText(/Prefiero no responder/)).toBeNull();
  });

  it('si no se abren las conversaciones se dice, y se puede escribir y reintentar', async () => {
    const listar = jest.spyOn(sincronizacion.almacen, 'listar').mockImplementation(sinSitio);
    montar();

    expect(await screen.findByText('No pudimos abrir tus conversaciones.')).toBeTruthy();
    expect(campo()).toBeTruthy();

    listar.mockRestore();
    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText(/Escribe lo que quieras/)).toBeTruthy();
  });

  it('y lo mismo con los mensajes de una', async () => {
    montar();
    await autorizar();
    await escribir('Hablemos del bautismo.');
    await screen.findByText('El Salmo 23 habla de eso.');
    fireEvent.press(screen.getByRole('button', { name: 'Nueva conversación' }));
    const listar = jest.spyOn(sincronizacion.almacen, 'listar').mockImplementation(sinSitio);
    fireEvent.press(await screen.findByRole('button', { name: 'Hablemos del bautismo.' }));

    expect(await screen.findByText('No pudimos abrir tus conversaciones.')).toBeTruthy();
    listar.mockRestore();
    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
  });

  it('un borrado que falla no parece hecho', async () => {
    montar();
    await autorizar();
    await escribir('Hablemos de perdón.');
    await screen.findByText('El Salmo 23 habla de eso.');
    const eliminar = jest
      .spyOn(sincronizacion.motor, 'registrarEliminacionLocal')
      .mockImplementation(sinSitio);
    const borrar = () =>
      fireEvent.press(screen.getAllByRole('button', { name: 'Borrar toda la memoria' })[0]!);

    borrar();
    borrar();
    expect(await screen.findByText('No pudimos borrarlo todo. Inténtalo de nuevo.')).toBeTruthy();
    expect(screen.getByText('Hablemos de perdón.')).toBeTruthy();

    // La pregunta está debajo de todo: la lista tiene que bajar hasta ella.
    const lista = screen.UNSAFE_getByType(FlatList);
    const bajar = jest.spyOn(lista.instance as FlatList, 'scrollToEnd').mockReturnValue();
    const irAlUltimo = jest.spyOn(lista.instance as FlatList, 'scrollToIndex').mockReturnValue();
    fireEvent(lista, 'contentSizeChange', 390, 900);
    expect(bajar).toHaveBeenCalledTimes(1);
    expect(irAlUltimo).not.toHaveBeenCalled();

    // Cancelar y volver no arrastra el fallo anterior.
    fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    borrar();
    expect(screen.queryByText('No pudimos borrarlo todo. Inténtalo de nuevo.')).toBeNull();

    eliminar.mockRestore();
    borrar();
    expect(await screen.findByText(/Escribe lo que quieras/)).toBeTruthy();
  });

  it('un mensaje que no cabe se avisa antes de enviarlo', async () => {
    montar();
    await autorizar();
    await escribir('a'.repeat(MAXIMO_CARACTERES + 1));

    expect(screen.getByText(/muy largo para enviarlo de una vez/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Enviar' }).props.accessibilityState.disabled).toBe(
      true,
    );
    expect(recibido).toHaveLength(0);
    expect(await sincronizacion.almacen.listar('ai_messages')).toHaveLength(0);
  });
});

describe('cambiar de conversación', () => {
  it('no tira lo que se estaba escribiendo', async () => {
    montar();
    await autorizar();
    await escribir('Hablemos del bautismo.');
    await screen.findByText('El Salmo 23 habla de eso.');
    fireEvent.changeText(screen.getByLabelText('¿De qué quieres hablar?'), 'Y otra cosa');

    fireEvent.press(screen.getByRole('button', { name: 'Nueva conversación' }));

    expect(await screen.findByDisplayValue('Y otra cosa')).toBeTruthy();
  });

  it('espera a que llegue la respuesta que se ha pedido', async () => {
    let contestar: () => void = () => undefined;
    montar({
      responder: () =>
        new Promise((resolver) => {
          contestar = () => resolver({ texto: 'El Salmo 23 habla de eso.' });
        }),
    });
    await autorizar();
    await escribir('Hablemos del bautismo.');
    await waitFor(() =>
      expect(sincronizacion.almacen.listar('ai_messages')).resolves.toHaveLength(1),
    );
    await act(async () => contestar());
    await screen.findByText('El Salmo 23 habla de eso.');

    await escribir('¿Y del perdón?');

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Nueva conversación' }).props.accessibilityState
          .disabled,
      ).toBe(true),
    );
    await waitFor(() =>
      expect(sincronizacion.almacen.listar('ai_messages')).resolves.toHaveLength(3),
    );
    await act(async () => contestar());
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Nueva conversación' }).props.accessibilityState
          .disabled,
      ).toBe(false),
    );
  });
});

describe('la ayuda ante una crisis, a la vista', () => {
  const permiso = () => screen.queryByText(/Para responderte hay que enviar/);

  it('no lleva debajo una petición de permiso, y baja el teclado', async () => {
    const bajar = jest.spyOn(Keyboard, 'dismiss');
    montar();
    await escribir('no aguanto más');

    expect(await screen.findByText(/servicio de emergencias/)).toBeTruthy();
    expect(permiso()).toBeNull();
    expect(bajar).toHaveBeenCalled();

    // Si la conversación sigue por otro lado, vuelve a hacer falta.
    await escribir('¿Qué dice la Biblia sobre el descanso?');
    expect(
      await screen.findByText('Hace falta tu permiso para enviar esta conversación.'),
    ).toBeTruthy();
    expect(permiso()).toBeTruthy();
  });
});
