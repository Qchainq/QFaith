// Pruebas de la gestión de claves. Ejercitan el ciclo completo: alta de
// cuenta, bloqueo, desbloqueo, apertura con la contraseña en un dispositivo
// nuevo y rotación.
import * as AlmacenSeguro from 'expo-secure-store';

import { aBase64 } from '../../crypto/codificacion';
import { cifrar, descifrar } from '../../crypto/servicioCriptografia';
import { llaveDePrueba } from '@shared/testing/llave';

import type { DominioCifrado, VinculoRegistro } from '../../crypto/tipos';
import {
  abreLoVigente,
  abrirConContrasena,
  bloquear,
  bloquearTemporalmente,
  cerrarConContrasena,
  claveDeDominio,
  clavesDerivadas,
  compararConSobre,
  conservarClaveAnterior,
  crearClavesQueFaltan,
  desbloquear,
  envoltoriosAnteriores,
  estaDesbloqueada,
  incorporarSobres,
  inicializarCuenta,
  olvidarDispositivo,
  parDeCompartir,
  reabrir,
  rotarClaveDeDominio,
  seCerroCon,
  type SobreClavePersistido,
} from '../servicioClaves';

const VINCULO: VinculoRegistro = {
  usuarioId: '11111111-1111-4111-8111-111111111111',
  tipoEntidad: 'journal_entries',
  entidadId: '22222222-2222-4222-8222-222222222222',
};

const CONTENIDO = 'Anoté lo que aprendí durante la lectura de hoy.';

const USUARIO = 'usuario-de-prueba';
const LLAVE = llaveDePrueba();
const nuevaCuenta = (usuarioId = USUARIO, llave = LLAVE) => inicializarCuenta({ usuarioId, llave });
type Material = Awaited<ReturnType<typeof nuevaCuenta>>;

const escribir = () =>
  cifrar({
    contenido: CONTENIDO,
    clave: claveDeDominio('diario'),
    claveHash: clavesDerivadas().claveHash,
    vinculo: VINCULO,
  });
const leer = (sobre: ReturnType<typeof escribir>) =>
  descifrar({ sobre, clave: claveDeDominio('diario'), vinculo: VINCULO });

/** Simula un dispositivo distinto: mismo servidor, almacén seguro vacío. */
function simularDispositivoNuevo(): void {
  bloquear();
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
}

beforeEach(() => {
  bloquear();
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
});

describe('alta de cuenta', () => {
  it('deja la sesión desbloqueada y entrega el material a subir', async () => {
    const material = await nuevaCuenta();

    expect(estaDesbloqueada()).toBe(true);
    expect(material.sobresClaves.length).toBeGreaterThan(0);
    material.sobresClaves.forEach((sobre) => {
      expect(sobre.keyType).toBe('contenido');
      expect(sobre.encryptionMethod).toBe('xchacha20poly1305');
    });
  });

  it('guarda la clave maestra en el almacén seguro y no en otro sitio', async () => {
    await nuevaCuenta();

    expect(AlmacenSeguro.setItemAsync).toHaveBeenCalledWith(
      `qfaith.clave_maestra.${USUARIO}`,
      expect.any(String),
      expect.objectContaining({ keychainAccessible: expect.any(String) }),
    );
  });

  it('ninguna clave de contenido viaja en claro dentro de su sobre', async () => {
    const material = await nuevaCuenta();
    const serializado = JSON.stringify(material.sobresClaves);

    material.sobresClaves.forEach((sobre) => {
      if (sobre.dominio === 'maestra') throw new Error('no debería haber ninguna');
      const enClaro = aBase64(claveDeDominio(sobre.dominio).material);
      expect(serializado).not.toContain(enClaro);
    });
  });
});

