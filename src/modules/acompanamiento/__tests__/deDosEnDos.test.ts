// De principio a fin, con dos cuentas de verdad: cada una con sus claves, su teléfono y su
// servidor, y entre las dos solo lo que hay en el de los acompañamientos.
//
// En cada paso se mira lo que quedaría a la vista de quien tuviera la base: nada que se pueda
// leer. Y lo que le llega a la otra persona, campo a campo: si se añade algo, esto falla.
import { esquemaHojaDeQuienAcompana, esquemaHojaDeQuienEsAcompanado } from '../models/hojas';
import type { Acompanamiento } from '../models/hojas';
import { guardarAvance, cambiarAtencion } from '../use-cases/apuntar';
import {
  aceptar,
  decirPalabras,
  elegirQueComparto,
  invitar,
  mirarCodigo,
  type CualMio,
} from '../use-cases/entreDos';
import { contarAvance, pedirHablar, responder } from '../use-cases/miProceso';
import { guardarNota } from '../use-cases/notas';
import { anadirObjetivo, anadirTemas, cerrarProceso, empezarProceso } from '../use-cases/procesos';
import { AHORA, crearLasDos, HOY, MARTA } from './dosPersonas';

/** Lo que se escribe en la prueba. Nada de esto puede verse en el servidor. */
const ESCRITO = {
  punto: 'Llegó después de una mudanza difícil.',
  nota: 'Me contó algo de su familia que solo sé yo.',
  avanceDeElisa: 'Se la ve con más paz.',
  atencion: 'Tiene una operación.',
  tema: 'Perdonar a su hermano',
  objetivo: 'Leer el evangelio de Marcos',
  respuesta: 'Me ilusiona empezar.',
  compartido: 'Hoy leí el primer capítulo con mi hija.',
  privado: 'Me cuesta creer que Dios me escucha.',
  animo: 'Vas muy bien, Marta.',
  balance: 'Aprendió a leer sola, y le costó.',
  despedida: 'Gracias por este tiempo, Marta.',
};

const deElisa = (uno: Acompanamiento | undefined) => {
  if (uno?.soyMentor !== true) throw new Error('No es a quien acompaña');
  return uno;
};
const deMarta = (uno: Acompanamiento | undefined) => {
  if (uno?.soyMentor !== false) throw new Error('No es quien le acompaña');
  return uno;
};

