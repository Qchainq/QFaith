// Un plan a medida de verdad: con el cifrado, el motor y, donde hace falta, dos teléfonos.
//
// Tres cosas que no pueden fallar: que lo que se lee y cómo se llama no salga sin cifrar, que
// lo que se hace en un teléfono y lo que se hace en otro se junten sin preguntar, y que nada de
// lo leído ni de lo escrito se mueva de su sitio al cambiar el plan.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  cifrar,
  crearClaveContenido,
  derivarClaves,
  descifrar,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import {
  crearMotorSincronizacion,
  type MotorSincronizacion,
} from '@shared/services/sync/motorSincronizacion';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';

import { capitulosDe } from '../models/lectura';
import { esquemaPlanPropio, type DelGrupo, type PlanPropio } from '../models/planPropio';
import {
  crearRepositorioSeguimiento,
  TIPO_INSCRIPCION,
  TIPO_PROGRESO,
} from '../repositories/repositorioSeguimiento';
import { acomodarPlanes } from '../use-cases/acomodarPlanes';
import { juntadoresDePlanes } from '../use-cases/juntarLoApuntado';
import { planPropioDePrueba } from './planesDePrueba';

const USUARIO = 'usuario-1';
const derivadas = derivarClaves(generarClaveMaestra());
const clave = crearClaveContenido('planes');
const GRUPO: DelGrupo = {
  id: 'lectura-1',
  empieza: '2026-08-03',
  dias: [1, 2, 3, 4, 5],
  descansos: [],
  comparto: false,
};

function montar({ servidor = crearServidorEnMemoria(), dispositivo = 'uno' } = {}) {
  const almacen = crearAlmacenEnMemoria();
  let bloqueada = false;
  const motor = crearMotorSincronizacion({
    almacen,
    remoto: servidor,
    usuarioId: USUARIO,
    dispositivoId: dispositivo,
    juntarSobre: juntadoresDePlanes({
      usuarioId: USUARIO,
      clave: () => {
        if (bloqueada) throw new Error('Con la aplicación bloqueada no hay claves');
        return clave;
      },
      claveHash: () => derivadas.claveHash,
    }),
  });
  let instante = new Date('2026-08-01T14:00:00.000Z');
  return {
    almacen,
    motor,
    servidor,
    bloquear: (loEsta: boolean) => {
      bloqueada = loEsta;
    },
    avanzar: (dias: number) => {
      instante = new Date(instante.getTime() + dias * 86_400_000);
    },
    repositorio: crearRepositorioSeguimiento({
      almacen,
      usuarioId: USUARIO,
      motor,
      clavePlanes: () => clave,
      claveHash: () => derivadas.claveHash,
      ahora: () => instante,
    }),
  };
}

const vinculoDe = (tipoEntidad: string, entidadId: string) => ({
  usuarioId: USUARIO,
  tipoEntidad,
  entidadId,
});

describe('crear uno', () => {
  it('empieza por la primera lectura, y se lee como se escribió', async () => {
    const { repositorio } = montar();
    const plan = planPropioDePrueba({ aviso: '07:30', dias: [1, 3, 5] });

    const inscripcion = await repositorio.crearPropio(plan);

    expect(inscripcion).toMatchObject({
      planId: inscripcion.id,
      recorrido: inscripcion.id,
      esPropio: true,
      ilegible: false,
      diaActual: 1,
      estado: 'active',
      aviso: '07:30',
      dias: [1, 3, 5],
      propio: plan,
    });
    expect(await repositorio.inscripciones()).toEqual([inscripcion]);
    expect(await repositorio.obtener(inscripcion.id)).toEqual(inscripcion);
  });

  it('por fuera solo se ve que hay un plan: ni su nombre, ni qué se lee, ni cuándo avisa', async () => {
    const { repositorio, almacen } = montar();
    await repositorio.crearPropio(planPropioDePrueba({ aviso: '07:30' }));

    const [registro] = await almacen.listar(TIPO_INSCRIPCION);
    expect(registro?.metadatos).toEqual({
      plan_id: null,
      current_day: 1,
      status: 'active',
      started_at: '2026-08-01',
      completed_at: null,
    });
    expect(JSON.stringify(registro)).not.toMatch(/Rut y |RUT \d|07:30/);
  });

  it('se pueden llevar varios a la vez, también iguales', async () => {
    const { repositorio } = montar();
    await repositorio.crearPropio(planPropioDePrueba());
    await repositorio.crearPropio(planPropioDePrueba());
    expect(await repositorio.inscripciones()).toHaveLength(2);
  });

  it('uno que no se podría volver a abrir no se guarda', async () => {
    const { repositorio, almacen } = montar();
    await expect(
      repositorio.crearPropio(planPropioDePrueba({ lecturas: ['Génesis 1'] })),
    ).rejects.toThrow();
    await expect(repositorio.crearPropio(planPropioDePrueba({ dias: [] }))).rejects.toThrow();
    expect(await almacen.listar(TIPO_INSCRIPCION)).toHaveLength(0);
  });

  it('de una lectura en grupo hay uno, también en dos teléfonos sin red', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = montar({ servidor });
    const tableta = montar({ servidor, dispositivo: 'dos' });
    const plan = planPropioDePrueba({ grupo: GRUPO });

    const aqui = await movil.repositorio.crearPropio(plan);
    const alli = await tableta.repositorio.crearPropio(plan);
    expect(alli.id).toBe(aqui.id);
    expect((await movil.repositorio.crearPropio(plan)).id).toBe(aqui.id);

    await movil.motor.sincronizar();
    await tableta.motor.sincronizar();
    await movil.motor.sincronizar();
    for (const { motor, repositorio } of [movil, tableta]) {
      expect(await motor.conflictosPendientes()).toEqual([]);
      expect(await repositorio.inscripciones()).toHaveLength(1);
    }
  });

  it('quien se fue de la lectura y vuelve a unirse empieza otro, y el de antes se queda', async () => {
    const { repositorio } = montar();
    const plan = planPropioDePrueba({ grupo: GRUPO });
    const primero = await repositorio.crearPropio(plan);
    await repositorio.cambiarGrupo(primero.id, null);
    const segundo = await repositorio.crearPropio(plan);
    expect(segundo.id).not.toBe(primero.id);
    expect(await repositorio.inscripciones()).toHaveLength(2);
  });
});

