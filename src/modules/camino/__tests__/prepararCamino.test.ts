// Qué pasos hay hoy, y por qué.
import { SIN_ORGANIZAR } from '@modules/agenda/models/apunte';
import { claveDe } from '@modules/agenda/models/renglon';
import { pasajeDelDia, PASAJES_DEL_DIA } from '@modules/biblia/models/versiculoDelDia';
import { metaDePrueba } from '@modules/metas/__tests__/metaDePrueba';
import { cita, persona } from '@modules/personas/__tests__/deEjemplo';
import { acompanamientoDe } from '@modules/pulso/models/pulso';
import { moverDia } from '@shared/i18n/calendario';

import { alAcabar, alPasar, alSaltar, sinAndar } from '../models/andado';
import { MAXIMO_DE_PASOS, porCualSeSigue, type CaminoDeHoy } from '../models/camino';
import { TEMAS_DE_ORACION } from '@modules/oracion/models/guiada';
import { conQuienYaSeEstuvo, minutosDelPasaje } from '../use-cases/prepararCamino';
import { quienesHoy } from '../use-cases/quienesHoy';
import { caminoDe, diaGuiado, HOY, lectura, renglon, vaPor } from './hoyDePrueba';

const queSon = ({ pasos }: CaminoDeHoy) => pasos.map(({ que }) => que);
const elDe = (camino: CaminoDeHoy, que: string) => camino.pasos.find((uno) => uno.que === que);
const conQuien = (deHoy: Parameters<typeof quienesHoy>[0], ...citas: ReturnType<typeof cita>[]) =>
  quienesHoy(deHoy, citas, [persona('Marta Ruiz'), persona('Luis')], 'es');

describe('cuántos y en qué orden', () => {
  it('sin nada en la agenda: lee, ora y reflexiona, y no se inventa a quién atender', () => {
    expect(queSon(caminoDe())).toEqual(['lee', 'ora', 'reflexiona']);
  });

  it('con algo que atender son tres, y cede reflexionar', () => {
    const reunion = renglon('iglesia', 'Reunión de líderes', { hora: '19:00' });
    const camino = caminoDe({ deHoy: [reunion] });
    expect(queSon(camino)).toEqual(['lee', 'ora', 'atiende']);
    expect(camino.pasos).toHaveLength(MAXIMO_DE_PASOS);
  });

  it('solo lo que eligió, se guarde en el orden que se guarde', () => {
    expect(queSon(caminoDe({ pasos: ['reflexiona', 'lee'] }))).toEqual(['lee', 'reflexiona']);
    const deHoy = [renglon('iglesia', 'Reunión')];
    expect(queSon(caminoDe({ pasos: ['reflexiona', 'atiende', 'ora'], deHoy }))).toEqual([
      'ora',
      'atiende',
      'reflexiona',
    ]);
  });

  it('quien solo quiere atender y hoy no tiene nada no tiene pasos, y no consta acabado', () => {
    expect(caminoDe({ pasos: ['atiende'] })).toEqual({
      pasos: [],
      corre: false,
      minutos: 0,
      quedan: 0,
      empezado: false,
      acabado: false,
    });
  });
});

