// Guardar en cada módulo como lo haría su formulario.
//
// Lo usan las pruebas de lo que ninguno puede olvidar: pasar la marca de lo que se abrió, y
// conservar lo que escribió una versión posterior. Ninguna de las dos cosas falla si falta:
// se pierde algo en silencio. Por eso se comprueban todos a la vez, y un módulo nuevo con
// formulario añade aquí su fila.
import { crearRepositorioRegistros } from '@modules/acompanamiento/repositories/repositorioRegistros';
import { guardarAvance } from '@modules/acompanamiento/use-cases/apuntar';
import { esquemaContenidoApunte } from '@modules/agenda/models/apunte';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { crearRepositorioEncuentros } from '@modules/agenda/repositories/repositorioEncuentros';
import { guardarApunte } from '@modules/agenda/use-cases/gestionAgenda';
import { guardarCharla } from '@modules/agenda/use-cases/gestionEncuentros';
import { crearRepositorioNotasBiblicas } from '@modules/biblia/repositories/repositorioNotasBiblicas';
import { guardarNota as guardarNotaBiblica } from '@modules/biblia/use-cases/lecturaBiblia';
import { crearRepositorioDiario } from '@modules/diario/repositories/repositorioDiario';
import { guardarEntrada } from '@modules/diario/use-cases/gestionEntradas';
import { crearRepositorioFinanzas } from '@modules/finanzas/repositories/repositorioFinanzas';
import { guardarMovimiento, movimientoEnBlanco } from '@modules/finanzas/use-cases/apuntar';
import { crearRepositorioHabitos } from '@modules/habitos/repositories/repositorioHabitos';
import { guardarHabito } from '@modules/habitos/use-cases/gestionHabitos';
import { crearRepositorioMemorial } from '@modules/memorial/repositories/repositorioMemorial';
import { guardarMemorial } from '@modules/memorial/use-cases/gestionMemoriales';
import { formularioDe } from '@modules/metas/models/meta';
import { crearRepositorioMetas } from '@modules/metas/repositories/repositorioMetas';
import { guardarMeta } from '@modules/metas/use-cases/gestionMetas';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
import { guardarPeticion } from '@modules/oracion/use-cases/gestionPeticiones';
import { crearRepositorioPersonas } from '@modules/personas/repositories/repositorioPersonas';
import { guardarPersona } from '@modules/personas/use-cases/prepararPersona';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { planConEstasLecturas } from '@modules/planes/use-cases/crearPlan';
import { crearRepositorioPredicaciones } from '@modules/predicaciones/repositories/repositorioPredicaciones';
import { crearRepositorioPulso } from '@modules/pulso/repositories/repositorioPulso';
import { crearRepositorioSermones } from '@modules/sermones/repositories/repositorioNotasSermon';
import { guardarAccion, guardarNota } from '@modules/sermones/use-cases/gestionSermones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import type { Sincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { MarcaDeVersion } from '@shared/database/tipos';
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

export const USUARIO = '11111111-1111-4111-8111-111111111111';
const ID = '22222222-2222-4222-8222-222222222222';
const DIA = '2026-08-03';

/** El plan que se sigue no se crea al guardar: lo da `prepararCuenta`. */
let inscripcionId: string;

export interface Aparato extends Sincronizacion {
  readonly claveHash: () => Uint8Array;
}

/** Guarda `texto` como lo haría su formulario, y dice con qué identificador ha quedado. */
export type Guardar = (
  aparato: Aparato,
  texto: string,
  marca: MarcaDeVersion | undefined,
) => Promise<string>;

