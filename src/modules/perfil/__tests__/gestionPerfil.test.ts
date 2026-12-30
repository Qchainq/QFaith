// Casos de uso de Perfil y Configuración.
//
// Lo que se comprueba aquí son sobre todo las tres reglas de seguridad que no
// pueden vivir en una pantalla: biometría que no se puede encender en falso,
// dispositivo actual que no se revoca a sí mismo y borrado que siempre pasa
// por el periodo de gracia.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import * as AlmacenSeguro from 'expo-secure-store';

import { leerEliminacionesPedidas } from '@shared/services/auth/eliminacionesPedidas';
import type {
  FilaAjustes,
  FilaDispositivo,
  FilaEliminacion,
  FilaPerfil,
  RepositorioPerfil,
} from '@shared/services/supabase/repositorioPerfil';

import { conCambios } from '../models/cambiosSinEnviar';
import { DIAS_DE_GRACIA, diasHastaElBorrado, type BorradorPerfil } from '../models/perfil';
import { crearRepositorioCuenta } from '../repositories/repositorioCuenta';
import {
  aAjustes,
  AJUSTES_POR_DEFECTO,
  aPerfil,
  cancelarEliminacion,
  guardarAjustes,
  guardarPerfil,
  listarDispositivos,
  revocarDispositivo,
  solicitarEliminacion,
} from '../use-cases/gestionPerfil';

const PERFIL: FilaPerfil = {
  id: 'usuario-1',
  display_name: 'Ana',
  language_code: 'es',
  timezone: 'Europe/Madrid',
  country_code: 'ES',
  birth_year: 1990,
  onboarding_completed: true,
};

const AJUSTES: FilaAjustes = {
  user_id: 'usuario-1',
  theme: 'dark',
  font_scale: 1,
  notifications_enabled: true,
  analytics_enabled: false,
  biometric_lock_enabled: false,
  auto_lock_seconds: 60,
  cloud_backup_enabled: true,
  wifi_only_downloads: false,
  notification_detail: 'generico',
  quiet_from_minute: 1320,
  quiet_to_minute: 420,
  max_spiritual_per_day: 3,
  max_summaries_per_day: 1,
  max_promotional_per_week: 1,
  promotional_consent: false,
  muted_notification_categories: '',
};

interface Espia {
  revocado?: unknown;
  eliminacionPedida?: unknown;
}

function repositorioFalso(espia: Espia = {}, sobrescribir: Partial<RepositorioPerfil> = {}) {
  const repositorio: RepositorioPerfil = {
    leerPerfil: async () => PERFIL,
    guardarPerfil: async () => PERFIL,
    leerAjustes: async () => AJUSTES,
    guardarAjustes: async () => AJUSTES,
    listarDispositivos: async () => [],
    revocarDispositivo: async (parametros) => {
      espia.revocado = parametros;
      return null;
    },
    solicitarEliminacion: async (parametros) => {
      espia.eliminacionPedida = parametros;
      const solicitada = new Date('2026-08-03T00:00:00.000Z');
      const programada = new Date(solicitada.getTime() + parametros.diasDeGracia * 86_400_000);
      return {
        id: 'solicitud-1',
        requested_at: solicitada.toISOString(),
        scheduled_for: programada.toISOString(),
        status: 'pendiente',
      } satisfies FilaEliminacion;
    },
    eliminacionPendiente: async () => null,
    cancelarEliminacion: async () => null,
    ...sobrescribir,
  };
  return repositorio;
}

const conAlgo = async () => true;
const sinNada = async () => false;

/** La cuenta ya recibida en el teléfono, y lo que queda pendiente de enviar. */
async function enElTelefono(otra: Partial<RepositorioPerfil> = {}) {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  const cuenta = crearRepositorioCuenta(repositorioFalso({}, otra));
  await cuenta.ponerAlDia('usuario-1');
  const cambios = async (parte: 'perfil' | 'ajustes') =>
    Object.fromEntries(
      Object.entries((await cuenta[parte].leer('usuario-1'))?.cambios ?? {}).map(
        ([columna, { ahora }]) => [columna, ahora],
      ),
    );
  return { cuenta, cambios };
}