describe('leer', () => {
  const dos = [lectura('p1:3', 'Génesis 3'), lectura('p2:8', 'Salmo 8')];
  const porDondeVan = new Map([
    ['p1:3', vaPor(3)],
    ['p2:8', vaPor(8, { aMedias: true, minutos: 2 })],
  ]);

  it('lo del plan, y antes lo que se quedó a medias', () => {
    expect(elDe(caminoDe({ deHoy: dos, porDondeVan }), 'lee')).toMatchObject({
      origen: 'plan',
      lecturaId: 'p2:8',
      titulo: 'Salmo 8',
      plan: 'Un año con la Biblia',
      aMedias: true,
      minutos: 2,
      hecho: false,
    });
    const [primera] = dos;
    expect(
      elDe(caminoDe({ deHoy: [primera!, dos[1]!], porDondeVan: new Map() }), 'lee'),
    ).toMatchObject({ lecturaId: 'p1:3' });
  });

  it('con una leída ya está hecho, aunque siga otro plan', () => {
    const deHoy = [dos[0]!, lectura('p2:8', 'Salmo 8', true)];
    expect(elDe(caminoDe({ deHoy, porDondeVan }), 'lee')).toMatchObject({
      lecturaId: 'p2:8',
      hecho: true,
    });
  });

  it('la que lleva un texto se abre en su plan, y no se dice cuánto lleva el camino', () => {
    const camino = caminoDe({ deHoy: [dos[0]!] });
    expect(elDe(camino, 'lee')).toMatchObject({ pasaje: null, minutos: 0 });
    expect(camino).toMatchObject({ minutos: 0, quedan: 0 });
    // Ya leída, lo que queda sí se sabe.
    const despues = caminoDe({ deHoy: [lectura('p1:3', 'Génesis 3', true)] });
    expect(despues.quedan).toBe(8);
  });

  it('un día guiado dice cuánto pide, y se abre en su plan', () => {
    const camino = caminoDe({ deHoy: [diaGuiado('g:3', 'Aprender a agradecer')] });
    expect(elDe(camino, 'lee')).toMatchObject({
      titulo: 'Aprender a agradecer',
      plan: 'Una vida de oración',
      guiada: true,
      pasaje: null,
      minutos: 10,
    });
    expect(camino.minutos).toBeGreaterThan(10);
    expect(elDe(caminoDe({ deHoy: dos }), 'lee')).toMatchObject({ guiada: false });
  });

  it('como ya trae qué pensar y qué orar, el camino no lo pide otra vez', () => {
    const conUno = { experiencia: 'espiritual' as const, deHoy: [diaGuiado('g:3', 'Agradecer')] };
    expect(queSon(caminoDe({ ...conUno, deHoy: [] }))).toEqual(['lee', 'ora', 'reflexiona']);
    expect(queSon(caminoDe(conUno))).toEqual(['lee', 'ora']);
    // Lo que ya escribió por su cuenta sí se ve.
    expect(queSon(caminoDe({ ...conUno, reflexionado: true }))).toContain('reflexiona');

    const hecho = { ...conUno, deHoy: [diaGuiado('g:3', 'Agradecer', true)] };
    expect(caminoDe(hecho)).toMatchObject({ acabado: true, quedan: 0 });
    // Si dice cómo está, queda orar por eso.
    const triste = caminoDe({ ...hecho, estado: 'triste' });
    expect(elDe(triste, 'ora')).toMatchObject({ tema: 'comoEstas', hecho: false });
    // Y con una lectura de las de capítulos se ora después, como siempre.
    const leida = caminoDe({ ...conUno, deHoy: [lectura('p1:3', 'Génesis 3', true)] });
    expect(elDe(leida, 'ora')).toMatchObject({ hecho: false });
  });

  it('sin plan, el versículo del día: solo él con prisa, y su capítulo con calma', () => {
    const suyo = pasajeDelDia(HOY);
    expect(elDe(caminoDe({ ritmo: 'breve' }), 'lee')).toMatchObject({
      origen: 'pasaje',
      pasaje: suyo,
    });
    expect(elDe(caminoDe({ ritmo: 'conCalma' }), 'lee')).toMatchObject({
      pasaje: { libro: suyo.libro, capitulo: suyo.capitulo, versiculoInicio: null },
    });
  });

  it('nunca propone de golpe un capítulo larguísimo, sea el día que sea', () => {
    for (let i = 0; i < PASAJES_DEL_DIA.length; i += 1) {
      const hoy = moverDia(HOY, i);
      for (const [ritmo, tope] of [
        ['breve', 2],
        ['normal', 8],
        ['conCalma', 15],
      ] as const) {
        const { minutos } = elDe(caminoDe({ hoy, ritmo, andado: sinAndar(hoy) }), 'lee') as {
          minutos: number;
        };
        expect(minutos).toBeGreaterThan(0);
        expect(minutos).toBeLessThanOrEqual(tope);
      }
    }
  });

  it('unos versículos son un minuto, y quince, dos', () => {
    const pasaje = (versiculoInicio: number, versiculoFin: number | null) =>
      minutosDelPasaje({ libro: 'LUK', capitulo: 15, versiculoInicio, versiculoFin });
    expect(pasaje(11, null)).toBe(1);
    expect(pasaje(11, 12)).toBe(1);
    expect(pasaje(11, 24)).toBe(2);
  });
});

