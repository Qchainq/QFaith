// Leer juntos, con varias personas y un teléfono cada una.
//
// Lo que manda es que el plan de cada cual es suyo: el servidor sabe qué lee el grupo, y de
// cada persona solo lo que ella haya querido contar.
import { ErrorApp } from '@shared/errores/erroresApp';
import { fingirHoy } from '@shared/testing/fingirHoy';

import { dondeVaElGrupo } from '../models/grupo';
import {
  buscarPorCodigo,
  cambiarAnimo,
  compartirMiAvance,
  decirDelObjetivo,
  elegirRitmo,
  elQueYaLlevaba,
  hacerEnLaLectura,
  idDePropuesta,
  miPlanDe,
  ponerAlDiaLosPlanes,
  ponerAlDiaMiAvance,
  proponerLectura,
  quienesLeen,
  salirDeLectura,
  salirYBorrarElPlan,
  unirseALectura,
  verLecturas,
  type Propuesta,
} from '../use-cases/lecturaEnGrupo';
import { propioDeLaCasa } from '../use-cases/planGuiado';
import { crearGente, HOY, type Gente, type Telefono } from './grupoDePrueba';
import { planPropioDePrueba, RUT_Y_JUDAS } from './planesDePrueba';

const ID = '33333333-0000-4000-8000-000000000001';

let gente: Gente;
let luis: Telefono;
let ana: Telefono;

beforeEach(() => {
  fingirHoy(`${HOY}T12:00:00.000Z`);
  gente = crearGente();
  luis = gente.telefonoDe('luis');
  ana = gente.telefonoDe('ana');
});

afterAll(() => jest.useRealTimers());

const proponer = (quien: Telefono, extra: Partial<Propuesta> = {}) =>
  proponerLectura(quien.fuentes, {
    id: ID,
    sitio: { alcance: 'group', id: 'jueves' },
    plan: planPropioDePrueba({ empieza: HOY }),
    comparto: false,
    ...extra,
  });

/** La ficha, como la ve esa persona. */
async function laFicha(quien: Telefono, id = ID) {
  const { lecturas } = await verLecturas(quien.fuentes, quien.yo);
  const ficha = lecturas.find((una) => una.id === id);
  if (ficha === undefined) throw new Error('no la ve');
  return ficha;
}

const unirse = async (
  quien: Telefono,
  { comparto = false, desde = 'conElGrupo' as 'conElGrupo' | 'principio' } = {},
) => unirseALectura(quien.fuentes, { ficha: await laFicha(quien), comparto, desde, hoy: HOY });

const leer = (quien: Telefono, inscripcionId: string, numero: number) =>
  quien.fuentes.seguimiento.completarDia({ inscripcionId, numero, totalDias: 5, reflexion: '' });

const marcasDe = (quien: string) =>
  gente.lecturas.datos.marcas
    .filter(({ usuarioId }) => usuarioId === quien)
    .map(({ numero, animo }) => [numero, animo]);

/** Con quien se quiera, sin iglesia de por medio: lo tiene cualquiera. */
const SIN_IGLESIA = { alcance: 'invited', id: null, iglesia: null, nombre: '' };

describe('Qué hay', () => {
  it('sin iglesia no se pregunta por ninguna lectura, y se sabe que no se está en ninguna', async () => {
    const nadie = gente.telefonoDe('de-fuera');
    // Sin iglesia también se puede leer con quien se quiera.
    expect(await verLecturas(nadie.fuentes, 'de-fuera')).toEqual({
      lecturas: [],
      sitios: [SIN_IGLESIA],
      esperando: null,
    });
    // Si el servidor todavía no sabe de esto, no se ofrece lo que iba a fallar.
    gente.lecturas.datos.red = 'sinMigracion';
    expect(await verLecturas(nadie.fuentes, 'de-fuera')).toEqual({
      lecturas: [],
      sitios: [],
      esperando: null,
    });
  });

  it('a quien espera que le contesten se le dice cuál', async () => {
    await ana.fuentes.iglesia.solicitarIngreso({
      iglesiaId: 'iglesia-1',
      usuarioId: 'nuevo',
      nombre: 'Nuria',
    });
    const nuevo = gente.telefonoDe('nuevo');
    expect(await verLecturas(nuevo.fuentes, 'nuevo')).toMatchObject({
      sitios: [SIN_IGLESIA],
      esperando: 'Iglesia de prueba',
    });
  });

  it('se puede leer con el grupo propio o con quien se invite; con toda la iglesia, quien la lidera', async () => {
    const deLuis = await verLecturas(luis.fuentes, 'luis');
    expect(deLuis.sitios.map(({ alcance, nombre }) => [alcance, nombre])).toEqual([
      ['invited', ''],
      ['group', 'Los jueves en casa'],
      ['invited', 'Iglesia de prueba'],
    ]);
    const marta = gente.telefonoDe('marta');
    expect(
      (await verLecturas(marta.fuentes, 'marta')).sitios.map(({ alcance }) => alcance),
    ).toEqual(['invited', 'church', 'invited']);
  });

  it('la del grupo la ven los demás, con el nombre de quien la organiza', async () => {
    await proponer(luis);
    expect(await laFicha(ana)).toMatchObject({
      titulo: 'Rut y Judas, sin prisa',
      iglesia: 'Iglesia de prueba',
      grupo: 'Los jueves en casa',
      organiza: 'Luis',
      personas: 1,
      participo: false,
    });
  });
});

