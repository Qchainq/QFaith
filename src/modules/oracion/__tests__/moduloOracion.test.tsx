// Recorrido del módulo completo, con el cifrado real: pantalla → hook → caso
// de uso → repositorio → base local → motor.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import type { PorSeguir } from '@shared/navigation/tipos';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fechaLegible } from '@shared/i18n/fechas';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { OracionContenedor } from '../screens/OracionContenedor';

const USUARIO = 'usuario-1';
const HOY = new Date().toISOString();
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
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

// Siempre la misma: con otra, el proveedor empezaría de cero.
const construir = async () => sincronizacion;

const modulo = (porSeguir?: PorSeguir) => (
  <ProveedorSincronizacion usuarioId={USUARIO} dispositivoId="dispositivo-1" construir={construir}>
    <OracionContenedor porSeguir={porSeguir} />
  </ProveedorSincronizacion>
);

const montar = () => renderizar(modulo());

async function escribirPeticion(titulo: string, personas = ''): Promise<void> {
  fireEvent.press(await screen.findByRole('button', { name: 'Nueva petición' }));
  fireEvent.changeText(await screen.findByLabelText(/Por qué quieres orar/), titulo);
  if (personas.length > 0) {
    fireEvent.changeText(screen.getByLabelText('Personas'), personas);
  }
  fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
}

