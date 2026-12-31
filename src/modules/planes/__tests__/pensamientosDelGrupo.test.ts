// «Lo que me llevo»: que se sella para cada persona antes de salir, que solo lo abre a quien
// va, y que ninguna copia vale para otra lectura.
import { fingirHoy } from '@shared/testing/fingirHoy';

import { proponerLectura, unirseALectura, verLecturas } from '../use-cases/lecturaEnGrupo';
import {
  enviarPensamiento,
  hacerConUnPensamiento,
  verLoDeUnaLectura,
} from '../use-cases/pensamientosDelGrupo';
import { crearGente, HOY, type Gente, type Telefono } from './grupoDePrueba';
import { planPropioDePrueba, RUT_Y_JUDAS } from './planesDePrueba';

const ID = '33333333-0000-4000-8000-000000000001';
const FRASE = 'Rut se quedó cuando podía irse.';

let gente: Gente;
let luis: Telefono;
let ana: Telefono;

beforeEach(async () => {
  fingirHoy(`${HOY}T12:00:00.000Z`);
  gente = crearGente();
  luis = gente.telefonoDe('luis');
  ana = gente.telefonoDe('ana');
  gente.conClave('luis', 'ana');
  await proponerLectura(luis.fuentes, {
    id: ID,
    sitio: { alcance: 'group', id: 'jueves' },
    plan: planPropioDePrueba({ empieza: HOY }),
    comparto: false,
  });
  await unirse(ana);
});

afterAll(() => jest.useRealTimers());

async function unirse(quien: Telefono): Promise<void> {
  const { lecturas } = await verLecturas(quien.fuentes, quien.yo);
  await unirseALectura(quien.fuentes, {
    ficha: lecturas[0]!,
    comparto: false,
    desde: 'principio',
    hoy: HOY,
  });
}
const NADA = { hanLeido: [], pensamientos: [], ilegibles: 0, hanCumplido: [] };
const enviar = (quien: Telefono, texto = FRASE, numero = 1) =>
  enviarPensamiento(quien.fuentes, { lecturaId: ID, numero, texto, usuarioId: quien.yo });
const ver = (quien: Telefono, numero = 1) =>
  verLoDeUnaLectura(
    quien.fuentes,
    {
      id: ID,
      iglesiaId: 'iglesia-1',
      lecturas: [...RUT_Y_JUDAS],
      dias: [1, 2, 3, 4, 5, 6, 7],
      guia: null,
      objetivos: [],
    },
    numero,
    quien.yo,
    quien.miPar,
  );

it('llega a quienes leen, con mi nombre, y al servidor solo le llegan sobres', async () => {
  expect(await enviar(luis)).toEqual({ personas: 1, sinClave: 0 });
  expect((await ver(ana)).pensamientos).toMatchObject([
    { usuarioId: 'luis', nombre: 'Luis', soyYo: false, texto: FRASE },
  ]);
  // El mío lo veo también yo, en cualquier teléfono.
  expect((await ver(luis)).pensamientos).toMatchObject([{ soyYo: true, texto: FRASE }]);
  expect(JSON.stringify(gente.lecturas.datos.copias)).not.toContain('Rut se quedó');
});

it('dice a cuántas personas no ha llegado, sin decir a quiénes', async () => {
  await unirse(gente.telefonoDe('ines'));
  expect(await enviar(luis)).toEqual({ personas: 1, sinClave: 1 });
});

it('escribirlo otra vez cambia lo que decía, y no pone dos', async () => {
  await enviar(luis);
  await enviar(luis, 'Mejor: Noemí también vuelve.');
  expect((await ver(ana)).pensamientos.map(({ texto }) => texto)).toEqual([
    'Mejor: Noemí también vuelve.',
  ]);
});

it('una copia puesta en otra lectura no se abre: se cuenta, y las demás se ven', async () => {
  await enviar(luis);
  await enviar(ana, 'Me quedo con Booz.');
  const { copias } = gente.lecturas.datos;
  copias.splice(
    0,
    copias.length,
    ...copias.map((una) => (una.de === 'luis' ? { ...una, numero: 2 } : una)),
  );
  expect(await ver(ana, 2)).toEqual({ ...NADA, ilegibles: 1 });
  expect((await ver(ana, 1)).pensamientos).toHaveLength(1);
});