describe('Proponer', () => {
  it('deja la lectura en el grupo y mi plan en este teléfono, con las mismas lecturas', async () => {
    const { inscripcionId, codigo } = await proponer(luis, { comparto: true });
    expect(codigo).toBeNull();
    const mio = await luis.fuentes.seguimiento.obtener(inscripcionId);
    expect(mio?.propio).toMatchObject({
      lecturas: [...RUT_Y_JUDAS],
      grupo: { id: ID, empieza: HOY, descansos: [], comparto: true },
    });
  });

  it('repetir el envío no crea otra, ni otro plan', async () => {
    await proponer(luis);
    await proponer(luis);
    expect(gente.lecturas.datos.lecturas).toHaveLength(1);
    expect(await luis.fuentes.seguimiento.inscripciones()).toHaveLength(1);
  });

  describe('si la respuesta se pierde', () => {
    const propuesta = (empieza: string) => ({
      sitio: { alcance: 'group', id: 'jueves' } as const,
      plan: planPropioDePrueba({ empieza }),
      comparto: false,
    });
    /** Entra en el servidor, y la contestación no llega. */
    const sinContestacion = async (id: string, empieza: string) => {
      const { grupo } = luis.fuentes;
      const crear = jest.spyOn(grupo, 'crear').mockImplementationOnce(async (nueva) => {
        await grupo.crear(nueva);
        throw new Error('se cortó');
      });
      await expect(proponerLectura(luis.fuentes, { id, ...propuesta(empieza) })).rejects.toThrow(
        'se cortó',
      );
      crear.mockRestore();
    };

    it('repetirla igual es la misma, y cambiarla da otro identificador', () => {
      const deHoy = idDePropuesta('formulario', propuesta(HOY));
      expect(idDePropuesta('formulario', propuesta(HOY))).toBe(deHoy);
      expect(idDePropuesta('formulario', propuesta('2027-01-04'))).not.toBe(deHoy);
      expect(idDePropuesta('formulario', { ...propuesta(HOY), comparto: true })).not.toBe(deHoy);
      // Proponer lo mismo otro día es proponer otra.
      expect(idDePropuesta('otro', propuesta(HOY))).not.toBe(deHoy);
      // El aviso es solo de quien la propone.
      expect(
        idDePropuesta('formulario', {
          ...propuesta(HOY),
          plan: { ...propuesta(HOY).plan, aviso: '07:00' },
        }),
      ).toBe(deHoy);
    });

    it('y se cambia el día antes de repetirla, el grupo y mi plan dicen lo mismo', async () => {
      const primera = idDePropuesta('formulario', propuesta(HOY));
      await sinContestacion(primera, HOY);
      expect(gente.lecturas.datos.lecturas).toMatchObject([{ id: primera, empieza: HOY }]);

      const lunes = '2027-01-04';
      const id = idDePropuesta('formulario', propuesta(lunes));
      await proponerLectura(luis.fuentes, { id, ...propuesta(lunes), enVezDe: [primera] });
      expect(gente.lecturas.datos.lecturas).toMatchObject([{ id, empieza: lunes }]);
      expect(await luis.fuentes.seguimiento.inscripciones()).toMatchObject([
        { propio: { empieza: lunes, grupo: { id, empieza: lunes } } },
      ]);
    });

    it('si la primera no llegó a entrar, no hay nada que retirar y sale igual', async () => {
      const id = idDePropuesta('formulario', propuesta(HOY));
      await proponerLectura(luis.fuentes, { id, ...propuesta(HOY), enVezDe: ['nunca-entro'] });
      expect(gente.lecturas.datos.lecturas).toHaveLength(1);
    });
  });

  it('si no sale, no queda un plan de un grupo que no lo sabe', async () => {
    gente.lecturas.datos.red = 'cortada';
    await expect(proponer(luis)).rejects.toMatchObject({ categoria: 'conectividad' });
    expect(await luis.fuentes.seguimiento.inscripciones()).toEqual([]);
  });

  it('dice por qué no puede ser con palabras que se entienden', async () => {
    await expect(
      proponer(luis, { sitio: { alcance: 'church', id: 'iglesia-1' } }),
    ).rejects.toMatchObject({ claveMensaje: 'planes.grupo.errores.noPuedesProponer' });
    gente.iglesia.datos.suspendidas.add('luis');
    await expect(proponer(luis)).rejects.toMatchObject({
      claveMensaje: 'planes.grupo.errores.suspendido',
    });
  });

  it('con invitación da el código, y con él se encuentra desde la misma iglesia', async () => {
    const { codigo } = await proponer(luis, { sitio: { alcance: 'invited', id: 'iglesia-1' } });
    expect(codigo).toMatch(/^[A-Z2-9]{8}$/);
    // Ana no la ve en su lista: hace falta el código.
    await expect(laFicha(ana)).rejects.toThrow('no la ve');
    expect(await buscarPorCodigo(ana.fuentes, codigo!)).toMatchObject({
      clase: 'encontrada',
      lectura: { titulo: 'Rut y Judas, sin prisa', organiza: 'Luis', participo: false },
    });
    expect(await buscarPorCodigo(ana.fuentes, 'ZZZZZZZZ')).toEqual({ clase: 'noExiste' });
    expect(await buscarPorCodigo(gente.telefonoDe('de-fuera').fuentes, codigo!)).toMatchObject({
      clase: 'otraIglesia',
      iglesia: 'Iglesia de prueba',
    });
  });

  it('con lo encontrado por el código basta para unirse', async () => {
    const { codigo } = await proponer(luis, { sitio: { alcance: 'invited', id: 'iglesia-1' } });
    const hallada = await buscarPorCodigo(ana.fuentes, codigo!);
    if (hallada.clase !== 'encontrada') throw new Error('no la encuentra');
    await unirseALectura(ana.fuentes, {
      ficha: hallada.lectura,
      comparto: false,
      desde: 'principio',
      hoy: HOY,
    });
    expect(await laFicha(ana)).toMatchObject({ participo: true, personas: 2 });
  });
});