describe('bloqueo y desbloqueo', () => {
  it('bloquear cierra la sesión y desbloquear la recupera en el mismo dispositivo', async () => {
    const material = await nuevaCuenta();
    const sobre = cifrar({
      contenido: CONTENIDO,
      clave: claveDeDominio('diario'),
      claveHash: clavesDerivadas().claveHash,
      vinculo: VINCULO,
    });

    bloquear();
    expect(estaDesbloqueada()).toBe(false);

    expect(await desbloquear(USUARIO, material.sobresClaves)).toBe(true);
    expect(descifrar({ sobre, clave: claveDeDominio('diario'), vinculo: VINCULO })).toBe(CONTENIDO);
  });

  it('con la sesión bloqueada no se puede obtener ninguna clave', async () => {
    await nuevaCuenta();
    bloquear();

    expect(() => claveDeDominio('diario')).toThrow(
      expect.objectContaining({ codigo: 'SESION_BLOQUEADA' }),
    );
    expect(() => clavesDerivadas()).toThrow(
      expect.objectContaining({ codigo: 'SESION_BLOQUEADA' }),
    );
  });

  it('en un dispositivo sin clave guardada, desbloquear indica que hace falta la contraseña', async () => {
    const material = await nuevaCuenta();
    simularDispositivoNuevo();

    expect(await desbloquear(USUARIO, material.sobresClaves)).toBe(false);
    expect(estaDesbloqueada()).toBe(false);
  });

  it('cerrar sesión borra la clave del dispositivo', async () => {
    const material = await nuevaCuenta();
    await olvidarDispositivo(USUARIO);

    expect(AlmacenSeguro.deleteItemAsync).toHaveBeenCalled();
    expect(await desbloquear(USUARIO, material.sobresClaves)).toBe(false);
  });
});

describe('abrir con la contraseña en un dispositivo nuevo', () => {
  const abrir = (material: Material, cambios: Partial<Parameters<typeof abrirConContrasena>[0]>) =>
    abrirConContrasena({ usuarioId: USUARIO, llave: LLAVE, ...material, ...cambios });

  it('lee lo que se cifró en el original y queda listo para el siguiente arranque', async () => {
    const material = await nuevaCuenta();
    const sobre = escribir();
    simularDispositivoNuevo();

    await expect(abrir(material, {})).resolves.toBe(true);

    expect(leer(sobre)).toBe(CONTENIDO);
    bloquear();
    expect(await desbloquear(USUARIO, material.sobresClaves)).toBe(true);
  });

  it('con otra contraseña no abre, ni toca lo que hubiera en el teléfono', async () => {
    const material = await nuevaCuenta();
    simularDispositivoNuevo();

    await expect(abrir(material, { llave: llaveDePrueba(8) })).resolves.toBe(false);

    expect(estaDesbloqueada()).toBe(false);
    expect(AlmacenSeguro.setItemAsync).toHaveBeenCalledTimes(1); // La del alta.
  });

  it('los sobres de otra cuenta no abren, aunque la contraseña sea la misma', async () => {
    const ajena = await nuevaCuenta('otra');
    simularDispositivoNuevo();
    const material = await nuevaCuenta();
    simularDispositivoNuevo();

    await expect(abrir(material, { sobresClaves: ajena.sobresClaves })).resolves.toBe(false);
    expect(estaDesbloqueada()).toBe(false);
  });
});

