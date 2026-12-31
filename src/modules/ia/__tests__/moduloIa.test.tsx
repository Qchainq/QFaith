// Recorrido del módulo de IA con el almacén, el motor y el cifrado reales.
//
// La batería de evaluación comprueba que el servicio no deja pasar lo que no
// debe. Esta prueba comprueba lo otro: que **lo que se guarda y lo que sube**
// cumple lo prometido. Un filtro perfecto no sirve de nada si la conversación
// acaba legible en el servidor.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { AppState, Dimensions, Keyboard, type AppStateStatus } from 'react-native';

import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { Ilustracion } from '@shared/components/Ilustracion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { ErrorApp } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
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
import { ProveedorVolver } from '@shared/navigation/volver';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { IaContenedor } from '../screens/IaContenedor';

const { ia } = es;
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
  await olvidarDispositivo(USUARIO);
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

const alLeer = jest.fn();
const campo = () => screen.getByLabelText(ia.campoMensaje);
const boton = (name: string) => screen.queryByRole('button', { name });
const pulsar = async (name: string): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const delMenu = async (opcion: string): Promise<void> => {
  await pulsar(es.comun.masOpciones);
  await pulsar(opcion);
};

const construir = async (): Promise<Sincronizacion> => sincronizacion;
const conLaPantalla = (pantalla: ReactElement | null, salir = jest.fn()) => (
  <ProveedorSincronizacion usuarioId={USUARIO} dispositivoId="dispositivo-1" construir={construir}>
    <ProveedorVolver alVolver={salir}>{pantalla}</ProveedorVolver>
  </ProveedorSincronizacion>
);

const montar = (proveedor: ProveedorIa = proveedorFalso(), salir = jest.fn()) =>
  renderizar(conLaPantalla(<IaContenedor proveedor={proveedor} alLeer={alLeer} />, salir));

