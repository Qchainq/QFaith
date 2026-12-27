// El orden en que se hacen las cosas al crear una cuenta es lo que decide si
// el usuario puede recuperarla luego. Estas pruebas fijan ese orden y los
// caminos de vuelta cuando algo falla a mitad.
import { esErrorApp } from '@shared/errores/erroresApp';
import type { SobreClavePersistido } from '@shared/services/keys/servicioClaves';
import {
  borrarCuentaLocal,
  guardarCuentaLocal,
  leerCuentaLocal,
} from '@shared/services/auth/cuentaLocal';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';

import {
  crearCuenta,
  entrarConCuenta,
  confirmarCuenta,
  reabrirSesion,
  reanudarSesion,
  restaurarCuenta,
  olvidarEsteDispositivo,
  salir,
} from '../accesoACuenta';

const mockAuth = {
  registrar: jest.fn(),
  iniciarSesion: jest.fn(),
  cerrarSesion: jest.fn(),
  sesionActual: jest.fn(),
  comprobarSesion: jest.fn(),
  tokenAcceso: jest.fn(),
};

const mockClaves = {
  bloquear: jest.fn(),
  bloquearTemporalmente: jest.fn(),
  incorporarSobres: jest.fn(),
  reabrir: jest.fn(),
  inicializarCuenta: jest.fn(),
  desbloquear: jest.fn(),
  restaurarConFrase: jest.fn(),
  olvidarDispositivo: jest.fn(),
  crearClavesQueFaltan: jest.fn<readonly SobreClavePersistido[], []>(() => []),
};

const mockRepositorioClaves = {
  subirMaterialCuenta: jest.fn(),
  descargarMaterialCuenta: jest.fn(),
  subirSobresDeClave: jest.fn(),
};

const mockDispositivos = {
  asegurarDispositivo: jest.fn(),
  identificadorDeInstalacion: jest.fn(),
};

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  registrar: (...args: never[]) => mockAuth.registrar(...args),
  iniciarSesion: (...args: never[]) => mockAuth.iniciarSesion(...args),
  cerrarSesion: (...args: never[]) => mockAuth.cerrarSesion(...args),
  sesionActual: (...args: never[]) => mockAuth.sesionActual(...args),
  comprobarSesion: () => mockAuth.comprobarSesion(),
  tokenAcceso: (...args: never[]) => mockAuth.tokenAcceso(...args),
}));

jest.mock('@shared/services/keys/servicioClaves', () => ({
  bloquear: (...args: never[]) => mockClaves.bloquear(...args),
  bloquearTemporalmente: () => mockClaves.bloquearTemporalmente(),
  incorporarSobres: (...args: never[]) => mockClaves.incorporarSobres(...args),
  reabrir: (...args: never[]) => mockClaves.reabrir(...args),
  inicializarCuenta: (...args: never[]) => mockClaves.inicializarCuenta(...args),
  desbloquear: (...args: never[]) => mockClaves.desbloquear(...args),
  restaurarConFrase: (...args: never[]) => mockClaves.restaurarConFrase(...args),
  olvidarDispositivo: (...args: never[]) => mockClaves.olvidarDispositivo(...args),
  crearClavesQueFaltan: () => mockClaves.crearClavesQueFaltan(),
}));

jest.mock('@shared/services/supabase/repositorioClaves', () => ({
  subirMaterialCuenta: (...args: never[]) => mockRepositorioClaves.subirMaterialCuenta(...args),
  descargarMaterialCuenta: (...args: never[]) =>
    mockRepositorioClaves.descargarMaterialCuenta(...args),
  subirSobresDeClave: (...args: never[]) => mockRepositorioClaves.subirSobresDeClave(...args),
}));

jest.mock('@shared/services/supabase/repositorioDispositivos', () => ({
  asegurarDispositivo: (...args: never[]) => mockDispositivos.asegurarDispositivo(...args),
  identificadorDeInstalacion: (...args: never[]) =>
    mockDispositivos.identificadorDeInstalacion(...args),
}));

const USUARIO = { id: 'usuario-1', correo: 'persona@ejemplo.test' };
const CREDENCIALES = { correo: 'persona@ejemplo.test', contrasena: 'contrasena-larga' };
const DEPENDENCIAS = { plataforma: 'ios' as const, rest: {} as never };