describe('leer', () => {
  it('avanza al marcar, y al acabar la última está terminado', async () => {
    const { repositorio } = montar();
    const { id } = await repositorio.crearPropio(planPropioDePrueba());
    for (const numero of [1, 2, 3, 4]) {
      const { inscripcion } = await repositorio.completarDia({
        inscripcionId: id,
        numero,
        totalDias: 99,
      });
      expect(inscripcion).toMatchObject({ diaActual: numero + 1, estado: 'active' });
    }
    // El total es el de sus lecturas, diga lo que diga quien llama.
    const { inscripcion } = await repositorio.completarDia({
      inscripcionId: id,
      numero: 5,
      totalDias: 99,
    });
    expect(inscripcion).toMatchObject({ estado: 'completed', completadoEn: '2026-08-01' });
  });

  it('un capítulo marcado no acaba la lectura, y marcarla los marca todos', async () => {
    const { repositorio } = montar();
    const { id } = await repositorio.crearPropio(planPropioDePrueba({ lecturas: ['RUT 1-3'] }));
    const marcar = (pasaje: string, leido = true) =>
      repositorio.marcarPasaje({ inscripcionId: id, numero: 1, pasaje, leido });

    await marcar('RUT 3');
    expect(await marcar('RUT 1')).toMatchObject({ hechos: ['RUT 1', 'RUT 3'], completadoEn: null });
    expect(await marcar('RUT 3', false)).toMatchObject({ hechos: ['RUT 1'] });
    expect(await repositorio.leidosPorInscripcion()).toEqual(new Map());
    expect(await repositorio.obtener(id)).toMatchObject({ diaActual: 1, estado: 'active' });

    const { dia } = await repositorio.completarDia({
      inscripcionId: id,
      numero: 1,
      totalDias: 1,
      reflexion: 'Rut se quedó.',
    });
    expect(dia).toMatchObject({ hechos: capitulosDe('RUT 1-3'), reflexion: 'Rut se quedó.' });
    // Ya leída entera, desmarcar uno no tiene sentido.
    expect(await marcar('RUT 1', false)).toMatchObject({ hechos: capitulosDe('RUT 1-3') });
  });

  it('un capítulo que no es de esa lectura no se marca', async () => {
    const { repositorio } = montar();
    const { id: inscripcionId } = await repositorio.crearPropio(planPropioDePrueba());
    await expect(
      repositorio.marcarPasaje({ inscripcionId, numero: 1, pasaje: 'RUT 2', leido: true }),
    ).rejects.toThrow();
    await expect(
      repositorio.completarDia({ inscripcionId, numero: 6, totalDias: 9 }),
    ).rejects.toThrow();
  });

  it('en uno del catálogo se marcan los pasajes que traiga', async () => {
    const { repositorio } = montar();
    const { id: inscripcionId } = await repositorio.empezar('plan-1');
    const dia = await repositorio.marcarPasaje({
      inscripcionId,
      numero: 1,
      pasaje: 'MAT 6:25-34',
      leido: true,
    });
    expect(dia.hechos).toEqual(['MAT 6:25-34']);
  });

  it('lo escrito mientras se marcaban capítulos se guarda sin preguntar', async () => {
    const { repositorio, almacen, motor } = montar();
    const { id: inscripcionId } = await repositorio.crearPropio(planPropioDePrueba());
    await repositorio.reescribirReflexion({ inscripcionId, numero: 1, reflexion: 'Empecé' });

    // Se abre el día, se marca un capítulo con el formulario delante, y se guarda.
    const abierto = await almacen.obtener(TIPO_PROGRESO, repositorio.idDelDia(inscripcionId, 1));
    await repositorio.marcarPasaje({ inscripcionId, numero: 1, pasaje: 'RUT 1', leido: true });
    const { dia } = await repositorio.completarDia({
      inscripcionId,
      numero: 1,
      totalDias: 5,
      reflexion: 'Empecé y acabé',
      marca: abierto,
    });
    expect(dia).toMatchObject({ reflexion: 'Empecé y acabé', hechos: ['RUT 1'] });
    expect(await motor.conflictosPendientes()).toEqual([]);
  });

  it('ni si al abrirlo no había nada, y marcar un capítulo es lo que creó el día', async () => {
    const { repositorio, motor } = montar();
    const { id: inscripcionId } = await repositorio.crearPropio(planPropioDePrueba());
    const dia = { inscripcionId, numero: 1 };
    await repositorio.marcarPasaje({ ...dia, pasaje: 'RUT 1', leido: true });
    await repositorio.ponerPractica({ ...dia, practica: 'propuesta' });
    await repositorio.completarDia({ ...dia, totalDias: 5, reflexion: 'Lo mío', marca: null });
    expect(await repositorio.elDia(inscripcionId, 1)).toMatchObject({
      reflexion: 'Lo mío',
      hechos: ['RUT 1'],
      practica: 'propuesta',
      completadoEn: expect.any(String),
    });
    expect(await motor.conflictosPendientes()).toEqual([]);

    // Con algo escrito en los dos sí hay entre qué elegir, y se pregunta.
    await repositorio.reescribirReflexion({ ...dia, reflexion: 'Otra cosa', marca: null });
    expect(await motor.conflictosPendientes()).toHaveLength(1);
  });

  it('sin decir nada de lo escrito, lo escrito se queda', async () => {
    const { repositorio } = montar();
    const { id: inscripcionId } = await repositorio.crearPropio(planPropioDePrueba());
    await repositorio.reescribirReflexion({ inscripcionId, numero: 1, reflexion: 'Antes' });
    const { dia } = await repositorio.completarDia({
      inscripcionId,
      numero: 1,
      totalDias: 5,
      animo: 'amen',
    });
    expect(dia).toMatchObject({ reflexion: 'Antes', animo: 'amen' });
    expect(await repositorio.ponerAnimo({ inscripcionId, numero: 1, animo: null })).toMatchObject({
      animo: null,
      reflexion: 'Antes',
      completadoEn: dia.completadoEn,
    });
  });

  it('la que se marcó sin querer se desmarca, el plan vuelve a ella y lo escrito sigue', async () => {
    const { repositorio } = montar();
    const { id: inscripcionId } = await repositorio.crearPropio(planPropioDePrueba());
    const dia = { inscripcionId, totalDias: 5 };
    await repositorio.completarDia({ ...dia, numero: 1, reflexion: 'Sigue aquí' });

    const deshecho = await repositorio.desmarcarDia({ ...dia, numero: 1 });

    expect(deshecho.inscripcion.diaActual).toBe(1);
    expect(deshecho.dia).toMatchObject({
      completadoEn: null,
      hechos: [],
      reflexion: 'Sigue aquí',
    });
    expect((await repositorio.leidosPorInscripcion()).size).toBe(0);
  });

  it('desmarcar la última deshace que esté terminado, y una de antes no mueve nada', async () => {
    const { repositorio, avanzar } = montar();
    const { id: inscripcionId } = await repositorio.crearPropio(planPropioDePrueba());
    const dia = { inscripcionId, totalDias: 5 };
    for (const numero of [1, 2, 3, 4, 5]) {
      await repositorio.completarDia({ ...dia, numero });
      avanzar(1);
    }

    expect((await repositorio.desmarcarDia({ ...dia, numero: 2 })).inscripcion).toMatchObject({
      estado: 'completed',
    });
    expect((await repositorio.desmarcarDia({ ...dia, numero: 5 })).inscripcion).toMatchObject({
      estado: 'active',
      diaActual: 5,
      completadoEn: null,
    });
  });

  it('seguir desde otra deja las de en medio sin leer, y volver a ellas no las repite', async () => {
    const { repositorio } = montar();
    const { id: inscripcionId } = await repositorio.crearPropio(planPropioDePrueba());
    const leer = (numero: number) =>
      repositorio.completarDia({ inscripcionId, numero, totalDias: 5 });

    await repositorio.saltarA(inscripcionId, 4);
    expect((await repositorio.leidosPorInscripcion()).size).toBe(0);
    expect((await leer(4)).inscripcion.diaActual).toBe(5);

    await repositorio.saltarA(inscripcionId, 2);
    await leer(2);
    // La 4 ya está leída: de la 3 se pasa a la 5.
    expect((await leer(3)).inscripcion.diaActual).toBe(5);
    await expect(repositorio.saltarA(inscripcionId, 6)).rejects.toThrow();
  });

  it('saltar a una vuelve a poner en marcha uno en pausa o ya terminado', async () => {
    const { repositorio } = montar();
    const { id } = await repositorio.crearPropio(planPropioDePrueba({ lecturas: ['JUD 1'] }));
    await repositorio.completarDia({ inscripcionId: id, numero: 1, totalDias: 1 });
    expect(await repositorio.saltarA(id, 1)).toMatchObject({
      estado: 'active',
      completadoEn: null,
    });
    await repositorio.pausar(id);
    expect(await repositorio.saltarA(id, 1)).toMatchObject({ estado: 'active' });
  });
});