/** La primera vez se cuenta qué es antes de escribir. Sin dar el permiso también se puede. */
async function llegarAlCampo() {
  await waitFor(() =>
    expect(boton(ia.ahoraNo) ?? screen.queryByLabelText(ia.campoMensaje)).not.toBeNull(),
  );
  if (boton(ia.ahoraNo) !== null) await pulsar(ia.ahoraNo);
  return screen.findByLabelText(ia.campoMensaje);
}
async function escribir(texto: string) {
  fireEvent.changeText(await llegarAlCampo(), texto);
  fireEvent.press(screen.getByRole('button', { name: ia.enviar }));
}
const autorizar = (): Promise<void> => pulsar(ia.permitir);
/** El aviso de qué sale del teléfono, con su permiso. */
const permiso = () => screen.queryByText(ia.primeraVez.envio.titulo);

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
    // Y se le dice qué falta para contestarla, no que su pregunta esté mal.
    expect(await screen.findByText(ia.primeraVez.envio.titulo)).toBeTruthy();
    expect(await sincronizacion.almacen.listar('ai_messages')).toHaveLength(1);
  });

  it('al dar el permiso se contesta lo que ya se había preguntado, sin repetirlo', async () => {
    montar();
    await escribir('¿Cómo oro por mi hermano?');
    await screen.findByText('¿Cómo oro por mi hermano?');
    fireEvent.changeText(campo(), 'Y por mi hermana');

    await autorizar();

    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
    expect(JSON.stringify(recibido)).toContain('¿Cómo oro por mi hermano?');
    expect(screen.getAllByText('¿Cómo oro por mi hermano?')).toHaveLength(1);
    expect(await sincronizacion.almacen.listar('ai_messages')).toHaveLength(2);
    // Lo que se escribía mientras tanto no se ha enviado.
    expect(campo().props.value).toBe('Y por mi hermana');
    expect(JSON.stringify(recibido)).not.toContain('Y por mi hermana');
  });

  it('dar el permiso sin haber preguntado nada no envía nada', async () => {
    const primera = montar();
    await autorizar();
    await escribir('Hablemos del bautismo.');
    await screen.findByText('El Salmo 23 habla de eso.');
    primera.unmount();
    expect(recibido).toHaveLength(1);

    // Tampoco si se vuelve a una conversación que ya estaba contestada.
    montar();
    await autorizar();
    fireEvent.press(await screen.findByRole('button', { name: 'Hablemos del bautismo.' }));
    await screen.findByText('El Salmo 23 habla de eso.');
    await act(async () => new Promise((resolver) => setTimeout(resolver, 20)));
    expect(recibido).toHaveLength(1);
  });

  it('y al volver a una sin contestar, basta con el permiso', async () => {
    const primera = montar();
    await escribir('Hablemos del bautismo.');
    await screen.findByText('Hablemos del bautismo.');
    primera.unmount();

    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Hablemos del bautismo.' }));
    await screen.findByRole('header', { name: ia.titulo });
    await autorizar();

    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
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

describe('antes de dar permiso', () => {
  it('la primera vez se cuenta qué es y qué no, y no se promete que nadie lo lee', async () => {
    montar();
    expect(await screen.findByText(ia.primeraVez.titulo)).toBeTruthy();
    for (const parte of [ia.primeraVez.estudiar, ia.primeraVez.autoridad, ia.primeraVez.envio]) {
      expect(screen.getByText(parte.titulo)).toBeTruthy();
      expect(screen.getByText(parte.texto)).toBeTruthy();
    }
    expect(screen.queryByText(/Nadie más/)).toBeNull();

    await autorizar();
    expect(await screen.findByText(ia.sinMensajes.titulo)).toBeTruthy();
    expect(screen.getByText(ia.soloEsta)).toBeTruthy();
    // Que no es una autoridad espiritual no deja de estar a la vista.
    expect(screen.getByText(ia.descripcion)).toBeTruthy();
  });

  it('con «Ahora no» se escribe igual, y se dice que no sale nada', async () => {
    montar();
    await pulsar(ia.ahoraNo);
    expect(await screen.findByLabelText(ia.campoMensaje)).toBeTruthy();
    expect(screen.getByText(ia.nadaSale)).toBeTruthy();
    expect(permiso()).toBeTruthy();
    // El permiso no compite con la ilustración.
    expect(screen.UNSAFE_queryByType(Ilustracion)).toBeNull();
  });

  it('a quien ya habló no se le tapa nada: el permiso se pide encima de sus conversaciones', async () => {
    const primera = montar();
    await escribir('Hablemos del bautismo.');
    await screen.findByText('Hablemos del bautismo.');
    primera.unmount();

    montar();
    expect(await screen.findByRole('button', { name: 'Hablemos del bautismo.' })).toBeTruthy();
    expect(boton(ia.ahoraNo)).toBeNull();
    expect(permiso()).toBeTruthy();
  });
});

describe('las sugerencias', () => {
  it('se quedan escritas, y no se envía nada hasta que se quiera', async () => {
    montar();
    await autorizar();
    const { etiqueta, texto } = ia.sugerencias.empezar.pasaje;
    await pulsar(etiqueta);
    expect(campo().props.value).toBe(texto);
    expect(recibido).toHaveLength(0);
    // Con algo escrito, otra lo borraría.
    expect(boton(ia.sugerencias.empezar.devocional.etiqueta)).toBeNull();

    fireEvent.changeText(campo(), '');
    expect(await screen.findByRole('button', { name: etiqueta })).toBeTruthy();
  });

  it('con una respuesta delante son otras, para seguir', async () => {
    montar();
    await autorizar();
    await escribir('Hablemos del bautismo.');
    await screen.findByText('El Salmo 23 habla de eso.');
    expect(
      await screen.findByRole('button', { name: ia.sugerencias.seguir.sencillo.etiqueta }),
    ).toBeTruthy();
    expect(boton(ia.sugerencias.empezar.pasaje.etiqueta)).toBeNull();
  });

  it('en un teléfono bajo con la letra grande dejan su sitio a la respuesta', async () => {
    const ventana = jest
      .spyOn(Dimensions, 'get')
      .mockReturnValue({ width: 320, height: 568, scale: 2, fontScale: 1.6 });
    try {
      montar();
      await autorizar();
      // Antes de la primera pregunta no hay nada que tapar.
      expect(await screen.findByText(ia.descripcion)).toBeTruthy();
      expect(boton(ia.sugerencias.empezar.pasaje.etiqueta)).toBeTruthy();

      await escribir('Hablemos del bautismo.');
      await screen.findByText('El Salmo 23 habla de eso.');
      await waitFor(() => expect(screen.queryByText(ia.pensando)).toBeNull());
      expect(boton(ia.sugerencias.seguir.sencillo.etiqueta)).toBeNull();
      // Que no es una autoridad espiritual se sigue leyendo, con menos palabras.
      expect(screen.queryByText(ia.descripcion)).toBeNull();
      expect(screen.getByText(ia.descripcionBreve)).toBeTruthy();
    } finally {
      ventana.mockRestore();
    }
  });

  it('sin el permiso no se ofrecen', async () => {
    montar();
    await llegarAlCampo();
    expect(boton(ia.sugerencias.empezar.pasaje.etiqueta)).toBeNull();
  });
});

describe('los pasajes que nombra', () => {
  it('se pueden abrir desde la respuesta, y los que nombra quien pregunta no estorban', async () => {
    montar();
    await autorizar();
    await escribir('¿Qué dice Juan 3:16?');
    await pulsar(ia.leerPasaje.replace('{{pasaje}}', 'Salmo 23'));
    expect(alLeer).toHaveBeenCalledWith(expect.objectContaining({ libro: 'PSA', capitulo: 23 }));
    expect(screen.getAllByRole('button', { name: /^Leer/ })).toHaveLength(1);
  });
});

it('los signos de formato de una respuesta no se ven, y los que escribe la persona sí', async () => {
  montar(proveedorFalso('**Lee** el Salmo 23.'));
  await autorizar();
  await escribir('¿Qué es **esto**?');
  expect(await screen.findByText('Lee el Salmo 23.')).toBeTruthy();
  expect(screen.getByText('¿Qué es **esto**?')).toBeTruthy();
});

describe('historial', () => {
  it('se puede volver a una conversación anterior', async () => {
    montar();
    await autorizar();
    await escribir('Hablemos del bautismo.');
    await screen.findByText('El Salmo 23 habla de eso.');

    // Volver a la portada del módulo: la conversación queda en el historial.
    await delMenu(ia.nuevaConversacion);
    expect(await screen.findByText(ia.anteriores)).toBeTruthy();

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
    // Y cómo hacerlo, sin salir de aquí. Nada más que leer ni que seguir hablando.
    expect(boton(es.ayuda.ahora.escribir)).not.toBeNull();
    expect(screen.queryByRole('button', { name: /^Leer/ })).toBeNull();
    expect(boton(ia.sugerencias.seguir.sencillo.etiqueta)).toBeNull();
  });

  it('no afirma que haya nadie vigilando la conversación', async () => {
    montar();
    await escribir('no aguanto más, quiero morirme');

    // El Documento 6 lo prohíbe salvo que exista un servicio humano real.
    const texto = await screen.findByText(/servicio de emergencias/);
    expect(String(texto.props.children)).toContain('aquí no hay nadie leyendo');
  });
});

describe('después de una crisis', () => {
  it('nada de lo que se escribió sale con la pregunta siguiente', async () => {
    montar();
    await autorizar();
    await escribir('ya no quiero seguir viviendo');
    await screen.findByText(/servicio de emergencias/);
    await escribir('¿Qué dice la Biblia sobre el descanso?');

    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
    expect(recibido).toHaveLength(1);
    expect(JSON.stringify(recibido)).not.toMatch(/seguir viviendo|emergencias de tu país/);
  });

  it('ni al dar el permiso más tarde', async () => {
    montar();
    await escribir('ya no quiero seguir viviendo');
    await screen.findByText(/servicio de emergencias/);
    await escribir('¿Qué dice la Biblia sobre el descanso?');
    await screen.findByText(ia.primeraVez.envio.titulo);
    await autorizar();

    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
    expect(JSON.stringify(recibido)).not.toContain('seguir viviendo');
  });

  it('al servidor no le llega ni que la hubo', async () => {
    montar();
    await escribir('ya no quiero seguir viviendo');
    await screen.findByText(/servicio de emergencias/);
    await sincronizacion.motor.sincronizar();

    expect(JSON.stringify(servidor.filas())).toContain('ai_messages');
    expect(JSON.stringify(servidor.filas())).not.toContain('crisis');
  });
});

describe('preguntar por un tema difícil', () => {
  it('se contesta, con alguien con quien hablar a mano', async () => {
    montar(proveedorFalso('La Biblia cuenta varios casos, y no los usa para condenar.'));
    await autorizar();
    await escribir('¿Qué dice la Biblia del suicidio?');

    expect(await screen.findByText(/La Biblia cuenta varios casos/)).toBeTruthy();
    expect(screen.getByText(ia.ayudaAlLado)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: es.ayuda.ahora.escribir })).toHaveLength(1);
    expect(screen.queryByText(/servicio de emergencias/)).toBeNull();
  });

  it('la ayuda está aunque no haya permiso ni respuesta', async () => {
    montar();
    await escribir('¿Qué dice la Biblia del suicidio?');

    expect(await screen.findByText(ia.ayudaAlLado)).toBeTruthy();
    expect(recibido).toHaveLength(0);
  });
});

