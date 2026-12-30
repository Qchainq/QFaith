// Frontera entre el texto y el sobre, con el cifrado y el motor de verdad.
// Lo propio de este módulo: marcar un día es idempotente y no existe forma de
// registrar un día fallado.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';

import {
  crearRepositorioHabitos,
  TIPO_HABITO,
  TIPO_REGISTRO,
} from '../repositories/repositorioHabitos';

const USUARIO = 'usuario-1';

function montar() {
  const almacen = crearAlmacenEnMemoria();
  const servidor = crearServidorEnMemoria();
  const motor = crearMotorSincronizacion({
    almacen,
    remoto: servidor,
    usuarioId: USUARIO,
    dispositivoId: 'dispositivo-1',
  });
  const derivadas = derivarClaves(generarClaveMaestra());
  const clave = crearClaveContenido('habito');

  return {
    almacen,
    servidor,
    motor,
    repositorio: crearRepositorioHabitos({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveHabito: () => clave,
      claveHash: () => derivadas.claveHash,
      ahora: () => '2026-08-02T10:00:00.000Z',
    }),
  };
}

const BORRADOR = {
  titulo: 'Volver a hablar con mi padre',
  descripcion: 'Aunque sea un mensaje corto.',
  categoria: 'comunidad' as const,
  frecuencia: 'daily' as const,
  configuracion: { dias: [1, 3, 5] },
  fechaInicio: '2026-08-01',
};

it('la categoría se puede quitar, y no se va sola', async () => {
  const { repositorio } = montar();
  const { id } = await repositorio.guardar(BORRADOR);

  const { categoria: _sinDecir, ...resto } = BORRADOR;
  expect((await repositorio.guardar({ ...resto, id })).categoria).toBe('comunidad');
  expect((await repositorio.guardar({ ...BORRADOR, id, categoria: null })).categoria).toBeNull();
});

describe('recordatorio', () => {
  it('se puede poner al crear el hábito', async () => {
    const { repositorio } = montar();

    const habito = await repositorio.guardar({
      ...BORRADOR,
      recordatorioActivo: true,
      horaRecordatorio: '08:00',
    });

    expect(habito.recordatorioActivo).toBe(true);
    expect(habito.horaRecordatorio).toBe('08:00');
  });

  it('entiende la hora como la devuelve Postgres, con segundos', async () => {
    // Llega así desde otro dispositivo. Sin recortarla el recordatorio se
    // descartaba por ilegible, sin decir nada.
    const { repositorio } = montar();

    const habito = await repositorio.guardar({
      ...BORRADOR,
      recordatorioActivo: true,
      horaRecordatorio: '08:00:00',
    });

    expect(habito.horaRecordatorio).toBe('08:00');
  });

  it('se puede quitar después', async () => {
    const { repositorio } = montar();
    const creado = await repositorio.guardar({
      ...BORRADOR,
      recordatorioActivo: true,
      horaRecordatorio: '08:00',
    });

    const sinAviso = await repositorio.guardar({
      ...BORRADOR,
      id: creado.id,
      recordatorioActivo: false,
      horaRecordatorio: null,
    });

    expect(sinAviso.recordatorioActivo).toBe(false);
    expect(sinAviso.horaRecordatorio).toBeNull();
  });

  it('editar otra cosa no lo borra sin querer', async () => {
    // El caso que el valor por defecto tiene que respetar: cambiar el título
    // no puede llevarse por delante el aviso que alguien configuró.
    const { repositorio } = montar();
    const creado = await repositorio.guardar({
      ...BORRADOR,
      recordatorioActivo: true,
      horaRecordatorio: '08:00',
    });

    const editado = await repositorio.guardar({
      ...BORRADOR,
      id: creado.id,
      titulo: 'Otro título',
    });

    expect(editado.recordatorioActivo).toBe(true);
    expect(editado.horaRecordatorio).toBe('08:00');
  });

  it('la hora no llega cifrada: hace falta en claro para programar', async () => {
    // Es un metadato a propósito. La hora a la que alguien reza dice algo,
    // pero sin ella en claro no se puede programar un aviso local sin
    // descifrar la base entera en cada arranque.
    const { repositorio, almacen } = montar();

    const habito = await repositorio.guardar({
      ...BORRADOR,
      recordatorioActivo: true,
      horaRecordatorio: '08:00',
    });
    const registro = await almacen.obtener(TIPO_HABITO, habito.id);

    expect(registro?.metadatos.reminder_time).toBe('08:00');
    expect(registro?.metadatos.reminder_enabled).toBe(true);
  });
});

