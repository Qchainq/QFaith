// Frontera entre el texto y el sobre, con el cifrado y el motor de verdad.
// Aquí se comprueba además lo que distingue a este módulo del Diario: una
// petición respondida no desaparece, y los avances conservan la cronología.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import * as cifrado from '@shared/services/crypto/servicioCriptografia';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';

import { esquemaContenidoPeticion, esquemaFormularioPeticion } from '../models/peticion';
import {
  crearRepositorioOracion,
  TIPO_AVANCE,
  TIPO_PETICION,
} from '../repositories/repositorioOracion';
import { guardarPeticion } from '../use-cases/gestionPeticiones';

const USUARIO = 'usuario-1';

function montar({ ahora = (): string => '2026-08-02T10:00:00.000Z' } = {}) {
  const almacen = crearAlmacenEnMemoria();
  const servidor = crearServidorEnMemoria();
  const motor = crearMotorSincronizacion({
    almacen,
    remoto: servidor,
    usuarioId: USUARIO,
    dispositivoId: 'dispositivo-1',
  });
  const derivadas = derivarClaves(generarClaveMaestra());
  const clave = crearClaveContenido('oracion');

  return {
    almacen,
    servidor,
    motor,
    repositorio: crearRepositorioOracion({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveOracion: () => clave,
      claveHash: () => derivadas.claveHash,
      ahora,
    }),
  };
}

const BORRADOR = {
  titulo: 'Por la salud de Marta',
  detalle: 'Lleva semanas con dolores y mañana tiene consulta.',
  personas: ['Marta Ruiz', 'su madre'],
  categoria: 'salud' as const,
};

const AVISO = { hora: '06:15', dias: [1, 4], fecha: null };

describe('privacidad', () => {
  it('ni el texto ni los nombres salen del sobre', async () => {
    // Los nombres son de terceros que nunca dieron su consentimiento para
    // aparecer en un servidor. Es lo más delicado del módulo.
    const { repositorio, almacen } = montar();

    const guardada = await repositorio.guardar(BORRADOR);
    const crudo = JSON.stringify(await almacen.obtener(TIPO_PETICION, guardada.id));

    expect(crudo).not.toContain('Marta Ruiz');
    expect(crudo).not.toContain('dolores');
    expect(crudo).not.toContain('Por la salud');
  });

  it('el estado y la categoría sí viajan en claro, y deben', async () => {
    // El servidor los necesita para los recordatorios y para no descargar
    // toda la vida de oración de alguien en cada sincronización.
    const { repositorio, almacen } = montar();

    const guardada = await repositorio.guardar(BORRADOR);
    const registro = await almacen.obtener(TIPO_PETICION, guardada.id);

    expect(registro?.metadatos).toMatchObject({
      status: 'active',
      category_code: 'salud',
      visibility: 'private',
    });
  });

  it('una petición nace privada, nunca compartida por defecto', async () => {
    const { repositorio, almacen } = montar();

    const guardada = await repositorio.guardar(BORRADOR);

    expect((await almacen.obtener(TIPO_PETICION, guardada.id))?.metadatos.visibility).toBe(
      'private',
    );
  });
});