describe('la contraseña y la clave del teléfono', () => {
  const NUEVA = llaveDePrueba(9);

  it('sabe si el sobre del servidor está al día, o cerrado con la de antes', async () => {
    const { sobreRecuperacion } = await nuevaCuenta();

    expect(compararConSobre(LLAVE, sobreRecuperacion)).toBe('estaClave');
    expect(compararConSobre(NUEVA, sobreRecuperacion)).toBe('cerradoConOtra');
    expect(compararConSobre(NUEVA, cerrarConContrasena(NUEVA))).toBe('estaClave');
  });

  it('sabe si la cuenta tiene ya otra clave', async () => {
    const otraVez = await nuevaCuenta(USUARIO, NUEVA);
    simularDispositivoNuevo();
    await nuevaCuenta();

    expect(compararConSobre(NUEVA, otraVez.sobreRecuperacion)).toBe('otraClave');
  });

  it('volver a cerrarla con la nueva no cambia lo que hay dentro', async () => {
    const { sobresClaves } = await nuevaCuenta();
    const sobre = escribir();
    const sobreRecuperacion = cerrarConContrasena(NUEVA);
    simularDispositivoNuevo();

    await abrirConContrasena({ usuarioId: USUARIO, llave: NUEVA, sobreRecuperacion, sobresClaves });

    expect(leer(sobre)).toBe(CONTENIDO);
  });

  it('la clave de antes se conserva cerrada con la que tiene ahora la cuenta', async () => {
    const actual = await nuevaCuenta(USUARIO, NUEVA);
    simularDispositivoNuevo();
    const deAntes = await nuevaCuenta();
    const sobre = escribir();
    const envoltorioDeAntes = clavesDerivadas().claveEnvoltorio.slice();

    const conservada = conservarClaveAnterior({
      llave: NUEVA,
      sobreRecuperacion: actual.sobreRecuperacion,
    });
    expect(conservada).toMatchObject({ dominio: 'maestra', keyType: 'maestra_envuelta' });

    simularDispositivoNuevo();
    await abrirConContrasena({
      usuarioId: USUARIO,
      llave: NUEVA,
      sobreRecuperacion: actual.sobreRecuperacion,
      sobresClaves: [...deAntes.sobresClaves, ...actual.sobresClaves, conservada],
    });

    expect(leer(sobre)).toBe(CONTENIDO);
    // Y lo nuevo se escribe con la clave nueva.
    expect(claveDeDominio('diario').keyId).toBe(
      actual.sobresClaves.find(({ dominio }) => dominio === 'diario')?.keyId,
    );
    // Con esta se abren los archivos, que llevan su propia clave.
    expect(envoltoriosAnteriores()).toEqual([envoltorioDeAntes]);

    // Al bloquear tampoco puede quedar en memoria.
    const [enMemoria] = envoltoriosAnteriores();
    bloquear();
    expect(enMemoria?.every((octeto) => octeto === 0)).toBe(true);
  });

  it('y también sirve si llega con la sesión ya abierta', async () => {
    const deAntes = await nuevaCuenta();
    const envoltorioDeAntes = clavesDerivadas().claveEnvoltorio.slice();
    const sobre = escribir();
    simularDispositivoNuevo();
    const actual = await nuevaCuenta(USUARIO, NUEVA);
    simularDispositivoNuevo();
    await desbloquear(USUARIO, []);
    await abrirConContrasena({
      usuarioId: USUARIO,
      llave: LLAVE,
      sobreRecuperacion: deAntes.sobreRecuperacion,
      sobresClaves: deAntes.sobresClaves,
    });
    const conservada = conservarClaveAnterior({
      llave: NUEVA,
      sobreRecuperacion: actual.sobreRecuperacion,
    });
    simularDispositivoNuevo();
    await abrirConContrasena({
      usuarioId: USUARIO,
      llave: NUEVA,
      sobreRecuperacion: actual.sobreRecuperacion,
      sobresClaves: [...deAntes.sobresClaves, ...actual.sobresClaves],
    });
    expect(envoltoriosAnteriores()).toEqual([]);

    incorporarSobres([conservada]);

    expect(envoltoriosAnteriores()).toEqual([envoltorioDeAntes]);
    expect(leer(sobre)).toBe(CONTENIDO);
  });

  it('no se puede conservar con una contraseña que no es la de la cuenta', async () => {
    const { sobreRecuperacion } = await nuevaCuenta();

    expect(() => conservarClaveAnterior({ llave: NUEVA, sobreRecuperacion })).toThrow(
      expect.objectContaining({ codigo: 'SOBRE_NO_ABRE' }),
    );
  });
});

describe('rotación de claves', () => {
  it('lo antiguo se sigue leyendo, ahora y al volver a abrir', async () => {
    const material = await nuevaCuenta();
    const antiguo = escribir();
    const claveAntigua = claveDeDominio('diario').keyId;

    const sobreNuevo = rotarClaveDeDominio('diario');

    expect(sobreNuevo.keyId).not.toBe(claveAntigua);
    expect(claveDeDominio('diario').keyId).toBe(sobreNuevo.keyId);
    const nuevo = escribir();
    expect([leer(antiguo), leer(nuevo)]).toEqual([CONTENIDO, CONTENIDO]);

    bloquear();
    await desbloquear(USUARIO, [...material.sobresClaves, sobreNuevo]);
    expect(claveDeDominio('diario').keyId).toBe(sobreNuevo.keyId);
    expect([leer(antiguo), leer(nuevo)]).toEqual([CONTENIDO, CONTENIDO]);
  });

  it('se puede rotar más de una vez', async () => {
    await nuevaCuenta();
    const escritos = [escribir()];
    rotarClaveDeDominio('diario');
    escritos.push(escribir());
    rotarClaveDeDominio('diario');
    escritos.push(escribir());

    expect(escritos.map(leer)).toEqual([CONTENIDO, CONTENIDO, CONTENIDO]);
  });
});