describe('Unirse', () => {
  it('pone el plan con las mismas lecturas, y se ve quiénes participan', async () => {
    await proponer(luis);
    const { inscripcionId } = await unirse(ana);
    const suyo = await ana.fuentes.seguimiento.obtener(inscripcionId);
    expect(suyo).toMatchObject({ estado: 'active', diaActual: 1 });
    expect(suyo?.propio?.lecturas).toEqual([...RUT_Y_JUDAS]);
    expect((await laFicha(ana)).personas).toBe(2);
    expect(await quienesLeen(ana.fuentes, await laFicha(ana), 'ana')).toEqual([
      { usuarioId: 'ana', nombre: 'Ana', soyYo: true },
      { usuarioId: 'luis', nombre: 'Luis', soyYo: false },
    ]);
  });

  it('quien no ha puesto su nombre sale al final, y sin inventarle uno', async () => {
    await proponer(luis);
    await unirse(gente.telefonoDe('ines'));
    await unirse(ana);
    expect(
      (await quienesLeen(ana.fuentes, await laFicha(ana), 'ana')).map(({ nombre }) => nombre),
    ).toEqual(['Ana', 'Luis', null]);
  });

  it('a mitad, se empieza por la de hoy o por el principio, y su plan no nace con lo de antes', async () => {
    await proponer(luis, { plan: planPropioDePrueba({ empieza: '2026-12-28' }) });
    expect(dondeVaElGrupo(await laFicha(ana), HOY)).toMatchObject({ clase: 'hoy', numero: 3 });

    const conElGrupo = await unirse(ana);
    const suyo = await ana.fuentes.seguimiento.obtener(conElGrupo.inscripcionId);
    expect(suyo).toMatchObject({ diaActual: 3, propio: { empieza: HOY } });
    // Lo saltado no se da por leído.
    expect(await ana.fuentes.seguimiento.diasDe(conElGrupo.inscripcionId)).toEqual([]);

    const ines = gente.telefonoDe('ines');
    const desdeElPrincipio = await unirse(ines, { desde: 'principio' });
    expect(await ines.fuentes.seguimiento.obtener(desdeElPrincipio.inscripcionId)).toMatchObject({
      diaActual: 1,
    });
  });

  it('si no sale, no se queda con un plan de un grupo en el que no está', async () => {
    await proponer(luis);
    const ficha = await laFicha(ana);
    gente.lecturas.datos.red = 'cortada';
    await expect(
      unirseALectura(ana.fuentes, { ficha, comparto: false, desde: 'conElGrupo', hoy: HOY }),
    ).rejects.toMatchObject({ categoria: 'conectividad' });
    expect(await ana.fuentes.seguimiento.inscripciones()).toEqual([]);
  });

  it('en otro teléfono, sin el plan todavía, se pone en marcha sin perder que se comparte', async () => {
    await proponer(luis);
    await unirse(ana, { comparto: true });
    const elOtro = gente.telefonoDe('ana');
    expect((await laFicha(elOtro)).participo).toBe(true);
    await unirse(elOtro, { comparto: true });
    expect(await elOtro.fuentes.seguimiento.inscripciones()).toMatchObject([
      { propio: { grupo: { id: ID, comparto: true } } },
    ]);
  });
});

describe('Unirse con un plan propio igual al del grupo', () => {
  /** El mismo libro y el mismo tiempo dan las mismas lecturas, y son planes de dos personas. */
  const elPersonal = async () => {
    const { id } = await ana.fuentes.seguimiento.crearPropio(planPropioDePrueba());
    await leer(ana, id, 1);
    await leer(ana, id, 2);
    await leer(ana, id, 3);
    return id;
  };

  it('el suyo se queda como estaba, por donde iba, y no se enseña lo que ya había leído', async () => {
    const personal = await elPersonal();
    await proponer(luis);
    const { inscripcionId } = await unirse(ana, { comparto: true });
    expect(inscripcionId).not.toBe(personal);
    expect(await ana.fuentes.seguimiento.obtener(personal)).toMatchObject({
      diaActual: 4,
      propio: { grupo: null },
    });

    await ponerAlDiaMiAvance(ana.fuentes, 'ana');
    expect(marcasDe('ana')).toEqual([]);
  });

  it('al salir de esa y unirse a otra igual tampoco se coge el de la primera', async () => {
    const otra = ID.replace(/1$/, '2');
    await proponer(luis);
    const primera = await unirse(ana);
    await salirDeLectura(ana.fuentes, ID);
    await proponer(luis, { id: otra });
    const segunda = await unirseALectura(ana.fuentes, {
      ficha: await laFicha(ana, otra),
      comparto: false,
      desde: 'conElGrupo',
      hoy: HOY,
    });
    expect(segunda.inscripcionId).not.toBe(primera.inscripcionId);
  });

  it('volver «con el grupo» yendo por delante no lleva hacia atrás', async () => {
    await proponer(luis, { plan: planPropioDePrueba({ empieza: '2026-12-29' }) });
    const { inscripcionId } = await unirse(ana);
    for (const numero of [2, 3]) await leer(ana, inscripcionId, numero);
    await salirDeLectura(ana.fuentes, ID);
    expect(dondeVaElGrupo(await laFicha(ana), HOY)).toMatchObject({ clase: 'hoy', numero: 2 });
    expect(await unirse(ana, { desde: 'conElGrupo' })).toEqual({ inscripcionId });
    expect((await ana.fuentes.seguimiento.obtener(inscripcionId))?.diaActual).toBe(4);
  });
});