describe('cambiarlo', () => {
  it('el nombre, los días y el aviso, sin mover por dónde se va', async () => {
    const { repositorio } = montar();
    const { id: inscripcionId } = await repositorio.crearPropio(planPropioDePrueba());
    await repositorio.completarDia({ inscripcionId, numero: 1, totalDias: 5 });

    await repositorio.ajustar({ inscripcionId, nombre: ' Con mi madre ', dias: [6, 7, 6] });
    expect(await repositorio.ajustar({ inscripcionId, aviso: '21:00' })).toMatchObject({
      diaActual: 2,
      aviso: '21:00',
      dias: [6, 7],
      propio: { nombre: 'Con mi madre', aviso: '21:00', dias: [6, 7] },
    });
    expect(await repositorio.ajustar({ inscripcionId, aviso: null })).toMatchObject({
      aviso: null,
      dias: [6, 7],
    });
    // Un nombre en blanco no deja el plan sin nombre.
    expect(await repositorio.ajustar({ inscripcionId, nombre: '  ' })).toMatchObject({
      propio: { nombre: 'Con mi madre' },
    });
  });

  it('uno del catálogo también tiene su aviso y sus días, y leerlo no los pierde', async () => {
    const { repositorio } = montar();
    const { id: inscripcionId } = await repositorio.empezar('plan-1');
    await repositorio.ajustar({ inscripcionId, aviso: '06:45', dias: [1, 2] });
    const { inscripcion } = await repositorio.completarDia({
      inscripcionId,
      numero: 1,
      totalDias: 1,
    });
    expect(inscripcion).toMatchObject({ esPropio: false, aviso: '06:45', dias: [1, 2] });
    // Y al repetirlo se queda con ellos.
    expect(await repositorio.repetir(inscripcionId)).toMatchObject({
      planId: 'plan-1',
      aviso: '06:45',
      dias: [1, 2],
    });
  });

  it('en qué recuerdo se guardó se anota en los dos, y lo que se cambie después no lo pierde', async () => {
    const { repositorio } = montar();
    const aMedida = await repositorio.crearPropio(planPropioDePrueba({ lecturas: ['JUD 1'] }));
    const publicado = await repositorio.empezar('plan-1');
    for (const { id, aviso } of [aMedida, publicado]) {
      expect(aviso).toBeNull();
      await repositorio.completarDia({ inscripcionId: id, numero: 1, totalDias: 1 });
      expect(await repositorio.anotarRecuerdo(id, 'recuerdo-1')).toMatchObject({
        estado: 'completed',
        recuerdo: 'recuerdo-1',
      });
      expect(await repositorio.ajustar({ inscripcionId: id, aviso: '07:00' })).toMatchObject({
        aviso: '07:00',
        recuerdo: 'recuerdo-1',
      });
      // El recuerdo es de esta vuelta: la siguiente tendrá el suyo.
      expect((await repositorio.repetir(id)).recuerdo ?? null).toBeNull();
      expect((await repositorio.obtener(id))?.recuerdo).toBe('recuerdo-1');
    }
  });

  it('otro reparto, sin tocar lo que ya quedó atrás', async () => {
    const { repositorio } = montar();
    const { id } = await repositorio.crearPropio(planPropioDePrueba());
    await repositorio.completarDia({ inscripcionId: id, numero: 1, totalDias: 5 });
    const { propio } = await repositorio.cambiarLecturas(id, ['RUT 1', 'RUT 2-4|JUD 1']);
    expect(propio?.lecturas).toEqual(['RUT 1', 'RUT 2-4|JUD 1']);
    await expect(repositorio.cambiarLecturas(id, ['RUT 1-4', 'JUD 1'])).rejects.toThrow();
  });

  it('las lecturas de un grupo no se cambian; al salir de él, sí', async () => {
    const { repositorio } = montar();
    const { id } = await repositorio.crearPropio(planPropioDePrueba({ grupo: GRUPO }));
    await expect(repositorio.cambiarLecturas(id, ['RUT 1-4|JUD 1'])).rejects.toThrow();
    expect(await repositorio.cambiarGrupo(id, null)).toMatchObject({ propio: { grupo: null } });
    await repositorio.cambiarLecturas(id, ['RUT 1-4|JUD 1']);
  });

  it('poner al día lo del grupo sin que haya cambiado nada no escribe nada', async () => {
    const { repositorio, almacen } = montar();
    const { id } = await repositorio.crearPropio(planPropioDePrueba({ grupo: GRUPO }));
    const antes = await almacen.obtener(TIPO_INSCRIPCION, id);
    await repositorio.cambiarGrupo(id, { ...GRUPO });
    expect(await almacen.obtener(TIPO_INSCRIPCION, id)).toEqual(antes);
  });

  it('lo que esta versión no conoce sigue ahí después de cambiarlo', async () => {
    const { repositorio, almacen, motor } = montar();
    const id = 'aaaaaaaa-0000-4000-8000-000000000001';
    await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_INSCRIPCION,
      sobre: cifrar({
        contenido: JSON.stringify({
          ...planPropioDePrueba(),
          orden: 'cronologico',
          musica: 'suave',
        }),
        clave,
        claveHash: derivadas.claveHash,
        vinculo: vinculoDe(TIPO_INSCRIPCION, id),
      }),
      metadatos: { plan_id: null, current_day: 1, status: 'active', started_at: '2026-08-01' },
    });
    // Se abre, aunque el orden no se conozca.
    expect(await repositorio.obtener(id)).toMatchObject({ propio: { orden: 'seguido' } });

    await repositorio.ajustar({ inscripcionId: id, aviso: '07:00' });

    const registro = await almacen.obtener(TIPO_INSCRIPCION, id);
    if (registro === null) throw new Error('se ha perdido');
    const dentro: unknown = JSON.parse(
      descifrar({ sobre: registro.sobre, clave, vinculo: vinculoDe(TIPO_INSCRIPCION, id) }),
    );
    expect(dentro).toMatchObject({ orden: 'cronologico', musica: 'suave', aviso: '07:00' });
  });
});