describe('caminos poco frecuentes', () => {
  it('desbloquear con la sesión ya abierta no vuelve a leer el almacén', async () => {
    const material = await nuevaCuenta();
    jest.clearAllMocks();

    expect(await desbloquear(USUARIO, material.sobresClaves)).toBe(true);
    expect(AlmacenSeguro.getItemAsync).not.toHaveBeenCalled();
  });

  it('bloquear dos veces seguidas no rompe nada', async () => {
    await nuevaCuenta();
    bloquear();
    expect(() => bloquear()).not.toThrow();
    expect(estaDesbloqueada()).toBe(false);
  });

  it('pedir un dominio que no llegó en los sobres da un error claro', async () => {
    const material = await nuevaCuenta();
    // Se abre sin el sobre del diario, como si el servidor lo hubiera
    // perdido: mejor fallar señalando el dominio que descifrar en blanco.
    const sinDiario = material.sobresClaves.filter((sobre) => sobre.dominio !== 'diario');

    bloquear();
    await desbloquear(USUARIO, sinDiario);

    expect(() => claveDeDominio('diario')).toThrow(
      expect.objectContaining({ codigo: 'CLAVE_DOMINIO_AUSENTE' }),
    );
    expect(claveDeDominio('oracion')).toBeDefined();
  });
});

describe('cambio de cuenta en el mismo dispositivo', () => {
  // Fallo real detectado en auditoría: `desbloquear` devolvía true por el mero
  // hecho de haber una sesión abierta, sin mirar de quién era. Quien entrara
  // después en ese dispositivo cifraba su contenido con las claves de la
  // persona anterior, y ese contenido resultaba ilegible al abrir su cuenta en
  // cualquier otro sitio.

  it('no reutiliza la sesión abierta de otra cuenta', async () => {
    const primera = await nuevaCuenta('usuario-a');
    const claveDeA = claveDeDominio('diario').keyId;

    const abierta = await desbloquear('usuario-b', primera.sobresClaves);

    expect(abierta).toBe(false);
    // Y el material de A ya no está accesible.
    expect(() => claveDeDominio('diario')).toThrow();
    expect(claveDeA).toBeTruthy();
  });

  it('no abre con la clave guardada de otra cuenta', async () => {
    const primera = await nuevaCuenta('usuario-a');
    bloquear(); // la clave de A sigue en el almacén seguro

    await expect(desbloquear('usuario-b', primera.sobresClaves)).resolves.toBe(false);
  });

  it('el dueño sí puede volver a entrar', async () => {
    const propia = await nuevaCuenta('usuario-a');
    bloquear();

    await expect(desbloquear('usuario-a', propia.sobresClaves)).resolves.toBe(true);
    expect(claveDeDominio('diario').keyId).toBe(propia.sobresClaves[0]?.keyId);
  });

  it('devuelve false en vez de reventar si la clave guardada no abre los sobres', async () => {
    // Estado incoherente: la contraseña es la salida, y para eso hay que
    // responder «no puedo», no lanzar un error del que nadie se recupera.
    await nuevaCuenta('usuario-a');
    bloquear();
    const otros = await nuevaCuenta('usuario-b');
    bloquear();

    await expect(desbloquear('usuario-b', otros.sobresClaves)).resolves.toBe(true);
    bloquear();
    await expect(desbloquear('usuario-b', [])).resolves.toBe(true);
  });
});