describe('orar y reflexionar', () => {
  it('cada día de la semana se ora por una cosa', () => {
    const temas = Array.from({ length: 7 }, (_, i) => {
      const hoy = moverDia(HOY, i);
      return elDe(caminoDe({ hoy, andado: sinAndar(hoy) }), 'ora');
    }).map((paso) => (paso?.que === 'ora' ? paso.tema : null));
    expect(new Set(temas).size).toBe(7);
    expect(TEMAS_DE_ORACION).toEqual(expect.arrayContaining(temas));
    expect(temas).not.toContain('comoEstas');
  });

  it('los minutos son los momentos, y con prisa se pregunta una sola cosa', () => {
    const con = (ritmo: 'breve' | 'normal' | 'conCalma') => {
      const camino = caminoDe({ ritmo });
      return [elDe(camino, 'ora'), elDe(camino, 'reflexiona')];
    };
    expect(con('breve')).toMatchObject([{ minutos: 1, momentos: ['habla'] }, { soloUna: true }]);
    expect(con('normal')).toMatchObject([{ minutos: 3 }, { soloUna: false }]);
    expect(con('conCalma')).toMatchObject([{ minutos: 5 }, { soloUna: false }]);
  });

  it('quien ha dicho cómo está lee lo suyo, y ora desde ahí', () => {
    const camino = caminoDe({ estado: 'ansioso' });
    const { lectura: suya } = acompanamientoDe('ansioso');
    expect(elDe(camino, 'lee')).toMatchObject({ origen: 'pasaje', pasaje: suya });
    expect(elDe(camino, 'ora')).toMatchObject({ tema: 'comoEstas', estado: 'ansioso' });
    expect(elDe(camino, 'reflexiona')).toMatchObject({ pasaje: suya, esElQueSeLee: true });
  });

  it('con plan, el plan sigue siendo lo que se lee', () => {
    const camino = caminoDe({ estado: 'triste', deHoy: [lectura('p1:3', 'Génesis 3')] });
    expect(elDe(camino, 'lee')).toMatchObject({ origen: 'plan' });
    expect(elDe(camino, 'reflexiona')).toMatchObject({ esElQueSeLee: false });
  });

  it('lo que ya leyó y oró al responder no se le vuelve a pedir', () => {
    const camino = caminoDe({ estado: 'triste', acompanado: true });
    expect(camino.pasos.map(({ hecho }) => hecho)).toEqual([true, true, false]);
  });

  it('responder después de haber leído trae otra lectura, por hacer', () => {
    const andado = alPasar(alPasar(sinAndar(HOY), 'lee'), 'ora');
    expect(caminoDe({ andado }).pasos.map(({ hecho }) => hecho)).toEqual([true, true, false]);
    expect(caminoDe({ andado, estado: 'cansado' }).empezado).toBe(false);
  });
});