describe('Salir', () => {
  it('el plan sigue siendo de quien lo lleva, con lo leído, y se borra lo que se compartía', async () => {
    await proponer(luis);
    const { inscripcionId } = await unirse(ana, { comparto: true });
    await leer(ana, inscripcionId, 1);
    await ponerAlDiaMiAvance(ana.fuentes, 'ana');
    expect(marcasDe('ana')).toEqual([[1, null]]);

    await salirDeLectura(ana.fuentes, ID);
    expect(marcasDe('ana')).toEqual([]);
    expect(await ana.fuentes.seguimiento.obtener(inscripcionId)).toMatchObject({
      estado: 'active',
      diaActual: 2,
      propio: { grupo: null },
    });
    expect(await ana.fuentes.seguimiento.diasDe(inscripcionId)).toHaveLength(1);
  });

  it('quien vuelve sigue con el mismo plan, y no empieza otro al lado', async () => {
    await proponer(luis);
    const { inscripcionId } = await unirse(ana);
    await leer(ana, inscripcionId, 1);
    await salirDeLectura(ana.fuentes, ID);

    const suyas = await ana.fuentes.seguimiento.inscripciones();
    expect(elQueYaLlevaba(suyas, { id: ID, lecturas: RUT_Y_JUDAS })?.id).toBe(inscripcionId);
    expect(await unirse(ana, { desde: 'principio' })).toEqual({ inscripcionId });
    expect(miPlanDe(await ana.fuentes.seguimiento.inscripciones(), ID)).toMatchObject({
      id: inscripcionId,
      diaActual: 2,
    });
  });

  it('al borrar el plan se puede salir también, y entonces no queda nada a la vista', async () => {
    await proponer(luis);
    const { inscripcionId } = await unirse(ana, { comparto: true });
    await leer(ana, inscripcionId, 1);
    await ponerAlDiaMiAvance(ana.fuentes, 'ana');
    expect(marcasDe('ana')).toEqual([[1, null]]);

    // Sin red no se borra nada: el plan no puede irse dejando allí lo que se compartía.
    gente.lecturas.datos.red = 'cortada';
    const salir = () => salirYBorrarElPlan(ana.fuentes, { inscripcionId, lecturaId: ID });
    await expect(salir()).rejects.toThrow();
    expect(await ana.fuentes.seguimiento.inscripciones()).toHaveLength(1);

    gente.lecturas.datos.red = 'bien';
    await salir();
    expect(await ana.fuentes.seguimiento.inscripciones()).toEqual([]);
    expect(marcasDe('ana')).toEqual([]);
    expect(gente.lecturas.datos.personas.map(({ usuarioId }) => usuarioId)).toEqual(['luis']);
  });

  it('sin red no se sale a medias: sigue como estaba', async () => {
    await proponer(luis);
    const { inscripcionId } = await unirse(ana);
    gente.lecturas.datos.red = 'cortada';
    await expect(salirDeLectura(ana.fuentes, ID)).rejects.toMatchObject({
      categoria: 'conectividad',
    });
    expect((await ana.fuentes.seguimiento.obtener(inscripcionId))?.propio?.grupo?.id).toBe(ID);
  });

  it('al irse quien organiza pasa a quien más tiempo lleva', async () => {
    await proponer(luis);
    await unirse(ana);
    await salirDeLectura(luis.fuentes, ID);
    expect((await laFicha(ana)).organizadorId).toBe('ana');
  });
});

describe('La de toda la iglesia', () => {
  it('la lleva quien lidera: si se va y no queda nadie que lidere, nadie, hasta que llegue', async () => {
    const marta = gente.telefonoDe('marta');
    await proponer(marta, { sitio: { alcance: 'church', id: 'iglesia-1' } });
    await unirse(ana);
    await salirDeLectura(marta.fuentes, ID);
    expect(await laFicha(ana)).toMatchObject({ organizadorId: null, cerrada: false });
    // Quien más tiempo lleva no hereda hablarle a toda la iglesia.
    await expect(
      hacerEnLaLectura(ana.fuentes, 'ana', ID, { hacer: 'renombrar', titulo: 'Otra cosa' }),
    ).rejects.toMatchObject({ claveMensaje: 'planes.grupo.errores.noTeToca' });

    await unirse(marta);
    expect(await laFicha(ana)).toMatchObject({ organizadorId: 'marta', organiza: 'Marta' });
  });
});