describe('el que no se puede abrir', () => {
  const cerrar = async (almacen: ReturnType<typeof montar>['almacen'], id: string) => {
    const registro = await almacen.obtener(TIPO_INSCRIPCION, id);
    if (registro === null) throw new Error('no está');
    const roto = { ...registro.sobre, encryptedPayload: 'no-se-abre' };
    await almacen.guardar({ ...registro, sobre: roto });
    return roto;
  };

  it('sigue en la lista y se dice; ni se da por vacío ni se escribe encima', async () => {
    const { repositorio, almacen } = montar();
    const { id } = await repositorio.crearPropio(planPropioDePrueba());
    const roto = await cerrar(almacen, id);

    expect(await repositorio.inscripciones()).toMatchObject([
      { id, esPropio: true, propio: null, ilegible: true },
    ]);
    await expect(repositorio.ajustar({ inscripcionId: id, aviso: '07:00' })).rejects.toThrow();
    await expect(
      repositorio.completarDia({ inscripcionId: id, numero: 1, totalDias: 5 }),
    ).rejects.toThrow();
    await expect(repositorio.repetir(id)).rejects.toThrow();
    // Lo que no toca lo de dentro sí se puede.
    await repositorio.pausar(id);
    expect((await almacen.obtener(TIPO_INSCRIPCION, id))?.sobre).toEqual(roto);
  });

  it('uno del catálogo con los ajustes ilegibles se sigue leyendo, y no se pierden', async () => {
    const { repositorio, almacen } = montar();
    const { id } = await repositorio.empezar('plan-1');
    await repositorio.ajustar({ inscripcionId: id, aviso: '07:00' });
    const roto = await cerrar(almacen, id);

    const { inscripcion } = await repositorio.completarDia({
      inscripcionId: id,
      numero: 1,
      totalDias: 7,
    });
    expect(inscripcion).toMatchObject({ diaActual: 2, ilegible: true, aviso: null });
    expect((await almacen.obtener(TIPO_INSCRIPCION, id))?.sobre).toEqual(roto);
    await expect(repositorio.ajustar({ inscripcionId: id, dias: [1] })).rejects.toThrow();
  });
});

