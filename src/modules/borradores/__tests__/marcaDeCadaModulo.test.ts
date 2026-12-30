// Que ningún módulo se deje la marca por el camino.
//
// La marca sale del formulario y cruza el caso de uso y el repositorio sin que nadie la
// mire. Si uno se la olvida, no falla nada: se vuelve a pisar en silencio lo que llegó de
// otro teléfono. Por eso se comprueban todos a la vez. Un módulo nuevo con formulario
// añade aquí su fila.
import { esquemaContenidoApunte } from '@modules/agenda/models/apunte';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { guardarApunte } from '@modules/agenda/use-cases/gestionAgenda';
import { crearRepositorioNotasBiblicas } from '@modules/biblia/repositories/repositorioNotasBiblicas';
import { guardarNota as guardarNotaBiblica } from '@modules/biblia/use-cases/lecturaBiblia';
import { crearRepositorioDiario } from '@modules/diario/repositories/repositorioDiario';
import { guardarEntrada } from '@modules/diario/use-cases/gestionEntradas';
import { crearRepositorioHabitos } from '@modules/habitos/repositories/repositorioHabitos';
import { guardarHabito } from '@modules/habitos/use-cases/gestionHabitos';
import { crearRepositorioMemorial } from '@modules/memorial/repositories/repositorioMemorial';
import { guardarMemorial } from '@modules/memorial/use-cases/gestionMemoriales';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
import { guardarPeticion } from '@modules/oracion/use-cases/gestionPeticiones';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { crearRepositorioPulso } from '@modules/pulso/repositories/repositorioPulso';
import { crearRepositorioSermones } from '@modules/sermones/repositories/repositorioNotasSermon';
import { guardarAccion, guardarNota } from '@modules/sermones/use-cases/gestionSermones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import type { Sincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { leerMarca } from '@shared/database/lecturaVigente';
import type { MarcaDeVersion } from '@shared/database/tipos';
import { abrirContenido } from '@shared/services/contenido/abrirContenido';
import type { TipoContenido } from '@shared/services/contenido/catalogo';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';

import type { TipoConBorrador } from '../models/borrador';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const ID = '22222222-2222-4222-8222-222222222222';
const DIA = '2026-08-03';

/** El plan que se sigue no se crea en `guardar`: es siempre el mismo. */
let inscripcionId: string;

interface Aparato extends Sincronizacion {
  readonly claveHash: () => Uint8Array;
}

/** Guarda `texto` como lo haría su formulario, y dice con qué identificador ha quedado. */
type Guardar = (
  aparato: Aparato,
  texto: string,
  marca: MarcaDeVersion | undefined,
) => Promise<string>;

const FORMULARIOS: Readonly<
  Record<Exclude<TipoConBorrador, 'ai_messages' | 'prayer_updates'>, Guardar>