it('invitar, aceptar, un objetivo, lo que cuenta y lo que se guarda, y terminar', async () => {
  const { entreDos, elisa, marta } = crearLasDos();
  const suyo = elisa.telefono();
  const mio = marta.telefono();
  const nadaLegible = () => {
    const visible = entreDos.todoLoGuardado();
    for (const texto of Object.values(ESCRITO)) {
      expect(visible).not.toContain(texto);
      for (const palabra of texto.split(/[\s.,]+/).filter((una) => una.length > 6)) {
        expect(visible).not.toContain(palabra);
      }
    }
  };

  // Elisa lleva ya un tiempo apuntando cosas de Marta.
  const procesoId = await empezarProceso(suyo.registros, {
    personaId: MARTA,
    inicio: '2026-11-02',
    puntoDePartida: ESCRITO.punto,
    etapa: 'primerContacto',
  });
  await anadirTemas(suyo.registros, procesoId, [ESCRITO.tema], HOY);
  await guardarNota(suyo, suyo.registros, {
    personaId: MARTA,
    dia: HOY,
    repasar: null,
    texto: ESCRITO.nota,
    consentimiento: 'loSabe',
  });
  await guardarAvance(suyo.registros, {
    personaId: MARTA,
    dia: HOY,
    texto: ESCRITO.avanceDeElisa,
    que: 'paso',
    objetivoId: '',
  });
  await cambiarAtencion(suyo.registros, MARTA, {
    desde: HOY,
    hasta: null,
    motivo: ESCRITO.atencion,
  });

  // Invita. En el servidor queda con qué nombre invita, y el código no.
  const { codigo } = await invitar(suyo.fuentes, { personaId: MARTA, nombre: 'Elisa' }, AHORA);
  expect(entreDos.todoLoGuardado()).not.toContain(codigo);
  nadaLegible();
  await suyo.alDia();
  expect(entreDos.datos.hojas).toEqual([]);

  // Marta mira de quién es, y acepta. La invitación deja de decir ningún nombre.
  const invita = await mirarCodigo(mio.fuentes, codigo);
  expect(invita.nombre).toBe('Elisa');
  const id = await aceptar(mio.fuentes, {
    codigo,
    quien: invita.nombre,
    miNombre: 'Marta',
    hoy: HOY,
  });
  const cual: CualMio = { id, quien: 'Elisa', desde: HOY };
  expect(entreDos.todoLoGuardado()).not.toMatch(/Elisa|Marta/);

  // Elisa propone un objetivo: participando ella, no puede nacer acordado.
  const objetivo = { texto: ESCRITO.objetivo, revisar: '2027-01-15', acordado: true };
  await anadirObjetivo(suyo.registros, procesoId, objetivo, HOY, true);
  await suyo.alDia();
  nadaLegible();
  const hojaDe = async (telefono: typeof mio) => (await telefono.alDia()).acompanamientos[0];
  const primera = deMarta(await hojaDe(mio)).hoja;
  // Todo lo que le llega. Ni la etapa, que no se ha encendido, ni nada de lo que Elisa se guarda.
  expect(primera).toEqual({
    nombre: 'Elisa',
    objetivos: [
      {
        id: expect.any(String),
        texto: ESCRITO.objetivo,
        estado: 'propuesto',
        vuelta: 1,
        revisar: '2027-01-15',
      },
    ],
    etapa: null,
    proxima: null,
    encargos: null,
    palabras: null,
    fin: null,
  });

  // Marta lo acepta, cuenta un avance y se guarda otro.
  await responder(mio.fuentes, cual, primera!.objetivos[0]!, {
    respuesta: 'acepto',
    nota: ESCRITO.respuesta,
    dia: HOY,
    aSabiendas: false,
  });
  const avance = { dia: HOY, objetivoId: primera!.objetivos[0]!.id, aSabiendas: false };
  await contarAvance(mio.fuentes, cual, {
    ...avance,
    texto: ESCRITO.compartido,
    compartido: true,
  });
  await contarAvance(mio.fuentes, cual, { ...avance, texto: ESCRITO.privado, compartido: false });
  await pedirHablar(mio.fuentes, cual, HOY);
  await mio.alDia();
  nadaLegible();

  const loQueCuenta = deElisa((await suyo.alDia()).acompanamientos[0]).hoja;
  expect(loQueCuenta).toEqual({
    nombre: 'Marta',
    respuestas: [
      {
        id: expect.any(String),
        objetivoId: primera!.objetivos[0]!.id,
        vuelta: 1,
        respuesta: 'acepto',
        dia: HOY,
        nota: ESCRITO.respuesta,
        texto: ESCRITO.objetivo,
      },
    ],
    propuestos: [],
    avances: [
      {
        id: expect.any(String),
        dia: HOY,
        texto: ESCRITO.compartido,
        objetivoId: avance.objetivoId,
      },
    ],
    hechos: [],
    hablar: { id: expect.any(String), dia: HOY },
  });
  expect((await suyo.lo()).proceso?.objetivos[0]).toMatchObject({
    estado: 'acordado',
    acordadoEl: HOY,
  });

  // Enciende la etapa y le dice unas palabras.
  await elegirQueComparto(suyo.fuentes, MARTA, { etapa: true });
  await decirPalabras(suyo.fuentes, MARTA, { texto: ESCRITO.animo, dia: HOY, aSabiendas: false });
  await suyo.alDia();
  nadaLegible();
  expect(deMarta(await hojaDe(mio)).hoja).toMatchObject({
    etapa: 'primerContacto',
    palabras: { texto: ESCRITO.animo, dia: HOY },
    objetivos: [{ estado: 'acordado' }],
  });

  // Y termina. El balance es para ella; las palabras, para Marta.
  await cerrarProceso(suyo.registros, procesoId, {
    // Lo cierra hoy y pone el día de la última charla.
    dia: '2026-12-01',
    motivo: 'caminaPorSuCuenta',
    balance: ESCRITO.balance,
    palabras: ESCRITO.despedida,
  });
  await suyo.alDia();
  nadaLegible();
  const ultima = deMarta(await hojaDe(mio)).hoja;
  expect(ultima?.fin).toEqual({ dia: '2026-12-01', palabras: ESCRITO.despedida });
  expect(JSON.stringify(ultima)).not.toContain(ESCRITO.balance);
  // Se lo queda en su teléfono, con lo que aceptó y lo que se guardó para sí.
  expect(await mio.mio()).toMatchObject({
    quien: 'Elisa',
    fin: { dia: '2026-12-01', palabras: ESCRITO.despedida },
    finVisto: HOY,
    acepte: [{ texto: ESCRITO.objetivo }],
    avances: [{ texto: ESCRITO.compartido }, { texto: ESCRITO.privado }],
  });

  // Nadie se acuerda de terminarlo. A los treinta días lo hace el teléfono de Marta.
  await mio.alDia({ hoy: '2027-01-27' });
  expect(entreDos.datos.hojas).toHaveLength(2);
  await mio.alDia({ hoy: '2027-01-28' });
  expect(entreDos.datos.hojas).toEqual([]);
  expect(entreDos.datos.relaciones[0]?.status).toBe('ended');
  expect(await mio.mio()).toMatchObject({
    fin: { palabras: ESCRITO.despedida },
    avances: [{}, {}],
  });
  await suyo.alDia({ hoy: '2027-01-28' });
  expect((await suyo.lo()).vinculo.acompanamientoId).toBe('');
  expect((await suyo.lo()).terminados[0]?.cierre?.balance).toBe(ESCRITO.balance);
});

it('si a una hoja se le añade un campo, hay que pensarlo', () => {
  expect(Object.keys(esquemaHojaDeQuienAcompana.shape)).toEqual([
    'nombre',
    'objetivos',
    'etapa',
    'proxima',
    'encargos',
    'palabras',
    'fin',
  ]);
  expect(Object.keys(esquemaHojaDeQuienEsAcompanado.shape)).toEqual([
    'nombre',
    'respuestas',
    'propuestos',
    'avances',
    'hechos',
    'hablar',
  ]);
});