describe('otra vuelta', () => {
  it('las mismas lecturas desde el principio, y la de antes no se toca', async () => {
    const { repositorio } = montar();
    const primera = await repositorio.crearPropio(planPropioDePrueba({ grupo: GRUPO }));
    await repositorio.completarDia({
      inscripcionId: primera.id,
      numero: 1,
      totalDias: 5,
      reflexion: 'De la primera vez',
    });
    await repositorio.abandonar(primera.id);

    const segunda = await repositorio.repetir(primera.id);

    expect(segunda).toMatchObject({
      diaActual: 1,
      recorrido: primera.id,
      // La lectura del grupo fue la de entonces.
      propio: { nombre: primera.propio?.nombre, grupo: null, vueltaDe: primera.id },
    });
    expect((await repositorio.elDia(primera.id, 1))?.reflexion).toBe('De la primera vez');
    // Con una en marcha, pedir otra es seguir esa; y retomar la primera también.
    expect((await repositorio.repetir(primera.id)).id).toBe(segunda.id);
    expect((await repositorio.retomar(primera.id)).id).toBe(segunda.id);
  });

  it('en dos teléfonos sin red es la misma, y nadie tiene que elegir', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = montar({ servidor });
    const tableta = montar({ servidor, dispositivo: 'dos' });
    const { id } = await movil.repositorio.crearPropio(planPropioDePrueba({ lecturas: ['JUD 1'] }));
    await movil.repositorio.completarDia({ inscripcionId: id, numero: 1, totalDias: 1 });
    await movil.motor.sincronizar();
    await tableta.motor.sincronizar();

    tableta.avanzar(3);
    const aqui = await movil.repositorio.repetir(id);
    const alli = await tableta.repositorio.repetir(id);
    expect(alli.id).toBe(aqui.id);

    await juntar(movil.motor, tableta.motor);
    for (const { motor, repositorio } of [movil, tableta]) {
      expect(await motor.conflictosPendientes()).toEqual([]);
      expect(await repositorio.inscripciones()).toHaveLength(2);
    }
  });
});

const juntar = async (uno: MotorSincronizacion, otro: MotorSincronizacion): Promise<void> => {
  await uno.sincronizar();
  await otro.sincronizar();
  await uno.sincronizar();
};