describe('guardar el perfil', () => {
  const VISTO = aPerfil(PERFIL);
  const guardar = async (borrador: Partial<BorradorPerfil>, visto = VISTO) => {
    const { cuenta, cambios } = await enElTelefono();
    await guardarPerfil(cuenta, 'usuario-1', { ...visto, ...borrador }, visto);
    return cambios('perfil');
  };

  it('normaliza el país a mayúsculas y recorta espacios', async () => {
    await expect(guardar({ nombre: '  Ana María  ', pais: ' mx ' })).resolves.toEqual({
      display_name: 'Ana María',
      country_code: 'MX',
    });
  });

  it('solo se apunta lo que cambia, y escribirlo de otra forma no es cambiarlo', async () => {
    await expect(guardar({ anoNacimiento: 1991, pais: 'es', nombre: ' Ana ' })).resolves.toEqual({
      birth_year: 1991,
    });
  });

  it('un nombre en blanco se guarda como «sin nombre», no como cadena vacía', async () => {
    // Guardar «» dejaría una fila que dice que la persona se llama «».
    await expect(guardar({ nombre: '   ' })).resolves.toEqual({ display_name: null });
  });

  it('un campo sin tocar que cambió en otro dispositivo no vuelve atrás', async () => {
    // Se abrió el formulario y, mientras se rellenaba, llegó otro país.
    const { cuenta, cambios } = await enElTelefono({
      leerPerfil: async () => ({ ...PERFIL, country_code: 'CO' }),
    });
    await guardarPerfil(cuenta, 'usuario-1', { ...VISTO, nombre: 'Ana María' }, VISTO);

    await expect(cambios('perfil')).resolves.toEqual({ display_name: 'Ana María' });
    const copia = await cuenta.perfil.leer('usuario-1');
    expect(conCambios(copia!)).toMatchObject({ country_code: 'CO' });
  });

  it('y uno que sí se tocó se compara con lo que se veía, no con lo que llegó', async () => {
    const { cuenta } = await enElTelefono({
      leerPerfil: async () => ({ ...PERFIL, country_code: 'CO' }),
    });
    await guardarPerfil(cuenta, 'usuario-1', { ...VISTO, pais: 'MX' }, VISTO);

    expect((await cuenta.perfil.leer('usuario-1'))?.cambios).toEqual({
      country_code: { antes: 'ES', ahora: 'MX' },
    });
  });

  it('un país mal escrito se rechaza con un mensaje traducible', async () => {
    await expect(guardar({ pais: 'España' })).rejects.toMatchObject({
      claveMensaje: 'perfil.errores.paisInvalido',
    });
  });

  it('un año imposible se rechaza sin guardar nada', async () => {
    const { cuenta, cambios } = await enElTelefono();
    await expect(
      guardarPerfil(cuenta, 'usuario-1', { ...VISTO, anoNacimiento: 1750 }, VISTO),
    ).rejects.toMatchObject({ claveMensaje: 'perfil.errores.anoInvalido' });

    await expect(cambios('perfil')).resolves.toEqual({});
  });
});

describe('identificarse al abrir', () => {
  it('no se puede encender en un teléfono sin código, huella ni rostro, y dice qué hacer', async () => {
    const { cuenta, cambios } = await enElTelefono();

    await expect(
      guardarAjustes(cuenta, 'usuario-1', { bloqueoBiometrico: true }, sinNada),
    ).rejects.toMatchObject({ claveMensaje: 'perfil.errores.sinConQueIdentificarse' });

    // Y no se guarda nada: un interruptor encendido que no protege sería peor
    // que no tenerlo.
    await expect(cambios('ajustes')).resolves.toEqual({});
  });

  it('con algo con lo que identificarse se guarda', async () => {
    const { cuenta, cambios } = await enElTelefono();
    await guardarAjustes(cuenta, 'usuario-1', { bloqueoBiometrico: true }, conAlgo);

    await expect(cambios('ajustes')).resolves.toEqual({ biometric_lock_enabled: true });
  });

  it('apagarlo nunca se bloquea: nadie puede quedarse encerrado fuera', async () => {
    const { cuenta, cambios } = await enElTelefono({
      leerAjustes: async () => ({ ...AJUSTES, biometric_lock_enabled: true }),
    });
    await guardarAjustes(cuenta, 'usuario-1', { bloqueoBiometrico: false }, sinNada);

    await expect(cambios('ajustes')).resolves.toEqual({ biometric_lock_enabled: false });
  });
});