describe('atender', () => {
  const cafe = renglon('cita', 'Café', { hora: '17:00', horaFin: '18:00' });
  const conMarta = cita('Café', ['Marta'], { hora: '17:00' });
  const tarea = renglon('tarea', 'Llamar al pastor', { hecho: false, prioridad: 'urgente' });

  it('primero, alguien con quien se ve a solas', () => {
    const deHoy = [tarea, cafe];
    const camino = caminoDe({
      deHoy,
      importantes: [tarea],
      quienes: conQuien(deHoy, conMarta),
    });
    expect(elDe(camino, 'acompana')).toMatchObject({
      persona: { id: 'Marta Ruiz', nombre: 'Marta Ruiz' },
      hora: '17:00',
      seNombra: true,
    });
    expect('minutos' in elDe(camino, 'acompana')!).toBe(false);
  });

  it('una pareja va junta, y una reunión de varios no es a solas', () => {
    const deHoy = [cafe];
    const pareja = conQuien(deHoy, cita('Café', ['Marta', 'Luis']));
    expect(pareja.aSolas.get('Café')).toEqual({ id: 'Marta Ruiz', nombre: 'Marta Ruiz y Luis' });
    const equipo = conQuien(deHoy, cita('Café', ['Marta', 'Luis', 'Sara']));
    expect(equipo.aSolas.size).toBe(0);
    expect(queSon(caminoDe({ deHoy, quienes: equipo }))).toContain('atiende');
  });

  it('de un nombre que no tiene ficha, o que podría ser de dos, no se dice de quién es', () => {
    const dosMartas = [persona('Marta Ruiz'), persona('Marta Gil')];
    expect(quienesHoy([cafe], [conMarta], dosMartas, 'es').aSolas.size).toBe(0);
    const sinFicha = quienesHoy([cafe], [cita('Café', ['Pedro'])], dosMartas, 'es');
    expect(sinFicha.aSolas.size).toBe(0);
    expect(sinFicha.conAlguien.has('Café')).toBe(true);
  });

  it('después, lo que eligió para hoy; y si no, lo que corre o es con otros', () => {
    const libre = renglon('tarea', 'Regar las plantas', { hecho: false, prioridad: 'normal' });
    const dentista = renglon('cita', 'Dentista', { hora: '10:00' });
    const deHoy = [dentista, libre, tarea];
    const elegido = (mas: Parameters<typeof caminoDe>[0]) =>
      caminoDe({ deHoy, ...mas }).pasos.flatMap((paso) =>
        paso.que === 'atiende' ? [paso.renglon.titulo] : [],
      );
    expect(elegido({ importantes: [libre] })).toEqual(['Regar las plantas']);
    expect(elegido({})).toEqual(['Llamar al pastor']);
    expect(elegido({ deHoy: [dentista, libre] })).toEqual([]);
    const ministerio = { ...dentista, titulo: 'Con el equipo', ambito: 'ministerio' as const };
    expect(elegido({ deHoy: [ministerio] })).toEqual(['Con el equipo']);
    // Un rato apartado para preparar no es una reunión.
    expect(elegido({ deHoy: [{ ...ministerio, bloque: 'preparacion' as never }] })).toEqual([]);
  });

  it('ni lo que ya pasó, ni lo cancelado, ni la lectura y la oración, que tienen su paso', () => {
    const quienes = conQuien([cafe], conMarta);
    expect(queSon(caminoDe({ deHoy: [cafe], quienes, hora: '18:01' }))).not.toContain('acompana');
    expect(queSon(caminoDe({ deHoy: [cafe], quienes, hora: '17:30' }))).toContain('acompana');
    const cancelada = { ...cafe, cancelado: true as const };
    expect(queSon(caminoDe({ deHoy: [cancelada], quienes }))).not.toContain('acompana');
    const suya = lectura('p1:3', 'Génesis 3');
    expect(queSon(caminoDe({ deHoy: [suya], importantes: [suya] }))).not.toContain('atiende');
  });

  it('la vigilia que acaba de madrugada no se da por pasada a las once', () => {
    const vigilia = renglon('iglesia', 'Vigilia', { hora: '22:00', horaFin: '02:00' });
    expect(queSon(caminoDe({ deHoy: [vigilia], hora: '23:00' }))).toContain('atiende');
  });

  it('lo elegido que ya está hecho se ve hecho, y el que ya se anduvo no se cambia por otro', () => {
    const hecha = { ...tarea, hecho: true };
    expect(elDe(caminoDe({ deHoy: [hecha], importantes: [hecha] }), 'atiende')).toMatchObject({
      hecho: true,
    });
    const reunion = renglon('iglesia', 'Reunión', { hora: '20:00' });
    const andado = alPasar(sinAndar(HOY), `atiende:${claveDe(reunion)}`);
    const camino = caminoDe({ deHoy: [tarea, reunion], andado, hora: '21:30' });
    expect(elDe(camino, 'atiende')).toMatchObject({
      hecho: true,
      renglon: { titulo: 'Reunión' },
    });
  });

  it('si las personas no salen en Inicio, el paso lo sabe', () => {
    const camino = caminoDe({
      deHoy: [cafe],
      quienes: conQuien([cafe], conMarta),
      seNombran: false,
    });
    expect(elDe(camino, 'acompana')).toMatchObject({ seNombra: false });
  });

  it('con una cita que no nombra a nadie no se mira más', () => {
    const { aSolas, conAlguien } = conQuien([cafe], cita('Café', [], SIN_ORGANIZAR));
    expect([aSolas.size, conAlguien.size]).toEqual([0, 0]);
  });
});