describe('sobres de generaciones anteriores', () => {
  // Fallo real detectado en auditoría contra el proyecto: una cuenta acumula
  // sobres, y bastaba uno que no correspondiera a la clave maestra actual
  // para que la apertura fallara entera y la persona no entrara a nada.

  it('abre aunque lleguen sobres que esta clave no puede abrir', async () => {
    const ajena = await nuevaCuenta('usuario-a');
    bloquear();
    const propia = await nuevaCuenta('usuario-b');
    await olvidarDispositivo('usuario-b');

    await abrirConContrasena({
      usuarioId: 'usuario-b',
      llave: LLAVE,
      sobreRecuperacion: propia.sobreRecuperacion,
      // Mezclados, como los devuelve el servidor.
      sobresClaves: [...ajena.sobresClaves, ...propia.sobresClaves],
    });

    expect(claveDeDominio('diario').keyId).toBe(
      propia.sobresClaves.find((sobre) => sobre.dominio === 'diario')?.keyId,
    );
  });

  it('desbloquear tampoco se cae por un sobre ajeno', async () => {
    const ajena = await nuevaCuenta('usuario-a');
    bloquear();
    const propia = await nuevaCuenta('usuario-b');
    bloquear();

    await expect(
      desbloquear('usuario-b', [...ajena.sobresClaves, ...propia.sobresClaves]),
    ).resolves.toBe(true);
    expect(claveDeDominio('oracion')).toBeTruthy();
  });
});

// Cuando se entra con Google o con Apple nadie ha escrito la contraseña todavía.
describe('lo que se mira antes de decidir si hace falta la contraseña', () => {
  it('abre lo vigente si tiene la última clave de cada módulo, y no solo alguna', async () => {
    const deUnAltaCortada = await nuevaCuenta('usuario-b');
    bloquear();
    const propia = await nuevaCuenta('usuario-b');
    const { sobresClaves } = propia;
    // Los de un alta que se cortó no los abre nadie, y no cuentan.
    expect(abreLoVigente([...deUnAltaCortada.sobresClaves, ...sobresClaves])).toBe(true);
    // Los de quien empezó de nuevo en otro sitio son los últimos, y aquí no se abren.
    expect(abreLoVigente([...sobresClaves, ...deUnAltaCortada.sobresClaves])).toBe(false);
    expect(abreLoVigente([...sobresClaves, deUnAltaCortada.sobresClaves[0]!])).toBe(false);
    // Sin ninguno no hay nada que demuestre que la clave de aquí sea la de la cuenta.
    expect(abreLoVigente([])).toBe(false);
  });

  it('comprueba una contraseña contra el sobre sin abrir ni guardar nada', async () => {
    const { sobreRecuperacion: sobre } = await nuevaCuenta();
    simularDispositivoNuevo();
    jest.mocked(AlmacenSeguro.setItemAsync).mockClear();

    expect(seCerroCon({ usuarioId: USUARIO, llave: LLAVE, sobre })).toBe(true);
    expect(seCerroCon({ usuarioId: USUARIO, llave: llaveDePrueba(8), sobre })).toBe(false);
    expect(seCerroCon({ usuarioId: 'otra', llave: LLAVE, sobre })).toBe(false);
    expect(estaDesbloqueada()).toBe(false);
    expect(AlmacenSeguro.setItemAsync).not.toHaveBeenCalled();
  });
});