describe('ajustes', () => {
  it('cada uno va a su columna, y los que tienen tope se recortan', async () => {
    const { cuenta, cambios } = await enElTelefono();
    await guardarAjustes(cuenta, 'usuario-1', {
      tema: 'light',
      notificaciones: false,
      analitica: true,
      respaldoEnNube: false,
      soloConWifi: true,
      detalleNotificacion: 'area',
      silencioDesde: 1380,
      silencioHasta: 480,
      maxEspiritualesAlDia: 1,
      maxResumenesAlDia: 0,
      maxPromocionalesALaSemana: 0,
      aceptaPromocionales: true,
      // El esquema solo acepta hasta 3600; enviarlo entero daría un 400.
      segundosBloqueo: 99_999,
    });

    await expect(cambios('ajustes')).resolves.toEqual({
      theme: 'light',
      notifications_enabled: false,
      analytics_enabled: true,
      cloud_backup_enabled: false,
      wifi_only_downloads: true,
      notification_detail: 'area',
      quiet_from_minute: 1380,
      quiet_to_minute: 480,
      max_spiritual_per_day: 1,
      max_summaries_per_day: 0,
      max_promotional_per_week: 0,
      promotional_consent: true,
      auto_lock_seconds: 3600,
    });
  });

  it('quien no ha elegido nada no envía estadísticas ni acepta novedades', () => {
    // Privacidad por defecto (Documento 5).
    expect(AJUSTES_POR_DEFECTO).toMatchObject({
      analitica: false,
      aceptaPromocionales: false,
      detalleNotificacion: 'generico',
      bloqueoBiometrico: false,
    });
  });

  it('una fila imposible se lee como una prudente', () => {
    expect(
      aAjustes({
        ...AJUSTES,
        theme: 'neón',
        notification_detail: 'todo',
        quiet_from_minute: 5000,
        quiet_to_minute: -1,
        max_spiritual_per_day: 90,
        muted_notification_categories: 'del_futuro,habito,seguridad',
      }),
    ).toMatchObject({
      tema: 'system',
      detalleNotificacion: 'generico',
      silencioDesde: 1320,
      silencioHasta: 420,
      maxEspiritualesAlDia: 3,
      avisosApagados: ['habito'],
    });
  });

  it('de partida no hay ningún tipo de aviso apagado', () => {
    expect(AJUSTES_POR_DEFECTO.avisosApagados).toEqual([]);
  });

  it('tocar dos tipos seguidos deja los dos, y lo que esta versión no conoce sigue', async () => {
    const { cuenta, cambios } = await enElTelefono({
      leerAjustes: async () => ({ ...AJUSTES, muted_notification_categories: 'agenda,del_futuro' }),
    });
    await Promise.all([
      guardarAjustes(cuenta, 'usuario-1', { avisos: { habito: false } }),
      guardarAjustes(cuenta, 'usuario-1', { avisos: { oracion: false, agenda: true } }),
    ]);

    await expect(cambios('ajustes')).resolves.toEqual({
      muted_notification_categories: 'del_futuro,habito,oracion',
    });
  });
});