describe('por dónde se va', () => {
  it('saltar uno lo da por visto, sin darlo por hecho', () => {
    const camino = caminoDe({ andado: alSaltar(sinAndar(HOY), 'lee') });
    expect(camino.pasos[0]).toMatchObject({ hecho: false, saltado: true });
    expect(camino).toMatchObject({ empezado: true, acabado: false });
    expect(camino.quedan).toBeLessThan(camino.minutos);
  });

  it('se sigue por el que falta; con todos vistos, por el que se dejó', () => {
    const uno = alPasar(sinAndar(HOY), 'lee');
    expect(porCualSeSigue(caminoDe({ andado: uno }).pasos)).toBe(1);
    const todos = alPasar(alSaltar(uno, 'ora'), 'reflexiona');
    const camino = caminoDe({ andado: todos });
    expect(camino).toMatchObject({ acabado: true, quedan: 0 });
    expect(porCualSeSigue(camino.pasos)).toBe(1);
    expect(porCualSeSigue(caminoDe({ andado: alPasar(todos, 'ora') }).pasos)).toBe(0);
    expect(porCualSeSigue([])).toBe(0);
  });

  it('quien llegó al final no vuelve a tenerlo a medias porque aparezca algo nuevo', () => {
    const andado = alAcabar(['lee', 'ora', 'reflexiona'].reduce(alPasar, sinAndar(HOY)));
    const deHoy = [renglon('iglesia', 'Reunión', { hora: '20:00' })];
    expect(caminoDe({ andado, deHoy }).acabado).toBe(true);
  });

  it('lo escrito en otro sitio cuenta', () => {
    expect(elDe(caminoDe({ reflexionado: true }), 'reflexiona')).toMatchObject({ hecho: true });
  });

  it('hacer uno que se dejó quita que se dejara, y saltar uno hecho no lo deshace', () => {
    const dejado = alSaltar(sinAndar(HOY), 'ora');
    expect(alPasar(dejado, 'ora')).toMatchObject({ pasados: ['ora'], saltados: [] });
    const hecho = alPasar(sinAndar(HOY), 'ora');
    expect(alSaltar(hecho, 'ora')).toBe(hecho);
    expect(alPasar(hecho, 'ora').pasados).toEqual(['ora']);
  });
});

describe('lo que se ha puesto como meta', () => {
  const leer = metaDePrueba({ id: 'leer', clase: 'leer', titulo: '' });
  const escribir = metaDePrueba({ id: 'escribir', clase: 'diario', titulo: '' });
  const conOtros = metaDePrueba({ id: 'personas', clase: 'personas', titulo: '' });
  const metaDe = (camino: CaminoDeHoy, que: string) => elDe(camino, que)?.meta?.clase;

  it('cada paso dice para cuál cuenta, y orar no cuenta para ninguna', () => {
    const camino = caminoDe({ metas: [leer, escribir, conOtros], ritmo: 'conCalma' });
    expect(elDe(camino, 'lee')).toMatchObject({ pasaje: { versiculoInicio: null } });
    expect(metaDe(camino, 'lee')).toBe('leer');
    expect(metaDe(camino, 'reflexiona')).toBe('diario');
    expect(elDe(camino, 'ora')).not.toHaveProperty('meta');
  });

  it('de unos versículos no se dice que sumen: no constan como leídos', () => {
    const camino = caminoDe({ metas: [leer], ritmo: 'breve' });
    expect(elDe(camino, 'lee')).toMatchObject({ origen: 'pasaje' });
    expect(metaDe(camino, 'lee')).toBeUndefined();
  });

  it('con varios planes, el que es su meta', () => {
    const deHoy = [lectura('p1:3', 'Génesis 3'), lectura('p2:8', 'Salmo 8')];
    const plan = metaDePrueba({
      clase: 'plan',
      titulo: 'Los Salmos',
      de: { tipo: 'user_reading_plans', id: 'p2' },
      ventana: 'total',
    });
    const camino = caminoDe({ deHoy, metas: [leer, plan] });
    expect(elDe(camino, 'lee')).toMatchObject({
      lecturaId: 'p2:8',
      meta: { clase: 'plan', titulo: 'Los Salmos' },
    });
    // La que se quedó a medias va antes, y esa cuenta para «Leer la Biblia».
    const porDondeVan = new Map([['p1:3', vaPor(3, { aMedias: true })]]);
    expect(elDe(caminoDe({ deHoy, porDondeVan, metas: [leer, plan] }), 'lee')).toMatchObject({
      lecturaId: 'p1:3',
      meta: { clase: 'leer' },
    });
  });

  it('quien quiere escribir conserva su reflexión, y cede lo que no eligió', () => {
    const reunion = renglon('iglesia', 'Reunión de líderes', { hora: '19:00' });
    const conMeta = caminoDe({ deHoy: [reunion], metas: [escribir] });
    expect(queSon(conMeta)).toEqual(['lee', 'ora', 'reflexiona']);
    // Si la eligió como lo importante de hoy, o ya pasó por ella, se queda.
    expect(
      queSon(caminoDe({ deHoy: [reunion], importantes: [reunion], metas: [escribir] })),
    ).toEqual(['lee', 'ora', 'atiende']);
    const andado = alPasar(sinAndar(HOY), `atiende:${claveDe(reunion)}`);
    expect(queSon(caminoDe({ deHoy: [reunion], andado, metas: [escribir] }))).toEqual([
      'lee',
      'ora',
      'atiende',
    ]);
  });

  it('verse con alguien cuenta para acompañar, y no se cambia por escribir', () => {
    const deHoy = [renglon('cita', 'Café', { hora: '17:00' })];
    const quienes = conQuien(deHoy, cita('Café', ['Marta']));
    const camino = caminoDe({ deHoy, quienes, metas: [escribir, conOtros] });
    expect(queSon(camino)).toEqual(['lee', 'ora', 'acompana']);
    expect(metaDe(camino, 'acompana')).toBe('personas');
  });

  it('las que dejó por ahora, cumplió o ya pasaron no mandan', () => {
    const metas = [
      { ...leer, pausada: '2026-12-01' },
      { ...leer, cumplida: '2026-12-01' },
      { ...leer, hasta: '2026-12-30' },
    ];
    expect(metaDe(caminoDe({ metas, ritmo: 'conCalma' }), 'lee')).toBeUndefined();
    const hoyAcaba = [{ ...leer, hasta: HOY }];
    expect(metaDe(caminoDe({ metas: hoyAcaba, ritmo: 'conCalma' }), 'lee')).toBe('leer');
  });
});