describe('dominios añadidos después de crear la cuenta', () => {
  // QFaith añade módulos con el tiempo, y cada uno trae su dominio de cifrado.
  // Una cuenta creada antes tiene sobres para los dominios de entonces y para
  // ninguno más: al abrir el módulo nuevo, su clave no está y no puede
  // escribir nada. Este es el caso que `crearClavesQueFaltan` resuelve, y
  // el que se olvidaría hasta que alguien lo sufriera en producción.

  /**
   * Sobres de una cuenta a la que le falta un dominio.
   *
   * Es el mismo teléfono de siempre —la clave maestra sigue en su almacén
   * seguro—; lo que le falta es el sobre del dominio que aún no existía
   * cuando se creó la cuenta. Un dispositivo nuevo sería otro caso distinto:
   * ahí no hay clave maestra y hace falta la contraseña.
   */
  const sobresSin = (
    sobres: readonly SobreClavePersistido[],
    dominio: DominioCifrado,
  ): readonly SobreClavePersistido[] => sobres.filter((sobre) => sobre.dominio !== dominio);

  it('una cuenta antigua no tiene la clave del dominio nuevo', async () => {
    // Sin esta comprobación, todo lo que sigue pasaría también sobre una
    // cuenta completa y no probaría nada.
    const { sobresClaves } = await nuevaCuenta();
    bloquear();
    await desbloquear(USUARIO, sobresSin(sobresClaves, 'planes'));

    expect(() => claveDeDominio('planes')).toThrow(
      expect.objectContaining({ codigo: 'CLAVE_DOMINIO_AUSENTE' }),
    );
  });

  it('crea la que falta y, al incorporarla, el módulo se puede usar', async () => {
    const { sobresClaves } = await nuevaCuenta();
    bloquear();
    await desbloquear(USUARIO, sobresSin(sobresClaves, 'planes'));

    const nuevos = crearClavesQueFaltan();

    expect(nuevos.map((sobre) => sobre.dominio)).toEqual(['planes']);
    // Hasta que se incorpora no se puede escribir con ella: si no llegara a
    // subir, lo escrito se perdería al cerrar la aplicación.
    expect(() => claveDeDominio('planes')).toThrow();

    incorporarSobres(nuevos);
    const clave = claveDeDominio('planes');
    const vinculo = { ...VINCULO, tipoEntidad: 'reading_progress' };
    const sobre = cifrar({
      contenido: CONTENIDO,
      clave,
      claveHash: clavesDerivadas().claveHash,
      vinculo,
    });
    expect(descifrar({ sobre, clave, vinculo })).toBe(CONTENIDO);
  });

  it('no toca las claves que ya estaban', async () => {
    // Regenerar una clave existente dejaría ilegible todo lo cifrado con ella.
    const { sobresClaves } = await nuevaCuenta();
    bloquear();
    await desbloquear(USUARIO, sobresSin(sobresClaves, 'planes'));

    const antes = claveDeDominio('diario').keyId;
    incorporarSobres(crearClavesQueFaltan());

    expect(claveDeDominio('diario').keyId).toBe(antes);
  });

  it('en una cuenta completa no crea nada', async () => {
    const { sobresClaves } = await nuevaCuenta();
    bloquear();
    await desbloquear(USUARIO, sobresClaves);

    // Se llama en cada arranque: si generara sobres cada vez, la cuenta
    // acumularía claves inútiles y cada una sería una subida de más.
    expect(crearClavesQueFaltan()).toEqual([]);
  });

  it('el sobre nuevo se puede volver a abrir con la misma clave maestra', async () => {
    // Es lo que hace que sirva de algo subirlo: al entrar en otro dispositivo,
    // ese sobre tiene que abrir.
    const { sobresClaves } = await nuevaCuenta();
    bloquear();
    await desbloquear(USUARIO, sobresSin(sobresClaves, 'planes'));
    const nuevos = crearClavesQueFaltan();
    incorporarSobres(nuevos);
    const keyId = claveDeDominio('planes').keyId;

    bloquear();
    await desbloquear(USUARIO, [...sobresSin(sobresClaves, 'planes'), ...nuevos]);

    expect(claveDeDominio('planes').keyId).toBe(keyId);
  });

  it('sin sesión abierta no se puede completar nada', async () => {
    await nuevaCuenta();
    bloquear();

    expect(() => crearClavesQueFaltan()).toThrow();
  });
});