describe('privacidad', () => {
  it('el título y la descripción no salen del sobre', async () => {
    // Un hábito puede ser «dejar de beber». No es una lista de tareas neutra.
    const { repositorio, almacen } = montar();

    const habito = await repositorio.guardar(BORRADOR);
    const crudo = JSON.stringify(await almacen.obtener(TIPO_HABITO, habito.id));

    expect(crudo).not.toContain('mi padre');
    expect(crudo).not.toContain('mensaje corto');
  });

  it('la configuración de repetición sí viaja en claro: no describe el hábito', async () => {
    const { repositorio, almacen } = montar();

    const habito = await repositorio.guardar(BORRADOR);
    const registro = await almacen.obtener(TIPO_HABITO, habito.id);

    expect(registro?.metadatos.schedule_config).toEqual({ dias: [1, 3, 5] });
    expect(registro?.metadatos.category_code).toBe('comunidad');
  });

  it('la nota de un día tampoco sale en claro', async () => {
    const { repositorio, almacen } = montar();
    const habito = await repositorio.guardar(BORRADOR);

    const registro = await repositorio.marcarCumplido({
      habitoId: habito.id,
      fecha: '2026-08-02',
      nota: 'Hoy costó pero salió',
    });

    const crudo = JSON.stringify(await almacen.obtener(TIPO_REGISTRO, registro.id));
    expect(crudo).not.toContain('costó');
    expect(crudo).toContain('2026-08-02');
  });
});

describe('marcar el día', () => {
  it('es idempotente: marcarlo dos veces no crea dos registros', async () => {
    // El esquema tiene una restricción única por (hábito, día). Dos
    // dispositivos sin conexión chocarían con ella y el recuento saldría
    // doblado.
    const { repositorio } = montar();
    const habito = await repositorio.guardar(BORRADOR);

    const primero = await repositorio.marcarCumplido({ habitoId: habito.id, fecha: '2026-08-02' });
    const segundo = await repositorio.marcarCumplido({ habitoId: habito.id, fecha: '2026-08-02' });

    expect(segundo.id).toBe(primero.id);
    expect(await repositorio.diasCumplidos(habito.id)).toEqual(['2026-08-02']);
  });

  it('deshacer retira el registro, no anota un fallo', async () => {
    // No existe fila para un día no cumplido, así que no hay forma de
    // construir una racha punitiva a partir de estos datos.
    const { repositorio } = montar();
    const habito = await repositorio.guardar(BORRADOR);
    await repositorio.marcarCumplido({ habitoId: habito.id, fecha: '2026-08-02' });

    await repositorio.deshacerCumplido(habito.id, '2026-08-02');

    expect(await repositorio.diasCumplidos(habito.id)).toEqual([]);
  });

  it('deshacer un día que no estaba marcado no rompe nada', async () => {
    const { repositorio } = montar();
    const habito = await repositorio.guardar(BORRADOR);

    await expect(repositorio.deshacerCumplido(habito.id, '2026-07-01')).resolves.toBeUndefined();
  });

  it('no mezcla los días de dos hábitos', async () => {
    const { repositorio } = montar();
    const uno = await repositorio.guardar(BORRADOR);
    const otro = await repositorio.guardar({ ...BORRADOR, titulo: 'Otro' });
    await repositorio.marcarCumplido({ habitoId: uno.id, fecha: '2026-08-02' });

    expect(await repositorio.diasCumplidos(otro.id)).toEqual([]);
  });

  it('los de varios pedidos a la vez son una sola lectura, y lo que se marca después se ve', async () => {
    const { repositorio, almacen } = montar();
    const uno = await repositorio.guardar(BORRADOR);
    const otro = await repositorio.guardar({ ...BORRADOR, titulo: 'Otro' });
    await repositorio.marcarCumplido({ habitoId: uno.id, fecha: '2026-08-02' });
    const listar = jest.spyOn(almacen, 'listar');
    const deLosDos = () =>
      Promise.all([repositorio.diasCumplidos(uno.id), repositorio.diasCumplidos(otro.id)]);

    expect(await deLosDos()).toEqual([['2026-08-02'], []]);
    expect(listar).toHaveBeenCalledTimes(1);
    await repositorio.marcarCumplido({ habitoId: otro.id, fecha: '2026-08-02' });
    expect(await deLosDos()).toEqual([['2026-08-02'], ['2026-08-02']]);
  });
});

