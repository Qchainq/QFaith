// Un plan de la casa de verdad: con el cifrado, el motor y dos teléfonos.
//
// Cuál sigue alguien —el de volver a empezar, el del duelo, el de las deudas— dice mucho de cómo
// está. Por eso lo primero que se mira aquí es que eso no salga del teléfono.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import {
  crearMotorSincronizacion,
  type MotorSincronizacion,
} from '@shared/services/sync/motorSincronizacion';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';

import { idDePlanDeLaCasa, planDeLaCasa } from '../contenido/planesDeLaCasa';
import { TODOS_LOS_DIAS } from '../models/planPropio';
import {
  crearRepositorioSeguimiento,
  TIPO_INSCRIPCION,
  TIPO_PROGRESO,
} from '../repositories/repositorioSeguimiento';
import { acomodarPlanes } from '../use-cases/acomodarPlanes';
import { juntadoresDePlanes } from '../use-cases/juntarLoApuntado';
import { empezarPlan, propioDeLaCasa } from '../use-cases/planGuiado';
import { hayQueBajarlo } from '../use-cases/traerPlanes';

const USUARIO = 'usuario-1';
const HOY = '2026-08-01';
const ORACION = idDePlanDeLaCasa(19, 'es');
const derivadas = derivarClaves(generarClaveMaestra());
const clave = crearClaveContenido('planes');

function montar({ servidor = crearServidorEnMemoria(), dispositivo = 'uno' } = {}) {
  const almacen = crearAlmacenEnMemoria();
  const claves = { clave: () => clave, claveHash: () => derivadas.claveHash };
  const motor = crearMotorSincronizacion({
    almacen,
    remoto: servidor,
    usuarioId: USUARIO,
    dispositivoId: dispositivo,
    juntarSobre: juntadoresDePlanes({ usuarioId: USUARIO, ...claves }),
  });
  return {
    almacen,
    motor,
    repositorio: crearRepositorioSeguimiento({
      almacen,
      usuarioId: USUARIO,
      motor,
      clavePlanes: claves.clave,
      claveHash: claves.claveHash,
      ahora: () => new Date(`${HOY}T14:00:00.000Z`),
    }),
  };
}

const empezar = (
  { repositorio }: Pick<ReturnType<typeof montar>, 'repositorio'>,
  planId = ORACION,
  idioma = 'es',
) => empezarPlan(repositorio, { planId, idioma, hoy: HOY });

const juntar = async (uno: MotorSincronizacion, otro: MotorSincronizacion): Promise<void> => {
  await uno.sincronizar();
  await otro.sincronizar();
  await uno.sincronizar();
};

