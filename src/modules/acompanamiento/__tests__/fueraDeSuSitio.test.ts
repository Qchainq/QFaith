// Lo de un acompañamiento donde se junta con lo demás: la papelera, lo que hay que decidir entre
// dos teléfonos, el buscador y la copia que uno se lleva. Lo que dice una nota protegida solo
// sale en la última, que pide identificarse.
import { crearRepositorioPersonas } from '@modules/personas/repositories/repositorioPersonas';
import { prepararIndice } from '@modules/busqueda/use-cases/indice';
import { exportarContenido } from '@modules/exportacion/use-cases/exportarContenido';
import { contarPapelera, listarPapelera, restaurar } from '@modules/papelera/use-cases/papelera';
import { decidir, listarPorDecidir } from '@modules/sincronizacion/use-cases/porDecidir';
import { leerMarca } from '@shared/database/lecturaVigente';
import { cifrar } from '@shared/services/crypto/servicioCriptografia';

import { sinVinculo } from '../models/registros';
import { TIPO_ACOMPANAMIENTO } from '../repositories/repositorioRegistros';
import { cambiarAtencion, guardarAvance, retirarLoDe } from '../use-cases/apuntar';
import { elegirQueComparto } from '../use-cases/entreDos';
import { abrirNota, guardarNota, type NotaEscrita } from '../use-cases/notas';
import { anadirTemas, empezarProceso } from '../use-cases/procesos';
import { AHORA, crearLasDos, HOY, MARTA, type Telefono } from './dosPersonas';

const SECRETO = 'Me contó lo de su padre.';
const NOTA: NotaEscrita = {
  personaId: MARTA,
  dia: HOY,
  repasar: null,
  texto: SECRETO,
  consentimiento: 'mePidio',
  marca: null,
};
const AVANCE = {
  personaId: MARTA,
  dia: HOY,
  texto: 'Oró en voz alta.',
  que: 'paso',
  objetivoId: '',
  marca: null,
} as const;

const suLista = (telefono: Telefono) => crearRepositorioPersonas(telefono);
const conocer = (telefono: Telefono) =>
  suLista(telefono).guardar({
    id: MARTA,
    contenido: {
      nombre: 'Marta',
      nombresDeAntes: [],
      cumple: null,
      avisoDeCumple: false,
      cadaCuanto: null,
      notas: '',
    },
    marca: null,
  });
const escribirNota = (telefono: Telefono, mas: Partial<NotaEscrita> = {}) =>
  guardarNota(telefono, telefono.registros, { ...NOTA, ...mas });
const notas = async (telefono: Telefono) =>
  (await telefono.leer()).flatMap((uno) => (uno.clase === 'nota' ? [uno] : []));
const exportar = (telefono: Telefono) =>
  exportarContenido({ ...telefono, cuenta: { perfil: null, ajustes: null } });
const soloLoSuyo = async (telefono: Telefono) => {
  const { modulos } = await exportar(telefono);
  return modulos.find(({ tipo }) => tipo === TIPO_ACOMPANAMIENTO);
};

/** Una nota que dice cosas distintas en dos teléfonos que no se habían visto. */
async function unaNotaEnDos() {
  const { elisa } = crearLasDos();
  const [uno, otro] = [elisa.telefono('uno'), elisa.telefono('otro')];
  const id = await escribirNota(uno);
  await uno.sincronizar();
  await otro.sincronizar();
  for (const [telefono, texto] of [
    [uno, 'Lo de aquí.'],
    [otro, 'Lo de allí.'],
  ] as const) {
    const marca = await leerMarca(telefono.almacen, TIPO_ACOMPANAMIENTO, id);
    await escribirNota(telefono, { id, texto, marca });
  }
  await otro.sincronizar();
  await uno.sincronizar();
  return { uno, otro, id };
}