describe('en dos teléfonos', () => {
  async function dosTelefonos(cambios: Partial<PlanPropio> = { grupo: GRUPO }) {
    const servidor = crearServidorEnMemoria();
    const movil = montar({ servidor });
    const tableta = montar({ servidor, dispositivo: 'dos' });
    const propio = planPropioDePrueba(cambios);
    const { id } = await movil.repositorio.crearPropio(propio);
    await juntar(movil.motor, tableta.motor);
    expect(await tableta.repositorio.obtener(id)).toMatchObject({ propio });
    const sinPreguntar = async () => {
      await juntar(movil.motor, tableta.motor);
      expect(await movil.motor.conflictosPendientes()).toEqual([]);
      expect(await tableta.motor.conflictosPendientes()).toEqual([]);
      const [aqui, alli] = [
        await movil.repositorio.obtener(id),
        await tableta.repositorio.obtener(id),
      ];
      expect(alli).toEqual(aqui);
      return aqui;
    };
    return { movil, tableta, id, sinPreguntar };
  }

  it('cambiar el aviso en uno y leer en el otro no es un conflicto', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
    await movil.repositorio.ajustar({ inscripcionId: id, aviso: '07:15' });
    await tableta.repositorio.completarDia({ inscripcionId: id, numero: 1, totalDias: 5 });

    expect(await sinPreguntar()).toMatchObject({ aviso: '07:15', diaActual: 2 });
  });

  it('guardarlo en el Memorial en uno y cambiarle el nombre en el otro, tampoco', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
    await movil.repositorio.anotarRecuerdo(id, 'recuerdo-1');
    await tableta.repositorio.ajustar({ inscripcionId: id, nombre: 'Con mi madre' });
    expect(await sinPreguntar()).toMatchObject({
      recuerdo: 'recuerdo-1',
      propio: { nombre: 'Con mi madre' },
    });
  });

  it('decir de seguir a mi ritmo en uno y cambiar el aviso en el otro: quedan las dos cosas', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
    await tableta.repositorio.ajustar({ inscripcionId: id, aviso: '07:15' });
    await movil.repositorio.cambiarGrupo(id, { ...GRUPO, aMiRitmo: true });
    expect(await sinPreguntar()).toMatchObject({
      aviso: '07:15',
      propio: { grupo: { ...GRUPO, aMiRitmo: true } },
    });
  });

  it('salir del grupo en uno no lo deshace lo que se dijera del ritmo en el otro', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
    await movil.repositorio.cambiarGrupo(id, { ...GRUPO, aMiRitmo: true });
    await tableta.repositorio.cambiarGrupo(id, null);
    expect(await sinPreguntar()).toMatchObject({ propio: { grupo: null, dejeDe: GRUPO.id } });
  });

  it('volver a repartir en uno y leer en el otro, tampoco', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
    await movil.repositorio.cambiarGrupo(id, null);
    await movil.repositorio.cambiarLecturas(id, ['RUT 1', 'RUT 2-4|JUD 1']);
    for (const numero of [1, 2, 3]) {
      await tableta.repositorio.completarDia({ inscripcionId: id, numero, totalDias: 5 });
    }
    // Se iba por la cuarta y ahora hay dos: se queda en la última, y no en una que no existe.
    expect(await sinPreguntar()).toMatchObject({ diaActual: 2, estado: 'active' });

    // Y con lo leído en su sitio, sigue por donde iba: por lo que no se ha leído.
    for (const { repositorio } of [movil, tableta]) await acomodarPlanes(repositorio);
    expect(await sinPreguntar()).toMatchObject({
      diaActual: 4,
      estado: 'active',
      propio: { lecturas: ['RUT 1', 'RUT 2', 'RUT 3', 'RUT 4|JUD 1'] },
    });
    for (const { repositorio } of [movil, tableta]) {
      expect(await acomodarPlanes(repositorio)).toBe(false);
    }
  });

  it('si entre los dos ya se ha leído todo, el plan se acaba', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos({
      lecturas: ['RUT 1', 'RUT 2', 'RUT 3'],
    });
    await movil.repositorio.cambiarLecturas(id, ['RUT 1-2', 'RUT 3']);
    // Se adelanta: el plan sigue por la primera.
    await movil.repositorio.completarDia({ inscripcionId: id, numero: 2, totalDias: 2 });
    for (const numero of [1, 2]) {
      await tableta.repositorio.completarDia({ inscripcionId: id, numero, totalDias: 3 });
    }
    await sinPreguntar();
    for (const { repositorio } of [movil, tableta]) await acomodarPlanes(repositorio);
    expect(await sinPreguntar()).toMatchObject({
      estado: 'completed',
      completadoEn: '2026-08-01',
      propio: { lecturas: ['RUT 1', 'RUT 2-3'] },
    });
  });

  it('lo de un grupo no se acomoda: su reparto es el de todos', async () => {
    const { movil, id } = await dosTelefonos();
    await movil.repositorio.completarDia({ inscripcionId: id, numero: 1, totalDias: 5 });
    expect(await movil.repositorio.acomodar(id)).toBe(false);
    expect(await acomodarPlanes(movil.repositorio)).toBe(false);
  });

  describe('lo que se apunta en cada uno se suma', () => {
    const GENESIS = { grupo: null, lecturas: ['GEN 1-4', 'GEN 5'] };
    const hechosEnLosDos = async (
      { movil, tableta, id }: Awaited<ReturnType<typeof dosTelefonos>>,
      numero = 1,
    ) =>
      Promise.all(
        [movil, tableta].map(async ({ repositorio }) => {
          const dia = await repositorio.elDia(id, numero);
          return [dia?.hechos, dia?.animo, dia?.reflexion];
        }),
      );

    it('un capítulo distinto en cada teléfono: están los dos', async () => {
      const los = await dosTelefonos(GENESIS);
      const { movil, tableta, id, sinPreguntar } = los;
      const dia = { inscripcionId: id, numero: 1, leido: true };
      await movil.repositorio.marcarPasaje({ ...dia, pasaje: 'GEN 1' });
      await tableta.repositorio.marcarPasaje({ ...dia, pasaje: 'GEN 2' });
      await sinPreguntar();
      const losDos = [['GEN 1', 'GEN 2'], null, ''];
      expect(await hechosEnLosDos(los)).toEqual([losDos, losDos]);

      // Con algo en común, el que se desmarca en uno no lo devuelve el otro.
      await movil.repositorio.marcarPasaje({ ...dia, pasaje: 'GEN 1', leido: false });
      await tableta.repositorio.marcarPasaje({ ...dia, pasaje: 'GEN 4' });
      await sinPreguntar();
      const sinElUno = [['GEN 2', 'GEN 4'], null, ''];
      expect(await hechosEnLosDos(los)).toEqual([sinElUno, sinElUno]);
    });

    it('acabarla en uno mientras se marcaba en el otro: está leída entera', async () => {
      const los = await dosTelefonos(GENESIS);
      const { movil, tableta, id, sinPreguntar } = los;
      const dia = { inscripcionId: id, numero: 1 };
      await movil.repositorio.marcarPasaje({ ...dia, pasaje: 'GEN 1', leido: true });
      await sinPreguntar();
      await tableta.repositorio.completarDia({ ...dia, totalDias: 2 });
      await movil.repositorio.marcarPasaje({ ...dia, pasaje: 'GEN 1', leido: false });
      expect(await sinPreguntar()).toMatchObject({ diaActual: 2 });
      const entera = [['GEN 1', 'GEN 2', 'GEN 3', 'GEN 4'], null, ''];
      expect(await hechosEnLosDos(los)).toEqual([entera, entera]);
    });

    it('el ánimo en uno y lo escrito en el otro: las dos cosas', async () => {
      const los = await dosTelefonos();
      const { movil, tableta, id, sinPreguntar } = los;
      const dia = { inscripcionId: id, numero: 1 };
      await movil.repositorio.completarDia({ ...dia, totalDias: 5 });
      await sinPreguntar();
      await movil.repositorio.ponerAnimo({ ...dia, animo: 'amen' });
      await tableta.repositorio.reescribirReflexion({ ...dia, reflexion: 'Inventada' });
      await tableta.motor.sincronizar();
      await sinPreguntar();
      const lasDos = [['RUT 1'], 'amen', 'Inventada'];
      expect(await hechosEnLosDos(los)).toEqual([lasDos, lasDos]);
    });

    it('marcado en uno y escrito en el otro, sin saber nada de él: las dos cosas', async () => {
      for (const escribePrimero of [true, false]) {
        const los = await dosTelefonos(GENESIS);
        const { movil, tableta, id, sinPreguntar } = los;
        const dia = { inscripcionId: id, numero: 1 };
        await movil.repositorio.marcarPasaje({ ...dia, pasaje: 'GEN 1', leido: true });
        await tableta.repositorio.completarDia({ ...dia, totalDias: 2, reflexion: 'Inventada' });
        // El que sube antes es el que el otro se encuentra.
        await (escribePrimero ? tableta : movil).motor.sincronizar();
        expect(await sinPreguntar()).toMatchObject({ diaActual: 2 });
        const entera = [['GEN 1', 'GEN 2', 'GEN 3', 'GEN 4'], null, 'Inventada'];
        expect(await hechosEnLosDos(los)).toEqual([entera, entera]);
      }
    });

    it('también con lo que se guarda desde un formulario abierto antes', async () => {
      const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
      const dia = { inscripcionId: id, numero: 1 };
      await movil.repositorio.reescribirReflexion({ ...dia, reflexion: 'Empecé' });
      await sinPreguntar();
      const abierto = await movil.almacen.obtener(TIPO_PROGRESO, movil.repositorio.idDelDia(id, 1));
      await tableta.repositorio.reescribirReflexion({ ...dia, reflexion: 'Seguí en la otra' });
      await sinPreguntar();

      const leerla = () =>
        movil.repositorio.completarDia({
          ...dia,
          totalDias: 5,
          reflexion: 'Empecé',
          marca: abierto,
        });
      // Si justo entonces no hay con qué abrirlo, se dice: lo escrito sigue en pantalla.
      movil.bloquear(true);
      await expect(leerla()).rejects.toThrow();
      expect(await movil.repositorio.elDia(id, 1)).toMatchObject({ completadoEn: null });

      movil.bloquear(false);
      await leerla();
      await sinPreguntar();
      for (const { repositorio } of [movil, tableta]) {
        expect(await repositorio.elDia(id, 1)).toMatchObject({
          reflexion: 'Seguí en la otra',
          hechos: ['RUT 1'],
        });
      }
    });

    it('con la aplicación bloqueada no se pierde nada: se junta al abrirla', async () => {
      const los = await dosTelefonos(GENESIS);
      const { movil, tableta, id, sinPreguntar } = los;
      const dia = { inscripcionId: id, numero: 1, leido: true };
      await movil.repositorio.marcarPasaje({ ...dia, pasaje: 'GEN 1' });
      await tableta.repositorio.marcarPasaje({ ...dia, pasaje: 'GEN 2' });
      await movil.motor.sincronizar();
      tableta.bloquear(true);
      await tableta.motor.sincronizar();
      expect(await tableta.motor.quedaPorSubir()).toBe(true);
      expect((await tableta.repositorio.elDia(id, 1))?.hechos).toEqual(['GEN 2']);

      tableta.bloquear(false);
      await sinPreguntar();
      const losDos = [['GEN 1', 'GEN 2'], null, ''];
      expect(await hechosEnLosDos(los)).toEqual([losDos, losDos]);
      expect(await tableta.motor.quedaPorSubir()).toBe(false);
    });
  });

  it('un capítulo marcado en cada uno, o la lectura entera en los dos, tampoco', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
    const dia = { inscripcionId: id, numero: 1 };
    await movil.repositorio.marcarPasaje({ ...dia, pasaje: 'RUT 1', leido: true });
    await tableta.repositorio.completarDia({ ...dia, totalDias: 5 });
    await sinPreguntar();
    for (const { repositorio } of [movil, tableta]) {
      expect((await repositorio.leidosPorInscripcion()).get(id)).toBe(1);
    }

    await movil.repositorio.completarDia({ ...dia, numero: 2, totalDias: 5 });
    await tableta.repositorio.completarDia({ ...dia, numero: 2, totalDias: 5, animo: 'amen' });
    expect(await sinPreguntar()).toMatchObject({ diaActual: 3 });
  });

  it('el descanso que copia la aplicación no choca con el aviso que puso la persona', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
    const descansos = [{ desde: '2026-08-10', hasta: '2026-08-16' }];
    await movil.repositorio.cambiarGrupo(id, { ...GRUPO, descansos });
    await tableta.repositorio.ajustar({ inscripcionId: id, aviso: '20:00' });
    expect(await sinPreguntar()).toMatchObject({ aviso: '20:00' });
  });

  it('salirse del grupo en uno no lo deshace el otro, que todavía no lo sabía', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
    // En la tableta se lee, y se copia un descanso: nada de eso es querer volver al grupo.
    await tableta.repositorio.completarDia({ inscripcionId: id, numero: 1, totalDias: 5 });
    await tableta.repositorio.cambiarGrupo(id, {
      ...GRUPO,
      descansos: [{ desde: '2026-08-10', hasta: '2026-08-16' }],
    });
    await tableta.motor.sincronizar();
    await movil.repositorio.cambiarGrupo(id, null);
    expect(await sinPreguntar()).toMatchObject({
      diaActual: 2,
      propio: { grupo: null, dejeDe: GRUPO.id },
    });
  });

  it('y volver a él, tampoco', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
    await movil.repositorio.cambiarGrupo(id, null);
    await sinPreguntar();
    await tableta.repositorio.completarDia({ inscripcionId: id, numero: 1, totalDias: 5 });
    await tableta.motor.sincronizar();
    await movil.repositorio.cambiarGrupo(id, GRUPO);
    expect(await sinPreguntar()).toMatchObject({ propio: { grupo: GRUPO, dejeDe: null } });
  });

  it('dos nombres distintos sí los decide la persona, y no se pierde ninguno', async () => {
    const { movil, tableta, id } = await dosTelefonos();
    await movil.repositorio.ajustar({ inscripcionId: id, nombre: 'Uno' });
    await tableta.repositorio.ajustar({ inscripcionId: id, nombre: 'Otro' });
    await juntar(movil.motor, tableta.motor);
    const [conflicto] = await tableta.motor.conflictosPendientes();
    if (conflicto === undefined) throw new Error('tenía que preguntar');
    const nombres = [conflicto.sobreLocal, conflicto.sobreRemoto].map(
      (sobre) =>
        esquemaPlanPropio.parse(
          JSON.parse(descifrar({ sobre, clave, vinculo: vinculoDe(TIPO_INSCRIPCION, id) })),
        ).nombre,
    );
    expect(nombres).toEqual(['Otro', 'Uno']);
  });
});

it('borrarlo se lleva sus días a la papelera, los leídos y los que estaban a medias', async () => {
  const { repositorio, almacen } = montar();
  const { id: inscripcionId } = await repositorio.crearPropio(planPropioDePrueba());
  await repositorio.completarDia({ inscripcionId, numero: 1, totalDias: 5 });
  await repositorio.marcarPasaje({ inscripcionId, numero: 2, pasaje: 'RUT 2', leido: true });
  await repositorio.retirar(inscripcionId);
  expect(await repositorio.inscripciones()).toEqual([]);
  expect(await repositorio.obtener(inscripcionId)).toBeNull();
  expect(await almacen.listar(TIPO_PROGRESO)).toEqual([]);
  expect(await almacen.listarEliminados()).toHaveLength(3);
});