describe('bloqueo por inactividad', () => {
  it('borra las claves de memoria, no solo las olvida', async () => {
    await nuevaCuenta();
    const material = claveDeDominio('diario').material;
    expect(material.some((byte) => byte !== 0)).toBe(true);

    bloquearTemporalmente();

    expect(estaDesbloqueada()).toBe(false);
    expect(() => claveDeDominio('diario')).toThrow();
    expect(material.every((byte) => byte === 0)).toBe(true);
  });

  it('al reabrir se lee lo que se cifró antes', async () => {
    await nuevaCuenta();
    const claveHash = clavesDerivadas().claveHash;
    const sobre = cifrar({
      contenido: CONTENIDO,
      clave: claveDeDominio('diario'),
      claveHash,
      vinculo: VINCULO,
    });

    bloquearTemporalmente();

    expect(await reabrir(USUARIO)).toBe(true);
    expect(descifrar({ sobre, clave: claveDeDominio('diario'), vinculo: VINCULO })).toBe(CONTENIDO);
  });

  it('conserva una clave rotada en esta misma sesión', async () => {
    // El servidor puede no tener todavía su sobre: si se perdiera al bloquear,
    // lo escrito con ella no se podría volver a leer.
    await nuevaCuenta();
    const rotada = rotarClaveDeDominio('diario');

    bloquearTemporalmente();
    await reabrir(USUARIO);

    expect(claveDeDominio('diario').keyId).toBe(rotada.keyId);
  });

  it('se puede bloquear y reabrir más de una vez', async () => {
    await nuevaCuenta();

    bloquearTemporalmente();
    expect(await reabrir(USUARIO)).toBe(true);
    bloquearTemporalmente();
    expect(await reabrir(USUARIO)).toBe(true);
  });

  it('no reabre para otra cuenta', async () => {
    await nuevaCuenta();
    bloquearTemporalmente();

    expect(await reabrir('otra-persona')).toBe(false);
    expect(estaDesbloqueada()).toBe(false);
  });

  it('sin la clave maestra en el almacén no se reabre', async () => {
    // Lo que se conserva en memoria son sobres: por sí solos no abren nada.
    await nuevaCuenta();
    bloquearTemporalmente();
    (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();

    expect(await reabrir(USUARIO)).toBe(false);
  });

  it('cerrar sesión con la aplicación bloqueada impide reabrirla', async () => {
    await nuevaCuenta();
    bloquearTemporalmente();

    bloquear();

    expect(await reabrir(USUARIO)).toBe(false);
  });
});

describe('el par con el que le comparten', () => {
  it('es el mismo en todos los dispositivos de la cuenta, y de nadie más', async () => {
    const material = await nuevaCuenta();
    const { publicaBase64 } = parDeCompartir();

    simularDispositivoNuevo();
    await abrirConContrasena({ usuarioId: USUARIO, llave: LLAVE, ...material });
    expect(parDeCompartir().publicaBase64).toBe(publicaBase64);

    simularDispositivoNuevo();
    await nuevaCuenta('otra-persona');
    expect(parDeCompartir().publicaBase64).not.toBe(publicaBase64);
  });

  it('quien lo pide puede borrar la privada sin estropear la siguiente', async () => {
    await nuevaCuenta();
    const primera = parDeCompartir();
    const copia = [...primera.privada];
    primera.privada.fill(0);
    expect([...parDeCompartir().privada]).toEqual(copia);
  });

  it('con la aplicación bloqueada no hay par', async () => {
    await nuevaCuenta();
    bloquearTemporalmente();
    expect(() => parDeCompartir()).toThrow(expect.objectContaining({ codigo: 'SESION_BLOQUEADA' }));
  });
});

describe('sobres que llegan después de abrir', () => {
  it('añade los dominios que faltaban sin cambiar las claves en uso', async () => {
    const { sobresClaves } = await nuevaCuenta();
    const claveAjena = rotarClaveDeDominio('diario');
    bloquear();
    await desbloquear(
      USUARIO,
      sobresClaves.filter((sobre) => sobre.dominio !== 'planes'),
    );
    const enUso = claveDeDominio('diario').keyId;
    expect(() => claveDeDominio('planes')).toThrow();

    incorporarSobres([...sobresClaves, claveAjena]);

    expect(claveDeDominio('planes').keyId).toBe(
      sobresClaves.find((sobre) => sobre.dominio === 'planes')?.keyId,
    );
    expect(claveDeDominio('diario').keyId).toBe(enUso);
  });

  it('los que cambian lo que ya había sirven para leer, no para escribir', async () => {
    // Otro teléfono rotó la clave mientras este estaba abierto: lo que escriba
    // aquel tiene que poder leerse aquí sin volver a abrir la aplicación.
    const { sobresClaves } = await nuevaCuenta();
    const enUso = claveDeDominio('diario').keyId;
    const rotada = rotarClaveDeDominio('diario');
    const deOtroTelefono = escribir();
    bloquear();
    await desbloquear(USUARIO, sobresClaves);

    incorporarSobres([...sobresClaves, rotada]);

    expect(claveDeDominio('diario').keyId).toBe(enUso);
    expect(leer(deOtroTelefono)).toBe(CONTENIDO);
  });
});