describe('vida de una petición', () => {
  it('se escribe y aparece sin pasar por la red', async () => {
    montar();

    await escribirPeticion('Por la salud de Marta', 'Marta Ruiz');

    expect(await screen.findByText('Por la salud de Marta')).toBeTruthy();
    expect(servidor.filas()).toHaveLength(0);
  });

  it('al sincronizar, el servidor no ve el título ni los nombres', async () => {
    montar();
    await escribirPeticion('Por la salud de Marta', 'Marta Ruiz');
    await screen.findByText('Por la salud de Marta');

    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(servidor.filas()).toHaveLength(1);
    expect(crudo).not.toContain('Marta');
    expect(crudo).not.toContain('salud de');
  });

  it('marcarla respondida no la hace desaparecer', async () => {
    montar();
    await escribirPeticion('Por el trabajo de Luis');
    fireEvent.press(await screen.findByRole('button', { name: 'Por el trabajo de Luis' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Marcar como respondida' }));

    // Se sigue en ella, con el día, y en la lista también está. Es lo que después
    // alimenta el memorial: sin el recorrido, una respuesta es un dato suelto.
    expect(await screen.findByText(`Respondida el ${fechaLegible(HOY, 'es')}`)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByText('Por el trabajo de Luis')).toBeTruthy();
    expect(await screen.findByText('Respondida')).toBeTruthy();
  });

  it('una petición respondida se puede volver a activar', async () => {
    montar();
    await escribirPeticion('Por mi familia');
    fireEvent.press(await screen.findByRole('button', { name: 'Por mi familia' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Marcar como respondida' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Volver a activar' }));

    expect(await screen.findByText(/Activa/)).toBeTruthy();
  });

  it('la categoría se puede quitar', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Nueva petición' }));
    fireEvent.changeText(await screen.findByLabelText(/Por qué quieres orar/), 'Por mi familia');
    fireEvent.press(screen.getByRole('button', { name: 'Categoría: Familia' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Familia')).toBeTruthy();

    fireEvent.press(await screen.findByRole('button', { name: 'Por mi familia' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Categoría: Sin categoría' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('button', { name: 'Nueva petición' })).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByText('Familia'));
  });

  it('no deja guardar una petición sin decir por qué', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Nueva petición' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Escribe por qué quieres orar.')).toBeTruthy();
  });

  it('eliminar la retira de la lista pero la deja en la papelera', async () => {
    montar();
    await escribirPeticion('Para borrar');
    fireEvent.press(await screen.findByRole('button', { name: 'Para borrar' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Eliminar' }));

    await esperarQueSeVaya(() => screen.queryByText('Para borrar'));
    const registros = await sincronizacion.almacen.listar('prayers', { incluirEliminados: true });
    expect(registros[0]?.eliminadoEn).not.toBeNull();
  });
});

// Avances: el punto 6 del recorrido end-to-end obligatorio (Documento 14).
//
// Sin ellos, una oración respondida es un interruptor. Con ellos es una
// historia, y es lo que después da sentido a un memorial.
describe('avances de una petición', () => {
  const abrir = async (titulo: string) => {
    await escribirPeticion(titulo);
    fireEvent.press(await screen.findByRole('button', { name: titulo }));
  };

  it('se anotan y quedan visibles en la propia petición', async () => {
    montar();
    await abrir('Por el trabajo de mi hermana');

    fireEvent.changeText(
      await screen.findByLabelText('¿Qué ha pasado?'),
      'La han llamado para una segunda entrevista.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Guardar el avance' }));

    expect(await screen.findByText('La han llamado para una segunda entrevista.')).toBeTruthy();
  });

  it('anotar uno no cierra la petición: se sigue en ella', async () => {
    montar();
    await abrir('Sigo aquí');

    fireEvent.changeText(await screen.findByLabelText('¿Qué ha pasado?'), 'Algo pasó');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar el avance' }));
    await screen.findByText('Algo pasó');

    // El campo del título sigue en pantalla: no se ha vuelto a la lista.
    expect(screen.getByLabelText('¿Por qué quieres orar?')).toBeTruthy();
  });

  it('el campo se limpia solo cuando quedó guardado', async () => {
    montar();
    await abrir('Otra');

    const campo = await screen.findByLabelText('¿Qué ha pasado?');
    fireEvent.changeText(campo, 'Un avance');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar el avance' }));

    await waitFor(() => expect(screen.getByLabelText('¿Qué ha pasado?').props.value).toBe(''));
  });

  it('el estado vacío no reprocha no haber anotado nada', async () => {
    montar();
    await abrir('Recién creada');

    expect(await screen.findByText('Todavía no has anotado nada sobre esta oración.')).toBeTruthy();
  });

  it('el servidor no ve el texto del avance', async () => {
    montar();
    await abrir('Privada');

    fireEvent.changeText(
      await screen.findByLabelText('¿Qué ha pasado?'),
      'Los resultados salieron limpios.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Guardar el avance' }));
    await screen.findByText('Los resultados salieron limpios.');

    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('resultados');
    // Sí ve de qué petición cuelga: lo necesita para ordenarlos sin descifrar.
    expect(crudo).toContain('prayer_updates');
  });

  it('creando una petición nueva no se ofrecen avances', async () => {
    // No hay a qué colgarlos mientras la petición no existe.
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Nueva petición' }));
    await screen.findByLabelText(/Por qué quieres orar/);

    expect(screen.queryByLabelText('¿Qué ha pasado?')).toBeNull();
  });
});

describe('de una oración respondida al Memorial', () => {
  const pulsar = async (name: string) =>
    fireEvent.press(await screen.findByRole('button', { name }));
  const memoriales = () => sincronizacion.almacen.listar('memorials');

  async function responder(titulo = 'Por el trabajo de Luis') {
    await escribirPeticion(titulo, 'Luis Gómez');
    await pulsar(titulo);
    await pulsar('Marcar como respondida');
  }

  it('lleva el título, las personas y el día, y deja el relato por contar', async () => {
    montar();
    await responder();
    await pulsar('Guardarla en tu Memorial');

    expect((await screen.findByLabelText('¿Qué pasó?')).props.value).toBe('Por el trabajo de Luis');
    expect(screen.getByLabelText('Personas (separadas por comas)').props.value).toBe('Luis Gómez');
    expect(screen.getByLabelText('Cuéntalo con tus palabras').props.value).toBe('');
    expect(screen.getByText('Nació de una oración que marcaste respondida.')).toBeTruthy();
    expect(screen.getByRole('button', { name: new RegExp(fechaLegible(HOY, 'es')) })).toBeTruthy();
  });

  it('al guardarlo se vuelve a la oración, y desde ella se abre ese y no otro', async () => {
    montar();
    await responder();
    await pulsar('Guardarla en tu Memorial');
    fireEvent.changeText(
      await screen.findByLabelText('Cuéntalo con tus palabras'),
      'Lo llamaron ayer.',
    );
    await pulsar('Guardar');

    await pulsar('Verla en tu Memorial');
    expect((await screen.findByLabelText('Cuéntalo con tus palabras')).props.value).toBe(
      'Lo llamaron ayer.',
    );
    fireEvent.changeText(screen.getByLabelText('¿Qué pasó?'), 'Luis tiene trabajo');
    await pulsar('Guardar');

    expect(await screen.findByRole('button', { name: 'Verla en tu Memorial' })).toBeTruthy();
    const [peticion] = await sincronizacion.almacen.listar('prayers');
    const guardados = await memoriales();
    expect(guardados.map(({ metadatos }) => metadatos.prayer_id)).toEqual([peticion?.id]);
  });

  it('cancelar vuelve a la oración sin guardar nada', async () => {
    montar();
    await responder();
    await pulsar('Guardarla en tu Memorial');
    await screen.findByLabelText('¿Qué pasó?');
    await pulsar('Cancelar');

    expect(await screen.findByRole('button', { name: 'Guardarla en tu Memorial' })).toBeTruthy();
    expect(await memoriales()).toEqual([]);
  });

  it('cada oración tiene el suyo', async () => {
    montar();
    await responder();
    await pulsar('Guardarla en tu Memorial');
    await screen.findByLabelText('¿Qué pasó?');
    await pulsar('Guardar');
    await screen.findByRole('button', { name: 'Verla en tu Memorial' });
    await pulsar('Volver');

    await responder('Por el viaje');

    expect(await screen.findByRole('button', { name: 'Guardarla en tu Memorial' })).toBeTruthy();
  });

  it('solo se ofrece si está respondida', async () => {
    montar();
    await escribirPeticion('Por mi familia');
    await pulsar('Por mi familia');
    await screen.findByRole('button', { name: 'Archivar' });
    expect(screen.queryByText(/Memorial/)).toBeNull();

    await pulsar('Archivar');
    await pulsar('Por mi familia');
    await screen.findByRole('button', { name: 'Volver a activar' });
    expect(screen.queryByText(/Memorial/)).toBeNull();
    expect(screen.queryByText(/Respondida el/)).toBeNull();
  });

  it('lo que se dijo de no guardar no sigue en los campos', async () => {
    montar();
    await escribirPeticion('Por mi familia');
    await pulsar('Por mi familia');
    fireEvent.changeText(await screen.findByLabelText('Detalles'), 'Mejor no');
    await pulsar('Marcar como respondida');
    await pulsar('Salir sin guardar');

    await screen.findByText(/Respondida el/);
    await waitFor(() => expect(screen.getByLabelText('Detalles').props.value).toBe(''));
  });

  it('con el memorial a medio escribir, abrir otra oración no lo cierra', async () => {
    const { rerender } = montar();
    await escribirPeticion('Por el viaje');
    await screen.findByRole('button', { name: 'Por el viaje' });
    const [{ id } = { id: '' }] = await sincronizacion.almacen.listar('prayers');
    await responder();
    await pulsar('Guardarla en tu Memorial');
    await screen.findByLabelText('¿Qué pasó?');

    fireEvent.changeText(screen.getByLabelText('Cuéntalo con tus palabras'), 'Lo llamaron');
    rerender(modulo({ clave: id }));

    expect(screen.getByLabelText('Cuéntalo con tus palabras').props.value).toBe('Lo llamaron');

    // Sin nada escrito sí: solo se estaba mirando.
    fireEvent.changeText(screen.getByLabelText('Cuéntalo con tus palabras'), '');
    rerender(modulo({ clave: id }));
    expect((await screen.findByLabelText('¿Por qué quieres orar?')).props.value).toBe(
      'Por el viaje',
    );
  });
});