const FORMULARIOS: Readonly<
  // Preparar la semana no corrige nada: apunta cosas nuevas. Ver `prepararSemana.test.tsx`.
  Record<Exclude<TipoConBorrador, 'ai_messages' | 'prayer_updates' | 'agenda_plans'>, Guardar>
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
  finance_records: async (aparato, nota, marca) => {
    const repositorio = crearRepositorioFinanzas({
      ...aparato,
      clave: () => claveDeDominio('finanzas'),
    });
    const contenido = movimientoEnBlanco('COP', DIA, { valor: 45000, categoria: 'otros', nota });
    // Lo que no se ha guardado todavía no se puede cambiar: el primero nace sin identificador.
    const suyo = (await repositorio.leer(undefined)).todos[0];
    const { id } = await guardarMovimiento(repositorio, {
      ...(suyo === undefined ? {} : { id: suyo.id }),
      contenido,
      marca: marca ?? null,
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
  goals: async (aparato, porque, marca) => {
    const repositorio = crearRepositorioMetas({
      ...aparato,
      clave: () => claveDeDominio('habito'),
    });
    const { id } = await guardarMeta(
      repositorio,
      // Sin identificador es nueva, y se lo pone el repositorio: aquí hace falta saberlo.
      { ...formularioDe({ clase: 'leer', cuanto: 4 }), id: ID, porque, marca },
      DIA,
    );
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
  // Una charla: lo de una cita se escribe por partes, y no tiene un formulario de todo.
  encounters: async (aparato, ahora, marca) => {
    const encuentros = crearRepositorioEncuentros({
      ...aparato,
      clave: () => claveDeDominio('agenda'),
    });
    const agenda = crearRepositorioAgenda({
      ...aparato,
      claveAgenda: () => claveDeDominio('agenda'),
    });
    const [hay] = (await encuentros.leer()).todos;
    return guardarCharla(
      { encuentros, agenda },
      {
        ...(hay === undefined ? {} : { era: hay }),
        dia: DIA,
        personas: ['Julián'],
        notas: { antes: hay?.notas ?? '', ahora },
        marca,
      },
      DIA,
    );
  },
  people: async (aparato, notas, marca) => {
    const { id } = await guardarPersona(
      crearRepositorioPersonas({ ...aparato, clave: () => claveDeDominio('agenda') }),
      { id: ID, nombre: 'Rosa', cumple: null, avisoDeCumple: false, notas, marca },
    );
    return id;
  },
  // Un avance de alguien. Una nota se guarda igual; lo demás se cambia parte por parte.
  accompaniment_records: (aparato, texto, marca) =>
    guardarAvance(
      crearRepositorioRegistros({ ...aparato, clave: () => claveDeDominio('agenda') }),
      { id: ID, personaId: ID, dia: DIA, texto, que: 'paso', objetivoId: '', marca },
    ),
  teachings: async (aparato, bosquejo, marca) => {
    const { id } = await crearRepositorioPredicaciones({
      ...aparato,
      clave: () => claveDeDominio('agenda'),
    }).guardar({
      id: ID,
      contenido: {
        titulo: 'La higuera',
        clase: 'predicacion',
        fecha: null,
        hora: null,
        lugar: '',
        pasajes: [],
        idea: '',
        bosquejo,
        pasos: [],
        aviso: null,
      },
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
  // Al corregirlo, su nombre: es lo único que alguien escribe en él.
  user_reading_plans: async (aparato, nombre, marca) => {
    const repositorio = crearRepositorioSeguimiento({
      ...aparato,
      clavePlanes: () => claveDeDominio('planes'),
    });
    const suyo = (await repositorio.inscripciones()).find(({ esPropio }) => esPropio);
    const { id } =
      suyo === undefined
        ? await repositorio.crearPropio(
            planConEstasLecturas({ nombre, lecturas: ['MRK 1-2'], empieza: DIA, grupo: null }),
          )
        : await repositorio.ajustar({ inscripcionId: suyo.id, nombre, marca });
    return id;
  },
};

export const CADA_FORMULARIO = Object.entries(FORMULARIOS) as readonly [TipoContenido, Guardar][];

/**
 * Los que preguntan si mientras se escribía ha llegado otra cosa. Las notas de una charla no:
 * se quedan las dos, y eso lo prueba `gestionEncuentros.test.ts`.
 */
export const LOS_QUE_PREGUNTAN = CADA_FORMULARIO.filter(([tipo]) => tipo !== 'encounters');

/** Una cuenta recién hecha, y con qué abrir en ella los teléfonos que hagan falta. */
export async function prepararCuenta(): Promise<(dispositivoId: string) => Promise<Aparato>> {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  const servidor = crearServidorEnMemoria();
  let elPrimero = true;
  return async (dispositivoId) => {
    const aparato: Aparato = {
      ...crearSincronizacionDePrueba({ usuarioId: USUARIO, remoto: servidor, dispositivoId }),
      claveHash: () => clavesDerivadas().claveHash,
    };
    if (elPrimero) {
      elPrimero = false;
      inscripcionId = (
        await crearRepositorioSeguimiento({
          ...aparato,
          clavePlanes: () => claveDeDominio('planes'),
        }).empezar('44444444-4444-4444-8444-444444444444')
      ).id;
    }
    return aparato;
  };
}