describe('dispositivos', () => {
  const filas: readonly FilaDispositivo[] = [
    {
      id: 'dispositivo-1',
      device_name: 'Móvil de Ana',
      platform: 'ios',
      status: 'active',
      last_seen_at: '2026-08-01T10:00:00.000Z',
      revoked_at: null,
    },
    {
      id: 'dispositivo-2',
      device_name: 'Tablet',
      platform: 'android',
      status: 'active',
      last_seen_at: null,
      revoked_at: null,
    },
  ];

  it('marca cuál es el dispositivo actual', async () => {
    const lista = await listarDispositivos(
      repositorioFalso({}, { listarDispositivos: async () => filas }),
      'usuario-1',
      'dispositivo-1',
    );

    expect(lista.map((dispositivo) => dispositivo.esEste)).toEqual([true, false]);
  });

  it('revocar el dispositivo actual se rechaza: eso es cerrar sesión', async () => {
    const espia: Espia = {};

    await expect(
      revocarDispositivo(repositorioFalso(espia), {
        usuarioId: 'usuario-1',
        dispositivoId: 'dispositivo-1',
        dispositivoActualId: 'dispositivo-1',
      }),
    ).rejects.toMatchObject({ claveMensaje: 'perfil.errores.noRevocarEsteDispositivo' });

    expect(espia.revocado).toBeUndefined();
  });

  it('revocar otro dispositivo sí llega al servidor', async () => {
    const espia: Espia = {};
    await revocarDispositivo(repositorioFalso(espia), {
      usuarioId: 'usuario-1',
      dispositivoId: 'dispositivo-2',
      dispositivoActualId: 'dispositivo-1',
    });

    expect(espia.revocado).toEqual({ usuarioId: 'usuario-1', dispositivoId: 'dispositivo-2' });
  });
});

describe('eliminar la cuenta', () => {
  it('siempre pasa por el periodo de gracia', async () => {
    const espia: Espia = {};
    const solicitud = await solicitarEliminacion(repositorioFalso(espia), 'usuario-1');

    expect(espia.eliminacionPedida).toMatchObject({ diasDeGracia: DIAS_DE_GRACIA });
    expect(diasHastaElBorrado(solicitud, new Date('2026-08-03T00:00:00.000Z'))).toBe(
      DIAS_DE_GRACIA,
    );
  });

  it('el plazo son los mismos 30 días que la papelera', () => {
    // Un plazo distinto para la cuenta y para su contenido solo confundiría a
    // quien intenta entender qué le va a pasar a lo suyo.
    expect(DIAS_DE_GRACIA).toBe(30);
  });

  it('y los mismos que impone el servidor', () => {
    // El plazo lo pone la base de datos, digan lo que digan aquí: si no
    // coincidieran, la pantalla estaría prometiendo otra cosa.
    const migracion = readFileSync(
      join(__dirname, '../../../../supabase/migrations/0021_eliminacion_de_cuentas.sql'),
      'utf8',
    );
    expect(migracion).toContain(`new.scheduled_for := now() + interval '${DIAS_DE_GRACIA} days'`);
  });

  it('el teléfono la recuerda, y la olvida al cancelarla', async () => {
    const solicitud = await solicitarEliminacion(repositorioFalso({}), 'usuario-1');
    await expect(leerEliminacionesPedidas()).resolves.toEqual({ 'usuario-1': solicitud.id });

    const repositorio: RepositorioPerfil = {
      ...repositorioFalso({}),
      cancelarEliminacion: async () => ({
        id: solicitud.id,
        requested_at: solicitud.solicitadaEn,
        scheduled_for: solicitud.programadaPara,
        status: 'cancelada',
      }),
    };
    await cancelarEliminacion(repositorio, { usuarioId: 'usuario-1', solicitudId: solicitud.id });
    await expect(leerEliminacionesPedidas()).resolves.toEqual({});
  });

  it('si el servidor no cancela nada, no se da por cancelada', async () => {
    const solicitud = await solicitarEliminacion(repositorioFalso({}), 'usuario-1');

    await expect(
      cancelarEliminacion(repositorioFalso({}), {
        usuarioId: 'usuario-1',
        solicitudId: solicitud.id,
      }),
    ).rejects.toMatchObject({ claveMensaje: 'perfil.eliminar.errorCancelar' });
    await expect(leerEliminacionesPedidas()).resolves.toEqual({ 'usuario-1': solicitud.id });
  });

  it('los días que faltan nunca son negativos', () => {
    const solicitud = {
      id: 's',
      solicitadaEn: '2026-01-01T00:00:00.000Z',
      programadaPara: '2026-01-31T00:00:00.000Z',
    };
    expect(diasHastaElBorrado(solicitud, new Date('2026-03-01T00:00:00.000Z'))).toBe(0);
  });
});