describe('A qué ritmo', () => {
  const miGrupo = async () =>
    miPlanDe(await ana.fuentes.seguimiento.inscripciones(), ID)?.propio?.grupo;

  it('quien empieza por el principio ya lo ha dicho; quien entra con el grupo, no', async () => {
    await proponer(luis, { plan: planPropioDePrueba({ empieza: '2026-12-28' }) });
    await unirse(ana, { desde: 'principio' });
    expect(await miGrupo()).toMatchObject({ aMiRitmo: true });
    const ines = gente.telefonoDe('ines');
    await unirse(ines);
    const suyo = miPlanDe(await ines.fuentes.seguimiento.inscripciones(), ID);
    expect(suyo?.propio?.grupo).toMatchObject({ aMiRitmo: false });
  });

  it('lo elegido se recuerda, y ponerse al día con el servidor no lo borra', async () => {
    await proponer(luis, { plan: planPropioDePrueba({ empieza: '2026-12-28' }) });
    const { inscripcionId } = await unirse(ana);
    await elegirRitmo(ana.fuentes.seguimiento, { inscripcionId, conElGrupo: null });
    expect(await miGrupo()).toMatchObject({ aMiRitmo: true });

    await hacerEnLaLectura(luis.fuentes, 'luis', ID, {
      hacer: 'descanso',
      desde: '2027-01-04',
      hasta: '2027-01-10',
    });
    const { lecturas } = await verLecturas(ana.fuentes, 'ana');
    await ponerAlDiaLosPlanes(ana.fuentes.seguimiento, lecturas);
    expect(await miGrupo()).toMatchObject({ aMiRitmo: true, descansos: [{ desde: '2027-01-04' }] });
  });

  it('ir con el grupo salta a la suya, y deja de ir a otro ritmo', async () => {
    await proponer(luis, { plan: planPropioDePrueba({ empieza: '2026-12-28' }) });
    const { inscripcionId } = await unirse(ana, { desde: 'principio' });
    await elegirRitmo(ana.fuentes.seguimiento, { inscripcionId, conElGrupo: 3 });
    expect(await miGrupo()).toMatchObject({ aMiRitmo: false });
    expect(await ana.fuentes.seguimiento.inscripciones()).toMatchObject([{ diaActual: 3 }]);
  });
});

describe('Lo leído', () => {
  it('sin compartir no sube nada', async () => {
    const { inscripcionId } = await proponer(luis);
    await leer(luis, inscripcionId, 1);
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    expect(marcasDe('luis')).toEqual([]);
  });

  it('lo leído sin red sube cuando vuelve, con su ánimo, y repetirlo no lo duplica', async () => {
    const { inscripcionId } = await proponer(luis, { comparto: true });
    gente.lecturas.datos.red = 'cortada';
    await leer(luis, inscripcionId, 1);
    await leer(luis, inscripcionId, 2);
    await cambiarAnimo(luis.fuentes, {
      lecturaId: ID,
      inscripcionId,
      numero: 2,
      leida: HOY,
      animo: 'amen',
    });
    await expect(ponerAlDiaMiAvance(luis.fuentes, 'luis')).rejects.toMatchObject({
      categoria: 'conectividad',
    });
    expect(marcasDe('luis')).toEqual([]);

    gente.lecturas.datos.red = 'bien';
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    expect(marcasDe('luis')).toEqual([
      [1, null],
      [2, 'amen'],
    ]);
  });

  it('desmarcarla la quita también de allí', async () => {
    const { inscripcionId } = await proponer(luis, { comparto: true });
    await leer(luis, inscripcionId, 1);
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    await luis.fuentes.seguimiento.desmarcarDia({ inscripcionId, numero: 1, totalDias: 5 });
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    expect(marcasDe('luis')).toEqual([]);
  });

  it('al dejar de compartirlo se borra de allí, y al volver sube lo que ya estaba leído', async () => {
    const { inscripcionId } = await proponer(luis, { comparto: true });
    await leer(luis, inscripcionId, 1);
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');

    const compartir = (comparto: boolean) =>
      compartirMiAvance(luis.fuentes, { lecturaId: ID, comparto, usuarioId: 'luis' });
    await compartir(false);
    expect(marcasDe('luis')).toEqual([]);
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    expect(marcasDe('luis')).toEqual([]);

    await compartir(true);
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    expect(marcasDe('luis')).toEqual([[1, null]]);
  });

  it('el ánimo se pone sin red, pero para quitarlo hace falta: ya lo está viendo el grupo', async () => {
    const { inscripcionId } = await proponer(luis, { comparto: true });
    await leer(luis, inscripcionId, 1);
    const poner = (animo: 'amen' | null) =>
      cambiarAnimo(luis.fuentes, { lecturaId: ID, inscripcionId, numero: 1, leida: HOY, animo });
    await poner('amen');
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    expect(marcasDe('luis')).toEqual([[1, 'amen']]);

    gente.lecturas.datos.red = 'cortada';
    await expect(poner(null)).rejects.toMatchObject({ categoria: 'conectividad' });
    expect(await luis.fuentes.seguimiento.diasDe(inscripcionId)).toMatchObject([{ animo: 'amen' }]);

    gente.lecturas.datos.red = 'bien';
    await poner(null);
    expect(marcasDe('luis')).toEqual([[1, null]]);
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    expect(marcasDe('luis')).toEqual([[1, null]]);
  });

  it('con dos planes de la misma, uno de vuelta de la papelera, no se pone y se quita sin fin', async () => {
    const { seguimiento } = luis.fuentes;
    const { inscripcionId: primero } = await proponer(luis, { comparto: true });
    await leer(luis, primero, 1);
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    await seguimiento.retirar(primero);
    const { inscripcionId: segundo } = await unirse(luis, { comparto: true });
    // En el segundo se marca y se desmarca: ahí consta que esa no está leída.
    await leer(luis, segundo, 1);
    await seguimiento.desmarcarDia({ inscripcionId: segundo, numero: 1, totalDias: 5 });
    await luis.restaurar(primero);
    expect(await seguimiento.inscripciones()).toHaveLength(2);

    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    expect(marcasDe('luis')).toEqual([[1, null]]);
    const { grupo } = luis.fuentes;
    const cambia = [jest.spyOn(grupo, 'marcar'), jest.spyOn(grupo, 'desmarcar')];
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    for (const una of cambia) expect(una).not.toHaveBeenCalled();
  });

  it('una lectura que ya no está no impide apuntar lo de otra', async () => {
    const otra = ID.replace(/1$/, '2');
    const una = await proponer(luis, { comparto: true });
    const segunda = await proponer(luis, { id: otra, comparto: true });
    await leer(luis, una.inscripcionId, 1);
    await leer(luis, segunda.inscripcionId, 1);
    await gente.lecturas.para('marta').retirar(ID);
    await ponerAlDiaMiAvance(luis.fuentes, 'luis');
    expect(gente.lecturas.datos.marcas.map(({ lecturaId }) => lecturaId)).toEqual([otra]);
  });
});