describe('un solo registro por día, también para el servidor', () => {
  // La tabla no admite dos registros del mismo hábito y día, y cuenta también
  // los que están en la papelera.
  const DIA = '2026-08-02';

  it('desmarcar y volver a marcar recupera el mismo, con su nota', async () => {
    const { repositorio, almacen } = montar();
    const habito = await repositorio.guardar(BORRADOR);
    const primero = await repositorio.marcarCumplido({
      habitoId: habito.id,
      fecha: DIA,
      nota: 'costó, pero sí',
    });
    await repositorio.deshacerCumplido(habito.id, DIA);
    const segundo = await repositorio.marcarCumplido({ habitoId: habito.id, fecha: DIA });

    expect(segundo).toEqual(primero);
    expect(await almacen.listar(TIPO_REGISTRO, { incluirEliminados: true })).toHaveLength(1);
    expect(await repositorio.diasCumplidos(habito.id)).toEqual([DIA]);
  });

  it('una nota que no se abre no deshace el día, ni se borra al volver a marcarlo', async () => {
    const { repositorio, almacen } = montar();
    const habito = await repositorio.guardar(BORRADOR);
    const { id } = await repositorio.marcarCumplido({
      habitoId: habito.id,
      fecha: DIA,
      nota: 'costó, pero sí',
    });
    const registro = await almacen.obtener(TIPO_REGISTRO, id);
    const sobre = { ...registro!.sobre, keyId: 'una-clave-de-antes' };
    await almacen.guardar({ ...registro!, sobre });
    expect(await repositorio.diasCumplidos(habito.id)).toEqual([DIA]);

    await repositorio.deshacerCumplido(habito.id, DIA);
    await repositorio.marcarCumplido({ habitoId: habito.id, fecha: DIA });

    expect(await repositorio.diasCumplidos(habito.id)).toEqual([DIA]);
    expect((await almacen.obtener(TIPO_REGISTRO, id))?.sobre).toEqual(sobre);
  });

  it('una nota nueva sí sustituye a la anterior', async () => {
    const { repositorio } = montar();
    const habito = await repositorio.guardar(BORRADOR);
    await repositorio.marcarCumplido({ habitoId: habito.id, fecha: DIA, nota: 'una' });

    const segundo = await repositorio.marcarCumplido({
      habitoId: habito.id,
      fecha: DIA,
      nota: 'otra',
    });

    expect(segundo.nota).toBe('otra');
  });

  it('dos dispositivos calculan el mismo, y cada día y cada hábito el suyo', async () => {
    const movil = montar();
    const tableta = montar();
    const marcar = async (en: typeof movil, habitoId: string, fecha: string) =>
      (await en.repositorio.marcarCumplido({ habitoId, fecha })).id;

    const id = await marcar(movil, 'h1', DIA);
    expect(await marcar(tableta, 'h1', DIA)).toBe(id);
    expect(await marcar(tableta, 'h1', '2026-08-03')).not.toBe(id);
    expect(await marcar(tableta, 'h2', DIA)).not.toBe(id);
  });

  it('si ya había dos, vale el que se ve y no el de la papelera', async () => {
    // De cuando el identificador era al azar.
    const { repositorio, almacen } = montar();
    const vigente = await repositorio.marcarCumplido({ habitoId: 'h1', fecha: DIA });
    const registro = await almacen.obtener(TIPO_REGISTRO, vigente.id);
    await almacen.guardar({
      ...registro!,
      id: 'antiguo',
      eliminadoEn: '2026-08-02T00:00:00.000Z',
      actualizadoEn: '2099-01-01T00:00:00.000Z',
    });

    expect((await repositorio.marcarCumplido({ habitoId: 'h1', fecha: DIA })).id).toBe(vigente.id);
  });
});

describe('lista', () => {
  it('los activos van antes que los pausados', async () => {
    const { repositorio } = montar();
    await repositorio.guardar({ ...BORRADOR, titulo: 'Pausado', activo: false });
    await repositorio.guardar({ ...BORRADOR, titulo: 'Activo' });

    const { habitos } = await repositorio.listar();

    expect(habitos.map((habito) => habito.titulo)).toEqual(['Activo', 'Pausado']);
  });

  it('cuenta los que este dispositivo no puede abrir', async () => {
    const { repositorio, almacen, motor } = montar();
    await repositorio.guardar(BORRADOR);

    const otro = crearRepositorioHabitos({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveHabito: () => crearClaveContenido('habito'),
      claveHash: () => derivarClaves(generarClaveMaestra()).claveHash,
    });

    expect((await otro.listar()).ilegibles).toBe(1);
  });
});

describe('sincronización', () => {
  it('el servidor recibe hábitos y días sin ver una palabra', async () => {
    const { repositorio, motor, servidor } = montar();
    const habito = await repositorio.guardar(BORRADOR);
    await repositorio.marcarCumplido({ habitoId: habito.id, fecha: '2026-08-02', nota: 'bien' });

    await motor.sincronizar();

    expect(servidor.filas()).toHaveLength(2);
    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('mi padre');
    expect(crudo).toContain('comunidad');
  });
});
