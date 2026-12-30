// Recorrido del módulo con el almacén, el motor y el cifrado reales.
//
// Comprueba lo que ninguna prueba de unidad puede: que la pantalla, los
// hooks, el caso de uso y el repositorio encajan, y que lo que sube al
// servidor sigue siendo ilegible después de pasar por todos ellos.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import { diaElegido, elegirDia } from '@shared/testing/calendario';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { personasPuestas, ponerPersonas } from '@shared/testing/fichas';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import type { BorradorMemorial } from '../models/memorial';
import { MemorialContenedor } from '../screens/MemorialContenedor';

const { memorial } = es;
const USUARIO = 'usuario-1';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  fingirHoy('2026-04-20T15:00:00.000Z');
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
afterEach(() => jest.useRealTimers());

interface Llegada {
  readonly borradorInicial?: BorradorMemorial;
  readonly porSeguir?: PorSeguir;
}
const enElMemorial = (llegada: Llegada = {}) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <MemorialContenedor {...llegada} />
  </ProveedorSincronizacion>
);
const construir = async (): Promise<Sincronizacion> => sincronizacion;
const montar = (llegada: Llegada = {}) => renderizar(enElMemorial(llegada));

const pulsar = async (name: string | RegExp): Promise<void> =>
  void fireEvent.press(await screen.findByRole('button', { name }));
const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
const enLaLista = () => screen.findByRole('header', { name: memorial.titulo });

/** El «+» de la barra, con el memorial delante. */
async function abrirUnoNuevo(montada: ReturnType<typeof montar>): Promise<void> {
  await enLaLista();
  await act(async () => montada.rerender(enElMemorial({ porSeguir: { clave: 'nuevo' } })));
  await screen.findByLabelText(memorial.campoTitulo);
}

async function anotar(
  montada: ReturnType<typeof montar>,
  campos: { titulo: string; relato?: string; personas?: string; fecha?: string },
) {
  await abrirUnoNuevo(montada);
  fireEvent.changeText(screen.getByLabelText(memorial.campoTitulo), campos.titulo);
  if (campos.relato !== undefined) {
    fireEvent.changeText(screen.getByLabelText(memorial.campoRelato), campos.relato);
  }
  if (campos.personas !== undefined) ponerPersonas(campos.personas);
  if (campos.fecha === '') await quitarFecha();
  else if (campos.fecha !== undefined) elegirDia(memorial.campoFecha, campos.fecha);
  await pulsar('Guardar');
}
async function quitarFecha(): Promise<void> {
  await pulsar(/^¿Qué día fue\?/);
  await pulsar(es.calendario.quitar);
}

const pedir = (titulo: string) =>
  crearRepositorioOracion({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    claveOracion: () => claveDeDominio('oracion'),
    claveHash: () => clavesDerivadas().claveHash,
  }).guardar({
    titulo,
    detalle: '',
    personas: [],
  });