describe('Llevarla', () => {
  it('un descanso mueve el calendario de todos, también el que cada cual lleva en su teléfono', async () => {
    await proponer(luis);
    const { inscripcionId } = await unirse(ana);
    await hacerEnLaLectura(luis.fuentes, 'luis', ID, {
      hacer: 'descanso',
      desde: '2026-12-31',
      hasta: '2027-01-03',
    });
    const { lecturas } = await verLecturas(ana.fuentes, 'ana');
    expect(await ponerAlDiaLosPlanes(ana.fuentes.seguimiento, lecturas)).toBe(true);
    expect((await ana.fuentes.seguimiento.obtener(inscripcionId))?.propio?.grupo).toMatchObject({
      descansos: [{ desde: '2026-12-31', hasta: '2027-01-03' }],
    });
    // Y si no ha cambiado nada, no se escribe.
    expect(await ponerAlDiaLosPlanes(ana.fuentes.seguimiento, lecturas)).toBe(false);

    await hacerEnLaLectura(luis.fuentes, 'luis', ID, {
      hacer: 'quitarDescanso',
      desde: '2026-12-31',
    });
    expect((await laFicha(ana)).descansos).toEqual([]);
  });

  it('solo la lleva quien la organiza', async () => {
    await proponer(luis);
    await unirse(ana);
    for (const accion of [
      { hacer: 'renombrar', titulo: 'Otra cosa' },
      { hacer: 'terminar' },
      { hacer: 'descanso', desde: HOY, hasta: HOY },
    ] as const) {
      await expect(hacerEnLaLectura(ana.fuentes, 'ana', ID, accion)).rejects.toMatchObject({
        claveMensaje: 'planes.grupo.errores.noTeToca',
      });
    }
  });

  it('con un nombre que puede herir no se propone ni se renombra', async () => {
    const FEO = 'Rut, mierda';
    const hiere = { claveMensaje: 'errores.loQueHiere.alPublicar' };
    await expect(
      proponerLectura(luis.fuentes, {
        id: ID,
        sitio: { alcance: 'group', id: 'jueves' },
        plan: planPropioDePrueba({ nombre: FEO }),
        comparto: false,
      }),
    ).rejects.toMatchObject(hiere);
    await proponer(luis);
    const { titulo } = await laFicha(ana);
    await expect(
      hacerEnLaLectura(luis.fuentes, 'luis', ID, { hacer: 'renombrar', titulo: FEO }),
    ).rejects.toMatchObject(hiere);
    expect((await laFicha(ana)).titulo).toBe(titulo);
  });

  it('se renombra y se termina, y ya no se une nadie más', async () => {
    await proponer(luis);
    const ficha = await laFicha(ana);
    await hacerEnLaLectura(luis.fuentes, 'luis', ID, { hacer: 'renombrar', titulo: ' Rut ' });
    expect((await laFicha(ana)).titulo).toBe('Rut');
    await hacerEnLaLectura(luis.fuentes, 'luis', ID, { hacer: 'terminar' });
    expect((await laFicha(luis)).cerrada).toBe(true);
    await expect(
      unirseALectura(ana.fuentes, { ficha, comparto: false, desde: 'principio', hoy: HOY }),
    ).rejects.toMatchObject({ claveMensaje: 'planes.grupo.errores.cerrada' });
  });

  it('al retirarla, mi plan se queda conmigo', async () => {
    const { inscripcionId } = await proponer(luis);
    await hacerEnLaLectura(luis.fuentes, 'luis', ID, { hacer: 'retirar' });
    expect(gente.lecturas.datos.lecturas).toEqual([]);
    expect(await luis.fuentes.seguimiento.obtener(inscripcionId)).toMatchObject({
      estado: 'active',
      propio: { grupo: null },
    });
  });
});