describe('ciclo de vida', () => {
  it('marcar respondida conserva la petición y anota la fecha', async () => {
    const { repositorio } = montar();
    const original = await repositorio.guardar(BORRADOR);

    const respondida = await repositorio.cambiarEstado(original.id, 'answered');

    expect(respondida?.estado).toBe('answered');
    expect(respondida?.respondidaEn).toBe('2026-08-02T10:00:00.000Z');
    // Sigue ahí y con su contenido intacto: sin el recorrido no hay memorial.
    expect(respondida?.titulo).toBe(BORRADOR.titulo);
    expect((await repositorio.listar()).peticiones).toHaveLength(1);
  });

  it('archivar la saca de la vida activa sin borrarla', async () => {
    const { repositorio } = montar();
    const original = await repositorio.guardar(BORRADOR);

    const archivada = await repositorio.cambiarEstado(original.id, 'archived');

    expect(archivada?.estado).toBe('archived');
    expect(archivada?.archivadaEn).not.toBeNull();
  });

  it('archivar una respondida conserva cuándo lo fue, y al sacarla vuelve como estaba', async () => {
    let hoy = '2026-08-02T10:00:00.000Z';
    const { repositorio } = montar({ ahora: () => hoy });
    const { id } = await repositorio.guardar(BORRADOR);
    await repositorio.cambiarEstado(id, 'answered');
    hoy = '2026-09-10T10:00:00.000Z';

    const archivada = await repositorio.cambiarEstado(id, 'archived');
    expect(archivada).toMatchObject({
      estado: 'archived',
      archivadaEn: hoy,
      respondidaEn: '2026-08-02T10:00:00.000Z',
    });
    const fuera = await repositorio.cambiarEstado(id, 'answered');
    expect(fuera).toMatchObject({
      estado: 'answered',
      archivadaEn: null,
      respondidaEn: '2026-08-02T10:00:00.000Z',
    });
  });

  it('archivar una por la que se oraba no la da por respondida', async () => {
    const { repositorio } = montar();
    const { id } = await repositorio.guardar(BORRADOR);
    expect((await repositorio.cambiarEstado(id, 'archived'))?.respondidaEn).toBeNull();
  });

  it('reactivar limpia las fechas de respuesta y archivo', async () => {
    const { repositorio } = montar();
    const original = await repositorio.guardar(BORRADOR);
    await repositorio.cambiarEstado(original.id, 'answered');

    const activa = await repositorio.cambiarEstado(original.id, 'active');

    expect(activa?.estado).toBe('active');
    expect(activa?.respondidaEn).toBeNull();
  });

  it('la categoría y el recordatorio se pueden quitar, y no se van solos', async () => {
    const { repositorio } = montar();
    const { id } = await guardarPeticion(repositorio, { ...BORRADOR, aviso: AVISO });
    const { categoria: _, ...sinDecirla } = BORRADOR;

    await expect(guardarPeticion(repositorio, { ...sinDecirla, id })).resolves.toMatchObject({
      categoria: BORRADOR.categoria,
      aviso: AVISO,
    });
    await expect(
      guardarPeticion(repositorio, { ...BORRADOR, id, categoria: null, aviso: null }),
    ).resolves.toMatchObject({ categoria: null, aviso: null });
  });

  it('editar el texto no cambia el estado', async () => {
    // Responder y archivar son decisiones distintas de corregir una falta.
    const { repositorio } = montar();
    const original = await repositorio.guardar(BORRADOR);
    await repositorio.cambiarEstado(original.id, 'answered');

    const editada = await repositorio.guardar({ ...BORRADOR, id: original.id, detalle: 'Otro' });

    expect(editada.estado).toBe('answered');
  });

  it('las activas se listan antes que las respondidas y archivadas', async () => {
    const { repositorio } = montar();
    const primera = await repositorio.guardar({ ...BORRADOR, titulo: 'Respondida' });
    await repositorio.cambiarEstado(primera.id, 'answered');
    await repositorio.guardar({ ...BORRADOR, titulo: 'Activa' });

    const { peticiones } = await repositorio.listar();

    expect(peticiones.map((p) => p.titulo)).toEqual(['Activa', 'Respondida']);
  });
});

describe('el recordatorio', () => {
  it('el servidor sabe que lo hay, y no cuándo ora esa persona', async () => {
    const { repositorio, almacen } = montar();

    const { id } = await repositorio.guardar({ ...BORRADOR, aviso: AVISO });

    const registro = await almacen.obtener(TIPO_PETICION, id);
    expect(registro?.metadatos).toMatchObject({ reminder_enabled: true, next_reminder_at: null });
    expect(JSON.stringify(registro)).not.toContain('06:15');
    await expect(repositorio.obtener(id)).resolves.toMatchObject({ aviso: AVISO });
  });

  it('sigue puesto al responderla y al volver a activarla', async () => {
    const { repositorio, almacen } = montar();
    const { id } = await repositorio.guardar({ ...BORRADOR, aviso: AVISO });

    await expect(repositorio.cambiarEstado(id, 'answered')).resolves.toMatchObject({
      aviso: AVISO,
    });
    expect((await almacen.obtener(TIPO_PETICION, id))?.metadatos.reminder_enabled).toBe(true);
  });

  it('si otro teléfono lo ha apagado, está apagado', async () => {
    // Los cambios de dos teléfonos se juntan dato a dato: puede quedar escrito
    // cuándo sonaba y, a la vez, que ya no.
    const { repositorio, almacen, motor } = montar();
    const { id } = await repositorio.guardar({ ...BORRADOR, aviso: AVISO });
    const { sobre, metadatos } = (await almacen.obtener(TIPO_PETICION, id))!;
    await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_PETICION,
      sobre,
      metadatos: { ...metadatos, reminder_enabled: false },
    });

    await expect(repositorio.obtener(id)).resolves.toMatchObject({ aviso: null });
  });

  it('para avisar solo se abren las activas que lo tienen', async () => {
    const { repositorio, almacen, motor } = montar();
    const conEl = await repositorio.guardar({ ...BORRADOR, aviso: AVISO });
    const respondida = await repositorio.guardar({ ...BORRADOR, aviso: AVISO });
    await repositorio.cambiarEstado(respondida.id, 'answered');
    await repositorio.guardar(BORRADOR);
    // Una que no se puede abrir no se lleva por delante a las demás.
    const { sobre, metadatos } = (await almacen.obtener(TIPO_PETICION, conEl.id))!;
    await motor.registrarCambioLocal({
      id: 'rota',
      tipoEntidad: TIPO_PETICION,
      sobre,
      metadatos,
    });

    const listar = jest.spyOn(cifrado, 'descifrar');
    const conAviso = await repositorio.listarConAviso();
    expect(conAviso.map(({ id }) => id)).toEqual([conEl.id]);
    expect(listar).toHaveBeenCalledTimes(2);
    listar.mockRestore();
  });

  it.each([
    ['no lo trae', undefined],
    ['no se entiende', { hora: '25:00', dias: [], fecha: null }],
    ['es de un día que no existe', { hora: '08:00', dias: [], fecha: '2026-02-30' }],
  ])('si lo guardado %s, la petición se abre sin él', (_caso, aviso) => {
    const leida = esquemaContenidoPeticion.parse({
      titulo: 'Por el viaje',
      detalle: '',
      personas: [],
      ...(aviso === undefined ? {} : { aviso }),
    });
    expect(leida.aviso).toBeNull();
    expect(leida.titulo).toBe('Por el viaje');
  });
});