describe('guardar un recuerdo', () => {
  it('se invita a guardar el primero, sin reprochar nada', async () => {
    montar();
    expect(await screen.findByText(memorial.sinMemorialesTitulo)).toBeTruthy();
    expect(screen.getByText(memorial.sinMemoriales)).toBeTruthy();
    // Sin ninguno no hay nada que filtrar.
    expect(boton(memorial.soloFavoritos)).toBeNull();

    await pulsar(memorial.escribir);
    expect(await screen.findByRole('header', { name: memorial.nuevo })).toBeTruthy();
    expect(diaElegido(memorial.campoFecha)).toBe('2026-04-20');
  });

  it('los de este año van sin decirlo, y los de otros en el suyo', async () => {
    const montada = montar();
    await anotar(montada, {
      titulo: 'Volvió a hablarme mi padre',
      relato: 'Me llamó él, después de cuatro años.',
      fecha: '2026-03-14',
    });
    expect(await screen.findByText('Me llamó él, después de cuatro años.')).toBeTruthy();
    expect(screen.queryByRole('header', { name: '2026' })).toBeNull();
    expect(screen.getByText(/^1 piedra de este año/)).toBeTruthy();
    // El número y el mes de al lado son dibujo: el día se dice con el recuerdo.
    expect(boton('Volvió a hablarme mi padre')?.props.accessibilityValue.text).toBe(
      '14 de marzo de 2026',
    );

    await anotar(montada, { titulo: 'Aquel verano', fecha: '2019-08-02' });
    expect(await screen.findByRole('header', { name: '2019' })).toBeTruthy();
    expect(screen.getByText(/^2 piedras\. /)).toBeTruthy();
  });

  it('a uno ya guardado se le puede cambiar la fecha, y quitar', async () => {
    const montada = montar();
    await anotar(montada, { titulo: 'Volvió a llamar', fecha: '2026-03-14' });

    await pulsar('Volvió a llamar');
    await screen.findByRole('button', { name: '¿Qué día fue?: 14 de marzo de 2026' });
    elegirDia(memorial.campoFecha, '2019-08-02');
    await pulsar('Guardar');
    expect(await screen.findByRole('header', { name: '2019' })).toBeTruthy();

    await pulsar('Volvió a llamar');
    await screen.findByLabelText(memorial.campoTitulo);
    await quitarFecha();
    await pulsar('Guardar');
    // Sin fecha va a su propio tramo, no al año en curso.
    expect(await screen.findByRole('header', { name: memorial.sinFecha })).toBeTruthy();
    expect(screen.queryByRole('header', { name: '2019' })).toBeNull();
    expect(boton('Volvió a llamar')?.props.accessibilityValue.text).toBeUndefined();
  });

  it('las personas se ponen de una en una, y se quitan tocándolas', async () => {
    const montada = montar();
    await abrirUnoNuevo(montada);
    ponerPersonas('Marta, Luis');
    expect(personasPuestas(memorial.campoPersonas)).toBe('Marta, Luis');
    await pulsar(es.oracion.quitarPersona.replace('{{nombre}}', 'Marta'));
    expect(personasPuestas(memorial.campoPersonas)).toBe('Luis');
  });

  it('lo que se pide con otro a medias se abre al guardarlo', async () => {
    const montada = montar();
    await anotar(montada, { titulo: 'El primero' });
    await screen.findByText('El primero');
    const id = (await sincronizacion.almacen.listar('memorials'))[0]!.id;

    await abrirUnoNuevo(montada);
    fireEvent.changeText(screen.getByLabelText(memorial.campoTitulo), 'El segundo');
    await act(async () => montada.rerender(enElMemorial({ porSeguir: { clave: id } })));
    expect(screen.getByLabelText(memorial.campoTitulo).props.value).toBe('El segundo');
    await pulsar('Guardar');
    expect(await screen.findByDisplayValue('El primero')).toBeTruthy();
  });

  it('un título vacío no guarda nada y lo dice sin culpar a nadie', async () => {
    const montada = montar();
    await anotar(montada, { titulo: '   ', relato: 'Algo' });

    expect(await screen.findByText(memorial.errores.tituloVacio)).toBeTruthy();
    // Sigue en el editor: lo escrito no se pierde.
    expect(screen.getByLabelText(memorial.campoRelato).props.value).toBe('Algo');
  });

  it('eliminarlo lo quita de la lista, y va a la papelera', async () => {
    const montada = montar();
    await anotar(montada, { titulo: 'Para borrar' });
    await pulsar('Para borrar');
    await pulsar(memorial.eliminar);
    await enLaLista();
    await esperarQueSeVaya(() => boton('Para borrar'));
    const [enLaPapelera] = await sincronizacion.almacen.listar('memorials', {
      incluirEliminados: true,
    });
    expect(enLaPapelera?.eliminadoEn).not.toBeNull();
  });
});