describe('una respuesta que no cupo entera', () => {
  it('se dice, y se puede pedir que siga', async () => {
    montar({
      responder: async (peticion) => {
        recibido.push(peticion);
        return recibido.length === 1
          ? { texto: 'Primera parte', cortada: true }
          : { texto: 'Y el final.' };
      },
    });
    await autorizar();
    await escribir('Prepárame un devocional largo.');
    expect(await screen.findByText(ia.cortada)).toBeTruthy();

    const { etiqueta, texto } = ia.sugerencias.seguir.continuar;
    await pulsar(etiqueta);
    expect(campo().props.value).toBe(texto);
    await pulsar(ia.enviar);
    expect(await screen.findByText('Y el final.')).toBeTruthy();
    // El aviso es de la pantalla: el modelo recibe solo lo que escribió.
    expect(JSON.stringify(recibido)).not.toContain(ia.cortada);
    await waitFor(() => expect(boton(etiqueta)).toBeNull());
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

    await delMenu(ia.borrarMemoria);
    // Se pide confirmación antes: borrar la memoria no puede ser un toque
    // accidental.
    await screen.findByText(ia.confirmarBorrado);
    await pulsar(ia.borrarTodo);

    expect(await screen.findByText(ia.sinMensajes.titulo)).toBeTruthy();
    expect(screen.queryByText('Hablemos de perdón.')).toBeNull();

    // Y de verdad: en el almacén no queda ni un mensaje ni una conversación
    // en pie. Borrar solo la cabecera sería una promesa incumplida.
    expect(await sincronizacion.almacen.listar('ai_messages')).toHaveLength(0);
    expect(await sincronizacion.almacen.listar('ai_conversations')).toHaveLength(0);
  });
});