describe('lo que una meta pone en el camino', () => {
  const luis = { id: 'p-luis', nombre: 'Luis' };
  const conLuis = metaDePrueba({ id: 'conLuis', clase: 'personas', titulo: '' });
  const caminar = metaDePrueba({
    id: 'caminar',
    clase: 'propia',
    titulo: 'Caminar',
    porque: 'Paz',
  });
  const llevan = (...ids: readonly string[]) =>
    new Map(ids.map((id) => [id, { hoy: false, llego: false }]));

  it('acercarse a quien le toca, y dedicarle un rato a lo que escribió', () => {
    const dePersonas = caminoDe({ metas: [conLuis], llevan: llevan('conLuis'), leToca: luis });
    expect(elDe(dePersonas, 'cuida')).toMatchObject({
      metaId: 'conLuis',
      persona: luis,
      meta: { clase: 'personas' },
    });
    const propia = caminoDe({ metas: [caminar], llevan: llevan('caminar') });
    expect(elDe(propia, 'cuida')).toMatchObject({ persona: null, porque: 'Paz' });
    expect(queSon(propia)).toEqual(['lee', 'ora', 'cuida']);
  });

  it('con varias, cada día empieza por una', () => {
    const metas = [caminar, { ...caminar, id: 'agua', titulo: 'Beber agua' }];
    const cual = (dias: number) => {
      const hoy = moverDia(HOY, dias);
      const dia = { hoy, metas, llevan: llevan('caminar', 'agua'), andado: sinAndar(hoy) };
      return elDe(caminoDe(dia), 'cuida')?.clave;
    };
    expect(new Set([cual(0), cual(1)]).size).toBe(2);
    expect(cual(2)).toBe(cual(0));
  });

  it('su hábito de hoy, o el paso de su predicación, por delante de lo demás', () => {
    const habito = renglon('habito', 'Ayunar', { hecho: false, deCadaDia: true });
    const suya = metaDePrueba({
      id: 'ayunar',
      clase: 'habito',
      titulo: 'Ayunar',
      de: { tipo: 'habits', id: 'Ayunar' },
    });
    const reunion = renglon('iglesia', 'Reunión', { hora: '19:00' });
    const camino = caminoDe({ deHoy: [habito, reunion], metas: [suya], llevan: llevan('ayunar') });
    expect(elDe(camino, 'atiende')).toMatchObject({
      renglon: { titulo: 'Ayunar' },
      meta: { titulo: 'Ayunar' },
    });
    // El día que no toca no se pide.
    expect(queSon(caminoDe({ metas: [suya], llevan: llevan('ayunar') }))).toEqual([
      'lee',
      'ora',
      'reflexiona',
    ]);
  });

  it('por la que esta semana ya llegó no se pide más, y la de hoy se ve hecha', () => {
    const con = (lleva: { hoy: boolean; llego: boolean }) =>
      caminoDe({ metas: [caminar], llevan: new Map([['caminar', lleva]]) });
    expect(elDe(con({ hoy: false, llego: true }), 'cuida')).toBeUndefined();
    expect(elDe(con({ hoy: true, llego: true }), 'cuida')).toMatchObject({ hecho: true });
  });

  it('sin saber cómo va, o quien no quiere nada que atender, no se propone', () => {
    expect(elDe(caminoDe({ metas: [caminar] }), 'cuida')).toBeUndefined();
    const soloConDios = { pasos: ['lee', 'ora', 'reflexiona'] as const, leToca: luis };
    const camino = caminoDe({ ...soloConDios, metas: [conLuis], llevan: llevan('conLuis') });
    expect(queSon(camino)).toEqual(['lee', 'ora', 'reflexiona']);
  });

  it('quien ya se ve hoy con alguien no tiene que buscar a otro', () => {
    const deHoy = [renglon('cita', 'Café', { hora: '17:00' })];
    const quienes = conQuien(deHoy, cita('Café', ['Marta']));
    const metas = { metas: [conLuis], llevan: llevan('conLuis'), leToca: luis };
    expect(queSon(caminoDe({ deHoy, quienes, ...metas }))).toEqual(['lee', 'ora', 'acompana']);
  });

  it('al pasar por esa persona se queda ahí, aunque ya le toque a otra', () => {
    const clave = elDe(caminoDe({ leToca: luis }), 'cuida')?.clave ?? '';
    const andado = alPasar(sinAndar(HOY), clave);
    expect(conQuienYaSeEstuvo(andado)).toBe(luis.id);
    expect(conQuienYaSeEstuvo(sinAndar(HOY))).toBeNull();
    expect(elDe(caminoDe({ leToca: luis, andado }), 'cuida')).toMatchObject({ hecho: true });
  });
});