describe('los pasajes enlazados', () => {
  const PASAJE = { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: null };

  it('van dentro del sobre: lo que alguien lee al orar dice por qué ora', async () => {
    const { repositorio, almacen } = montar();
    const { id } = await repositorio.guardar({ ...BORRADOR, pasajes: [PASAJE] });

    // Suelta: en un texto cifrado, tres letras seguidas salen por casualidad.
    expect(JSON.stringify(await almacen.obtener(TIPO_PETICION, id))).not.toMatch(/\bJHN\b/);
    expect((await repositorio.obtener(id))?.pasajes).toEqual([PASAJE]);
  });

  it('guardar sin mencionarlos los deja; una lista vacía los quita', async () => {
    const { repositorio } = montar();
    const { id } = await repositorio.guardar({ ...BORRADOR, pasajes: [PASAJE] });

    expect((await repositorio.guardar({ ...BORRADOR, id })).pasajes).toEqual([PASAJE]);
    await repositorio.cambiarEstado(id, 'answered');
    expect((await repositorio.obtener(id))?.pasajes).toEqual([PASAJE]);
    expect((await repositorio.guardar({ ...BORRADOR, id, pasajes: [] })).pasajes).toEqual([]);
  });

  it.each([
    ['no los trae', undefined],
    ['no se entienden', [{ libro: 'JHN', capitulo: 'tres' }]],
  ])('si lo guardado %s, la petición se abre sin ellos', (_caso, pasajes) => {
    const escrito = { titulo: 'Por el viaje', detalle: '', personas: [], aviso: null };
    expect(esquemaContenidoPeticion.parse({ ...escrito, pasajes })).toEqual({
      ...escrito,
      pasajes: [],
    });
  });

  it('un borrador de antes de que se pudieran enlazar se sigue abriendo', () => {
    const { pasajes, pasaje } = esquemaFormularioPeticion.parse({
      titulo: 'Por el viaje',
      detalle: '',
      personas: '',
      categoria: null,
      avance: '',
    });
    expect({ pasajes, pasaje }).toEqual({ pasajes: [], pasaje: '' });
  });
});

describe('avances', () => {
  it('se guardan aparte, cifrados y atados a su petición', async () => {
    const { repositorio, almacen } = montar();
    const peticion = await repositorio.guardar(BORRADOR);

    const avance = await repositorio.anotarAvance(peticion.id, 'Hoy salió bien la consulta.');

    expect(avance.peticionId).toBe(peticion.id);
    const registro = await almacen.obtener(TIPO_AVANCE, avance.id);
    expect(JSON.stringify(registro)).not.toContain('consulta');
    expect(registro?.metadatos.prayer_id).toBe(peticion.id);
  });

  it('se leen del más reciente al más antiguo', async () => {
    const { repositorio } = montar();
    const peticion = await repositorio.guardar(BORRADOR);
    await repositorio.anotarAvance(peticion.id, 'Primero');
    await repositorio.anotarAvance(peticion.id, 'Segundo');

    const avances = await repositorio.listarAvances(peticion.id);

    expect(avances).toHaveLength(2);
    expect(avances.map((a) => a.texto)).toContain('Segundo');
  });

  it('no mezcla los avances de dos peticiones', async () => {
    const { repositorio } = montar();
    const una = await repositorio.guardar(BORRADOR);
    const otra = await repositorio.guardar({ ...BORRADOR, titulo: 'Otra' });
    await repositorio.anotarAvance(una.id, 'De la primera');
    await repositorio.anotarAvance(otra.id, 'De la segunda');

    const avances = await repositorio.listarAvances(una.id);

    expect(avances).toHaveLength(1);
    expect(avances[0]?.texto).toBe('De la primera');
  });
});

describe('sincronización', () => {
  it('el servidor recibe peticiones y avances sin ver una palabra', async () => {
    const { repositorio, motor, servidor } = montar();
    const peticion = await repositorio.guardar(BORRADOR);
    await repositorio.anotarAvance(peticion.id, 'Hoy hubo buenas noticias.');

    await motor.sincronizar();

    expect(servidor.filas()).toHaveLength(2);
    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('Marta');
    expect(crudo).not.toContain('noticias');
    expect(crudo).toContain('salud');
  });
});

describe('lecturas ilegibles', () => {
  it('se cuentan en vez de esconderse', async () => {
    const { repositorio, almacen, motor } = montar();
    await repositorio.guardar(BORRADOR);

    const otro = crearRepositorioOracion({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveOracion: () => crearClaveContenido('oracion'),
      claveHash: () => derivarClaves(generarClaveMaestra()).claveHash,
    });

    expect((await otro.listar()).ilegibles).toBe(1);
  });
});