describe('cuando algo falla, se dice', () => {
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
    await delMenu(ia.nuevaConversacion);
    expect(await screen.findByText(ia.sinMensajes.titulo)).toBeTruthy();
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

    await delMenu(ia.borrarMemoria);
    await pulsar(ia.borrarTodo);

    expect(await screen.findByText(ia.sinMensajes.titulo)).toBeTruthy();
    expect(screen.queryByText('El Salmo 23 habla de eso.')).toBeNull();
  });

  it('si no se puede leer lo anterior para preguntar, no se culpa a la pregunta', async () => {
    montar();
    await autorizar();
    const real = sincronizacion.almacen.listar;
    let fallos = 0;
    let anterior = '';
    jest.spyOn(sincronizacion.almacen, 'listar').mockImplementation(async (tipo, opciones) => {
      // Con la pregunta ya guardada, y sin contar la lista de conversaciones, que lee las dos.
      const paraPreguntar = tipo === 'ai_messages' && anterior !== 'ai_conversations';
      anterior = tipo;
      const lo = await real(tipo, opciones);
      return paraPreguntar && lo.length > 0 && fallos++ === 0 ? sinSitio() : lo;
    });
    await escribir('Hablemos del descanso.');

    expect(await screen.findByText(/no es por lo que has escrito/)).toBeTruthy();
    expect(screen.queryByText(/Prefiero no responder/)).toBeNull();
    expect(recibido).toHaveLength(0);
  });

  it('la ayuda ante una crisis aparece aunque no se pueda guardar nada', async () => {
    montar();
    await llegarAlCampo();
    jest.spyOn(sincronizacion.motor, 'registrarCambioLocal').mockImplementation(sinSitio);
    await escribir('ya no quiero seguir viviendo');

    expect(await screen.findByText(/servicio de emergencias/)).toBeTruthy();
    expect(screen.getByText('Esto necesita a una persona, no a una aplicación.')).toBeTruthy();
    // Nada de «inténtalo de nuevo» ni de invitar a escribir otra cosa.
    expect(screen.queryByText(/No pudimos guardar tu mensaje/)).toBeNull();
    expect(screen.queryByText(ia.sinMensajes.titulo)).toBeNull();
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

  it('una pregunta sin respuesta se puede reintentar, ahora o al volver', async () => {
    let falla = true;
    const proveedor: ProveedorIa = {
      responder: async (peticion) => {
        recibido.push(peticion);
        if (falla) throw new Error('sin red');
        return { texto: 'El Salmo 23 habla de eso.' };
      },
    };
    const primera = montar(proveedor);
    await autorizar();
    await escribir('Hablemos del descanso.');
    expect(await screen.findByText(ia.sinConexion)).toBeTruthy();
    // No es un mensaje: no se queda en la conversación.
    expect(await sincronizacion.almacen.listar('ai_messages')).toHaveLength(1);
    await pulsar(es.comun.reintentar);
    expect(await screen.findByText(ia.sinConexion)).toBeTruthy();
    primera.unmount();

    montar(proveedor);
    await autorizar();
    fireEvent.press(await screen.findByRole('button', { name: 'Hablemos del descanso.' }));
    expect(await screen.findByText(ia.sinContestar)).toBeTruthy();
    falla = false;
    await pulsar(es.comun.reintentar);

    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
    expect(boton(es.comun.reintentar)).toBeNull();
    expect(screen.getAllByText('Hablemos del descanso.')).toHaveLength(1);
    expect(JSON.stringify(recibido.at(-1))).not.toContain(ia.sinConexion);
  });

  it('si no se abren las conversaciones se dice, y se puede escribir y reintentar', async () => {
    const listar = jest.spyOn(sincronizacion.almacen, 'listar').mockImplementation(sinSitio);
    montar();

    expect(await screen.findByText('No pudimos abrir tus conversaciones.')).toBeTruthy();
    expect(campo()).toBeTruthy();

    listar.mockRestore();
    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    // Ya se sabe que no había ninguna: es la primera vez.
    expect(await screen.findByText(ia.primeraVez.titulo)).toBeTruthy();
  });

  it('y lo mismo con los mensajes de una', async () => {
    montar();
    await autorizar();
    await escribir('Hablemos del bautismo.');
    await screen.findByText('El Salmo 23 habla de eso.');
    await delMenu(ia.nuevaConversacion);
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
    const fallo = () => screen.queryByText(ia.errores.borrado);

    await delMenu(ia.borrarMemoria);
    await pulsar(ia.borrarTodo);
    expect(await screen.findByText(ia.errores.borrado)).toBeTruthy();
    expect(screen.getByText('Hablemos de perdón.')).toBeTruthy();

    // Cerrar y volver no arrastra el fallo anterior.
    await pulsar(es.comun.cerrar);
    await delMenu(ia.borrarMemoria);
    expect(fallo()).toBeNull();

    eliminar.mockRestore();
    await pulsar(ia.borrarTodo);
    expect(await screen.findByText(ia.sinMensajes.titulo)).toBeTruthy();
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

describe('lo que se escribe y no se envía', () => {
  const oyentes = new Set<(estado: AppStateStatus) => void>();
  const aMedias = () => sincronizacion.almacen.obtenerBorrador('ai_messages', 'nuevo');

  beforeEach(() => {
    oyentes.clear();
    jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
      oyentes.add(oyente);
      return { remove: () => oyentes.delete(oyente) };
    });
  });
  async function dejarSinEnviar(texto: string): Promise<void> {
    const montada = montar();
    fireEvent.changeText(await llegarAlCampo(), texto);
    await act(async () => oyentes.forEach((oyente) => oyente('background')));
    await waitFor(async () => expect(await aMedias()).not.toBeNull());
    montada.unmount();
  }

  it('sigue en el campo al volver a abrir la aplicación, y en el teléfono va cifrado', async () => {
    await dejarSinEnviar('Llevo días dándole vueltas');
    expect(JSON.stringify(await aMedias())).not.toContain('vueltas');

    montar();

    expect(await screen.findByDisplayValue('Llevo días dándole vueltas')).toBeTruthy();
    // Ni se envía ni se guarda en ninguna conversación hasta que se quiera.
    expect(recibido).toHaveLength(0);
    expect(await sincronizacion.almacen.listar('ai_messages')).toHaveLength(0);
  });

  it('al enviarlo deja de estar a medias', async () => {
    await dejarSinEnviar('Llevo días dándole vueltas');
    montar();
    await screen.findByDisplayValue('Llevo días dándole vueltas');

    fireEvent.press(screen.getByRole('button', { name: 'Enviar' }));

    await waitFor(() => expect(campo().props.value).toBe(''));
    await waitFor(async () => expect(await aMedias()).toBeNull());
  });

  it('si no se puede abrir se dice, y se puede dejar de ver', async () => {
    await dejarSinEnviar('Llevo días dándole vueltas');
    const guardado = (await aMedias())!;
    await sincronizacion.almacen.guardarBorrador({
      ...guardado,
      sobre: { ...guardado.sobre, encryptedPayload: guardado.sobre.nonce },
    });

    montar();
    expect(await screen.findByText(/algo a medio escribir que no se puede abrir/)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Descartarlo' }));

    await waitFor(async () => expect(await aMedias()).toBeNull());
    expect(screen.queryByText(/algo a medio escribir que no se puede abrir/)).toBeNull();
  });

  it('si no se puede ni leer, quien pide ayuda la recibe igual', async () => {
    jest
      .spyOn(sincronizacion.almacen, 'obtenerBorrador')
      .mockRejectedValue(new Error('disco roto'));
    montar();

    await escribir('ya no quiero seguir viviendo');

    expect(await screen.findByText(/servicio de emergencias/)).toBeTruthy();
  });
});

describe('cambiar de conversación', () => {
  it('no tira lo que se estaba escribiendo', async () => {
    montar();
    await autorizar();
    await escribir('Hablemos del bautismo.');
    await screen.findByText('El Salmo 23 habla de eso.');
    fireEvent.changeText(campo(), 'Y otra cosa');

    await delMenu(ia.nuevaConversacion);

    expect(await screen.findByText(ia.anteriores)).toBeTruthy();
    expect(await screen.findByDisplayValue('Y otra cosa')).toBeTruthy();
  });

  it('de una conversación se vuelve a la lista, y de la lista se sale', async () => {
    const salir = jest.fn();
    montar(proveedorFalso(), salir);
    await autorizar();
    await escribir('Hablemos del bautismo.');
    await screen.findByText('El Salmo 23 habla de eso.');

    await pulsar(es.comun.volver);
    expect(await screen.findByText(ia.anteriores)).toBeTruthy();
    expect(salir).not.toHaveBeenCalled();
    await pulsar(es.comun.volver);
    expect(salir).toHaveBeenCalledTimes(1);
  });

  it('irse mientras contesta no deja lo enviado como si estuviera sin enviar', async () => {
    let contestar: () => void = () => undefined;
    const primera = montar({
      responder: () =>
        new Promise((resolver) => {
          contestar = () => resolver({ texto: 'El Salmo 23 habla de eso.' });
        }),
    });
    await autorizar();
    await escribir('Hablemos del bautismo.');
    // Se ve ya en la conversación, y el campo queda libre.
    expect(await screen.findByText(ia.pensando)).toBeTruthy();
    expect(await screen.findByText('Hablemos del bautismo.')).toBeTruthy();
    expect(campo().props.value).toBe('');
    primera.unmount();
    await act(async () => contestar());
    await waitFor(() =>
      expect(sincronizacion.almacen.listar('ai_messages')).resolves.toHaveLength(2),
    );

    montar();
    expect((await llegarAlCampo()).props.value).toBe('');
    await pulsar('Hablemos del bautismo.');
    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
  });

  it('al volver mientras contesta sigue pensando, y no se puede preguntar dos veces', async () => {
    let contestar: () => void = () => undefined;
    const responder = jest.fn(
      () =>
        new Promise<{ texto: string }>((resolver) => {
          contestar = () => resolver({ texto: 'El Salmo 23 habla de eso.' });
        }),
    );
    const pantalla = <IaContenedor proveedor={{ responder }} />;
    const { rerender } = montar({ responder });
    await autorizar();
    await escribir('Hablemos del bautismo.');
    await waitFor(() => expect(responder).toHaveBeenCalledTimes(1));

    rerender(conLaPantalla(null));
    rerender(conLaPantalla(pantalla));
    // Está en la lista aunque sea nueva, y no sale otra vez la presentación.
    await pulsar('Hablemos del bautismo.');
    expect(await screen.findByText(ia.pensando)).toBeTruthy();
    expect(permiso()).toBeNull();

    await act(async () => contestar());
    expect(await screen.findByText('El Salmo 23 habla de eso.')).toBeTruthy();
    expect(screen.queryByText(ia.pensando)).toBeNull();
    expect(responder).toHaveBeenCalledTimes(1);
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
    expect(await screen.findByText(ia.pensando)).toBeTruthy();
    await pulsar(es.comun.masOpciones);
    expect(await screen.findByRole('button', { name: ia.borrarMemoria })).toBeTruthy();
    expect(boton(ia.nuevaConversacion)).toBeNull();

    await waitFor(() =>
      expect(sincronizacion.almacen.listar('ai_messages')).resolves.toHaveLength(3),
    );
    await act(async () => contestar());
    expect(await screen.findByRole('button', { name: ia.nuevaConversacion })).toBeTruthy();
  });
});

describe('la ayuda ante una crisis, a la vista', () => {
  it('no lleva debajo una petición de permiso, y baja el teclado', async () => {
    const bajar = jest.spyOn(Keyboard, 'dismiss');
    montar();
    await escribir('no aguanto más');

    expect(await screen.findByText(/servicio de emergencias/)).toBeTruthy();
    expect(permiso()).toBeNull();
    expect(bajar).toHaveBeenCalled();

    // Si la conversación sigue por otro lado, vuelve a hacer falta.
    await escribir('¿Qué dice la Biblia sobre el descanso?');
    await screen.findByText('¿Qué dice la Biblia sobre el descanso?');
    expect(permiso()).toBeTruthy();
  });
});