describe('de una petición', () => {
  it('llega con el título puesto y el relato por escribir', async () => {
    const { id } = await pedir('Por el trabajo de mi hermana');
    montar({
      borradorInicial: {
        peticionId: id,
        titulo: 'Por el trabajo de mi hermana',
        relato: '',
        personas: ['Marta'],
        ocurrioEl: '2026-04-02',
      },
    });

    // Se dice de cuál viene, para que nadie se pregunte por qué aparece un texto que no
    // acaba de escribir.
    expect(await screen.findByRole('button', { name: memorial.peticion.quitar })).toBeTruthy();
    expect(screen.getByLabelText(memorial.campoTitulo).props.value).toBe(
      'Por el trabajo de mi hermana',
    );
    expect(personasPuestas(memorial.campoPersonas)).toBe('Marta');

    fireEvent.changeText(screen.getByLabelText(memorial.campoRelato), 'La llamaron ayer.');
    await pulsar('Guardar');

    expect(await screen.findByText('La llamaron ayer.')).toBeTruthy();
    // Con el mismo título, repetirlo no diría nada.
    expect(screen.getByText(memorial.deUnaPeticion)).toBeTruthy();
  });

  it('se le puede poner al recuerdo, y quitársela', async () => {
    await pedir('Por mi madre');
    const montada = montar();
    await abrirUnoNuevo(montada);
    fireEvent.changeText(screen.getByLabelText(memorial.campoTitulo), 'Salió del hospital');
    await pulsar(memorial.peticion.elegir);
    await pulsar('Por mi madre');
    await screen.findByRole('button', { name: memorial.peticion.quitar });
    await pulsar('Guardar');
    expect(
      await screen.findByText(memorial.deTuPeticion.replace('{{titulo}}', 'Por mi madre')),
    ).toBeTruthy();

    await pulsar('Salió del hospital');
    await pulsar(memorial.peticion.quitar);
    expect(await screen.findByRole('button', { name: memorial.peticion.elegir })).toBeTruthy();
    await pulsar('Guardar');
    await enLaLista();
    await esperarQueSeVaya(() => screen.queryByText(/De tu petición/));
  });

  it('si ya no está, el recuerdo sigue diciendo que vino de una', async () => {
    const { id } = await pedir('Por mi madre');
    await sincronizacion.motor.registrarEliminacionLocal('prayers', id);
    montar({
      borradorInicial: {
        peticionId: id,
        titulo: 'Salió del hospital',
        relato: '',
        personas: [],
        ocurrioEl: null,
      },
    });
    expect(await screen.findByText(memorial.peticion.yaNoEsta)).toBeTruthy();
  });

  it('sin ninguna escrita se dice, y de muchas se enseñan unas pocas', async () => {
    const vacia = montar();
    await abrirUnoNuevo(vacia);
    await pulsar(memorial.peticion.elegir);
    expect(await screen.findByText(memorial.peticion.ninguna)).toBeTruthy();
    vacia.unmount();

    for (let i = 1; i <= 13; i += 1) await pedir(`Petición ${i}`);
    await abrirUnoNuevo(montar());
    await pulsar(memorial.peticion.elegir);
    await screen.findByRole('button', { name: memorial.peticion.verMas });
    expect(screen.getAllByRole('button', { name: /^Petición/ })).toHaveLength(12);
    await pulsar(memorial.peticion.verMas);
    expect(screen.getAllByRole('button', { name: /^Petición/ })).toHaveLength(13);
  });
});

describe('favoritos', () => {
  const estrella = (titulo: string) =>
    screen.getByRole('switch', { name: memorial.favorito.replace('{{titulo}}', titulo) });

  it('el filtro deja solo los marcados, y se vuelve a ver todo', async () => {
    const montada = montar();
    await anotar(montada, { titulo: 'Uno importante', fecha: '2026-01-01' });
    await screen.findByText('Uno importante');
    await anotar(montada, { titulo: 'Otro cualquiera', fecha: '2026-01-02' });
    await screen.findByText('Otro cualquiera');

    await pulsar(memorial.soloFavoritos);
    expect(await screen.findByText(memorial.sinFavoritos)).toBeTruthy();
    await pulsar(memorial.verTodos);

    fireEvent.press(estrella('Uno importante'));
    await waitFor(() =>
      expect(estrella('Uno importante').props.accessibilityState).toMatchObject({ checked: true }),
    );
    await pulsar(memorial.soloFavoritos);
    await esperarQueSeVaya(() => screen.queryByText('Otro cualquiera'));
    expect(screen.getByText('Uno importante')).toBeTruthy();
  });
});

describe('lo que ve el servidor', () => {
  it('ni el relato ni los nombres viajan legibles', async () => {
    const montada = montar();
    await anotar(montada, {
      titulo: 'Sanó mi madre',
      relato: 'Los resultados salieron limpios.',
      personas: 'Elena',
      fecha: '2026-02-20',
    });
    await screen.findByText('Sanó mi madre');

    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('madre');
    expect(crudo).not.toContain('Elena');
    expect(crudo).not.toContain('resultados');
    // La fecha sí: la necesita para ordenar sin descifrar nada.
    expect(crudo).toContain('2026-02-20');
  });
});