> = {
  journal_entries: async (aparato, cuerpo, marca) => {
    const repositorio = crearRepositorioDiario({
      ...aparato,
      claveDiario: () => claveDeDominio('diario'),
    });
    const { id } = await guardarEntrada(repositorio, {
      id: ID,
      titulo: 'Retiro',
      cuerpo,
      etiquetas: [],
      tipo: 'general',
      fecha: DIA,
      marca,
    });
    return id;
  },
  prayers: async (aparato, detalle, marca) => {
    const repositorio = crearRepositorioOracion({
      ...aparato,
      claveOracion: () => claveDeDominio('oracion'),
    });
    const { id } = await guardarPeticion(repositorio, {
      id: ID,
      titulo: 'Un trabajo',
      detalle,
      personas: [],
      marca,
    });
    return id;
  },
  memorials: async (aparato, relato, marca) => {
    const repositorio = crearRepositorioMemorial({
      ...aparato,
      claveMemorial: () => claveDeDominio('memorial'),
    });
    const { id } = await guardarMemorial(repositorio, {
      id: ID,
      titulo: 'La casa',
      relato,
      personas: [],
      marca,
    });
    return id;
  },
  habits: async (aparato, descripcion, marca) => {
    const repositorio = crearRepositorioHabitos({
      ...aparato,
      claveHabito: () => claveDeDominio('habito'),
    });
    const { id } = await guardarHabito(repositorio, {
      id: ID,
      titulo: 'Leer',
      descripcion,
      marca,
    });
    return id;
  },
  sermon_notes: async (aparato, texto, marca) => {
    const repositorio = crearRepositorioSermones({
      ...aparato,
      claveSermon: () => claveDeDominio('notaSermon'),
    });
    const { id } = await guardarNota(repositorio, {
      id: ID,
      titulo: 'El sembrador',
      texto,
      destacados: [],
      pasajes: [],
      marca,
    });
    return id;
  },
  sermon_actions: async (aparato, texto, marca) => {
    const repositorio = crearRepositorioSermones({
      ...aparato,
      claveSermon: () => claveDeDominio('notaSermon'),
    });
    const { id } = await guardarAccion(repositorio, { id: ID, texto, marca });
    return id;
  },
  bible_notes: async (aparato, texto, marca) => {
    const repositorio = crearRepositorioNotasBiblicas({
      ...aparato,
      claveNotas: () => claveDeDominio('notaBiblica'),
    });
    const { id } = await guardarNotaBiblica(repositorio, {
      id: ID,
      texto,
      libro: 'JHN',
      capitulo: 3,
      versiculoInicio: 16,
      versiculoFin: 16,
      marca,
    });
    return id;
  },
  agenda_items: async (aparato, notas, marca) => {
    const repositorio = crearRepositorioAgenda({
      ...aparato,
      claveAgenda: () => claveDeDominio('agenda'),
    });
    const { id } = await guardarApunte(repositorio, {
      ...esquemaContenidoApunte.parse({ clase: 'cita', titulo: 'Visita', fecha: DIA, hora: null }),
      id: ID,
      notas,
      marca,
    });
    return id;
  },
  spiritual_pulses: async (aparato, nota, marca) => {
    const repositorio = crearRepositorioPulso({
      ...aparato,
      clavePulso: () => claveDeDominio('pulso'),
    });
    const { id } = await repositorio.guardar({ fecha: DIA, estado: 'agradecido', nota, marca });
    return id;
  },
  reading_progress: async (aparato, reflexion, marca) => {
    const repositorio = crearRepositorioSeguimiento({
      ...aparato,
      clavePlanes: () => claveDeDominio('planes'),
    });
    const parametros = { inscripcionId, numero: 1, reflexion, marca };
    if ((await repositorio.elDia(inscripcionId, 1)) === null) {
      await repositorio.completarDia({ ...parametros, totalDias: 7 });
    } else await repositorio.reescribirReflexion(parametros);
    return repositorio.idDelDia(inscripcionId, 1);
  },
};

let telefono: Aparato;
let tableta: Aparato;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  const servidor = crearServidorEnMemoria();
  const aparato = (dispositivoId: string): Aparato => ({
    ...crearSincronizacionDePrueba({ usuarioId: USUARIO, remoto: servidor, dispositivoId }),
    claveHash: () => clavesDerivadas().claveHash,
  });
  telefono = aparato('telefono');
  tableta = aparato('tableta');
  inscripcionId = (
    await crearRepositorioSeguimiento({
      ...telefono,
      clavePlanes: () => claveDeDominio('planes'),
    }).empezar('44444444-4444-4444-8444-444444444444')
  ).id;
});

const igualar = async (): Promise<void> => {
  await telefono.motor.sincronizar();
  await tableta.motor.sincronizar();
  await telefono.motor.sincronizar();
};

const todos = Object.entries(FORMULARIOS) as [TipoContenido, Guardar][];

it.each(todos)('%s: lo que llegó con el formulario abierto no se pisa', async (tipo, guardar) => {
  const id = await guardar(telefono, 'como estaba', undefined);
  await igualar();
  const marca = await leerMarca(telefono.almacen, tipo, id);
  await guardar(tableta, 'de la tableta', undefined);
  await tableta.motor.sincronizar();
  await telefono.motor.sincronizar();

  await guardar(telefono, 'del teléfono', marca);

  const conflictos = await telefono.motor.conflictosPendientes();
  expect(conflictos).toHaveLength(1);
  const loQueDice = (sobre: (typeof conflictos)[number]['sobreRemoto']) =>
    JSON.stringify(abrirContenido({ usuarioId: USUARIO, claveDeDominio }, { tipo, id, sobre }));
  expect(loQueDice(conflictos[0]!.sobreRemoto)).toContain('de la tableta');
  expect(loQueDice((await telefono.almacen.obtener(tipo, id))!.sobre)).toContain('del teléfono');
});

it.each(todos)('%s: si no ha cambiado nada, se guarda sin preguntar', async (tipo, guardar) => {
  const id = await guardar(telefono, 'como estaba', undefined);
  await igualar();

  await guardar(telefono, 'del teléfono', await leerMarca(telefono.almacen, tipo, id));
  await igualar();

  expect(await telefono.motor.conflictosPendientes()).toEqual([]);
  expect((await tableta.almacen.obtener(tipo, id))?.sobre).toEqual(
    (await telefono.almacen.obtener(tipo, id))?.sobre,
  );
});