const sobre = (keyId: string, dominio: SobreClavePersistido['dominio']): SobreClavePersistido => ({
  keyId,
  dominio,
  envoltorioBase64: 'ZW52b2x0b3Jpbw==',
  nonceBase64: 'bm9uY2U=',
  keyType: 'contenido',
  encryptionMethod: 'xchacha20poly1305',
  keyVersion: 1,
});

const MATERIAL = {
  fraseRecuperacion: Array.from({ length: 24 }, (_, i) => `palabra${i}`).join(' '),
  sobreRecuperacion: { envoltorioBase64: 'sobre', nonceBase64: 'nonce' },
  sobresClaves: [sobre('k1', 'diario')],
};

beforeEach(async () => {
  await borrarCuentaLocal();
  // Sin bloqueo salvo en las pruebas que hablan de él.
  await guardarAjustesBloqueo(USUARIO.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
  mockAuth.tokenAcceso.mockResolvedValue('token');
  mockDispositivos.asegurarDispositivo.mockResolvedValue('uuid-del-dispositivo');
  mockDispositivos.identificadorDeInstalacion.mockResolvedValue('instalacion-1');
});

describe('crear cuenta', () => {
  it('sube el material y devuelve la frase para mostrarla una única vez', async () => {
    mockAuth.registrar.mockResolvedValue({ usuario: USUARIO, conSesion: true });
    mockClaves.inicializarCuenta.mockResolvedValue(MATERIAL);
    mockRepositorioClaves.subirMaterialCuenta.mockResolvedValue(undefined);

    const paso = await crearCuenta(DEPENDENCIAS, CREDENCIALES);

    expect(paso).toEqual({
      tipo: 'mostrarFrase',
      usuario: USUARIO,
      frase: MATERIAL.fraseRecuperacion,
      dispositivoId: 'uuid-del-dispositivo',
    });
    expect(mockRepositorioClaves.subirMaterialCuenta).toHaveBeenCalledWith(
      // Nunca pisa una recuperación que ya esté: sería la de otro teléfono.
      expect.objectContaining({ usuarioId: USUARIO.id, sustituyeRecuperacion: false }),
    );
  });

  it('no genera claves si el proyecto exige confirmar el correo', async () => {
    // Sin sesión no hay token, y sin token no se pueden subir los sobres.
    // Generar la clave maestra aquí dejaría al usuario con una cuenta que no
    // podría recuperar en ningún otro dispositivo.
    mockAuth.registrar.mockResolvedValue({ usuario: USUARIO, conSesion: false });

    const paso = await crearCuenta(DEPENDENCIAS, CREDENCIALES);

    expect(paso).toEqual({ tipo: 'confirmarCorreo' });
    expect(mockClaves.inicializarCuenta).not.toHaveBeenCalled();
  });

  it('deshace las claves locales si el material no llega al servidor', async () => {
    mockAuth.registrar.mockResolvedValue({ usuario: USUARIO, conSesion: true });
    mockClaves.inicializarCuenta.mockResolvedValue(MATERIAL);
    mockRepositorioClaves.subirMaterialCuenta.mockRejectedValue(new Error('sin red'));

    await expect(crearCuenta(DEPENDENCIAS, CREDENCIALES)).rejects.toThrow('sin red');

    // Una clave maestra en el dispositivo sin su sobre en el servidor es una
    // cuenta irrecuperable en cuanto se pierda el teléfono.
    expect(mockClaves.olvidarDispositivo).toHaveBeenCalled();
  });

  it('la identidad se crea antes que las claves', async () => {
    const orden: string[] = [];
    mockAuth.registrar.mockImplementation(async () => {
      orden.push('registrar');
      return { usuario: USUARIO, conSesion: true };
    });
    mockClaves.inicializarCuenta.mockImplementation(async () => {
      orden.push('claves');
      return MATERIAL;
    });
    mockRepositorioClaves.subirMaterialCuenta.mockImplementation(async () => {
      orden.push('subir');
    });

    await crearCuenta(DEPENDENCIAS, CREDENCIALES);

    expect(orden).toEqual(['registrar', 'claves', 'subir']);
  });
});

describe('entrar con una cuenta existente', () => {
  it('abre la sesión cuando este dispositivo ya tiene la clave', async () => {
    mockAuth.iniciarSesion.mockResolvedValue({ usuario: USUARIO, conSesion: true });
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue({
      sobresClaves: MATERIAL.sobresClaves,
      sobreRecuperacion: MATERIAL.sobreRecuperacion,
    });
    mockClaves.desbloquear.mockResolvedValue(true);

    await expect(entrarConCuenta(DEPENDENCIAS, CREDENCIALES)).resolves.toEqual({
      tipo: 'listo',
      usuario: USUARIO,
      dispositivoId: 'uuid-del-dispositivo',
    });
  });

  it('pide la frase en una instalación nueva', async () => {
    // La contraseña abre la cuenta, pero no descifra nada: la clave maestra
    // no se deriva de ella y solo puede llegar aquí por la frase.
    mockAuth.iniciarSesion.mockResolvedValue({ usuario: USUARIO, conSesion: true });
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue({
      sobresClaves: MATERIAL.sobresClaves,
      sobreRecuperacion: MATERIAL.sobreRecuperacion,
    });
    mockClaves.desbloquear.mockResolvedValue(false);

    await expect(entrarConCuenta(DEPENDENCIAS, CREDENCIALES)).resolves.toEqual({
      tipo: 'restaurarConFrase',
      usuario: USUARIO,
    });
  });

  it('da de alta el dispositivo para que los cambios queden atribuidos', async () => {
    mockAuth.iniciarSesion.mockResolvedValue({ usuario: USUARIO, conSesion: true });
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue({
      sobresClaves: [],
      sobreRecuperacion: null,
    });
    mockClaves.desbloquear.mockResolvedValue(true);

    await entrarConCuenta(DEPENDENCIAS, CREDENCIALES);

    expect(mockDispositivos.asegurarDispositivo).toHaveBeenCalledWith(
      expect.objectContaining({ usuarioId: USUARIO.id, plataforma: 'ios' }),
    );
  });
});

describe('restaurar', () => {
  it('restaura con la frase y deja la sesión lista', async () => {
    mockAuth.sesionActual.mockResolvedValue(USUARIO);
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue({
      sobresClaves: MATERIAL.sobresClaves,
      sobreRecuperacion: MATERIAL.sobreRecuperacion,
    });

    await expect(restaurarCuenta(DEPENDENCIAS, 'las veinticuatro palabras')).resolves.toEqual({
      tipo: 'listo',
      usuario: USUARIO,
      dispositivoId: 'uuid-del-dispositivo',
    });
    expect(mockClaves.restaurarConFrase).toHaveBeenCalledWith(
      expect.objectContaining({ frase: 'las veinticuatro palabras' }),
    );
  });

  it('no intenta restaurar sin sesión', async () => {
    mockAuth.sesionActual.mockResolvedValue(null);

    await expect(restaurarCuenta(DEPENDENCIAS, 'frase')).resolves.toEqual({ tipo: 'sinSesion' });
    expect(mockClaves.restaurarConFrase).not.toHaveBeenCalled();
  });

  it('falla claro si la cuenta no tiene configuración de recuperación', async () => {
    mockAuth.sesionActual.mockResolvedValue(USUARIO);
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue({
      sobresClaves: [],
      sobreRecuperacion: null,
    });

    await restaurarCuenta(DEPENDENCIAS, 'frase').catch((error: unknown) => {
      expect(esErrorApp(error)).toBe(true);
      if (!esErrorApp(error)) return;
      expect(error.codigo).toBe('SIN_CONFIGURACION_RECUPERACION');
    });
    expect.hasAssertions();
    expect(mockClaves.restaurarConFrase).not.toHaveBeenCalled();
  });
});

describe('reanudar al abrir la aplicación', () => {
  it('sin sesión guardada no pide nada al servidor', async () => {
    mockAuth.sesionActual.mockResolvedValue(null);

    await expect(reanudarSesion(DEPENDENCIAS)).resolves.toEqual({ tipo: 'sinSesion' });
    expect(mockRepositorioClaves.descargarMaterialCuenta).not.toHaveBeenCalled();
  });

  it('con sesión y clave en el dispositivo, entra directo', async () => {
    mockAuth.sesionActual.mockResolvedValue(USUARIO);
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue({
      sobresClaves: MATERIAL.sobresClaves,
      sobreRecuperacion: MATERIAL.sobreRecuperacion,
    });
    mockClaves.desbloquear.mockResolvedValue(true);

    await expect(reanudarSesion(DEPENDENCIAS)).resolves.toEqual({
      tipo: 'listo',
      usuario: USUARIO,
      dispositivoId: 'uuid-del-dispositivo',
    });
  });

  it('con sesión pero sin clave, manda a restaurar', async () => {
    mockAuth.sesionActual.mockResolvedValue(USUARIO);
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue({
      sobresClaves: [],
      sobreRecuperacion: MATERIAL.sobreRecuperacion,
    });
    mockClaves.desbloquear.mockResolvedValue(false);

    await expect(reanudarSesion(DEPENDENCIAS)).resolves.toMatchObject({
      tipo: 'restaurarConFrase',
    });
  });
});

describe('abrir con el bloqueo puesto', () => {
  beforeEach(async () => {
    mockAuth.sesionActual.mockResolvedValue(USUARIO);
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue({
      sobresClaves: MATERIAL.sobresClaves,
      sobreRecuperacion: MATERIAL.sobreRecuperacion,
    });
    mockClaves.desbloquear.mockResolvedValue(true);
    await guardarAjustesBloqueo(USUARIO.id, { pedirAlAbrir: true, segundosDeEspera: 0 });
  });

  it('se detiene antes de abrir las claves', async () => {
    await expect(reanudarSesion(DEPENDENCIAS)).resolves.toEqual({
      tipo: 'bloqueada',
      usuario: USUARIO,
    });
    expect(mockClaves.desbloquear).not.toHaveBeenCalled();
  });

  it('quien ya se identificó sigue adelante', async () => {
    await expect(reanudarSesion(DEPENDENCIAS, { identificado: true })).resolves.toMatchObject({
      tipo: 'listo',
    });
  });

  it('tras un bloqueo por inactividad se reabre sin preguntar al servidor', async () => {
    // Quien está sin cobertura tiene que poder volver a su diario.
    mockClaves.reabrir.mockResolvedValue(true);

    await expect(reabrirSesion(DEPENDENCIAS, USUARIO.id)).resolves.toEqual({ tipo: 'reabierta' });
    expect(mockRepositorioClaves.descargarMaterialCuenta).not.toHaveBeenCalled();
  });

  it('si no hay nada que reabrir, sigue el camino del arranque', async () => {
    mockClaves.reabrir.mockResolvedValue(false);

    await expect(reabrirSesion(DEPENDENCIAS, USUARIO.id)).resolves.toMatchObject({
      tipo: 'listo',
      dispositivoId: 'uuid-del-dispositivo',
    });
  });
});

describe('abrir sin esperar a la red', () => {
  const COPIA = {
    usuario: USUARIO,
    dispositivoId: 'dispositivo-guardado',
    sobres: [sobre('k1', 'diario')],
  };

  beforeEach(async () => {
    await guardarCuentaLocal(COPIA);
    mockClaves.desbloquear.mockResolvedValue(true);
    mockClaves.crearClavesQueFaltan.mockReturnValue([]);
    mockAuth.sesionActual.mockResolvedValue(USUARIO);
    mockAuth.comprobarSesion.mockResolvedValue({ tipo: 'vigente', usuario: USUARIO });
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue({
      sobresClaves: MATERIAL.sobresClaves,
      sobreRecuperacion: MATERIAL.sobreRecuperacion,
    });
    mockRepositorioClaves.subirSobresDeClave.mockResolvedValue(undefined);
  });

  it('abre con lo que hay en el teléfono sin preguntar al servidor', async () => {
    await expect(reanudarSesion(DEPENDENCIAS)).resolves.toEqual({
      tipo: 'listo',
      usuario: USUARIO,
      dispositivoId: 'dispositivo-guardado',
      porConfirmar: true,
    });
    expect(mockClaves.desbloquear).toHaveBeenCalledWith(USUARIO.id, COPIA.sobres);
    expect(mockAuth.sesionActual).not.toHaveBeenCalled();
    expect(mockRepositorioClaves.descargarMaterialCuenta).not.toHaveBeenCalled();
    // Sin haber visto lo que hay en el servidor no se crean claves: otro
    // dispositivo puede tener ya la suya para el mismo módulo.
    expect(mockClaves.crearClavesQueFaltan).not.toHaveBeenCalled();
  });

  it('con el bloqueo puesto, pide identificarse también sin red', async () => {
    await guardarAjustesBloqueo(USUARIO.id, { pedirAlAbrir: true, segundosDeEspera: 0 });

    await expect(reanudarSesion(DEPENDENCIAS)).resolves.toEqual({
      tipo: 'bloqueada',
      usuario: USUARIO,
    });
    expect(mockClaves.desbloquear).not.toHaveBeenCalled();
  });

  it('si la copia no abre, sigue por el servidor', async () => {
    mockClaves.desbloquear.mockResolvedValue(false);

    await expect(reanudarSesion(DEPENDENCIAS)).resolves.toMatchObject({
      tipo: 'restaurarConFrase',
    });
  });

  it('si la copia era de otra persona, abre la cuenta de quien ha entrado', async () => {
    const otra = { id: 'otra', correo: 'otra@ejemplo.test' };
    mockAuth.sesionActual.mockResolvedValue(otra);
    mockClaves.desbloquear.mockImplementation(async (id: string) => id === otra.id);

    await expect(reanudarSesion(DEPENDENCIAS, { identificado: true })).resolves.toMatchObject({
      tipo: 'listo',
      usuario: otra,
    });
    expect((await leerCuentaLocal())?.usuario).toEqual(otra);
  });

  it('si la copia no abre y la sesión ya no vale, manda a entrar', async () => {
    mockClaves.desbloquear.mockResolvedValue(false);
    mockAuth.sesionActual.mockResolvedValue(null);

    await expect(reanudarSesion(DEPENDENCIAS)).resolves.toEqual({ tipo: 'sinSesion' });
  });

  it.each([
    ['entrar', () => entrarConCuenta(DEPENDENCIAS, CREDENCIALES)],
    ['restaurar', () => restaurarCuenta(DEPENDENCIAS, MATERIAL.fraseRecuperacion)],
    ['reanudar', () => reanudarSesion(DEPENDENCIAS)],
  ])('%s deja la cuenta lista para la próxima vez', async (_caso, accion) => {
    await borrarCuentaLocal();
    mockAuth.iniciarSesion.mockResolvedValue({ usuario: USUARIO, conSesion: true });
    mockClaves.crearClavesQueFaltan.mockReturnValue([sobre('k2', 'planes')]);

    await accion();

    expect(await leerCuentaLocal()).toEqual({
      usuario: USUARIO,
      dispositivoId: 'uuid-del-dispositivo',
      sobres: [sobre('k1', 'diario'), sobre('k2', 'planes')],
    });
  });

  it('una cuenta recién creada también', async () => {
    await borrarCuentaLocal();
    mockAuth.registrar.mockResolvedValue({ usuario: USUARIO, conSesion: true });
    mockClaves.inicializarCuenta.mockResolvedValue(MATERIAL);
    mockRepositorioClaves.subirMaterialCuenta.mockResolvedValue(undefined);

    await crearCuenta(DEPENDENCIAS, CREDENCIALES);

    expect((await leerCuentaLocal())?.sobres).toEqual(MATERIAL.sobresClaves);
  });

  it('no recuerda una cuenta que este teléfono no puede abrir', async () => {
    await borrarCuentaLocal();
    mockClaves.desbloquear.mockResolvedValue(false);

    await reanudarSesion(DEPENDENCIAS);

    expect(await leerCuentaLocal()).toBeNull();
  });

  it.each([
    ['salir', () => salir()],
    ['olvidar el dispositivo', () => olvidarEsteDispositivo()],
  ])('%s borra la copia aunque el servidor falle', async (_caso, accion) => {
    mockAuth.cerrarSesion.mockRejectedValueOnce(new Error('sin red'));

    await expect(accion()).rejects.toThrow();

    expect(await leerCuentaLocal()).toBeNull();
  });

  describe('confirmar con el servidor', () => {
    it('sin respuesta no echa a nadie ni toca la copia', async () => {
      mockAuth.comprobarSesion.mockResolvedValue({ tipo: 'sinRespuesta' });

      await expect(confirmarCuenta(DEPENDENCIAS, USUARIO)).resolves.toBe('sinRespuesta');
      expect(await leerCuentaLocal()).toEqual(COPIA);
    });

    it('distingue una sesión que el servidor ha cerrado', async () => {
      mockAuth.comprobarSesion.mockResolvedValue({ tipo: 'cerrada' });

      await expect(confirmarCuenta(DEPENDENCIAS, USUARIO)).resolves.toBe('cerrada');
    });

    it('un fallo a medias no cuenta como cerrada', async () => {
      mockRepositorioClaves.descargarMaterialCuenta.mockRejectedValue(new Error('corte'));

      await expect(confirmarCuenta(DEPENDENCIAS, USUARIO)).resolves.toBe('sinRespuesta');
      expect(await leerCuentaLocal()).toEqual(COPIA);
    });

    it('no tira una clave porque el servidor no la mencione', async () => {
      // Puede ser la única copia que queda de lo que se escribió con ella.
      const soloAqui = sobre('k9', 'planes');
      await guardarCuentaLocal({ ...COPIA, sobres: [...COPIA.sobres, soloAqui] });

      await expect(confirmarCuenta(DEPENDENCIAS, USUARIO)).resolves.toBe('alDia');

      expect((await leerCuentaLocal())?.sobres).toEqual([soloAqui, ...MATERIAL.sobresClaves]);
    });

    it('guarda también la clave que acaba de estrenar', async () => {
      const nueva = sobre('k2', 'planes');
      mockClaves.crearClavesQueFaltan.mockReturnValue([nueva]);

      await confirmarCuenta(DEPENDENCIAS, USUARIO);

      expect((await leerCuentaLocal())?.sobres).toEqual([...MATERIAL.sobresClaves, nueva]);
    });

    it('la sesión de otra persona no confirma esta cuenta', async () => {
      mockAuth.comprobarSesion.mockResolvedValue({
        tipo: 'vigente',
        usuario: { id: 'otra', correo: 'otra@ejemplo.test' },
      });

      await expect(confirmarCuenta(DEPENDENCIAS, USUARIO)).resolves.toBe('cerrada');
      expect(mockRepositorioClaves.descargarMaterialCuenta).not.toHaveBeenCalled();
    });

    it('usa las claves del servidor antes de crear las que falten', async () => {
      const orden: string[] = [];
      mockClaves.incorporarSobres.mockImplementation(() => orden.push('incorporar'));
      mockClaves.crearClavesQueFaltan.mockImplementation(() => {
        orden.push('crear');
        return [];
      });

      await confirmarCuenta(DEPENDENCIAS, USUARIO);

      expect(orden).toEqual(['incorporar', 'crear']);
    });

    it('si cerró sesión mientras tanto, no vuelve a guardar la cuenta', async () => {
      mockDispositivos.asegurarDispositivo.mockImplementationOnce(async () => {
        await salir();
        return 'uuid-del-dispositivo';
      });

      await confirmarCuenta(DEPENDENCIAS, USUARIO);

      expect(await leerCuentaLocal()).toBeNull();
    });
  });
});

describe('salida', () => {
  it('cerrar sesión descarta las claves de memoria pero no las del dispositivo', async () => {
    await salir();

    expect(mockAuth.cerrarSesion).toHaveBeenCalled();
    // Dejar el material vivo en memoria significaría que el contenido privado
    // sigue descifrable en un dispositivo del que su dueño acaba de salir.
    expect(mockClaves.bloquear).toHaveBeenCalled();
    // Pero volver a entrar no debería obligar a escribir las 24 palabras.
    expect(mockClaves.olvidarDispositivo).not.toHaveBeenCalled();
  });

  it('olvidar el dispositivo sí borra la clave antes de cerrar sesión', async () => {
    await olvidarEsteDispositivo();

    expect(mockClaves.olvidarDispositivo).toHaveBeenCalled();
    expect(mockAuth.cerrarSesion).toHaveBeenCalled();
  });

  it('retira los avisos programados', async () => {
    // No es limpieza, es privacidad: «tu momento de oración» a las diez
    // seguiría apareciendo en la pantalla bloqueada de un teléfono donde esa
    // persona ya no tiene sesión. Es el caso del teléfono compartido, que es
    // exactamente para el que existe cerrar sesión.
    const olvidarTodo = jest.fn(async () => undefined);

    await salir({ notificaciones: { olvidarTodo } });

    expect(olvidarTodo).toHaveBeenCalled();
  });

  it('olvidar el dispositivo también los retira', async () => {
    const olvidarTodo = jest.fn(async () => undefined);

    await olvidarEsteDispositivo({ notificaciones: { olvidarTodo } });

    expect(olvidarTodo).toHaveBeenCalled();
  });

  it('si no se pueden retirar, se sale igual', async () => {
    // Quedarse dentro por no haber podido cancelar un recordatorio sería el
    // peor de los dos males.
    const olvidarTodo = jest.fn(async () => {
      throw new Error('el sistema de notificaciones no responde');
    });

    await expect(salir({ notificaciones: { olvidarTodo } })).resolves.toBeUndefined();
    expect(mockAuth.cerrarSesion).toHaveBeenCalled();
    expect(mockClaves.bloquear).toHaveBeenCalled();
  });

  it('sin servicio de notificaciones se sale sin romperse', async () => {
    await expect(salir()).resolves.toBeUndefined();
    expect(mockAuth.cerrarSesion).toHaveBeenCalled();
  });
});

describe('dominios de cifrado añadidos después', () => {
  // QFaith añade módulos, y cada uno trae su dominio. Una cuenta creada antes
  // no tiene sobre para el dominio nuevo y ese módulo no podría escribir nada.
  // La clave se crea en el dispositivo —envolverla exige la clave de
  // envoltorio, que no sale de aquí— y su sobre hay que subirlo para que los
  // demás dispositivos también lo tengan.
  const SOBRE_NUEVO: SobreClavePersistido = {
    keyId: 'clave-de-planes',
    dominio: 'planes',
    envoltorioBase64: 'envuelto',
    nonceBase64: 'nonce',
    keyType: 'contenido',
    encryptionMethod: 'xchacha20poly1305',
    keyVersion: 1,
  };

  beforeEach(() => {
    mockAuth.sesionActual.mockResolvedValue(USUARIO);
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue({
      sobresClaves: MATERIAL.sobresClaves,
      sobreRecuperacion: MATERIAL.sobreRecuperacion,
    });
    mockClaves.desbloquear.mockResolvedValue(true);
  });

  it('al reanudar, el sobre nuevo se sube', async () => {
    mockClaves.crearClavesQueFaltan.mockReturnValue([SOBRE_NUEVO]);

    await reanudarSesion(DEPENDENCIAS);

    expect(mockRepositorioClaves.subirSobresDeClave).toHaveBeenCalledWith(
      expect.objectContaining({ usuarioId: USUARIO.id, sobresClaves: [SOBRE_NUEVO] }),
    );
  });

  it('al entrar con contraseña también', async () => {
    mockAuth.iniciarSesion.mockResolvedValue({ usuario: USUARIO, conSesion: true });
    mockClaves.crearClavesQueFaltan.mockReturnValue([SOBRE_NUEVO]);

    await entrarConCuenta(DEPENDENCIAS, CREDENCIALES);

    expect(mockRepositorioClaves.subirSobresDeClave).toHaveBeenCalled();
  });

  it('si no falta ninguna clave no se llama al servidor', async () => {
    // Se ejecuta en cada arranque: una petición por arranque sin nada que
    // mandar sería gasto puro.
    mockClaves.crearClavesQueFaltan.mockReturnValue([]);

    await reanudarSesion(DEPENDENCIAS);

    expect(mockRepositorioClaves.subirSobresDeClave).not.toHaveBeenCalled();
  });

  it('la clave nueva se usa después de subirla, nunca antes', async () => {
    const orden: string[] = [];
    mockClaves.crearClavesQueFaltan.mockReturnValue([SOBRE_NUEVO]);
    mockRepositorioClaves.subirSobresDeClave.mockImplementation(async () => {
      orden.push('subir');
    });
    mockClaves.incorporarSobres.mockImplementation(() => orden.push('usar'));

    await reanudarSesion(DEPENDENCIAS);

    expect(orden).toEqual(['subir', 'usar']);
  });

  it('si la subida falla, la persona entra igual y esa clave no se usa', async () => {
    // Usarla sería escribir con una clave que desaparece al cerrar la
    // aplicación. Ese módulo espera a la conexión; los demás funcionan.
    mockClaves.crearClavesQueFaltan.mockReturnValue([SOBRE_NUEVO]);
    mockRepositorioClaves.subirSobresDeClave.mockRejectedValue(new Error('sin red'));

    await expect(reanudarSesion(DEPENDENCIAS)).resolves.toMatchObject({ tipo: 'listo' });
    expect(mockClaves.incorporarSobres).not.toHaveBeenCalled();
    expect((await leerCuentaLocal())?.sobres).toEqual(MATERIAL.sobresClaves);
  });

  it('sin poder desbloquear no se intenta completar nada', async () => {
    // Sin clave maestra en el dispositivo no hay con qué envolver: llamar aquí
    // fallaría, y además el camino correcto es restaurar con la frase.
    mockClaves.desbloquear.mockResolvedValue(false);

    await reanudarSesion(DEPENDENCIAS);

    expect(mockClaves.crearClavesQueFaltan).not.toHaveBeenCalled();
  });
});

describe('una cuenta que existe pero nunca tuvo claves', () => {
  // Quien confirmó el correo desde el navegador, o cuya alta se cortó. Antes
  // entraba y se quedaba en una pantalla que le pedía 24 palabras que nunca
  // habían existido.
  const SIN_CLAVES = { sobresClaves: [], sobreRecuperacion: null, porEstrenar: true };
  const FRASE = {
    tipo: 'mostrarFrase',
    usuario: USUARIO,
    frase: MATERIAL.fraseRecuperacion,
    dispositivoId: 'uuid-del-dispositivo',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.iniciarSesion.mockResolvedValue({ usuario: USUARIO, conSesion: true });
    mockAuth.sesionActual.mockResolvedValue(USUARIO);
    mockClaves.inicializarCuenta.mockResolvedValue(MATERIAL);
    mockRepositorioClaves.subirMaterialCuenta.mockResolvedValue(undefined);
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue(SIN_CLAVES);
  });

  it('las estrena al entrar y enseña su frase', async () => {
    await expect(entrarConCuenta(DEPENDENCIAS, CREDENCIALES)).resolves.toEqual(FRASE);

    expect(mockClaves.desbloquear).not.toHaveBeenCalled();
    expect(await leerCuentaLocal()).toMatchObject({ usuario: USUARIO });
  });

  it('también si la aplicación se cerró a mitad del alta', async () => {
    await expect(reanudarSesion(DEPENDENCIAS)).resolves.toEqual(FRASE);
  });

  it.each([
    ['nada', null, false],
    ['una recuperación sin claves, de un alta a medias', MATERIAL.sobreRecuperacion, true],
  ])('si había %s, sustituye solo lo que toca', async (_caso, sobreRecuperacion, sustituye) => {
    mockRepositorioClaves.descargarMaterialCuenta.mockResolvedValue({
      ...SIN_CLAVES,
      sobreRecuperacion,
    });

    await entrarConCuenta(DEPENDENCIAS, CREDENCIALES);
    await reanudarSesion(DEPENDENCIAS);

    const llamadas = mockRepositorioClaves.subirMaterialCuenta.mock.calls;
    expect(llamadas.map(([datos]) => datos.sustituyeRecuperacion)).toEqual([sustituye, sustituye]);
  });

  it('si no se puede dar de alta el teléfono, todavía no crea claves', async () => {
    // Después sería tarde: la cuenta tendría claves y nadie habría visto la
    // frase. La próxima vez se entraría sin decir nada.
    mockDispositivos.asegurarDispositivo.mockRejectedValue(new Error('sin red'));

    await expect(entrarConCuenta(DEPENDENCIAS, CREDENCIALES)).rejects.toThrow('sin red');
    expect(mockClaves.inicializarCuenta).not.toHaveBeenCalled();
  });

  it('si las claves llegaron y solo se perdió la respuesta, enseña la frase', async () => {
    mockRepositorioClaves.subirMaterialCuenta.mockRejectedValue(new Error('sin red'));
    mockRepositorioClaves.descargarMaterialCuenta
      .mockResolvedValueOnce(SIN_CLAVES)
      .mockResolvedValueOnce({ ...SIN_CLAVES, sobresClaves: MATERIAL.sobresClaves });

    await expect(entrarConCuenta(DEPENDENCIAS, CREDENCIALES)).resolves.toEqual(FRASE);
    expect(mockClaves.olvidarDispositivo).not.toHaveBeenCalled();
  });

  it.each([
    ['no llegaron', () => Promise.resolve(SIN_CLAVES)],
    [
      'llegaron otras antes, desde otro teléfono',
      () => Promise.resolve({ ...SIN_CLAVES, sobresClaves: [sobre('de-otro', 'diario')] }),
    ],
    ['no se puede saber', () => Promise.reject(new Error('sin red'))],
  ])('si %s, olvida las de aquí y lo dice', async (_caso, comprobar) => {
    mockRepositorioClaves.subirMaterialCuenta.mockRejectedValue(new Error('no subió'));
    mockRepositorioClaves.descargarMaterialCuenta
      .mockResolvedValueOnce(SIN_CLAVES)
      .mockImplementationOnce(comprobar);

    await expect(entrarConCuenta(DEPENDENCIAS, CREDENCIALES)).rejects.toThrow('no subió');
    expect(mockClaves.olvidarDispositivo).toHaveBeenCalledTimes(1);
  });
});