describe('empezarlo', () => {
  it('lleva su número y lo que se lee, desde el día uno y con el aviso que se pida', async () => {
    const { repositorio } = montar();
    const inscripcion = await empezarPlan(repositorio, {
      planId: ORACION,
      idioma: 'es',
      hoy: HOY,
      ajustes: { dias: [1, 3, 5], aviso: '07:30' },
    });
    expect(inscripcion).toMatchObject({
      esPropio: true,
      diaActual: 1,
      estado: 'active',
      dias: [1, 3, 5],
      aviso: '07:30',
      propio: { guia: 19, empieza: HOY },
    });
    expect(inscripcion.propio?.lecturas).toHaveLength(21);
    expect(inscripcion.propio?.nombre).toBe(planDeLaCasa(19, 'es')?.plan.titulo);
    // No hay nada que bajar: lo lleva la aplicación.
    expect(hayQueBajarlo(inscripcion)).toBe(false);
  });

  it('por fuera no se sabe cuál es: ni su número, ni su nombre, ni qué se lee', async () => {
    const montado = montar();
    const { id } = await empezar(montado, idDePlanDeLaCasa(24, 'es'));
    const registro = await montado.almacen.obtener(TIPO_INSCRIPCION, id);
    expect(registro?.metadatos).toEqual({
      plan_id: null,
      current_day: 1,
      status: 'active',
      started_at: HOY,
      completed_at: null,
    });
    const fuera = JSON.stringify(registro);
    expect(fuera).not.toContain(planDeLaCasa(24, 'es')?.plan.titulo);
    expect(fuera).not.toContain('91a00000');
    expect(fuera).not.toContain('guia');
  });

  it('empezarlo otra vez, o en el otro idioma, es seguir con el mismo', async () => {
    const montado = montar();
    const { id } = await empezar(montado);
    expect((await empezar(montado, idDePlanDeLaCasa(19, 'en'), 'en')).id).toBe(id);
    expect(await montado.repositorio.inscripciones()).toHaveLength(1);
  });

  it('a quien lo empezó cuando lo daba el servidor no se le empieza otro', async () => {
    const montado = montar();
    const deAntes = await montado.repositorio.empezar(idDePlanDeLaCasa(1, 'es'));
    expect(deAntes.propio).toBeNull();
    expect((await empezar(montado, idDePlanDeLaCasa(1, 'en'))).id).toBe(deAntes.id);
    expect(hayQueBajarlo(deAntes)).toBe(false);
  });

  it('en dos teléfonos sin red es el mismo, y nadie tiene que elegir', async () => {
    const servidor = crearServidorEnMemoria();
    const movil = montar({ servidor });
    const tableta = montar({ servidor, dispositivo: 'dos' });
    const aqui = await empezar(movil);
    const alli = await empezar(tableta);
    expect(alli.id).toBe(aqui.id);
    await juntar(movil.motor, tableta.motor);
    for (const { motor, repositorio } of [movil, tableta]) {
      expect(await motor.conflictosPendientes()).toEqual([]);
      expect(await repositorio.inscripciones()).toHaveLength(1);
    }
  });

  it('uno que no es de la casa se le pide al servidor; uno que esta versión no conoce, no se inventa', async () => {
    const { repositorio } = montar();
    const deLaIglesia = await empezarPlan(repositorio, {
      planId: 'plan-de-la-iglesia',
      idioma: 'es',
      hoy: HOY,
    });
    expect(deLaIglesia).toMatchObject({ planId: 'plan-de-la-iglesia', propio: null });
    expect(hayQueBajarlo(deLaIglesia)).toBe(true);
    expect(() => propioDeLaCasa({ guia: 999, idioma: 'es', hoy: HOY })).toThrow();
  });
});

