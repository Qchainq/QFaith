// La papelera, por pantalla y con dos dispositivos de verdad.
//
// Lo que se borra con los repositorios de cada módulo se restaura desde aquí, y
// se mira en los dos cómo queda. Si un módulo cambia lo que se lleva por
// delante al borrar, tiene que notarse en esta prueba.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen } from '@testing-library/react-native';

import { crearRepositorioMarcasBiblicas } from '@modules/biblia/repositories/repositorioMarcasBiblicas';
import type { OrigenArchivo } from '@modules/archivos/models/archivo';
import { crearRepositorioArchivos } from '@modules/archivos/repositories/repositorioArchivos';
import type { BorradorEntrada } from '@modules/diario/models/entradaDiario';
import { crearRepositorioDiario } from '@modules/diario/repositories/repositorioDiario';
import { crearRepositorioHabitos } from '@modules/habitos/repositories/repositorioHabitos';
import { crearRepositorioIa } from '@modules/ia/repositories/repositorioIa';
import { planPropioDePrueba } from '@modules/planes/__tests__/planesDePrueba';
import { crearRepositorioPersonas } from '@modules/personas/repositories/repositorioPersonas';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import type { PuertoRemoto } from '@shared/services/sync/puertoRemoto';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { PapeleraContenedor } from '../screens/PapeleraContenedor';
import { diasQueQuedan, listarPapelera, restaurar } from '../use-cases/papelera';

const USUARIO = 'usuario-1';
const UN_DIA = 86_400_000;
const LEJOS = { traduccionId: 'tr-1', libro: 'JHN', capitulo: 3, versiculo: 16 };

function dispositivo(remoto: PuertoRemoto, nombre: string) {
  const sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto,
    dispositivoId: nombre,
  });
  const { motor, almacen } = sincronizacion;
  const comun = {
    motor,
    almacen,
    usuarioId: USUARIO,
    claveHash: () => clavesDerivadas().claveHash,
  };
  return {
    sincronizacion,
    motor,
    almacen,
    papelera: { motor, almacen, usuarioId: USUARIO, claveDeDominio },
    archivos: crearRepositorioArchivos({
      ...comun,
      local: sincronizacion.almacenamientoLocal,
      remoto: sincronizacion.almacenamientoRemoto,
      claveMedios: () => claveDeDominio('medios'),
      claveEnvoltorio: () => clavesDerivadas().claveEnvoltorio,
    }),
    personas: crearRepositorioPersonas({ ...comun, clave: () => claveDeDominio('agenda') }),
    diario: crearRepositorioDiario({ ...comun, claveDiario: () => claveDeDominio('diario') }),
    habitos: crearRepositorioHabitos({ ...comun, claveHabito: () => claveDeDominio('habito') }),
    ia: crearRepositorioIa({ ...comun, claveIa: () => claveDeDominio('ia') }),
    planes: crearRepositorioSeguimiento({ ...comun, clavePlanes: () => claveDeDominio('planes') }),
    marcas: crearRepositorioMarcasBiblicas({
      ...comun,
      claveNotas: () => claveDeDominio('notaBiblica'),
    }),
  };
}

let servidor: ReturnType<typeof crearServidorEnMemoria>;
let movil: ReturnType<typeof dispositivo>;
let tableta: ReturnType<typeof dispositivo>;
const alVolver = jest.fn();