describe('para qué le ayuda Inicio', () => {
  const luis = { id: 'p-luis', nombre: 'Luis' };
  const reunion = renglon('iglesia', 'Reunión de líderes', { hora: '19:00' });
  const ultimo = (experiencia: 'espiritual' | 'discipulado' | 'liderazgo') =>
    caminoDe({ experiencia, deHoy: [reunion], leToca: luis }).pasos.at(-1)?.que;

  it('con el mismo día, a cada quien le va delante lo suyo', () => {
    expect(ultimo('espiritual')).toBe('reflexiona');
    expect(ultimo('discipulado')).toBe('cuida');
    expect(ultimo('liderazgo')).toBe('atiende');
  });

  it('lo que se eligió para hoy va siempre, sea cual sea', () => {
    for (const experiencia of ['espiritual', 'discipulado', 'liderazgo'] as const) {
      const camino = caminoDe({
        experiencia,
        deHoy: [reunion],
        importantes: [reunion],
        leToca: luis,
      });
      expect(queSon(camino)).toEqual(['lee', 'ora', 'atiende']);
    }
  });
});

describe('lo que está al caer', () => {
  const reunion = renglon('iglesia', 'Discipulado', { hora: '09:50' });

  it('a menos de una hora va lo primero, y se dice', () => {
    const camino = caminoDe({ deHoy: [reunion], hora: '09:00' });
    expect(queSon(camino)).toEqual(['atiende', 'lee', 'ora']);
    expect(camino.corre).toBe(true);
    expect(porCualSeSigue(camino.pasos)).toBe(0);
  });

  it('antes de esa hora, y cuando ya ha empezado, cada cosa en su sitio', () => {
    for (const hora of ['08:49', '09:51']) {
      const deHoy = [{ ...reunion, horaFin: '11:00' }];
      const camino = caminoDe({ deHoy, hora });
      expect(queSon(camino)).toEqual(['lee', 'ora', 'atiende']);
      expect(camino.corre).toBe(false);
    }
  });

  it('la hora de un hábito es la de su aviso, y no mete prisa', () => {
    const habito = renglon('habito', 'Ayunar', { hecho: false, hora: '09:10', deCadaDia: true });
    const camino = caminoDe({ deHoy: [habito], importantes: [habito], hora: '09:00' });
    expect(queSon(camino)).toEqual(['lee', 'ora', 'atiende']);
    expect(camino.corre).toBe(false);
  });
});
