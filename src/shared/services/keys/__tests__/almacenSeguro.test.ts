// El almacén seguro es el único sitio donde reposa la clave maestra en el
// dispositivo. Estas pruebas fijan sus garantías: dónde se guarda, con qué
// protección y qué ocurre cuando el sistema no coopera.
import * as AutenticacionLocal from 'expo-local-authentication';
import * as AlmacenSeguro from 'expo-secure-store';

import {
  borrarClaveMaestra,
  conQueSeIdentifica,
  consultarBiometria,
  guardarClaveMaestra,
  leerClaveMaestra,
  pedirDesbloqueoBiometrico,
} from '../almacenSeguro';

const USUARIO = 'usuario-de-prueba';

const CLAVE_FICTICIA = 'Y2xhdmUtZGUtcHJ1ZWJhLW5vLXJlYWw=';

beforeEach(() => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
});

describe('almacenamiento de la clave maestra', () => {
  it('guarda y recupera la clave', async () => {
    await guardarClaveMaestra({ usuarioId: USUARIO, claveMaestraBase64: CLAVE_FICTICIA });
    expect(await leerClaveMaestra(USUARIO)).toBe(CLAVE_FICTICIA);
  });

  it('la marca para que no salga de este dispositivo en una copia del sistema', async () => {
    await guardarClaveMaestra({ usuarioId: USUARIO, claveMaestraBase64: CLAVE_FICTICIA });

    expect(AlmacenSeguro.setItemAsync).toHaveBeenCalledWith(
      'qfaith.clave_maestra',
      CLAVE_FICTICIA,
      { keychainAccessible: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY' },
    );
  });

  it('devuelve null en un dispositivo que todavía no tiene clave', async () => {
    expect(await leerClaveMaestra(USUARIO)).toBeNull();
  });

  it('borrarla deja el dispositivo sin clave', async () => {
    await guardarClaveMaestra({ usuarioId: USUARIO, claveMaestraBase64: CLAVE_FICTICIA });
    await borrarClaveMaestra();

    expect(await leerClaveMaestra(USUARIO)).toBeNull();
  });

  it('si el almacén seguro falla, el error es reintentable y no expone la clave', async () => {
    jest
      .mocked(AlmacenSeguro.setItemAsync)
      .mockRejectedValueOnce(new Error('keychain no disponible'));

    await expect(
      guardarClaveMaestra({ usuarioId: USUARIO, claveMaestraBase64: CLAVE_FICTICIA }),
    ).rejects.toThrow(
      expect.objectContaining({ codigo: 'ALMACEN_SEGURO_NO_DISPONIBLE', puedeReintentarse: true }),
    );

    try {
      jest
        .mocked(AlmacenSeguro.setItemAsync)
        .mockRejectedValueOnce(new Error('keychain no disponible'));
      await guardarClaveMaestra({ usuarioId: USUARIO, claveMaestraBase64: CLAVE_FICTICIA });
    } catch (error) {
      const registro = JSON.stringify((error as { aRegistroSeguro(): unknown }).aRegistroSeguro());
      expect(registro).not.toContain(CLAVE_FICTICIA);
    }
  });
});

describe('biometría', () => {
  it('informa de si el dispositivo la tiene y está configurada', async () => {
    expect(await consultarBiometria()).toEqual({ disponible: true, configurada: true });
  });

  it('dice con qué se identifica: lo que el teléfono sabe leer y está dado de alta', async () => {
    expect(await conQueSeIdentifica()).toEqual({ rostro: true, huella: true });
  });

  it('sabe leer el rostro y la huella, pero no hay nada dado de alta: ninguna de las dos', async () => {
    // El botón diría «Abrir con Face ID» en un teléfono que va a pedir el PIN.
    jest.mocked(AutenticacionLocal.isEnrolledAsync).mockResolvedValueOnce(false);

    expect(await conQueSeIdentifica()).toEqual({ rostro: false, huella: false });
  });

  it('pide confirmación cuando está configurada', async () => {
    const abierto = await pedirDesbloqueoBiometrico('Desbloquea Agenda de Líder');

    expect(abierto).toBe(true);
    expect(AutenticacionLocal.authenticateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ promptMessage: 'Desbloquea Agenda de Líder' }),
    );
  });

  it('en un teléfono sin ningún bloqueo deja pasar: no hay nada que pedir', async () => {
    jest
      .mocked(AutenticacionLocal.getEnrolledLevelAsync)
      .mockResolvedValueOnce(AutenticacionLocal.SecurityLevel.NONE);

    expect(await pedirDesbloqueoBiometrico('motivo')).toBe(true);
    expect(AutenticacionLocal.authenticateAsync).not.toHaveBeenCalled();
  });

  it('en un teléfono que solo tiene PIN, lo pide', async () => {
    // Antes se abría sin pedir nada: miraba la biometría, y aquí no hay.
    jest.mocked(AutenticacionLocal.hasHardwareAsync).mockResolvedValue(false);
    jest.mocked(AutenticacionLocal.isEnrolledAsync).mockResolvedValue(false);
    jest
      .mocked(AutenticacionLocal.getEnrolledLevelAsync)
      .mockResolvedValueOnce(AutenticacionLocal.SecurityLevel.SECRET);
    jest
      .mocked(AutenticacionLocal.authenticateAsync)
      .mockResolvedValueOnce({ success: false, error: 'user_cancel' });

    expect(await pedirDesbloqueoBiometrico('motivo')).toBe(false);
  });

  it('si no se puede saber el nivel, no abre', async () => {
    jest
      .mocked(AutenticacionLocal.getEnrolledLevelAsync)
      .mockRejectedValueOnce(new Error('no disponible'));

    await expect(pedirDesbloqueoBiometrico('motivo')).rejects.toThrow();
  });

  it('devuelve falso si el usuario cancela o no se le reconoce', async () => {
    jest
      .mocked(AutenticacionLocal.authenticateAsync)
      .mockResolvedValueOnce({ success: false, error: 'user_cancel' });

    expect(await pedirDesbloqueoBiometrico('motivo')).toBe(false);
  });

  it('permite recurrir al PIN del sistema en lugar de forzar la biometría', async () => {
    await pedirDesbloqueoBiometrico('motivo');

    expect(AutenticacionLocal.authenticateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ disableDeviceFallback: false }),
    );
  });
});