it('vacío, o demasiado largo, no sale y se dice', async () => {
  await expect(enviar(luis, '   ')).rejects.toMatchObject({
    claveMensaje: 'planes.grupo.errores.sinEscribir',
  });
  await expect(enviar(luis, 'a'.repeat(281))).rejects.toMatchObject({
    claveMensaje: 'planes.grupo.errores.largo',
  });
  expect(gente.lecturas.datos.copias).toEqual([]);
});

it('si no hay nadie a quien sellárselo no se manda sin cifrar: no se manda', async () => {
  gente.iglesia.datos.claves.clear();
  await expect(enviar(luis)).rejects.toMatchObject({
    claveMensaje: 'planes.grupo.errores.sinClaves',
  });
  expect(gente.lecturas.datos.copias).toEqual([]);
});

it('sin red no se da por enviado', async () => {
  gente.lecturas.datos.red = 'cortada';
  await expect(enviar(luis)).rejects.toMatchObject({ categoria: 'conectividad' });
});

it('de una a la que el grupo tardará en llegar no sale nada, y se dice por qué', async () => {
  gente.lecturas.datos.lecturas[0]!.dias = [3];
  // Los miércoles, desde hoy: la cuarta es dentro de tres semanas.
  expect(await enviar(ana, FRASE, 3)).toMatchObject({ personas: 1 });
  await expect(enviar(ana, FRASE, 4)).rejects.toMatchObject({
    claveMensaje: 'planes.grupo.errores.aunNoLlega',
  });
});

describe('Lo que se hace con ello', () => {
  const hacer = (quien: Telefono, accion: Parameters<typeof hacerConUnPensamiento>[2]) =>
    hacerConUnPensamiento(quien.fuentes, ID, accion);

  beforeEach(async () => void (await enviar(luis)));

  it('el mío lo quito para todos', async () => {
    await hacer(luis, { hacer: 'retirar', numero: 1 });
    expect((await ver(ana)).pensamientos).toEqual([]);
  });

  it('el de otra persona, solo para mí', async () => {
    const [suyo] = (await ver(ana)).pensamientos;
    await hacer(ana, { hacer: 'quitar', pensamientoId: suyo!.id });
    expect((await ver(ana)).pensamientos).toEqual([]);
    expect((await ver(luis)).pensamientos).toHaveLength(1);
  });

  it('dejar de recibir de alguien quita lo suyo y que haya leído', async () => {
    gente.lecturas.lee('luis', ID, 1, 'amen');
    expect((await ver(ana)).hanLeido).toEqual([
      { usuarioId: 'luis', nombre: 'Luis', soyYo: false, animo: 'amen' },
    ]);
    await hacer(ana, { hacer: 'dejarDeRecibir', personaId: 'luis' });
    expect(await ver(ana)).toEqual(NADA);
  });

  it('se avisa de un abuso, también por el nombre de la lectura', async () => {
    const [suyo] = (await ver(ana)).pensamientos;
    const aviso = { hacer: 'avisar', motivo: 'harassment', dejarDeRecibir: false } as const;
    await hacer(ana, { ...aviso, pensamientoId: null });
    // Dejar de recibir, solo con un pensamiento: de un nombre se sabría quién lo escribió.
    await expect(
      hacer(ana, { ...aviso, pensamientoId: null, dejarDeRecibir: true }),
    ).rejects.toThrow();
    await hacer(ana, { ...aviso, pensamientoId: suyo!.id, dejarDeRecibir: true });
    expect(gente.lecturas.datos.avisos).toEqual([
      { de: 'ana', sobre: 'luis', motivo: 'harassment' },
      { de: 'ana', sobre: 'luis', motivo: 'harassment' },
    ]);
    expect(gente.iglesia.datos.bloqueos).toEqual([{ de: 'ana', a: 'luis' }]);
  });
});