beforeEach(async () => {
  alVolver.mockClear();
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

const montar = (ahora?: Date) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="movil"
      construir={async () => movil.sincronizacion}
    >
      <PapeleraContenedor alVolver={alVolver} {...(ahora === undefined ? {} : { ahora })} />
    </ProveedorSincronizacion>,
  );

const pulsar = async (nombre: string | RegExp) =>
  fireEvent.press(await screen.findByRole('button', { name: nombre }));

const enLaPapelera = async () =>
  (await listarPapelera(movil.papelera, new Date())).map((x) => x.tipo);

const BORRADOR: BorradorEntrada = {
  titulo: 'Una tarde',
  cuerpo: 'algo escrito',
  etiquetas: [],
  tipo: 'general',
  fecha: '2026-03-01',
};
const HABITO = { titulo: 'Caminar', descripcion: '' };

const entrada = (titulo: string, resto: { protegidaConArca?: boolean } = {}) =>
  movil.diario.guardar({ ...BORRADOR, titulo, ...resto });

describe('lo que hay dentro', () => {
  it('dice qué es, cómo se llama y cuánto le queda', async () => {
    await movil.diario.eliminar((await entrada('Una tarde')).id);
    montar();

    expect(await screen.findByText('Una tarde')).toBeTruthy();
    expect(screen.getByText(/Quedan 30 días$/)).toBeTruthy();
  });

  it('vacía, lo dice', async () => {
    await entrada('Sigue en el diario');
    montar();

    expect(await screen.findByText('No hay nada aquí')).toBeTruthy();
    expect(screen.queryByText('Sigue en el diario')).toBeNull();
    await pulsar('Volver');
    expect(alVolver).toHaveBeenCalledTimes(1);
  });

  it('lo del Arca aparece sin decir cómo se llama', async () => {
    await movil.diario.eliminar((await entrada('Muy mío', { protegidaConArca: true })).id);
    montar();

    expect(await screen.findByText(/Quedan 30 días$/)).toBeTruthy();
    expect(screen.queryByText('Muy mío')).toBeNull();
  });

  it('si no se puede abrir, no dice que esté vacía', async () => {
    movil.almacen.listarEliminados = async () => {
      throw new Error('disco');
    };
    montar();

    expect(
      await screen.findByText('No pudimos abrir la papelera. Lo que hay dentro sigue guardado.'),
    ).toBeTruthy();
  });

  it('lo último que se borró sale primero', async () => {
    const primera = await entrada('Primera');
    const segunda = await entrada('Segunda');
    await movil.diario.eliminar(primera.id);
    await new Promise((listo) => setTimeout(listo, 5));
    await movil.diario.eliminar(segunda.id);

    const titulos = (await listarPapelera(movil.papelera, new Date())).map(
      ({ contenido }) => contenido.titulo,
    );
    expect(titulos).toEqual(['Segunda', 'Primera']);
  });

  it('se vuelve a mirar cada vez que se abre', async () => {
    // Como en la aplicación: lo leído se recuerda un rato.
    const cliente = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
    const abrir = () =>
      renderizar(
        <QueryClientProvider client={cliente}>
          <ProveedorSincronizacion
            usuarioId={USUARIO}
            dispositivoId="movil"
            construir={async () => movil.sincronizacion}
          >
            <PapeleraContenedor alVolver={alVolver} />
          </ProveedorSincronizacion>
        </QueryClientProvider>,
      );
    const primera = abrir();
    await screen.findByText('No hay nada aquí');
    primera.unmount();

    await movil.diario.eliminar((await entrada('Una tarde')).id);
    const segunda = abrir();

    expect(await screen.findByText('Una tarde')).toBeTruthy();
    // En este orden: al desmontar se programa el olvido, y Jest lo esperaría.
    segunda.unmount();
    cliente.clear();
  });

  it('desmarcar un día de un hábito no la llena', async () => {
    const habito = await movil.habitos.guardar(HABITO);
    await movil.habitos.marcarCumplido({ habitoId: habito.id, fecha: '2026-03-01' });
    await movil.habitos.deshacerCumplido(habito.id, '2026-03-01');

    expect(await enLaPapelera()).toEqual([]);
  });

  it('lo que espera una decisión no sale: se decide en su sitio', async () => {
    const { id } = await entrada('Una tarde');
    await movil.motor.sincronizar();
    await tableta.motor.sincronizar();
    await tableta.diario.guardar({ ...BORRADOR, id, cuerpo: 'cambiada' });
    await tableta.motor.sincronizar();
    await movil.diario.eliminar(id);
    await movil.motor.sincronizar();

    expect(await movil.motor.conflictosPendientes()).toHaveLength(1);
    expect(await enLaPapelera()).toEqual([]);
  });
});

describe('cuántos días quedan', () => {
  const borrado = '2026-03-01T10:00:00.000Z';
  const pasados = (dias: number) => new Date(new Date(borrado).getTime() + dias * UN_DIA);

  it.each([
    ['recién borrado', 0, 30],
    ['a las pocas horas', 0.2, 30],
    ['al día siguiente', 1, 29],
    ['el último día', 29.5, 1],
    ['cumplido el plazo', 30, 0],
    ['si este dispositivo llevaba meses sin conexión', 90, 0],
    ['si el reloj de este dispositivo va atrasado', -3, 30],
  ])('%s', (_caso, dias, quedan) => {
    expect(diasQueQuedan(borrado, pasados(dias))).toBe(quedan);
  });

  it('cumplido el plazo no enseña un número', async () => {
    await movil.diario.eliminar((await entrada('Una tarde')).id);
    montar(new Date(Date.now() + 31 * UN_DIA));

    expect(await screen.findByText(/Está a punto de desaparecer$/)).toBeTruthy();
  });
});

describe('restaurar', () => {
  it('lo devuelve a su sitio en los dos dispositivos', async () => {
    const { id } = await entrada('Una tarde');
    await movil.motor.sincronizar();
    await tableta.motor.sincronizar();
    await movil.diario.eliminar(id);
    await movil.motor.sincronizar();
    await tableta.motor.sincronizar();
    expect(await tableta.diario.obtener(id)).toBeNull();

    montar();
    await pulsar(/^Restaurar «/);

    expect(await screen.findByText('Restaurado. Ya está otra vez en su sitio.')).toBeTruthy();
    expect(await screen.findByText('No hay nada aquí')).toBeTruthy();
    expect(await movil.diario.obtener(id)).toMatchObject({
      titulo: 'Una tarde',
      cuerpo: 'algo escrito',
    });
    await movil.motor.sincronizar();
    await tableta.motor.sincronizar();
    expect(await tableta.diario.obtener(id)).toMatchObject({ titulo: 'Una tarde' });
  });

  it('solo saca lo que se ha elegido', async () => {
    const una = await entrada('Una');
    const otra = await entrada('Otra');
    await movil.diario.eliminar(una.id);
    await movil.diario.eliminar(otra.id);

    await restaurar(movil.papelera, { tipo: 'journal_entries', id: una.id });

    expect(await movil.diario.obtener(una.id)).not.toBeNull();
    expect(await movil.diario.obtener(otra.id)).toBeNull();
  });

  it('una conversación vuelve con sus mensajes, y no con los de otra', async () => {
    const una = await movil.ia.crearConversacion({ titulo: 'Una' });
    const otra = await movil.ia.crearConversacion({ titulo: 'Otra' });
    await movil.ia.anotarMensaje({ conversacionId: una.id, rol: 'usuario', texto: 'hola' });
    await movil.ia.anotarMensaje({ conversacionId: otra.id, rol: 'usuario', texto: 'adiós' });
    await movil.ia.borrarMemoria();

    // Los mensajes no salen sueltos.
    expect(await enLaPapelera()).toEqual(['ai_conversations', 'ai_conversations']);
    expect(await restaurar(movil.papelera, { tipo: 'ai_conversations', id: una.id })).toBe(
      'restaurado',
    );

    expect((await movil.ia.conversaciones()).map(({ titulo }) => titulo)).toEqual(['Una']);
    expect((await movil.ia.mensajesDe(una.id)).map(({ texto }) => texto)).toEqual(['hola']);
    expect(await movil.ia.mensajesDe(otra.id)).toEqual([]);
  });

  it('un plan vuelve con los días que se leyeron', async () => {
    const { id } = await movil.planes.empezar('plan-1');
    await movil.planes.completarDia({ inscripcionId: id, numero: 1, totalDias: 7, reflexion: 'x' });
    await movil.planes.retirar(id);

    expect(await enLaPapelera()).toEqual(['user_reading_plans']);
    await restaurar(movil.papelera, { tipo: 'user_reading_plans', id });

    expect((await movil.planes.diasDe(id)).map(({ numero }) => numero)).toEqual([1]);
  });

  it('una persona vuelve como estaba, también con cada cuánto se la quiere ver', async () => {
    const contenido = {
      nombre: 'Rosa',
      nombresDeAntes: ['Rosita'],
      cumple: '01-14',
      avisoDeCumple: true,
      cadaCuanto: 'mes',
      notas: 'Le gusta el té.',
    } as const;
    const { id } = await movil.personas.guardar({
      contenido: { ...contenido, nombresDeAntes: [...contenido.nombresDeAntes] },
    });
    await movil.personas.eliminar(id);
    montar();
    expect(await screen.findByText('Rosa')).toBeTruthy();

    await restaurar(movil.papelera, { tipo: 'people', id });

    expect(await movil.personas.obtener(id)).toMatchObject(contenido);
  });

  it('un hábito vuelve con los días que se cumplieron', async () => {
    const { id } = await movil.habitos.guardar(HABITO);
    await movil.habitos.marcarCumplido({ habitoId: id, fecha: '2026-03-01' });
    await movil.habitos.eliminar(id);

    await restaurar(movil.papelera, { tipo: 'habits', id });

    expect(await movil.habitos.diasCumplidos(id)).toEqual(['2026-03-01']);
  });
});

describe('las fotos y los archivos', () => {
  const adjuntar = (origenId: string, nombre: string, origen: OrigenArchivo = 'journal') =>
    movil.archivos.adjuntar({
      origen,
      origenId,
      tipo: 'application/pdf',
      nombre,
      contenido: new TextEncoder().encode(nombre),
    });
  const nombresDe = async (id: string) =>
    (await movil.archivos.deOrigen('journal', id)).map(({ nombre }) => nombre).sort();

  it('uno que se quitó suelto sale con su nombre, y vuelve a su entrada', async () => {
    const { id } = await entrada('Una tarde');
    const carta = await adjuntar(id, 'carta.pdf');
    await movil.archivos.retirar(carta.id);
    montar();

    expect(await screen.findByText('carta.pdf')).toBeTruthy();
    await pulsar(/^Restaurar «/);
    await screen.findByText('Restaurado. Ya está otra vez en su sitio.');

    expect(await nombresDe(id)).toEqual(['carta.pdf']);
  });

  it('lo que se borró con su entrada no sale aparte: vuelve con ella', async () => {
    const { id } = await entrada('Una tarde');
    await adjuntar(id, 'a.pdf');
    await adjuntar(id, 'b.pdf');
    await movil.motor.sincronizar();
    await movil.diario.eliminar(id);

    expect(await enLaPapelera()).toEqual(['journal_entries']);
    // También cuando la fecha ya es la que puso el servidor al recibirlo.
    await movil.motor.sincronizar();
    expect(await enLaPapelera()).toEqual(['journal_entries']);
    await restaurar(movil.papelera, { tipo: 'journal_entries', id });

    expect(await nombresDe(id)).toEqual(['a.pdf', 'b.pdf']);
  });

  it('la que se había quitado días antes sigue quitada, y entonces se ve', async () => {
    const { id } = await entrada('Una tarde');
    const vieja = await adjuntar(id, 'vieja.pdf');
    await adjuntar(id, 'buena.pdf');
    await movil.archivos.retirar(vieja.id);
    await movil.motor.sincronizar();
    const ficha = await movil.almacen.obtener('private_media', vieja.id);
    if (ficha === null) throw new Error('debería estar');
    await movil.almacen.guardar({
      ...ficha,
      eliminadoEn: new Date(Date.now() - 3 * UN_DIA).toISOString(),
    });
    await movil.diario.eliminar(id);

    await restaurar(movil.papelera, { tipo: 'journal_entries', id });

    expect(await nombresDe(id)).toEqual(['buena.pdf']);
    expect(await enLaPapelera()).toEqual(['private_media']);
  });

  it('la que se quitó un momento antes también sigue quitada, suba cuando suba', async () => {
    const { id } = await entrada('Una tarde');
    const quitada = await adjuntar(id, 'quitada.pdf');
    await adjuntar(id, 'buena.pdf');
    await movil.motor.sincronizar();
    // Sin red: el servidor recibe las tres bajas a la vez y les pone la misma fecha.
    await movil.archivos.retirar(quitada.id);
    await movil.diario.eliminar(id);
    await movil.motor.sincronizar();

    await restaurar(movil.papelera, { tipo: 'journal_entries', id });

    expect(await nombresDe(id)).toEqual(['buena.pdf']);
  });

  it('lo que se borró en otro teléfono también vuelve con su entrada', async () => {
    const { id } = await entrada('Una tarde');
    await adjuntar(id, 'a.pdf');
    await movil.motor.sincronizar();
    await tableta.motor.sincronizar();
    await tableta.diario.eliminar(id);
    await tableta.motor.sincronizar();
    await movil.motor.sincronizar();

    await restaurar(movil.papelera, { tipo: 'journal_entries', id });

    expect(await nombresDe(id)).toEqual(['a.pdf']);
  });

  it('la de una entrada del Arca no dice cómo se llama', async () => {
    const { id } = await entrada('Muy mío', { protegidaConArca: true });
    await movil.archivos.retirar((await adjuntar(id, 'secreto.pdf')).id);
    montar();

    expect(await screen.findByText(/Quedan 30 días$/)).toBeTruthy();
    expect(screen.queryByText('secreto.pdf')).toBeNull();
  });

  it('la de otra cosa que no está no sale: restaurarla la dejaría sin sitio', async () => {
    await movil.archivos.retirar((await adjuntar('no-existe', 'suelta.pdf')).id);
    await movil.archivos.retirar((await adjuntar('no-existe', 'suelta.pdf', 'prayer')).id);

    expect(await enLaPapelera()).toEqual([]);
  });
});

describe('cuando ya hay otro igual', () => {
  it('un marcador que se volvió a poner no se duplica', async () => {
    const viejo = await movil.marcas.marcar(LEJOS);
    await movil.motor.sincronizar();
    await movil.marcas.quitarMarcador(viejo.id);
    await movil.motor.sincronizar();
    // Otro dispositivo, que no sabía del primero.
    await tableta.motor.registrarCambioLocal({
      ...(await movil.almacen.obtener('bible_bookmarks', viejo.id))!,
      id: '33333333-3333-4333-8333-333333333333',
      tipoEntidad: 'bible_bookmarks',
    });
    await tableta.motor.sincronizar();
    await movil.motor.sincronizar();

    montar();
    await pulsar(/^Restaurar «/);

    expect(
      await screen.findByText('Ya tienes uno igual, así que no hace falta restaurarlo.'),
    ).toBeTruthy();
    expect(await movil.marcas.marcadores()).toHaveLength(1);
  });

  it('un capítulo que se leyó otro día sí vuelve: son dos lecturas', async () => {
    const { versiculo: _, ...capitulo } = LEJOS;
    const viejo = await movil.marcas.marcar(capitulo);
    const registro = (await movil.almacen.obtener('bible_bookmarks', viejo.id))!;
    await movil.almacen.guardar({ ...registro, creadoEn: '2026-03-10T10:00:00.000Z' });
    await movil.marcas.quitarMarcador(viejo.id);
    const { id: deHoy } = await movil.marcas.marcar(capitulo);
    const cual = { tipo: 'bible_bookmarks', id: viejo.id } as const;
    expect(await restaurar(movil.papelera, cual)).toBe('restaurado');

    // La del mismo día no: ya está.
    await movil.marcas.quitarMarcador(deHoy);
    await movil.marcas.marcar(capitulo);
    expect(await restaurar(movil.papelera, { ...cual, id: deHoy })).toBe('yaExiste');
  });

  it('se reconoce por el pasaje, con el nombre del libro', async () => {
    const { id } = await movil.marcas.marcar(LEJOS);
    await movil.marcas.quitarMarcador(id);

    montar();

    expect(await screen.findByText('Juan 3:16')).toBeTruthy();
  });

  it('uno de otro versículo no estorba', async () => {
    const viejo = await movil.marcas.marcar(LEJOS);
    await movil.marcas.quitarMarcador(viejo.id);
    await movil.marcas.marcar({ ...LEJOS, versiculo: 17 });

    expect(await restaurar(movil.papelera, { tipo: 'bible_bookmarks', id: viejo.id })).toBe(
      'restaurado',
    );
  });

  it('ni el mismo versículo subrayado de otro color', async () => {
    const { versiculo, ...capitulo } = LEJOS;
    const donde = { ...capitulo, versiculoInicio: versiculo, versiculoFin: versiculo };
    const viejo = await movil.marcas.subrayar({ ...donde, estilo: 'verde', nota: '' });
    await movil.marcas.quitarSubrayado(viejo.id);
    await movil.marcas.subrayar({ ...donde, estilo: 'azul', nota: '' });

    expect(await restaurar(movil.papelera, { tipo: 'bible_highlights', id: viejo.id })).toBe(
      'restaurado',
    );
  });

  it('un plan en marcha no deja volver a otro del mismo', async () => {
    const viejo = await movil.planes.empezar('plan-1');
    await movil.planes.retirar(viejo.id);
    await movil.planes.empezar('plan-1');

    expect(await restaurar(movil.papelera, { tipo: 'user_reading_plans', id: viejo.id })).toBe(
      'yaExiste',
    );
    expect(await movil.planes.inscripciones()).toHaveLength(1);
  });

  it('ni uno en pausa', async () => {
    const viejo = await movil.planes.empezar('plan-1');
    await movil.planes.retirar(viejo.id);
    await movil.planes.pausar((await movil.planes.empezar('plan-1')).id);

    expect(await restaurar(movil.papelera, { tipo: 'user_reading_plans', id: viejo.id })).toBe(
      'yaExiste',
    );
  });

  it('uno que se dejó a medias sí', async () => {
    const viejo = await movil.planes.empezar('plan-1');
    await movil.planes.retirar(viejo.id);
    const nuevo = await movil.planes.empezar('plan-1');
    await movil.planes.abandonar(nuevo.id);

    expect(await restaurar(movil.papelera, { tipo: 'user_reading_plans', id: viejo.id })).toBe(
      'restaurado',
    );
  });

  it('uno a medida vuelve con su nombre y sus días, aunque haya otros en marcha', async () => {
    const propio = planPropioDePrueba({ nombre: 'Rut con mi madre' });
    const { id } = await movil.planes.crearPropio(propio);
    await movil.planes.completarDia({ inscripcionId: id, numero: 1, totalDias: 5 });
    await movil.planes.retirar(id);
    await movil.planes.crearPropio(planPropioDePrueba());

    const [borrado] = await listarPapelera(movil.papelera, new Date());
    expect(borrado?.contenido.titulo).toBe('Rut con mi madre');
    expect(await restaurar(movil.papelera, { tipo: 'user_reading_plans', id })).toBe('restaurado');

    expect(await movil.planes.obtener(id)).toMatchObject({ propio, diaActual: 2 });
    expect(await movil.planes.diasDe(id)).toHaveLength(1);
  });

  it('uno de los de la aplicación no vuelve si ya se sigue otra vez, y el de un grupo sí', async () => {
    const guiado = planPropioDePrueba({ nombre: 'Una vida de oración', guia: 19 });
    const viejo = await movil.planes.crearPropio(guiado);
    await movil.planes.retirar(viejo.id);
    const nuevo = await movil.planes.crearPropio(guiado);
    expect(nuevo.id).not.toBe(viejo.id);
    const cual = { tipo: 'user_reading_plans', id: viejo.id } as const;
    expect(await restaurar(movil.papelera, cual)).toBe('yaExiste');

    // Con el que se leía en grupo no se confunde: son dos lecturas.
    const grupo = {
      id: 'lectura-1',
      empieza: '2026-08-03',
      dias: [1, 2, 3],
      descansos: [],
      comparto: false,
    };
    const enGrupo = await movil.planes.crearPropio({ ...guiado, grupo });
    await movil.planes.retirar(enGrupo.id);
    expect(await restaurar(movil.papelera, { ...cual, id: enGrupo.id })).toBe('restaurado');

    await movil.planes.abandonar(nuevo.id);
    expect(await restaurar(movil.papelera, cual)).toBe('restaurado');
    expect(await movil.planes.obtener(viejo.id)).toMatchObject({ propio: guiado });
  });

  it('ni uno en marcha impide recuperar el que ya se terminó', async () => {
    const viejo = await movil.planes.empezar('plan-1');
    await movil.planes.completarDia({ inscripcionId: viejo.id, numero: 1, totalDias: 1 });
    await movil.planes.retirar(viejo.id);
    await movil.planes.empezar('plan-1');

    expect(await restaurar(movil.papelera, { tipo: 'user_reading_plans', id: viejo.id })).toBe(
      'restaurado',
    );
  });
});

describe('cuando no se puede', () => {
  it('si mientras tanto desapareció, lo dice', async () => {
    const { id } = await entrada('Una tarde');
    await movil.motor.sincronizar();
    await movil.diario.eliminar(id);
    await movil.motor.sincronizar();
    montar();
    await screen.findByText('Una tarde');
    servidor.purgar();
    await movil.motor.sincronizar();

    await pulsar(/^Restaurar «/);

    expect(await screen.findByText('Ya no estaba en la papelera.')).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByText('Una tarde'));
  });

  it('restaurar dos veces no estropea nada', async () => {
    const { id } = await entrada('Una tarde');
    await movil.diario.eliminar(id);
    await restaurar(movil.papelera, { tipo: 'journal_entries', id });

    expect(await restaurar(movil.papelera, { tipo: 'journal_entries', id })).toBe('yaNoEsta');
    expect(await movil.diario.obtener(id)).not.toBeNull();
  });

  it('si falla, sigue ahí y se puede volver a intentar', async () => {
    await movil.diario.eliminar((await entrada('Una tarde')).id);
    const guardar = movil.motor.registrarRestauracionLocal;
    Object.assign(movil.motor, {
      registrarRestauracionLocal: async () => {
        throw new Error('disco');
      },
    });
    montar();
    await pulsar(/^Restaurar «/);

    expect(
      await screen.findByText(
        'No pudimos restaurarlo. Sigue en la papelera: puedes intentarlo de nuevo.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Una tarde')).toBeTruthy();

    Object.assign(movil.motor, { registrarRestauracionLocal: guardar });
    await pulsar(/^Restaurar «/);
    expect(await screen.findByText('No hay nada aquí')).toBeTruthy();
  });
});