describe('Sin iglesia, con quien se quiera', () => {
  const PAREJA = propioDeLaCasa({ guia: 32, idioma: 'es', hoy: HOY });
  const elCodigo = (): string => gente.lecturas.datos.lecturas[0]!.codigo!;
  const proponerla = (extra: Partial<Propuesta> = {}) =>
    proponer(luis, {
      sitio: { alcance: 'invited', id: null },
      plan: PAREJA,
      nombre: ' Luis ',
      ...extra,
    });
  const entrar = async (quien: Telefono, nombre: string, codigo = elCodigo()) => {
    const hallada = await buscarPorCodigo(quien.fuentes, codigo);
    if (hallada.clase !== 'encontrada') throw new Error(hallada.clase);
    return unirseALectura(quien.fuentes, {
      ficha: hallada.lectura,
      comparto: false,
      desde: 'principio',
      hoy: HOY,
      nombre,
    });
  };
  const nombres = async (quien: Telefono) =>
    (await quienesLeen(quien.fuentes, await laFicha(quien), quien.yo)).map(({ nombre }) => nombre);

  it('un plan para la pareja: con el código se entra, aunque no se esté en ninguna', async () => {
    const { inscripcionId, codigo } = await proponerla();
    expect(codigo).toMatch(/^[A-Z2-9]{8}$/);
    const suPareja = gente.telefonoDe('de-fuera');
    const suyo = await entrar(suPareja, 'Sol');

    expect(await laFicha(suPareja)).toMatchObject({
      guia: 32,
      iglesiaId: null,
      iglesia: null,
      organiza: 'Luis',
      personas: 2,
      participo: true,
    });
    expect(await nombres(luis)).toEqual(['Luis', 'Sol']);
    // Cada quien, el suyo, en su teléfono.
    for (const [quien, id] of [
      [luis, inscripcionId],
      [suPareja, suyo.inscripcionId],
    ] as const) {
      expect(await quien.fuentes.seguimiento.obtener(id)).toMatchObject({
        propio: { guia: 32, grupo: { id: ID } },
      });
    }
    // Ni quien lidera la iglesia de quien la propone: no es de ella.
    const marta = gente.telefonoDe('marta');
    expect((await verLecturas(marta.fuentes, 'marta')).lecturas).toEqual([]);
  });

  it('sin un nombre no se propone ni se entra, ni con uno que pueda herir', async () => {
    const sinNombre = { claveMensaje: 'planes.grupo.errores.sinTuNombre' };
    await expect(proponerla({ nombre: '  ' })).rejects.toMatchObject(sinNombre);
    expect(gente.lecturas.datos.lecturas).toEqual([]);
    expect(await luis.fuentes.seguimiento.inscripciones()).toEqual([]);

    await proponerla();
    await expect(entrar(ana, '')).rejects.toMatchObject(sinNombre);
    await expect(entrar(ana, 'Puta')).rejects.toBeInstanceOf(ErrorApp);
    expect(gente.lecturas.datos.personas).toHaveLength(1);
    expect(await ana.fuentes.seguimiento.inscripciones()).toEqual([]);
  });

  it('el nombre se cambia, y lo ven los demás', async () => {
    await proponerla();
    await entrar(ana, 'Ana');
    await hacerEnLaLectura(ana.fuentes, 'ana', ID, { hacer: 'ponermeNombre', nombre: ' Anita ' });
    expect(await nombres(luis)).toEqual(['Anita', 'Luis']);
    await expect(
      hacerEnLaLectura(ana.fuentes, 'ana', ID, { hacer: 'ponermeNombre', nombre: ' ' }),
    ).rejects.toMatchObject({ claveMensaje: 'planes.grupo.errores.sinTuNombre' });
  });

  it('quien la organiza saca a quien no debía estar, y el código de antes ya no abre', async () => {
    await proponerla();
    const antes = elCodigo();
    await entrar(ana, 'Ana');
    // Nadie más puede.
    await expect(
      hacerEnLaLectura(ana.fuentes, 'ana', ID, { hacer: 'sacar', personaId: 'luis' }),
    ).rejects.toMatchObject({ claveMensaje: 'planes.grupo.errores.noTeToca' });

    await hacerEnLaLectura(luis.fuentes, 'luis', ID, { hacer: 'sacar', personaId: 'ana' });
    await expect(laFicha(ana)).rejects.toThrow('no la ve');
    expect(await nombres(luis)).toEqual(['Luis']);
    await expect(entrar(ana, 'Ana', antes)).rejects.toThrow('noExiste');
    // Su plan se queda con ella, y al ponerse al día sigue como suyo.
    expect(await ana.fuentes.seguimiento.inscripciones()).toHaveLength(1);
  });

  it('caben treinta, y a quien llega después se le dice', async () => {
    await proponerla();
    for (let i = 2; i <= 30; i += 1) {
      await gente.lecturas.para(`persona-${i}`).unirse({
        lecturaId: ID,
        codigo: elCodigo(),
        comparto: false,
        nombre: `Persona ${i}`,
      });
    }
    await expect(entrar(ana, 'Ana')).rejects.toMatchObject({
      claveMensaje: 'planes.grupo.errores.noCabenMas',
    });
  });

  it('con un servidor que todavía no sabe de esto no se ofrece, y lo de la iglesia sigue', async () => {
    gente.lecturas.datos.red = 'soloDeIglesia';
    const { sitios } = await verLecturas(luis.fuentes, 'luis');
    expect(sitios.map(({ iglesia }) => iglesia)).not.toContain(null);
    await proponer(luis);
    expect(await laFicha(ana)).toMatchObject({ iglesia: 'Iglesia de prueba' });
  });
});