describe('lo que se hace con él', () => {
  it('lo que se propone va cifrado con el día, y decirlo no lo da por leído', async () => {
    const montado = montar();
    const { repositorio, almacen } = montado;
    const { id: inscripcionId } = await empezar(montado);
    const { dia } = await repositorio.completarDia({
      inscripcionId,
      numero: 1,
      totalDias: 21,
      reflexion: 'Hablar con mi hermano',
      practica: 'propuesta',
    });
    expect(dia).toMatchObject({ practica: 'propuesta', reflexion: 'Hablar con mi hermano' });

    await repositorio.ponerPractica({ inscripcionId, numero: 1, practica: 'hecha' });
    await repositorio.ponerPractica({ inscripcionId, numero: 2, practica: 'propuesta' });
    const [uno, dos] = await repositorio.diasDe(inscripcionId);
    expect(uno).toMatchObject({ practica: 'hecha', reflexion: 'Hablar con mi hermano' });
    expect(uno?.completadoEn).toBe(dia.completadoEn);
    expect(dos).toMatchObject({ numero: 2, completadoEn: null, practica: 'propuesta' });
    expect(await repositorio.obtener(inscripcionId)).toMatchObject({ diaActual: 2 });

    const registros = JSON.stringify(
      await almacen.obtener(TIPO_PROGRESO, repositorio.idDelDia(inscripcionId, 1)),
    );
    expect(registros).not.toContain('practica');
    expect(registros).not.toContain('hecha');
  });

  it('el objetivo de una semana se cumple, y se puede quitar', async () => {
    const montado = montar();
    const { repositorio } = montado;
    const { id } = await empezar(montado);
    await repositorio.marcarObjetivo(id, 3, true);
    expect((await repositorio.marcarObjetivo(id, 1, true)).objetivos).toEqual([1, 3]);
    expect((await repositorio.marcarObjetivo(id, 1, true)).objetivos).toEqual([1, 3]);
    expect((await repositorio.marcarObjetivo(id, 3, false)).objetivos).toEqual([1]);
    // Y sigue ahí al cambiar otra cosa.
    expect(await repositorio.ajustar({ inscripcionId: id, aviso: '08:00' })).toMatchObject({
      objetivos: [1],
      aviso: '08:00',
      propio: { guia: 19 },
    });
  });

  it('sus días no se reparten de otra manera: cada uno viene escrito', async () => {
    const montado = montar();
    const { id } = await empezar(montado);
    await expect(montado.repositorio.cambiarLecturas(id, ['GEN 1'])).rejects.toThrow();
    expect(await acomodarPlanes(montado.repositorio)).toBe(false);
  });

  it('otra vuelta empieza limpia, y la de antes conserva lo suyo', async () => {
    const montado = montar();
    const { repositorio } = montado;
    const { id } = await empezar(montado);
    await repositorio.marcarObjetivo(id, 1, true);
    await repositorio.anotarRecuerdo(id, 'recuerdo-1');
    await repositorio.abandonar(id);
    const otra = await repositorio.repetir(id);
    expect(otra.id).not.toBe(id);
    expect(otra).toMatchObject({ diaActual: 1, dias: TODOS_LOS_DIAS, propio: { guia: 19 } });
    expect(otra.objetivos ?? []).toEqual([]);
    expect(await repositorio.obtener(id)).toMatchObject({ objetivos: [1], recuerdo: 'recuerdo-1' });
    // Son el mismo recorrido: al empezarlo desde la ficha se sigue con esta.
    expect((await empezar(montado)).id).toBe(otra.id);
  });
});

describe('en dos teléfonos', () => {
  async function dosTelefonos() {
    const servidor = crearServidorEnMemoria();
    const movil = montar({ servidor });
    const tableta = montar({ servidor, dispositivo: 'dos' });
    const { id } = await empezar(movil);
    await juntar(movil.motor, tableta.motor);
    const sinPreguntar = async () => {
      await juntar(movil.motor, tableta.motor);
      for (const { motor } of [movil, tableta]) {
        expect(await motor.conflictosPendientes()).toEqual([]);
      }
      const aqui = await movil.repositorio.obtener(id);
      expect(await tableta.repositorio.obtener(id)).toEqual(aqui);
      return aqui;
    };
    return { movil, tableta, id, sinPreguntar };
  }

  it('un objetivo cumplido en cada uno: están los dos', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
    await movil.repositorio.marcarObjetivo(id, 1, true);
    await tableta.repositorio.marcarObjetivo(id, 2, true);
    await tableta.repositorio.ajustar({ inscripcionId: id, aviso: '09:00' });
    expect(await sinPreguntar()).toMatchObject({ objetivos: [1, 2], aviso: '09:00' });
  });

  it('decir que se hizo en uno y escribir en el otro: las dos cosas', async () => {
    const { movil, tableta, id, sinPreguntar } = await dosTelefonos();
    const elUno = { inscripcionId: id, numero: 1, totalDias: 21 };
    await movil.repositorio.completarDia({ ...elUno, practica: 'propuesta' });
    await sinPreguntar();
    await movil.repositorio.ponerPractica({ inscripcionId: id, numero: 1, practica: 'hecha' });
    await tableta.repositorio.reescribirReflexion({ ...elUno, reflexion: 'Lo que aprendí hoy' });
    await sinPreguntar();
    for (const { repositorio } of [movil, tableta]) {
      expect(await repositorio.elDia(id, 1)).toMatchObject({
        practica: 'hecha',
        reflexion: 'Lo que aprendí hoy',
      });
    }
  });
});