describe('lo que dice una nota protegida', () => {
  it('no sale en el buscador, ni que existe', async () => {
    const elisa = crearLasDos().elisa.telefono();
    await escribirNota(elisa);
    await guardarAvance(elisa.registros, AVANCE);
    const { documentos, abiertos } = await prepararIndice(elisa);
    expect(documentos).toHaveLength(1);
    expect(documentos[0]).toMatchObject({
      grupo: 'personas',
      fecha: HOY,
      destino: { a: 'registro', tipo: 'people', clave: MARTA },
    });
    expect(JSON.stringify([documentos, [...abiertos.values()]])).not.toContain('su padre');
  });

  it('en la papelera sale que es una nota, y no qué dice; y al volver se lee', async () => {
    const elisa = crearLasDos().elisa.telefono();
    await conocer(elisa);
    const id = await escribirNota(elisa);
    await elisa.registros.eliminarCon(id, id);
    const lista = await listarPapelera(elisa, AHORA);
    expect(lista).toMatchObject([{ id, contenido: { queEs: 'acompanamiento_nota' } }]);
    expect(JSON.stringify(lista)).not.toContain('su padre');
    expect(await restaurar(elisa, { tipo: TIPO_ACOMPANAMIENTO, id })).toBe('restaurado');
    const [nota] = await notas(elisa);
    expect(abrirNota(elisa, nota!).texto).toBe(SECRETO);
  });

  it('al decidir entre dos no se enseña, y se avisa de que no es lo mismo', async () => {
    const { uno } = await unaNotaEnDos();
    const lista = await listarPorDecidir(uno);
    expect(lista).toMatchObject([
      { clase: 'dosVersiones', cambiaLoEscrito: true, puedenSerDos: true },
    ]);
    expect(JSON.stringify(lista)).not.toMatch(/Lo de (aquí|allí)/u);
  });

  it('quedándose con las dos se leen las dos, también en el otro teléfono', async () => {
    const { uno, otro } = await unaNotaEnDos();
    const [conflicto] = await listarPorDecidir(uno);
    if (conflicto?.clase !== 'dosVersiones') throw new Error('Tenía que haber dos versiones');
    const { id, versionRemota } = conflicto;
    await decidir(uno, { clase: 'dosVersiones', id, versionRemota, quedarseCon: 'ambas' });
    await uno.sincronizar();
    await otro.sincronizar();
    for (const telefono of [uno, otro]) {
      const dicen = (await notas(telefono)).map((nota) => abrirNota(telefono, nota).texto);
      expect(dicen.sort()).toEqual(['Lo de allí.', 'Lo de aquí.']);
    }
  });

  it('sale en la copia que uno se lleva, abierta y sin el sobre', async () => {
    const elisa = crearLasDos().elisa.telefono();
    await escribirNota(elisa);
    const suyo = await soloLoSuyo(elisa);
    expect(suyo?.ilegibles).toBe(0);
    expect(suyo?.registros[0]?.contenido).toEqual({
      clase: 'nota',
      personaId: MARTA,
      dia: HOY,
      repasar: null,
      texto: SECRETO,
      consentimiento: 'mePidio',
    });
  });

  it('si el sobre de dentro no se abre, la copia lo dice y lleva lo demás', async () => {
    const elisa = crearLasDos().elisa.telefono();
    const id = await escribirNota(elisa);
    await guardarAvance(elisa.registros, AVANCE);
    const crudo = await elisa.crudo(id);
    // El de dentro va atado a su sello: con otro no se abre.
    await elisa.ponerCrudo(id, { ...crudo, selloId: 'otro' });
    await elisa.ponerCrudo('11111111-1111-4111-8111-111111111111', { clase: 'nota', sobre: 'x' });
    const suyo = await soloLoSuyo(elisa);
    expect(suyo).toMatchObject({ ilegibles: 2, registros: [{ contenido: { clase: 'avance' } }] });
  });

  it('la copia lleva también lo que esta versión no conoce', async () => {
    const elisa = crearLasDos().elisa.telefono();
    const id = await escribirNota(elisa);
    const crudo = await elisa.crudo(id);
    const dentro = { texto: 'Con más cosas', consentimiento: 'mePidio', deDespues: ['uno'] };
    await elisa.ponerCrudo(id, {
      ...crudo,
      fuera: 1,
      selloId: 'sello',
      sobre: cifrar({
        contenido: JSON.stringify(dentro),
        clave: elisa.clave(),
        claveHash: elisa.claveHash(),
        vinculo: {
          usuarioId: elisa.usuarioId,
          tipoEntidad: 'accompaniment_records/nota',
          entidadId: 'sello',
        },
      }),
    });
    expect((await soloLoSuyo(elisa))?.registros[0]?.contenido).toMatchObject({
      ...dentro,
      fuera: 1,
    });
  });
});