describe('Un plan guiado, en grupo', () => {
  const ORACION = propioDeLaCasa({ guia: 19, idioma: 'es', hoy: HOY });
  const proponerlo = (extra: Partial<Propuesta> = {}) =>
    proponer(luis, { plan: ORACION, comparto: true, ...extra });
  const cumplidos = () =>
    gente.lecturas.datos.cumplidos.map(({ usuarioId, semana }) => [usuarioId, semana]);

  it('el grupo sabe cuál es, y cada quien lo hace en su teléfono como suyo', async () => {
    const { inscripcionId } = await proponerlo();
    expect(await laFicha(ana)).toMatchObject({ guia: 19, lecturas: ORACION.lecturas });
    const suyo = await unirse(ana);
    for (const [quien, id] of [
      [luis, inscripcionId],
      [ana, suyo.inscripcionId],
    ] as const) {
      expect(await quien.fuentes.seguimiento.obtener(id)).toMatchObject({
        propio: { guia: 19, grupo: { id: ID } },
      });
    }
  });

  it('no es el mismo que ya lleva cada quien por su cuenta', async () => {
    const mio = await ana.fuentes.seguimiento.crearPropio(ORACION);
    await proponerlo();
    const { inscripcionId } = await unirse(ana);
    expect(inscripcionId).not.toBe(mio.id);
    expect(await ana.fuentes.seguimiento.inscripciones()).toHaveLength(2);
  });

  it('proponer un plan guiado y sus mismos capítulos no es lo mismo', () => {
    const { guia: _, ...sinGuia } = ORACION;
    const una = { sitio: { alcance: 'group', id: 'jueves' } as const, comparto: false };
    expect(idDePropuesta('f', { ...una, plan: ORACION })).not.toBe(
      idDePropuesta('f', { ...una, plan: sinGuia }),
    );
  });

  it('con un servidor que todavía no sabe de esto se dice, y lo demás sigue como estaba', async () => {
    gente.lecturas.datos.red = 'sinObjetivos';
    await expect(proponerlo()).rejects.toMatchObject({
      claveMensaje: 'planes.grupo.errores.guiadoNoDisponible',
    });
    expect(await luis.fuentes.seguimiento.inscripciones()).toEqual([]);
    await proponer(luis);
    expect(await laFicha(luis)).toMatchObject({ guia: null, objetivos: null });
  });

  describe('los objetivos', () => {
    const poner = async (quien: Telefono, semana: number, texto: string | null) =>
      hacerEnLaLectura(quien.fuentes, quien.yo, ID, {
        hacer: 'objetivo',
        semana,
        texto,
      });

    it('los pone quien organiza, los ve el grupo, y con nada vuelve el del plan', async () => {
      await proponerlo();
      await unirse(ana);
      await poner(luis, 2, 'Llamar a alguien');
      expect((await laFicha(ana)).objetivos).toMatchObject([
        { semana: 2, texto: 'Llamar a alguien' },
      ]);
      await poner(luis, 2, null);
      expect((await laFicha(ana)).objetivos).toEqual([]);
    });

    it('nadie más los puede poner', async () => {
      await proponerlo();
      await unirse(ana);
      await expect(poner(ana, 1, 'Otra cosa')).rejects.toBeDefined();
      expect((await laFicha(ana)).objetivos).toEqual([]);
    });

    it('el de otra persona se puede avisar, sin que salga el texto', async () => {
      await proponerlo();
      await unirse(ana);
      await poner(luis, 1, 'Algo que hace daño');
      const ficha = await laFicha(ana);
      await hacerEnLaLectura(ana.fuentes, 'ana', ID, {
        hacer: 'avisarDeObjetivo',
        objetivoId: ficha.objetivos![0]!.id,
        motivo: 'harassment',
      });
      expect(gente.lecturas.datos.avisos).toMatchObject([{ de: 'ana' }]);
      expect(JSON.stringify(gente.lecturas.datos.avisos)).not.toContain('daño');
    });

    it('cumplirlo se guarda aquí aunque no haya red, y sube cuando la hay', async () => {
      await proponerlo();
      const { inscripcionId } = await unirse(ana, { comparto: true });
      gente.lecturas.datos.red = 'cortada';
      await decirDelObjetivo(ana.fuentes, {
        inscripcionId,
        semana: 1,
        cumplido: true,
        loVeEl: ID,
      });
      expect(await ana.fuentes.seguimiento.obtener(inscripcionId)).toMatchObject({
        objetivos: [1],
      });
      expect(cumplidos()).toEqual([]);
      gente.lecturas.datos.red = 'bien';
      await ponerAlDiaMiAvance(ana.fuentes, 'ana');
      await ponerAlDiaMiAvance(ana.fuentes, 'ana');
      expect(cumplidos()).toEqual([['ana', 1]]);
    });

    it('sin compartir no sale del teléfono', async () => {
      await proponerlo();
      const { inscripcionId } = await unirse(ana);
      await decirDelObjetivo(ana.fuentes, {
        inscripcionId,
        semana: 1,
        cumplido: true,
        loVeEl: null,
      });
      await ponerAlDiaMiAvance(ana.fuentes, 'ana');
      expect(cumplidos()).toEqual([]);
    });

    it('quitarlo lo quita antes de donde lo ven; sin red no se da por quitado', async () => {
      await proponerlo();
      const { inscripcionId } = await unirse(ana, { comparto: true });
      const decir = (cumplido: boolean) =>
        decirDelObjetivo(ana.fuentes, { inscripcionId, semana: 1, cumplido, loVeEl: ID });
      await decir(true);
      await ponerAlDiaMiAvance(ana.fuentes, 'ana');
      gente.lecturas.datos.red = 'cortada';
      await expect(decir(false)).rejects.toMatchObject({ categoria: 'conectividad' });
      expect(await ana.fuentes.seguimiento.obtener(inscripcionId)).toMatchObject({
        objetivos: [1],
      });
      gente.lecturas.datos.red = 'bien';
      await decir(false);
      expect(cumplidos()).toEqual([]);
      expect((await ana.fuentes.seguimiento.obtener(inscripcionId))?.objetivos ?? []).toEqual([]);
    });

    it('dejar de compartir borra del grupo lo que se había dicho', async () => {
      await proponerlo();
      const { inscripcionId } = await unirse(ana, { comparto: true });
      await decirDelObjetivo(ana.fuentes, {
        inscripcionId,
        semana: 1,
        cumplido: true,
        loVeEl: ID,
      });
      await ponerAlDiaMiAvance(ana.fuentes, 'ana');
      await compartirMiAvance(ana.fuentes, { lecturaId: ID, comparto: false, usuarioId: 'ana' });
      expect(cumplidos()).toEqual([]);
      // Lo suyo sigue siendo suyo.
      expect(await ana.fuentes.seguimiento.obtener(inscripcionId)).toMatchObject({
        objetivos: [1],
      });
    });
  });
});