describe('la papelera', () => {
  it('con la persona vuelve su proceso, y no lo que ya se había quitado antes', async () => {
    const elisa = crearLasDos().elisa.telefono();
    await conocer(elisa);
    await empezarProceso(elisa.registros, {
      personaId: MARTA,
      inicio: HOY,
      puntoDePartida: '',
      etapa: null,
    });
    const quitado = await guardarAvance(elisa.registros, { ...AVANCE, texto: 'Lo quité.' });
    await guardarAvance(elisa.registros, AVANCE);
    await escribirNota(elisa);
    await elisa.registros.eliminarCon(quitado, quitado);
    // Que no parezca que se fueron juntos.
    await new Promise((listo) => setTimeout(listo, 1100));
    await retirarLoDe(elisa.registros, MARTA);
    await suLista(elisa).eliminar(MARTA);
    expect(await elisa.leer()).toEqual([]);

    // Suelto no sale nada suyo: sin ella no se vería en ningún sitio.
    expect(await listarPapelera(elisa, AHORA)).toMatchObject([{ tipo: 'people', id: MARTA }]);
    expect(await contarPapelera(elisa)).toBe(1);

    expect(await restaurar(elisa, { tipo: 'people', id: MARTA })).toBe('restaurado');
    const vuelven = await elisa.leer();
    expect(vuelven.map(({ clase }) => clase).sort()).toEqual(['avance', 'nota', 'proceso']);
    // Y ahora sí se puede sacar lo que se quitó suelto.
    expect(await listarPapelera(elisa, AHORA)).toMatchObject([{ id: quitado }]);
  });

  it('con quién se comparte y a quién atender no salen: se cambian, no se borran', async () => {
    const elisa = crearLasDos().elisa.telefono();
    await conocer(elisa);
    await elegirQueComparto(elisa.fuentes, MARTA, { etapa: true });
    await cambiarAtencion(elisa.registros, MARTA, { desde: HOY, hasta: null, motivo: 'Duelo' });
    for (const { id } of await elisa.leer()) await elisa.registros.eliminarCon(id, id);
    expect(await listarPapelera(elisa, AHORA)).toEqual([]);
    expect(await contarPapelera(elisa)).toBe(0);
  });
});

describe('lo que hay que decidir', () => {
  it('de con quién se comparte solo hay uno: hay que elegir', async () => {
    const { elisa } = crearLasDos();
    const [uno, otro] = [elisa.telefono('uno'), elisa.telefono('otro')];
    await uno.registros.guardar({
      id: uno.registros.idDe(sinVinculo(MARTA)),
      contenido: { ...sinVinculo(MARTA), miNombre: 'Elisa' },
      marca: null,
    });
    await uno.sincronizar();
    await otro.sincronizar();
    const llamarse = (telefono: Telefono, miNombre: string) =>
      telefono.registros.cambiar(
        telefono.registros.idDe(sinVinculo(MARTA)),
        sinVinculo(MARTA),
        (vinculo) => ({ ...vinculo, miNombre }),
      );
    await llamarse(uno, 'Elisa Ruiz');
    await llamarse(otro, 'Eli');
    await otro.sincronizar();
    await uno.sincronizar();
    const lista = await listarPorDecidir(uno);
    expect(lista).toMatchObject([{ clase: 'dosVersiones', puedenSerDos: false }]);
    // Se dice en qué no coinciden: si no, no se sabría qué se está eligiendo.
    expect(JSON.stringify(lista)).toContain('Elisa Ruiz');
    expect(JSON.stringify(lista)).toContain('Eli');
  });
});

describe('el buscador', () => {
  it('encuentra lo del proceso en la ficha de la persona, y lo propio en «Mi proceso»', async () => {
    const elisa = crearLasDos().elisa.telefono();
    const id = await empezarProceso(elisa.registros, {
      personaId: MARTA,
      inicio: HOY,
      puntoDePartida: 'Llegó por una amiga.',
      etapa: null,
    });
    await anadirTemas(elisa.registros, id, ['El perdón'], HOY);
    await elegirQueComparto(elisa.fuentes, MARTA, { etapa: true });
    await cambiarAtencion(elisa.registros, MARTA, { desde: HOY, hasta: null, motivo: 'Duelo' });
    await elisa.ponerCrudo('22222222-2222-4222-8222-222222222222', {
      clase: 'mio',
      acompanamientoId: 'a1',
      quien: 'Rosa',
      avances: [{ id: 'v1', dia: HOY, texto: 'Llamé a mi hermana.', objetivoId: '' }],
    });
    const { documentos } = await prepararIndice(elisa);
    const destinos = documentos.map(({ destino, palabras }) => [
      destino,
      palabras.includes('perdon'),
      palabras.includes('hermana'),
    ]);
    expect(destinos).toHaveLength(2);
    expect(destinos).toContainEqual([{ a: 'registro', tipo: 'people', clave: MARTA }, true, false]);
    expect(destinos).toContainEqual([{ a: 'modulo', modulo: 'miProceso' }, false, true]);
  });
});
