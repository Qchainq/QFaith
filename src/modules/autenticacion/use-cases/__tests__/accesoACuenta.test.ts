// Con el cifrado y las claves de verdad, un servidor de mentira y varios
// teléfonos.
//
// Con las claves simuladas estas pruebas solo dirían en qué orden se llaman unas
// funciones. Lo que importa es otra cosa: que lo escrito se siga leyendo, en
// este teléfono y en los demás, después de cambiar la contraseña, de perder la
// conexión a mitad o de empezar de nuevo.
import * as AutenticacionLocal from 'expo-local-authentication';
import * as AlmacenSeguro from 'expo-secure-store';

import {
  borrarCuentaLocal,
  guardarCuentaLocal,
  guardarSobrePorSubir,
  leerCuentaLocal,
} from '@shared/services/auth/cuentaLocal';
import { ErrorApp } from '@shared/errores/erroresApp';
import type { SecretoDeAcceso } from '@shared/services/crypto/contrasena';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { SobreRecuperacion } from '@shared/services/crypto/tipos';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  estaDesbloqueada,
  type SobreClavePersistido,
} from '@shared/services/keys/servicioClaves';
import { leerClaveMaestra } from '@shared/services/keys/almacenSeguro';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';

import {
  bloquearSesion,
  confirmarCuenta,
  crearCuenta,
  entrarConCuenta,
  olvidarEsteDispositivo,
  reabrirSesion,
  reanudarSesion,
  salir,
  type Bloqueada,
  type ConfirmarCorreo,
  type ContrasenaAnterior,
  type DependenciasSalida,
  type SiguientePaso,
} from '../accesoACuenta';
import { cambiarContrasena as cambiarDesdeDentro } from '../cambiarContrasena';
import { entrarPorPuerta, retomarGoogle } from '../entrarPorPuerta';
import {
  confirmarCambioDeCorreo,
  correoPorConfirmar,
  pedirCambioDeCorreo,
  pedirOtroCodigo,
  terminarCambioDeCorreo,
} from '../cambiarCorreo';

// Con los parámetros de verdad cada contraseña cuesta segundos.
jest.mock('@shared/services/crypto/contrasena', () => {
  const real = jest.requireActual('@shared/services/crypto/contrasena');
  const { KDF_RAPIDO } = jest.requireActual('@shared/testing/llave');
  return {
    ...real,
    derivarDeContrasena: async (datos: { contrasena: string }) => {
      await mockServidor.alDerivar?.(datos.contrasena);
      return real.derivarDeContrasena({ ...datos, ajustesKdf: KDF_RAPIDO });
    },
    derivarParaSobre: async (datos: { contrasena: string }) => {
      mockServidor.derivadasDelSobre += 1;
      return real.derivarParaSobre({ ...datos, ajustesKdf: KDF_RAPIDO });
    },
  };
});

const USUARIO = { id: 'usuario-1', correo: 'persona@ejemplo.test' };
const CONTRASENA = 'lámpara violín montaña';
const NUEVA = 'puente cometa naranja';
const DEPENDENCIAS = { plataforma: 'ios' as const, rest: {} as never };

// ─── El servidor ────────────────────────────────────────────────────────────

type Operacion =
  | 'sobres'
  | 'recuperacion'
  | 'descargar'
  | 'dispositivo'
  | 'cerrarSesion'
  | 'cambiar'
  | 'marca'
  | 'pedirCorreo'
  | 'codigo'
  | 'confirmarAlta'
  | 'ponerContrasena'
  | 'otroCodigo'
  | 'entrar'
  | 'meRetiraron';

const mockServidor = {
  secreto: null as string | null,
  /** Con el que se entra. */
  correo: '',
  correoPedido: null as string | null,
  /** Los códigos que faltan, por la dirección a la que llegaron. */
  codigos: {} as Record<string, string>,
  /** Si el proyecto pide también el código del correo de ahora. */
  dosCodigos: false,
  sinComprobarCorreos: false,
  /** Las veces que se ha probado una contraseña con la sal del sobre. */
  derivadasDelSobre: 0,
  /** La que se guarda a la vez que el secreto. */
  marca: null as string | null,
  /** Quién entra con ese correo. */
  dueno: null as { id: string; correo: string } | null,
  /** Quién es, según Google o Apple. `null`: lo ha dejado a medias. */
  quienDicen: null as { id: string; correo: string } | null,
  sesion: null as typeof USUARIO | null,
  otros: (): Record<string, { sesion: unknown }> => ({}),
  /** Los identificadores que se han dado de alta, y los que se han retirado. */
  instalaciones: [] as string[],
  retirados: [] as string[],
  sobres: [] as SobreClavePersistido[],
  recuperacion: null as SobreRecuperacion | null,
  confirmaCorreo: false,
  /** La cuenta está creada y su correo todavía no es de nadie. */
  sinConfirmar: false,
  /** El último que se ha mandado. `null`: gastado, caducado o nunca lo hubo. */
  codigoDeAlta: null as string | null,
  codigosMandados: 0,
  mandarCodigo() {
    if (!this.sinConfirmar) return;
    this.codigosMandados += 1;
    this.codigoDeAlta = String(100_000 + this.codigosMandados);
  },
  /** Lo que falla la próxima vez. `sinRespuesta`: se hace, pero no se sabe. */
  fallos: {} as Partial<Record<Operacion, 'falla' | 'sinRespuesta' | Error>>,
  /** Todo lo que ha recibido, en orden. */
  recibido: [] as { que: string; datos: unknown }[],
  alSubirSobres: null as (() => void) | null,
  /** Lo que pasa en el teléfono mientras se deriva o el servidor contesta. */
  alDerivar: null as ((contrasena: string) => unknown) | null,
  alHacer: null as ((que: string) => unknown) | null,
  /** Lo que da tiempo a hacer mientras se descarga. A esto sí se le espera. */
  alDescargar: null as (() => Promise<unknown>) | null,
  /** Lo que tarda en llegarle la contraseña nueva. */
  alLlegarLaNueva: null as (() => Promise<unknown>) | null,

  hacer(que: Operacion, datos: unknown, efecto: () => void) {
    this.recibido.push({ que, datos });
    this.alHacer?.(que);
    const fallo = this.fallos[que];
    delete this.fallos[que];
    if (fallo instanceof Error) throw fallo;
    if (fallo === 'falla') throw new Error(`falla ${que}`);
    efecto();
    if (fallo === 'sinRespuesta') throw new Error(`sin respuesta de ${que}`);
  },
};
const servidor = mockServidor;

const mockRechazo = (codigo: string, claveMensaje: string) =>
  new ErrorApp({ codigo, categoria: 'autenticacion', claveMensaje, puedeReintentarse: false });

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  registrar: async ({ correo, secreto }: { correo: string; secreto: string }) => {
    mockServidor.recibido.push({ que: 'registrar', datos: { correo, secreto } });
    // Como el de verdad: si ya hay cuenta contesta lo mismo, y no toca su contraseña ni
    // cuando todavía está sin confirmar.
    if (!mockServidor.confirmaCorreo || mockServidor.secreto === null) {
      mockServidor.secreto = secreto;
      mockServidor.correo = correo;
      mockServidor.sinConfirmar = mockServidor.confirmaCorreo;
    }
    mockServidor.mandarCodigo();
    if (!mockServidor.confirmaCorreo) mockServidor.sesion = USUARIO;
    return { usuario: USUARIO, conSesion: !mockServidor.confirmaCorreo };
  },
  confirmarAlta: async (datos: { correo: string; codigo: string }) => {
    mockServidor.hacer('confirmarAlta', datos, () => {
      if (datos.correo !== mockServidor.correo || datos.codigo !== mockServidor.codigoDeAlta) {
        throw mockRechazo('CODIGO_NO_VALIDO', 'errores.cuenta.codigoNoValido');
      }
      mockServidor.codigoDeAlta = null;
      mockServidor.sinConfirmar = false;
    });
    return {
      ponerContrasena: async (secreto: string) =>
        mockServidor.hacer('ponerContrasena', secreto, () => {
          mockServidor.secreto = secreto;
        }),
      cerrar: async () => undefined,
    };
  },
  pedirOtroCodigoDeAlta: async (correo: string) => {
    mockServidor.hacer('otroCodigo', correo, () => mockServidor.mandarCodigo());
  },
  iniciarSesion: async ({ correo, secreto }: { correo: string; secreto: string }) => {
    mockServidor.hacer('entrar', { correo, secreto }, () => undefined);
    if (secreto !== mockServidor.secreto || correo !== mockServidor.correo) {
      throw mockRechazo('CREDENCIALES_INVALIDAS', 'errores.cuenta.credencialesInvalidas');
    }
    // Solo se lo dice a quien ha escrito bien la contraseña.
    if (mockServidor.sinConfirmar) {
      throw mockRechazo('CORREO_SIN_CONFIRMAR', 'errores.cuenta.correoSinConfirmar');
    }
    mockServidor.sesion = mockServidor.dueno ?? { ...USUARIO, correo };
    return { usuario: mockServidor.sesion, conSesion: true };
  },
  // `falla`: la rechaza. `sinRespuesta`: la cambia y no se sabe. Con `marca` en
  // `falla` además, tampoco se llega a cambiar.
  cambiarContrasena: async (datos: { actual: string | null; nueva: string; marca: string }) => {
    const noLlega = mockServidor.fallos.marca === 'falla';
    await mockServidor.alLlegarLaNueva?.();
    try {
      mockServidor.hacer('cambiar', datos, () => {
        // Sin la actual es la primera que se pone, o la de un alta que se cortó.
        if (datos.actual !== null && datos.actual !== mockServidor.secreto) {
          throw new Error('no es la actual');
        }
        if (noLlega) return;
        mockServidor.secreto = datos.nueva;
        mockServidor.marca = datos.marca;
        for (const telefono of Object.values(mockServidor.otros())) telefono.sesion = null;
      });
    } catch (causa) {
      if (String(causa).includes('sin respuesta')) return 'noSeSabe';
      throw causa;
    }
    return 'cambiada';
  },
  marcaDeLaContrasena: async () => {
    mockServidor.hacer('marca', null, () => undefined);
    return mockServidor.marca;
  },
  cuentaEnVigor: async () => {
    mockServidor.hacer('marca', null, () => undefined);
    return { correo: mockServidor.correo, marca: mockServidor.marca };
  },
  pedirCambioDeCorreo: async (nuevo: string) => {
    mockServidor.hacer('pedirCorreo', nuevo, () => {
      if (mockServidor.sinComprobarCorreos) {
        mockServidor.correo = nuevo;
        return;
      }
      mockServidor.correoPedido = nuevo;
      mockServidor.codigos = {
        [nuevo]: '111111',
        ...(mockServidor.dosCodigos ? { [mockServidor.correo]: '222222' } : {}),
      };
    });
    return mockServidor.sinComprobarCorreos ? 'confirmado' : 'porConfirmar';
  },
  confirmarCambioDeCorreo: async (datos: { direccion: string; codigo: string }) => {
    mockServidor.hacer('codigo', datos, () => {
      if (mockServidor.codigos[datos.direccion] !== datos.codigo) throw new Error('no vale');
      delete mockServidor.codigos[datos.direccion];
      if (Object.keys(mockServidor.codigos).length === 0) {
        mockServidor.correo = mockServidor.correoPedido ?? '';
      }
    });
    return Object.keys(mockServidor.codigos).length === 0 ? 'confirmado' : 'faltaElOtro';
  },
  cerrarSesion: async () => {
    mockServidor.hacer('cerrarSesion', null, () => {
      mockServidor.sesion = null;
    });
  },
  sesionActual: async () => mockServidor.sesion,
  comprobarSesion: jest.fn(async () =>
    mockServidor.sesion === null
      ? { tipo: 'cerrada' }
      : { tipo: 'vigente', usuario: mockServidor.sesion },
  ),
  tokenAcceso: async () => 'token',
}));

/** Google y Apple dicen quién es, y Supabase abre su sesión. Nada más. */
const mockIdentificarse = async (que: string) => {
  mockServidor.recibido.push({ que, datos: null });
  const quien = mockServidor.quienDicen;
  if (quien !== null) {
    mockServidor.sesion = quien;
    // Ellos ya han comprobado el correo.
    mockServidor.sinConfirmar = false;
    // Una cuenta que nace por ahí tiene el correo que ellos dicen.
    if (mockServidor.correo === '') mockServidor.correo = quien.correo;
  }
  return quien;
};
jest.mock('@shared/services/auth/puertas', () => ({
  entrarConGoogle: () => mockIdentificarse('google'),
  entrarConApple: () => mockIdentificarse('apple'),
  recogerVueltaDeGoogle: () => mockIdentificarse('google'),
}));

jest.mock('@shared/services/supabase/repositorioClaves', () => ({
  subirSobresDeClave: async ({ sobresClaves }: { sobresClaves: SobreClavePersistido[] }) => {
    mockServidor.alSubirSobres?.();
    mockServidor.hacer('sobres', sobresClaves, () => mockServidor.sobres.push(...sobresClaves));
  },
  subirSobreRecuperacion: async (datos: {
    sobreRecuperacion: SobreRecuperacion;
    sustituye: boolean;
  }) => {
    mockServidor.hacer('recuperacion', datos.sobreRecuperacion, () => {
      if (mockServidor.recuperacion !== null && !datos.sustituye) throw new Error('ya había una');
      mockServidor.recuperacion = datos.sobreRecuperacion;
    });
  },
  descargarMaterialCuenta: async () => {
    mockServidor.hacer('descargar', null, () => undefined);
    await mockServidor.alDescargar?.();
    return {
      sobresClaves: [...mockServidor.sobres],
      sobreRecuperacion: mockServidor.recuperacion,
    };
  },
}));

jest.mock('@shared/services/supabase/repositorioDispositivos', () => ({
  ...jest.requireActual('@shared/services/supabase/repositorioDispositivos'),
  asegurarDispositivo: async (datos: { identificadorPublico: string }) => {
    mockServidor.hacer('dispositivo', datos, () => undefined);
    const { identificadorPublico } = datos;
    if (!mockServidor.instalaciones.includes(identificadorPublico)) {
      mockServidor.instalaciones.push(identificadorPublico);
    }
    return {
      id: `dispositivo-${mockServidor.instalaciones.indexOf(identificadorPublico)}`,
      retirado: mockServidor.retirados.includes(identificadorPublico),
    };
  },
}));
jest.mock('@shared/services/supabase/preguntasSinSesion', () => ({
  dispositivoRetirado: async (id: string) => {
    mockServidor.hacer('meRetiraron', id, () => undefined);
    return mockServidor.retirados.some(
      (cual) => id === `dispositivo-${mockServidor.instalaciones.indexOf(cual)}`,
    );
  },
}));

jest.mock('@shared/services/supabase/repositorioPerfil', () => ({
  crearRepositorioPerfil: () => ({ eliminacionPendiente: async () => null }),
}));

const loQueRecibio = () => servidor.recibido.map(({ que }) => que);

// ─── Los teléfonos ──────────────────────────────────────────────────────────

const almacen = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;
let telefonos: Record<string, { guardado: [string, string][]; sesion: typeof USUARIO | null }>;
let enLaMano: string;

/** Coge otro teléfono: mismo servidor, y en la memoria nada de lo del anterior. */
async function coger(nombre: string): Promise<void> {
  telefonos[enLaMano] = { guardado: [...almacen], sesion: servidor.sesion };
  bloquear();
  almacen.clear();
  const otro = telefonos[nombre];
  otro?.guardado.forEach(([clave, valor]) => almacen.set(clave, valor));
  servidor.sesion = otro?.sesion ?? null;
  enLaMano = nombre;
  // Sin bloqueo salvo en las pruebas que hablan de él.
  await guardarAjustesBloqueo(USUARIO.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
}

/** Cierra la aplicación y la vuelve a abrir en el mismo teléfono. */
const cerrarYAbrir = () => coger(enLaMano);

const vinculo = (entidadId: string) => ({
  usuarioId: USUARIO.id,
  tipoEntidad: 'journal_entries',
  entidadId,
});

function escribir(texto: string) {
  return {
    texto,
    sobre: cifrar({
      contenido: texto,
      clave: claveDeDominio('diario'),
      claveHash: clavesDerivadas().claveHash,
      vinculo: vinculo(texto),
    }),
  };
}
type Escrito = ReturnType<typeof escribir>;

const seLee = ({ texto, sobre }: Escrito): boolean => {
  try {
    return descifrar({ sobre, clave: claveDeDominio('diario'), vinculo: vinculo(texto) }) === texto;
  } catch {
    return false;
  }
};

// ─── Lo que hace la persona ─────────────────────────────────────────────────

const crear = () => crearCuenta(DEPENDENCIAS, { correo: USUARIO.correo, contrasena: CONTRASENA });
const entrar = (contrasena = CONTRASENA) =>
  entrarConCuenta(DEPENDENCIAS, { correo: USUARIO.correo, contrasena });
const confirmar = () => confirmarCuenta(DEPENDENCIAS, USUARIO);

/** «Olvidé mi contraseña»: cambia la del servidor y cierra las sesiones. */
async function cambiarContrasena(contrasena: string): Promise<void> {
  const { derivarDeContrasena } = jest.requireMock('@shared/services/crypto/contrasena') as {
    derivarDeContrasena: (datos: object) => Promise<{ secretoDeAcceso: SecretoDeAcceso }>;
  };
  servidor.secreto = (
    await derivarDeContrasena({ correo: USUARIO.correo, contrasena })
  ).secretoDeAcceso;
  servidor.marca = `la de ${contrasena}`;
  servidor.sesion = null;
  for (const telefono of Object.values(telefonos)) telefono.sesion = null;
}

function pideLaAnterior(paso: SiguientePaso): ContrasenaAnterior {
  if (paso.tipo !== 'contrasenaAnterior') throw new Error(`no la pide: ${paso.tipo}`);
  return paso;
}

/** Lo bastante para que acabe cualquier cosa que no esté esperando a nadie. */
const unRato = () => new Promise<void>((resolver) => setTimeout(resolver, 100));

const LISTO = {
  tipo: 'listo',
  usuario: USUARIO,
  dispositivoId: expect.stringMatching(/^dispositivo-\d+$/),
};

beforeEach(async () => {
  Object.assign(servidor, {
    secreto: null,
    marca: null,
    correo: '',
    correoPedido: null,
    codigos: {},
    dosCodigos: false,
    sinComprobarCorreos: false,
    derivadasDelSobre: 0,
    dueno: null,
    quienDicen: USUARIO,
    otros: () => telefonos,
    instalaciones: [],
    retirados: [],
    sesion: null,
    sobres: [],
    recuperacion: null,
    confirmaCorreo: false,
    sinConfirmar: false,
    codigoDeAlta: null,
    codigosMandados: 0,
    fallos: {},
    recibido: [],
    alSubirSobres: null,
    alDerivar: null,
    alHacer: null,
    alDescargar: null,
  });
  telefonos = {};
  enLaMano = 'ninguno';
  await coger('primero');
});

describe('crear cuenta', () => {
  it('queda abierta, sin nada más que hacer', async () => {
    await expect(crear()).resolves.toEqual(LISTO);

    expect(seLee(escribir('hola'))).toBe(true);
    // El sobre de recuperación, el último: es lo que dice que la cuenta está.
    expect(loQueRecibio()).toEqual(['registrar', 'dispositivo', 'sobres', 'recuperacion', 'marca']);
  });

  it('al servidor nunca le llega la contraseña', async () => {
    await crear();
    await coger('segundo');
    await entrar();
    await cambiarContrasena(NUEVA);
    await coger('primero');
    await entrar(NUEVA);

    const todo = JSON.stringify(servidor.recibido);
    for (const secreta of [CONTRASENA, NUEVA]) {
      expect(todo).not.toContain(secreta);
      expect(todo).not.toContain(Buffer.from(secreta).toString('base64'));
    }
    // Y el secreto con el que se entra no aparece en ningún otro sitio.
    const fueraDelAcceso = servidor.recibido.filter(
      ({ que }) => que !== 'registrar' && que !== 'entrar',
    );
    expect(JSON.stringify(fueraDelAcceso)).not.toContain(servidor.secreto);
  });

  it('si no se puede dar de alta el teléfono, todavía no crea claves', async () => {
    servidor.fallos = { dispositivo: 'falla' };

    await expect(crear()).rejects.toThrow('falla dispositivo');

    expect(loQueRecibio()).toEqual(['registrar', 'dispositivo']);
    expect(estaDesbloqueada()).toBe(false);
  });

  it.each(['sobres', 'recuperacion'] as const)(
    'si no llega lo de «%s», deshace las claves y entrar otra vez lo termina',
    async (que) => {
      servidor.fallos = { [que]: 'falla' };

      await expect(crear()).rejects.toThrow(`falla ${que}`);
      expect(servidor.recuperacion).toBeNull();
      expect(estaDesbloqueada()).toBe(false);
      expect(await leerCuentaLocal()).toBeNull();

      await expect(entrar()).resolves.toEqual(LISTO);
      const nota = escribir('hola');
      await coger('segundo');
      await expect(entrar()).resolves.toEqual(LISTO);
      expect(seLee(nota)).toBe(true);
    },
  );

  it('si llegó y solo se perdió la respuesta, sigue adelante', async () => {
    servidor.fallos = { recuperacion: 'sinRespuesta' };

    await expect(crear()).resolves.toEqual(LISTO);

    const nota = escribir('hola');
    await coger('segundo');
    await entrar();
    expect(seLee(nota)).toBe(true);
  });

  it('si no se puede saber si llegó, no deja a nadie dentro', async () => {
    servidor.fallos = { recuperacion: 'falla', descargar: 'falla' };

    await expect(crear()).rejects.toThrow('falla recuperacion');
    expect(estaDesbloqueada()).toBe(false);
  });

  it('crearla no pisa una que ya tuviera claves', async () => {
    const otra = { envoltorioBase64: 'de-otro' } as SobreRecuperacion;
    servidor.recuperacion = otra;

    await expect(crear()).rejects.toThrow('ya había una');

    expect(servidor.recuperacion).toBe(otra);
  });

  it('si otro teléfono se adelantó, no pisa lo suyo', async () => {
    servidor.confirmaCorreo = true;
    await crear();
    servidor.sinConfirmar = false;
    // Los dos entran a la vez: cuando este va a subir, el otro ya lo ha hecho.
    servidor.alSubirSobres = () => {
      servidor.alSubirSobres = null;
      servidor.recuperacion = { envoltorioBase64: 'de-otro' } as SobreRecuperacion;
    };

    await expect(entrar()).rejects.toThrow('ya había una');

    expect(servidor.recuperacion?.envoltorioBase64).toBe('de-otro');
    expect(estaDesbloqueada()).toBe(false);
  });
});

describe('si hay que confirmar el correo', () => {
  beforeEach(() => {
    servidor.confirmaCorreo = true;
  });

  function pideElCodigo(paso: SiguientePaso): ConfirmarCorreo {
    if (paso.tipo !== 'confirmarCorreo') throw new Error(`no lo pide: ${paso.tipo}`);
    return paso;
  }
  const elQueLlego = () => servidor.codigoDeAlta ?? 'no llegó ninguno';

  it('con el código se entra y se estrenan las claves, sin volver a derivar nada', async () => {
    // Sin sesión no hay token, y sin token no se pueden subir los sobres.
    const paso = pideElCodigo(await crear());
    expect(paso.correo).toBe(USUARIO.correo);
    expect(loQueRecibio()).toEqual(['registrar']);
    expect(estaDesbloqueada()).toBe(false);

    const derivar = jest.fn();
    servidor.alDerivar = derivar;
    await expect(paso.conCodigo(elQueLlego())).resolves.toEqual(LISTO);

    expect(derivar).not.toHaveBeenCalled();
    expect(loQueRecibio().slice(1)).toEqual([
      'confirmarAlta',
      'ponerContrasena',
      'entrar',
      'descargar',
      'dispositivo',
      'sobres',
      'recuperacion',
      'marca',
    ]);
    const nota = escribir('hola');
    await coger('segundo');
    await expect(entrar()).resolves.toEqual(LISTO);
    expect(seLee(nota)).toBe(true);
  });

  it('mientras tanto no se guarda nada en el teléfono, y la contraseña no sale de él', async () => {
    const antes = JSON.stringify([...almacen]);

    const paso = pideElCodigo(await crear());
    expect(JSON.stringify([...almacen])).toBe(antes);

    await paso.conCodigo(elQueLlego());
    expect(JSON.stringify(servidor.recibido)).not.toContain(CONTRASENA);
  });

  it('con uno que no es lo dice, y no se entra', async () => {
    const paso = pideElCodigo(await crear());

    await expect(paso.conCodigo('000000')).rejects.toMatchObject({
      claveMensaje: 'errores.cuenta.codigoNoValido',
    });
    expect(servidor.sesion).toBeNull();
    expect(estaDesbloqueada()).toBe(false);

    await expect(paso.conCodigo(elQueLlego())).resolves.toEqual(LISTO);
  });

  it('si ha caducado se pide otro, y con ese se entra', async () => {
    const paso = pideElCodigo(await crear());
    const caducado = elQueLlego();
    servidor.codigoDeAlta = null;
    await expect(paso.conCodigo(caducado)).rejects.toMatchObject({ codigo: 'CODIGO_NO_VALIDO' });

    await paso.pedirOtro();

    expect(servidor.recibido.at(-1)).toEqual({ que: 'otroCodigo', datos: USUARIO.correo });
    expect(elQueLlego()).not.toBe(caducado);
    await expect(paso.conCodigo(elQueLlego())).resolves.toEqual(LISTO);
  });

  it('si no se puede pedir otro, se dice', async () => {
    const paso = pideElCodigo(await crear());
    servidor.fallos = { otroCodigo: 'falla' };

    await expect(paso.pedirOtro()).rejects.toThrow('falla otroCodigo');
  });

  it('un fallo que no es del código se dice tal cual, sin probar a entrar', async () => {
    const paso = pideElCodigo(await crear());
    servidor.fallos = { confirmarAlta: 'falla' };

    await expect(paso.conCodigo(elQueLlego())).rejects.toThrow('falla confirmarAlta');

    expect(loQueRecibio()).toEqual(['registrar', 'confirmarAlta']);
  });

  it('confirmado y sin poder entrar, el segundo intento no gasta otro código', async () => {
    const paso = pideElCodigo(await crear());
    const codigo = elQueLlego();
    servidor.fallos = { entrar: 'falla' };
    await expect(paso.conCodigo(codigo)).rejects.toThrow('falla entrar');

    await expect(paso.conCodigo(codigo)).resolves.toEqual(LISTO);

    expect(loQueRecibio().filter((que) => que === 'confirmarAlta')).toHaveLength(1);
  });

  it('si solo se perdió la respuesta, repetir el mismo código entra', async () => {
    const paso = pideElCodigo(await crear());
    const codigo = elQueLlego();
    servidor.fallos = { confirmarAlta: 'sinRespuesta' };
    await expect(paso.conCodigo(codigo)).rejects.toThrow('sin respuesta de confirmarAlta');

    // El servidor lo rechaza por gastado, pero el correo ya está confirmado.
    await expect(paso.conCodigo(codigo)).resolves.toEqual(LISTO);
  });

  it('quien lo confirma por su cuenta lo dice y entra; si aún no, se le explica', async () => {
    const paso = pideElCodigo(await crear());
    await expect(paso.yaConfirmado()).rejects.toMatchObject({
      claveMensaje: 'autenticacion.confirmarCorreo.todaviaNo',
    });

    servidor.sinConfirmar = false;

    await expect(paso.yaConfirmado()).resolves.toEqual(LISTO);
  });

  it('si se cierra la aplicación a medias, al entrar se llega a lo mismo', async () => {
    await crear();
    await cerrarYAbrir();
    await expect(reanudarSesion()).resolves.toEqual({ tipo: 'sinSesion' });

    const paso = pideElCodigo(await entrar());

    expect(paso.correo).toBe(USUARIO.correo);
    expect(estaDesbloqueada()).toBe(false);
    await paso.pedirOtro();
    await expect(paso.conCodigo(elQueLlego())).resolves.toEqual(LISTO);
  });

  it('sin la contraseña buena no se sabe ni que está sin confirmar', async () => {
    await crear();

    await expect(entrar(NUEVA)).rejects.toMatchObject({ codigo: 'CREDENCIALES_INVALIDAS' });
  });

  it('si se vuelve a crear con otra contraseña, la que vale es la de quien tiene el código', async () => {
    // El servidor se queda con la primera, que pudo ponerla alguien que no es su dueño.
    await crear();
    await cerrarYAbrir();
    const paso = pideElCodigo(
      await crearCuenta(DEPENDENCIAS, { correo: USUARIO.correo, contrasena: NUEVA }),
    );

    await expect(paso.conCodigo(elQueLlego())).resolves.toEqual(LISTO);

    await coger('segundo');
    await expect(entrar(CONTRASENA)).rejects.toMatchObject({ codigo: 'CREDENCIALES_INVALIDAS' });
    await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
  });

  describe('y ese correo ya tenía cuenta', () => {
    let nota: Escrito;

    beforeEach(async () => {
      servidor.confirmaCorreo = false;
      await crear();
      nota = escribir('de antes');
      servidor.confirmaCorreo = true;
      await coger('segundo');
    });

    it('no se distingue de una nueva, y a la de antes no le pasa nada', async () => {
      const { secreto } = servidor;
      const paso = pideElCodigo(
        await crearCuenta(DEPENDENCIAS, { correo: USUARIO.correo, contrasena: NUEVA }),
      );
      expect(servidor.codigosMandados).toBe(0);
      await paso.pedirOtro();
      expect(servidor.codigosMandados).toBe(0);

      await expect(paso.conCodigo('123456')).rejects.toMatchObject({ codigo: 'CODIGO_NO_VALIDO' });
      await expect(paso.yaConfirmado()).rejects.toMatchObject({
        claveMensaje: 'autenticacion.confirmarCorreo.todaviaNo',
      });

      expect(servidor.secreto).toBe(secreto);
      await expect(entrar()).resolves.toEqual(LISTO);
      expect(seLee(nota)).toBe(true);
    });

    it('quien la creó dos veces con la misma contraseña entra en la suya', async () => {
      const paso = pideElCodigo(await crear());

      await expect(paso.yaConfirmado()).resolves.toEqual(LISTO);
      expect(seLee(nota)).toBe(true);
    });
  });
});

describe('entrar en otro teléfono', () => {
  it('basta con la contraseña para leer lo escrito en el primero', async () => {
    await crear();
    const nota = escribir('en el primero');

    await coger('segundo');
    await expect(entrar()).resolves.toEqual(LISTO);

    expect(seLee(nota)).toBe(true);
    const otra = escribir('en el segundo');
    await coger('primero');
    await reanudarSesion();
    expect(seLee(otra)).toBe(true);
  });

  it('con otra contraseña no se entra ni se abre nada', async () => {
    await crear();
    await coger('segundo');

    await expect(entrar(NUEVA)).rejects.toMatchObject({
      codigo: 'CREDENCIALES_INVALIDAS',
    });

    expect(estaDesbloqueada()).toBe(false);
    expect(await leerCuentaLocal()).toBeNull();
  });
});

describe('contraseña cambiada desde un teléfono que ya usaba QFaith', () => {
  let nota: Escrito;

  beforeEach(async () => {
    await crear();
    nota = escribir('de antes');
    await cambiarContrasena(NUEVA);
  });

  it('no se pierde nada, y desde entonces basta con la nueva', async () => {
    await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
    expect(seLee(nota)).toBe(true);

    await coger('segundo');
    await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
    expect(seLee(nota)).toBe(true);
  });

  it('si no se puede volver a cerrar en el momento, se hace después', async () => {
    // Sin esto, un teléfono nuevo pediría la contraseña de antes a alguien que
    // cree, con razón, que ya la cambió.
    servidor.fallos = { recuperacion: 'falla' };
    await expect(entrar(NUEVA)).resolves.toEqual({ ...LISTO, porConfirmar: true });
    expect(seLee(nota)).toBe(true);

    await cerrarYAbrir();
    await expect(reanudarSesion()).resolves.toMatchObject({ porConfirmar: true });
    servidor.fallos = { recuperacion: 'falla' };
    await expect(confirmar()).resolves.toBe('sinRespuesta');
    await expect(confirmar()).resolves.toBe('alDia');
    expect((await leerCuentaLocal())?.sobrePorSubir).toBeNull();

    await coger('segundo');
    await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
    expect(seLee(nota)).toBe(true);
  });

  it('si llegó pero no se supo, no vuelve a subirlo ni echa a nadie', async () => {
    servidor.fallos = { recuperacion: 'sinRespuesta' };
    await entrar(NUEVA);
    servidor.recibido = [];

    await expect(confirmar()).resolves.toBe('alDia');

    expect(loQueRecibio()).not.toContain('recuperacion');
    expect((await leerCuentaLocal())?.sobrePorSubir).toBeNull();
  });

  it('si otro teléfono empezó de nuevo mientras tanto, no lo pisa', async () => {
    servidor.fallos = { recuperacion: 'falla' };
    await entrar(NUEVA);
    await coger('nuevo');
    await pideLaAnterior(await entrar(NUEVA)).empezarDeNuevo();
    const despues = escribir('de después');
    const elDelNuevo = servidor.recuperacion;

    await coger('primero');
    await reanudarSesion();
    await expect(confirmar()).resolves.toBe('cerrada');
    expect(servidor.recuperacion).toBe(elDelNuevo);

    // Y al volver a entrar se juntan las dos: no se pierde nada de ninguno.
    await salir();
    await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
    expect([seLee(nota), seLee(despues)]).toEqual([true, true]);
  });

  it('si entretanto entró otra persona, ni sube lo suyo ni le cambia la copia', async () => {
    servidor.fallos = { recuperacion: 'falla' };
    await entrar(NUEVA);
    const mia = await leerCuentaLocal();
    if (mia === null) throw new Error('la copia debería estar');
    const deOtra = { ...mia, usuario: { id: 'usuario-2', correo: 'otra@ejemplo.test' } };
    await guardarCuentaLocal(deOtra);
    servidor.recibido = [];

    await expect(confirmar()).resolves.toBe('alDia');

    expect(loQueRecibio()).not.toContain('recuperacion');
    expect(await leerCuentaLocal()).toEqual(deOtra);
  });

  it('confirmar la cuenta sin nada pendiente no toca la recuperación', async () => {
    await entrar(NUEVA);
    servidor.recibido = [];

    await confirmar();

    expect(loQueRecibio()).not.toContain('recuperacion');
  });
});

describe('cambiar la contraseña estando dentro', () => {
  let nota: Escrito;
  beforeEach(async () => {
    await crear();
    nota = escribir('de antes');
    servidor.recibido = [];
  });
  const cambiar = (nueva = NUEVA, actual = CONTRASENA) =>
    cambiarDesdeDentro(DEPENDENCIAS, USUARIO, { actual, nueva });
  const porSubir = async () => (await leerCuentaLocal())?.sobrePorSubir;

  /** Un teléfono recién comprado: ¿basta con esta contraseña para leerlo todo? */
  async function enUnoNuevo(contrasena: string): Promise<SiguientePaso['tipo'] | 'noEntra'> {
    const antes = enLaMano;
    await coger(`nuevo-${Object.keys(telefonos).length}`);
    const paso = await entrar(contrasena).catch(() => null);
    if (paso?.tipo === 'listo') expect(seLee(nota)).toBe(true);
    await coger(antes);
    return paso?.tipo ?? 'noEntra';
  }

  it('desde entonces basta con la nueva, y la de antes no sirve', async () => {
    await expect(cambiar()).resolves.toBe('hecho');

    // Aquí sigue todo abierto, sin volver a entrar.
    expect(seLee(nota)).toBe(true);
    expect(await porSubir()).toBeNull();
    await expect(enUnoNuevo(NUEVA)).resolves.toBe('listo');
    await expect(enUnoNuevo(CONTRASENA)).resolves.toBe('noEntra');
  });

  it('primero la contraseña y después el sobre, con la marca de los dos', async () => {
    await cambiar();

    // Antes de nada dice con qué sesión está: es la que se cierra si se retira.
    expect(loQueRecibio()).toEqual([
      'entrar',
      'dispositivo',
      'descargar',
      'cambiar',
      'recuperacion',
    ]);
    expect(servidor.marca).toBe(servidor.recuperacion?.nonceBase64);
    expect(servidor.marca).toBeTruthy();
  });

  it('al servidor no le llega ninguna de las dos', async () => {
    await cambiar();

    const todo = JSON.stringify(servidor.recibido);
    for (const secreta of [CONTRASENA, NUEVA]) {
      expect(todo).not.toContain(secreta);
      expect(todo).not.toContain(Buffer.from(secreta).toString('base64'));
    }
  });

  it('los otros teléfonos salen, y al entrar con la nueva lo conservan todo', async () => {
    await coger('segundo');
    await entrar();
    const delSegundo = escribir('del segundo');
    await coger('primero');
    await reanudarSesion();
    await cambiar();

    await coger('segundo');
    await reanudarSesion();
    await expect(confirmar()).resolves.toBe('cerrada');
    await salir();
    await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
    expect([seLee(nota), seLee(delSegundo)]).toEqual([true, true]);
  });

  it('sin la actual no se cambia nada', async () => {
    const { secreto, recuperacion } = servidor;

    await expect(cambiar(NUEVA, 'otra que no es')).rejects.toMatchObject({
      claveMensaje: 'autenticacion.cambiar.noEsLaActual',
    });

    expect(servidor).toMatchObject({ secreto, recuperacion });
    expect(loQueRecibio()).toEqual(['entrar']);
    expect(await porSubir()).toBeNull();
    expect(seLee(nota)).toBe(true);
  });

  it('si el servidor no la acepta, sigue valiendo la de antes', async () => {
    servidor.fallos = { cambiar: 'falla' };
    await expect(cambiar()).rejects.toThrow();

    // Lo que se quedó apuntado no es de ninguna contraseña que valga.
    await cerrarYAbrir();
    await reanudarSesion();
    await expect(confirmar()).resolves.toBe('alDia');
    expect(await porSubir()).toBeNull();
    await expect(enUnoNuevo(CONTRASENA)).resolves.toBe('listo');
    // Y se puede volver a intentar.
    await reanudarSesion();
    await expect(cambiar()).resolves.toBe('hecho');
    await expect(enUnoNuevo(NUEVA)).resolves.toBe('listo');
  });

  it('si no se puede subir el sobre, se sube después', async () => {
    servidor.fallos = { recuperacion: 'falla' };
    await expect(cambiar()).resolves.toBe('faltaSubir');
    await expect(enUnoNuevo(NUEVA)).resolves.toBe('contrasenaAnterior');

    await reanudarSesion();
    servidor.recibido = [];
    await expect(confirmar()).resolves.toBe('alDia');
    // No se pregunta antes de subirlo: ya se sabía que la contraseña estaba cambiada.
    expect(loQueRecibio()).toEqual(['descargar', 'recuperacion', 'marca', 'dispositivo']);
    expect(await porSubir()).toBeNull();
    await expect(enUnoNuevo(NUEVA)).resolves.toBe('listo');
  });

  it('si se corta al cambiarla y sí llegó, se termina al volver la conexión', async () => {
    servidor.fallos = { cambiar: 'sinRespuesta' };
    await expect(cambiar()).resolves.toBe('noSeSabe');

    await cerrarYAbrir();
    await reanudarSesion();
    servidor.fallos = { marca: 'sinRespuesta' };
    await expect(confirmar()).resolves.toBe('sinRespuesta');
    expect(await porSubir()).toMatchObject({ siSeCambio: true });
    await expect(confirmar()).resolves.toBe('alDia');

    expect(await porSubir()).toBeNull();
    await expect(enUnoNuevo(NUEVA)).resolves.toBe('listo');
  });

  it('si se corta y no llegó, no se cierra con una contraseña que no es', async () => {
    servidor.fallos = { cambiar: 'sinRespuesta', marca: 'falla' };
    await expect(cambiar()).resolves.toBe('noSeSabe');
    servidor.fallos = {};
    const { recuperacion } = servidor;

    await expect(confirmar()).resolves.toBe('alDia');

    expect(servidor.recuperacion).toBe(recuperacion);
    expect(await porSubir()).toBeNull();
    await expect(enUnoNuevo(CONTRASENA)).resolves.toBe('listo');
  });

  it('se puede cambiar dos veces seguidas', async () => {
    await cambiar();
    await expect(cambiar('tercera barca lenta', NUEVA)).resolves.toBe('hecho');
    await expect(enUnoNuevo('tercera barca lenta')).resolves.toBe('listo');
  });

  it('si el sobre seguía con otra anterior, lo arregla antes de empezar', async () => {
    await cambiarContrasena(NUEVA);
    servidor.fallos = { recuperacion: 'falla' };
    await entrar(NUEVA);

    servidor.fallos = { cambiar: 'falla' };
    await expect(cambiar('tercera barca lenta', NUEVA)).rejects.toThrow();

    // No salió, y aun así está mejor que antes: ya no pide la primera.
    await expect(enUnoNuevo(NUEVA)).resolves.toBe('listo');
  });

  it('si en otro teléfono se empezó de nuevo, pide entrar antes y no pisa nada', async () => {
    await cambiarContrasena(NUEVA);
    await coger('segundo');
    await pideLaAnterior(await entrar(NUEVA)).empezarDeNuevo();
    const { secreto, recuperacion } = servidor;
    await coger('primero');
    await reanudarSesion();

    await expect(cambiar('tercera barca lenta', NUEVA)).rejects.toMatchObject({
      claveMensaje: 'errores.cuenta.vuelveAEntrar',
    });

    expect(servidor).toMatchObject({ secreto, recuperacion });
    expect(seLee(nota)).toBe(true);
  });

  it.each([
    ['mientras se comprueba la actual', () => (servidor.alHacer = bloquearSesion)],
    [
      'mientras se prepara la nueva',
      () => (servidor.alDerivar = (cual) => (cual === NUEVA ? bloquearSesion() : undefined)),
    ],
  ])('si se bloquea %s, lo dice y no cambia nada', async (_cuando, preparar) => {
    const { secreto, recuperacion } = servidor;
    preparar();

    await expect(cambiar()).rejects.toMatchObject({
      claveMensaje: 'errores.cuenta.bloqueadaAMitad',
    });

    expect(servidor).toMatchObject({ secreto, recuperacion });
    expect(await porSubir()).toBeNull();
  });

  it('si se bloquea cuando ya se está cambiando, termina igual', async () => {
    servidor.alHacer = (que) => (que === 'cambiar' ? bloquearSesion() : undefined);
    await expect(cambiar()).resolves.toBe('hecho');
    await expect(enUnoNuevo(NUEVA)).resolves.toBe('listo');
  });

  it('si entretanto cerró sesión, ni la cambia ni vuelve a abrirle la cuenta', async () => {
    const { secreto } = servidor;
    servidor.alDerivar = (cual) => (cual === NUEVA ? borrarCuentaLocal() : undefined);

    await expect(cambiar()).rejects.toThrow();

    expect(servidor.secreto).toBe(secreto);
    expect(await leerCuentaLocal()).toBeNull();
  });

  it('si ese correo ya es de otra cuenta, sale sin tocarla', async () => {
    const { secreto, recuperacion } = servidor;
    servidor.dueno = { id: 'usuario-2', correo: USUARIO.correo };

    await expect(cambiar()).rejects.toMatchObject({ claveMensaje: 'errores.autenticacion' });

    expect(servidor).toMatchObject({ secreto, recuperacion, sesion: null });
  });

  it('una comprobación que empieza a mitad no tira la única copia del sobre', async () => {
    // Es lo que pasa al desbloquear mientras se cambia. La contraseña llega, pero la
    // respuesta se pierde: el sobre nuevo solo está en este teléfono.
    let comprobando: Promise<unknown> = Promise.resolve();
    servidor.alLlegarLaNueva = async () => {
      servidor.alLlegarLaNueva = null;
      comprobando = confirmar();
      await unRato();
    };
    servidor.fallos = { cambiar: 'sinRespuesta' };

    await expect(cambiar()).resolves.toBe('noSeSabe');
    await expect(comprobando).resolves.toBe('alDia');

    expect(await porSubir()).toBeNull();
    await expect(enUnoNuevo(NUEVA)).resolves.toBe('listo');
  });

  it('se puede salir aunque haya una comprobación que no acaba', async () => {
    let contestar: () => void = () => undefined;
    servidor.alDescargar = () => {
      servidor.alDescargar = null;
      return new Promise<void>((resolver) => (contestar = resolver));
    };
    const comprobando = confirmar();
    await unRato();

    await salir();
    expect(await leerCuentaLocal()).toBeNull();

    contestar();
    await comprobando;
    // Y al acabar no le vuelve a abrir la cuenta.
    expect(await leerCuentaLocal()).toBeNull();
  });

  it('una comprobación que ya estaba en marcha no tira lo que se acaba de apuntar', async () => {
    const apuntado = { ...servidor.recuperacion!, enLugarDe: 'x', siSeCambio: true };
    let apuntar: Promise<unknown> = Promise.resolve();
    servidor.alHacer = (que) => {
      if (que === 'dispositivo') apuntar = guardarSobrePorSubir(USUARIO.id, apuntado);
    };

    await expect(confirmar()).resolves.toBe('alDia');
    await apuntar;

    expect(await porSubir()).toEqual(apuntado);
  });
});

describe('cambiar el correo estando dentro', () => {
  const OTRO = 'otra.direccion@ejemplo.test';
  const YA_CON_EL = { id: USUARIO.id, correo: OTRO };
  let nota: Escrito;
  beforeEach(async () => {
    await crear();
    nota = escribir('de antes');
    servidor.recibido = [];
  });
  const pedir = (contrasena = CONTRASENA, correo = OTRO) =>
    pedirCambioDeCorreo(DEPENDENCIAS, USUARIO, { correo, contrasena });
  const confirmarCodigo = (codigo = '111111', en: 'nuevo' | 'actual' = 'nuevo') =>
    confirmarCambioDeCorreo(USUARIO, { en, codigo });
  const ponerseAlDia = async () =>
    confirmarCuenta(DEPENDENCIAS, await terminarCambioDeCorreo(USUARIO));
  const guardado = async () => {
    const { usuario, correoPorCambiar, sobrePorSubir } = (await leerCuentaLocal())!;
    return { correo: usuario.correo, correoPorCambiar, sobrePorSubir };
  };
  const NADA_A_MEDIAS = { correo: OTRO, correoPorCambiar: null, sobrePorSubir: null };

  /** Un teléfono recién comprado: ¿basta con este correo y la contraseña de siempre? */
  async function enUnoNuevo(correo: string): Promise<SiguientePaso['tipo'] | 'noEntra'> {
    const antes = enLaMano;
    await coger(`nuevo-${Object.keys(telefonos).length}`);
    const paso = await entrarConCuenta(DEPENDENCIAS, { correo, contrasena: CONTRASENA }).catch(
      () => null,
    );
    if (paso?.tipo === 'listo') expect(seLee(nota)).toBe(true);
    await coger(antes);
    return paso?.tipo ?? 'noEntra';
  }

  it('desde entonces se entra con el nuevo y la misma contraseña', async () => {
    await expect(pedir()).resolves.toEqual({ tipo: 'porConfirmar' });
    await expect(confirmarCodigo()).resolves.toEqual({ tipo: 'hecho', usuario: YA_CON_EL });
    await expect(ponerseAlDia()).resolves.toBe('alDia');

    expect(seLee(nota)).toBe(true);
    expect(await guardado()).toEqual(NADA_A_MEDIAS);
    await expect(enUnoNuevo(OTRO)).resolves.toBe('listo');
    await expect(enUnoNuevo(USUARIO.correo)).resolves.toBe('noEntra');
    // Y sin tener que probar con el correo de antes.
    expect(servidor.derivadasDelSobre).toBe(0);
  });

  it('mientras no llega el código no cambia nada', async () => {
    const { secreto, recuperacion } = servidor;
    await pedir();

    await expect(ponerseAlDia()).resolves.toBe('alDia');

    expect(servidor).toMatchObject({ secreto, recuperacion, correo: USUARIO.correo });
    await expect(enUnoNuevo(USUARIO.correo)).resolves.toBe('listo');
    // Y al volver se sigue donde estaba, aunque se haya cerrado la aplicación.
    await cerrarYAbrir();
    await reanudarSesion();
    await expect(correoPorConfirmar(USUARIO.id)).resolves.toBe(OTRO);
    await expect(confirmarCodigo()).resolves.toMatchObject({ tipo: 'hecho' });
  });

  it('primero el correo, después el secreto y al final el sobre', async () => {
    await pedir();
    expect(loQueRecibio()).toEqual(['entrar', 'dispositivo', 'descargar', 'pedirCorreo']);
    servidor.recibido = [];
    await confirmarCodigo();
    expect(loQueRecibio()).toEqual(['codigo', 'marca', 'entrar', 'cambiar']);
    servidor.recibido = [];
    await ponerseAlDia();

    expect(loQueRecibio()).toEqual(['descargar', 'recuperacion', 'marca', 'dispositivo']);
    expect(servidor.marca).toBe(servidor.recuperacion?.nonceBase64);
  });

  it('al servidor no le llega la contraseña, y en el teléfono tampoco se guarda', async () => {
    await pedir();
    const enElTelefono = JSON.stringify([...almacen]);
    await confirmarCodigo();
    await ponerseAlDia();

    const todo = JSON.stringify(servidor.recibido) + enElTelefono;
    expect(todo).not.toContain(CONTRASENA);
    expect(todo).not.toContain(Buffer.from(CONTRASENA).toString('base64'));
    // Lo que hacía falta para terminar ya no está.
    expect(JSON.stringify([...almacen])).not.toContain('Q1.');
  });

  it('si el proyecto lo pide, hace falta también el código del correo de ahora', async () => {
    servidor.dosCodigos = true;
    await pedir();

    await expect(confirmarCodigo()).resolves.toEqual({ tipo: 'faltaElOtro' });
    expect(servidor.correo).toBe(USUARIO.correo);
    await expect(confirmarCodigo('222222', 'actual')).resolves.toMatchObject({ tipo: 'hecho' });

    await ponerseAlDia();
    await expect(enUnoNuevo(OTRO)).resolves.toBe('listo');
  });

  it('si el proyecto no comprueba los correos, cambia al pedirlo', async () => {
    servidor.sinComprobarCorreos = true;
    await expect(pedir()).resolves.toEqual({ tipo: 'hecho', usuario: YA_CON_EL });
    await ponerseAlDia();
    await expect(enUnoNuevo(OTRO)).resolves.toBe('listo');
  });

  it('se puede pedir otro código sin volver a escribir la contraseña', async () => {
    await pedir();
    servidor.recibido = [];
    servidor.codigos = {};

    await expect(pedirOtroCodigo(USUARIO)).resolves.toEqual({ tipo: 'porConfirmar' });

    expect(servidor.recibido).toEqual([{ que: 'pedirCorreo', datos: OTRO }]);
    await expect(confirmarCodigo()).resolves.toMatchObject({ tipo: 'hecho' });
  });

  it('los otros teléfonos salen, y con el correo nuevo lo conservan todo', async () => {
    await coger('segundo');
    await entrar();
    const delSegundo = escribir('del segundo');
    await coger('primero');
    await reanudarSesion();
    await pedir();
    await confirmarCodigo();
    await ponerseAlDia();

    await coger('segundo');
    await reanudarSesion();
    await expect(confirmar()).resolves.toBe('cerrada');
    await salir();
    await expect(
      entrarConCuenta(DEPENDENCIAS, { correo: OTRO, contrasena: CONTRASENA }),
    ).resolves.toMatchObject({ tipo: 'listo' });
    expect([seLee(nota), seLee(delSegundo)]).toEqual([true, true]);
  });

  describe('lo que se corta a mitad', () => {
    it.each(['falla', 'sinRespuesta'] as const)(
      'entre el correo y el secreto (%s): se termina al volver',
      async (fallo) => {
        await pedir();
        servidor.fallos = { cambiar: fallo };
        await expect(confirmarCodigo()).resolves.toEqual({ tipo: 'faltaTerminar' });

        await cerrarYAbrir();
        await reanudarSesion();
        await expect(ponerseAlDia()).resolves.toBe('alDia');

        expect(await guardado()).toEqual(NADA_A_MEDIAS);
        await expect(enUnoNuevo(OTRO)).resolves.toBe('listo');
        // Con el sobre ya subido: no hubo que buscar la sal de antes.
        expect(servidor.derivadasDelSobre).toBe(0);
      },
    );

    it('sin cobertura justo al terminar: no se da la contraseña por cambiada', async () => {
      await pedir();
      servidor.fallos = { entrar: 'falla' };
      await expect(confirmarCodigo()).resolves.toEqual({ tipo: 'faltaTerminar' });
      await expect(correoPorConfirmar(USUARIO.id)).resolves.toBe(OTRO);

      await ponerseAlDia();
      await expect(enUnoNuevo(OTRO)).resolves.toBe('listo');
    });

    it('al preguntar cómo ha quedado', async () => {
      await pedir();
      servidor.fallos = { marca: 'falla' };
      await expect(confirmarCodigo()).resolves.toEqual({ tipo: 'faltaTerminar' });

      await expect(terminarCambioDeCorreo(USUARIO)).resolves.toEqual(YA_CON_EL);
    });

    it('si se confirmó desde un enlace, se termina al abrir la aplicación', async () => {
      await pedir();
      servidor.correo = OTRO;

      await cerrarYAbrir();
      await reanudarSesion();
      await expect(ponerseAlDia()).resolves.toBe('alDia');
      await expect(enUnoNuevo(OTRO)).resolves.toBe('listo');
    });

    it('antes de subir el sobre: en otro teléfono se abre igual, y lo deja bien', async () => {
      await pedir();
      await confirmarCodigo();

      // La misma contraseña con el correo de antes. No se le pregunta por ninguna.
      await expect(enUnoNuevo(OTRO)).resolves.toBe('listo');
      expect(servidor.derivadasDelSobre).toBe(1);
      await expect(enUnoNuevo(OTRO)).resolves.toBe('listo');
      expect(servidor.derivadasDelSobre).toBe(1);
    });

    it('si se pierde el teléfono justo ahí, basta con «Olvidé mi contraseña»', async () => {
      await pedir();
      servidor.correo = OTRO;
      await expect(enUnoNuevo(OTRO)).resolves.toBe('noEntra');

      const { derivarDeContrasena } = jest.requireMock('@shared/services/crypto/contrasena');
      servidor.secreto = (
        await derivarDeContrasena({ correo: OTRO, contrasena: NUEVA })
      ).secretoDeAcceso;
      await coger('nuevo');
      const paso = await entrarConCuenta(DEPENDENCIAS, { correo: OTRO, contrasena: NUEVA });
      await expect(pideLaAnterior(paso).conAnterior(CONTRASENA)).resolves.toMatchObject({
        tipo: 'listo',
      });
      expect(seLee(nota)).toBe(true);
    });
  });

  it('con el correo de siempre no se prueba dos veces, que cuesta segundos', async () => {
    await cambiarContrasena(NUEVA);
    await coger('nuevo');
    const paso = await entrar(NUEVA);

    expect(paso.tipo).not.toBe('listo');
    expect(servidor.derivadasDelSobre).toBe(0);
    await pideLaAnterior(paso).conAnterior(CONTRASENA);
    expect(servidor.derivadasDelSobre).toBe(1);
  });

  it('sin la contraseña no se pide nada', async () => {
    await expect(pedir('otra que no es')).rejects.toMatchObject({
      claveMensaje: 'autenticacion.cambiar.noEsLaActual',
    });
    expect(loQueRecibio()).toEqual(['entrar']);
    await expect(correoPorConfirmar(USUARIO.id)).resolves.toBeNull();
  });

  it('una contraseña que se parece al correo nuevo no cierra bien', async () => {
    await expect(pedir(CONTRASENA, `${CONTRASENA}@ejemplo.test`)).rejects.toMatchObject({
      claveMensaje: 'autenticacion.cambiarCorreo.contrasenaParecida',
    });
    expect(loQueRecibio()).not.toContain('pedirCorreo');
  });

  it('si el servidor lo rechaza no queda nada a medias', async () => {
    const rechazo = (codigo: string, claveMensaje: string) =>
      new ErrorApp({ codigo, categoria: 'autenticacion', claveMensaje, puedeReintentarse: false });
    servidor.fallos = { pedirCorreo: rechazo('CORREO_YA_REGISTRADO', 'errores.x') };
    await expect(pedir()).rejects.toMatchObject({
      claveMensaje: 'autenticacion.cambiarCorreo.yaEnUso',
    });
    await expect(correoPorConfirmar(USUARIO.id)).resolves.toBeNull();

    servidor.fallos = { pedirCorreo: rechazo('DEMASIADOS_INTENTOS', 'errores.y') };
    await expect(pedir()).rejects.toMatchObject({ claveMensaje: 'errores.y' });
    await expect(correoPorConfirmar(USUARIO.id)).resolves.toBeNull();
    await expect(confirmarCodigo()).rejects.toMatchObject({
      claveMensaje: 'autenticacion.cambiarCorreo.empiezaDeNuevo',
    });
  });

  it.each([
    'sinRespuesta' as const,
    new ErrorApp({
      codigo: 'SIN_CONEXION',
      categoria: 'conectividad',
      claveMensaje: 'errores.cuenta.sinConexion',
      puedeReintentarse: true,
    }),
  ])(
    'si se pierde la respuesta, el código puede haber salido: se sigue esperando',
    async (como) => {
      servidor.fallos = { pedirCorreo: como };
      await expect(pedir()).rejects.toThrow();
      await expect(correoPorConfirmar(USUARIO.id)).resolves.toBe(OTRO);

      await pedirOtroCodigo(USUARIO);
      await expect(correoPorConfirmar(USUARIO.id)).resolves.toBe(OTRO);
      await expect(confirmarCodigo()).resolves.toMatchObject({ tipo: 'hecho' });
    },
  );

  it('con la contraseña cambiada después, no se deshace', async () => {
    await pedir();
    // Desde aquí: se olvida de lo que tenía a medias.
    await cambiarDesdeDentro(DEPENDENCIAS, USUARIO, { actual: CONTRASENA, nueva: NUEVA });
    await expect(correoPorConfirmar(USUARIO.id)).resolves.toBeNull();

    // Desde otro sitio: se nota al ir a terminar.
    await pedirCambioDeCorreo(DEPENDENCIAS, USUARIO, { correo: OTRO, contrasena: NUEVA });
    servidor.correo = OTRO;
    servidor.secreto = 'Q1.otra';
    servidor.recibido = [];
    await expect(terminarCambioDeCorreo(USUARIO)).resolves.toEqual(YA_CON_EL);
    expect(servidor.secreto).toBe('Q1.otra');
    expect(loQueRecibio()).not.toContain('cambiar');
    expect(await guardado()).toMatchObject({ correo: OTRO, correoPorCambiar: null });
  });

  it('pasado un día ya no hay código que valga, y no se guarda nada', async () => {
    const reloj = jest.spyOn(Date, 'now');
    const ahora = Date.now();
    reloj.mockReturnValue(ahora);
    await pedir();
    const HORAS = 60 * 60 * 1000;

    reloj.mockReturnValue(ahora + 23 * HORAS);
    await terminarCambioDeCorreo(USUARIO);
    await expect(correoPorConfirmar(USUARIO.id)).resolves.toBe(OTRO);

    reloj.mockReturnValue(ahora + 25 * HORAS);
    await expect(correoPorConfirmar(USUARIO.id)).resolves.toBeNull();
    await expect(pedirOtroCodigo(USUARIO)).rejects.toMatchObject({
      claveMensaje: 'autenticacion.cambiarCorreo.empiezaDeNuevo',
    });
    await terminarCambioDeCorreo(USUARIO);
    reloj.mockRestore();
    expect((await guardado()).correoPorCambiar).toBeNull();
  });

  it('un sobre que quedara por subir de antes no echa a nadie', async () => {
    // Se cortó al cambiar la contraseña, y llegó.
    servidor.fallos = { cambiar: 'sinRespuesta' };
    await cambiarDesdeDentro(DEPENDENCIAS, USUARIO, { actual: CONTRASENA, nueva: NUEVA });

    await pedir(NUEVA);
    await expect(ponerseAlDia()).resolves.toBe('alDia');
    await confirmarCodigo();
    await expect(ponerseAlDia()).resolves.toBe('alDia');
  });

  it('una comprobación que iba a medias no devuelve el correo de antes', async () => {
    await pedir();
    let confirmando: Promise<unknown> = Promise.resolve();
    servidor.alDescargar = async () => {
      servidor.alDescargar = null;
      confirmando = confirmarCodigo();
      await unRato();
    };
    // Empezó con el de antes, y el código se escribe antes de que acabe.
    await confirmar();
    await expect(confirmando).resolves.toMatchObject({ tipo: 'hecho' });
    expect((await guardado()).correo).toBe(OTRO);
    // Y quien pregunte con el de antes se entera.
    await expect(terminarCambioDeCorreo(USUARIO)).resolves.toEqual(YA_CON_EL);
  });

  it('si mientras tanto salió, no se le vuelve a abrir la cuenta', async () => {
    await pedir();
    servidor.correo = OTRO;
    servidor.alHacer = (que) => {
      if (que === 'cambiar') void borrarCuentaLocal();
    };
    await terminarCambioDeCorreo(USUARIO);
    await expect(leerCuentaLocal()).resolves.toBeNull();
  });

  it('lo de otra persona no se toca', async () => {
    await pedir();
    servidor.recibido = [];
    const otra = { id: 'usuario-2', correo: 'otra@ejemplo.test' };

    await expect(terminarCambioDeCorreo(otra)).resolves.toBe(otra);
    await expect(correoPorConfirmar(otra.id)).resolves.toBeNull();
    expect(servidor.recibido).toEqual([]);
  });
});

describe('teléfono al que se le retira el acceso', () => {
  let nota: Escrito;
  /** El identificador del que se tiene en la mano. */
  const instalacion = () => {
    const [ultima] = servidor.instalaciones.slice(-1);
    if (ultima === undefined) throw new Error('no se ha dado de alta ninguno');
    return ultima;
  };
  beforeEach(async () => {
    await crear();
    nota = escribir('de antes');
    servidor.recibido = [];
  });
  /** Lo que hace la aplicación cuando se le dice que está retirado. */
  async function echar(): Promise<void> {
    await expect(confirmar()).resolves.toBe('retirada');
    await olvidarEsteDispositivo(USUARIO.id);
  }

  it('se entera al anunciarse', async () => {
    servidor.retirados = [instalacion()];
    await expect(confirmar()).resolves.toBe('retirada');
  });

  it('se entera si el servidor le cierra las tablas', async () => {
    servidor.alHacer = (que) => {
      if (que !== 'descargar') return;
      throw new ErrorApp({
        codigo: 'REST_401',
        categoria: 'autenticacion',
        claveMensaje: 'errores.autenticacion',
        puedeReintentarse: false,
        contexto: { codigoPostgrest: 'PT401' },
      });
    };
    await expect(confirmar()).resolves.toBe('retirada');
  });

  it('se entera con la sesión ya cerrada', async () => {
    servidor.sesion = null;
    servidor.retirados = [instalacion()];
    await expect(confirmar()).resolves.toBe('retirada');
  });

  it('una sesión que se cierra por otra cosa no es eso', async () => {
    servidor.sesion = null;
    await expect(confirmar()).resolves.toBe('cerrada');
    // Tampoco si no se puede averiguar: la clave puede hacer falta.
    servidor.fallos = { meRetiraron: 'falla' };
    await expect(confirmar()).resolves.toBe('cerrada');
  });

  it('no queda nada con lo que abrir lo que hay en él', async () => {
    servidor.retirados = [instalacion()];
    await echar();

    expect(estaDesbloqueada()).toBe(false);
    await expect(leerClaveMaestra(USUARIO.id)).resolves.toBeNull();
    await expect(reanudarSesion()).resolves.toEqual({ tipo: 'sinSesion' });
  });

  it('su dueño puede volver con la contraseña, como un dispositivo nuevo', async () => {
    const perdido = instalacion();
    servidor.retirados = [perdido];
    await echar();

    await expect(entrar()).resolves.toEqual({ ...LISTO, dispositivoId: 'dispositivo-1' });

    expect(seLee(nota)).toBe(true);
    expect(instalacion()).not.toBe(perdido);
    // Y ya es uno más: no vuelve a salir.
    await expect(confirmar()).resolves.toBe('alDia');
  });

  it('no puede cambiar la contraseña', async () => {
    const { secreto } = servidor;
    servidor.retirados = [instalacion()];

    await expect(
      cambiarDesdeDentro(DEPENDENCIAS, USUARIO, { actual: CONTRASENA, nueva: NUEVA }),
    ).rejects.toMatchObject({ codigo: 'DISPOSITIVO_RETIRADO' });

    expect(servidor.secreto).toBe(secreto);
  });
});

describe('contraseña cambiada desde un teléfono nuevo', () => {
  let nota: Escrito;

  beforeEach(async () => {
    await crear();
    nota = escribir('de antes');
    await coger('nuevo');
    await cambiarContrasena(NUEVA);
  });

  it('pide la anterior, y con ella se abre todo', async () => {
    const paso = pideLaAnterior(await entrar(NUEVA));
    expect(estaDesbloqueada()).toBe(false);
    expect(await leerCuentaLocal()).toBeNull();

    await expect(paso.conAnterior(CONTRASENA)).resolves.toEqual(LISTO);
    expect(seLee(nota)).toBe(true);

    // Y solo se pide una vez en la vida: el siguiente teléfono ya no.
    await coger('otro más');
    await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
    expect(seLee(nota)).toBe(true);
  });

  it('si no es esa lo dice, no abre nada y se puede repetir', async () => {
    const paso = pideLaAnterior(await entrar(NUEVA));

    await expect(paso.conAnterior('no era esta tampoco')).rejects.toMatchObject({
      claveMensaje: 'errores.cuenta.contrasenaAnteriorNoAbre',
    });
    expect(estaDesbloqueada()).toBe(false);

    await expect(paso.conAnterior(CONTRASENA)).resolves.toEqual(LISTO);
  });

  it('entrar en el otro teléfono lo arregla sin la anterior', async () => {
    // Es lo que recomienda la pantalla, así que tiene que ser verdad.
    const paso = pideLaAnterior(await entrar(NUEVA));
    await coger('primero');
    await entrar(NUEVA);
    await coger('nuevo');

    await expect(paso.conAnterior('ni idea')).resolves.toEqual(LISTO);
    expect(seLee(nota)).toBe(true);
  });

  it('empezar de nuevo no pisa lo que se arregló mientras tanto', async () => {
    const paso = pideLaAnterior(await entrar(NUEVA));
    await coger('primero');
    await entrar(NUEVA);
    const antes = servidor.recuperacion;
    await coger('nuevo');

    await expect(paso.empezarDeNuevo()).resolves.toEqual(LISTO);

    expect(servidor.recuperacion).toBe(antes);
    expect(seLee(nota)).toBe(true);
  });

  describe('si se empieza de nuevo', () => {
    let despues: Escrito;

    beforeEach(async () => {
      await expect(pideLaAnterior(await entrar(NUEVA)).empezarDeNuevo()).resolves.toEqual(LISTO);
      despues = escribir('de después');
    });

    it('la cuenta sigue, y lo de antes queda cerrado pero no se borra', async () => {
      expect(seLee(despues)).toBe(true);
      expect(seLee(nota)).toBe(false);

      await coger('otro más');
      await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
      expect(seLee(despues)).toBe(true);
      expect(seLee(nota)).toBe(false);
    });

    it('cuando entra el teléfono de antes, vuelve a leerse en todos', async () => {
      await coger('primero');
      await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
      expect([seLee(nota), seLee(despues)]).toEqual([true, true]);
      const desdeElPrimero = escribir('otra vez en el primero');
      await cerrarYAbrir();
      await reanudarSesion();
      expect([seLee(nota), seLee(despues)]).toEqual([true, true]);

      await coger('nuevo');
      await reanudarSesion();
      await expect(confirmar()).resolves.toBe('alDia');
      expect([nota, despues, desdeElPrimero].map(seLee)).toEqual([true, true, true]);

      await coger('otro más');
      await entrar(NUEVA);
      expect([nota, despues, desdeElPrimero].map(seLee)).toEqual([true, true, true]);
    });

    it('si no puede poner a salvo la clave de antes, no la pierde', async () => {
      await coger('primero');
      servidor.fallos = { sobres: 'falla' };
      await expect(entrar(NUEVA)).rejects.toThrow('falla sobres');

      await cerrarYAbrir();
      await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
      expect([seLee(nota), seLee(despues)]).toEqual([true, true]);
    });

    it('y se puede haber empezado de nuevo más de una vez', async () => {
      await coger('tercero');
      await cambiarContrasena('tercera contraseña elegida');
      await pideLaAnterior(await entrar('tercera contraseña elegida')).empezarDeNuevo();
      const ultima = escribir('la última');

      for (const telefono of ['nuevo', 'primero', 'tercero']) {
        await coger(telefono);
        await entrar('tercera contraseña elegida');
      }

      expect([nota, despues, ultima].map(seLee)).toEqual([true, true, true]);
    });
  });
});

describe('al abrir la aplicación', () => {
  it('sin nadie dentro, manda a entrar sin preguntar al servidor', async () => {
    await expect(reanudarSesion()).resolves.toEqual({ tipo: 'sinSesion' });
    expect(servidor.recibido).toEqual([]);
  });

  it('abre con lo que hay en el teléfono sin preguntar al servidor', async () => {
    await crear();
    const nota = escribir('hola');
    await cerrarYAbrir();
    servidor.recibido = [];

    await expect(reanudarSesion()).resolves.toEqual({ ...LISTO, porConfirmar: true });

    expect(seLee(nota)).toBe(true);
    expect(servidor.recibido).toEqual([]);
  });

  it('con sesión pero sin nada con qué abrir, pide la contraseña', async () => {
    // La clave solo puede volver con ella.
    await crear();
    await cerrarYAbrir();
    almacen.clear();

    await expect(reanudarSesion()).resolves.toEqual({
      tipo: 'volverAEntrar',
      correo: USUARIO.correo,
    });
    expect(estaDesbloqueada()).toBe(false);
  });

  it('una copia que no abre no deja a nadie atascado', async () => {
    await crear();
    await cerrarYAbrir();
    almacen.delete(`qfaith.clave_maestra.${USUARIO.id}`);

    await expect(reanudarSesion()).resolves.toMatchObject({ tipo: 'volverAEntrar' });
    await expect(entrar()).resolves.toEqual(LISTO);
  });

  describe('con el bloqueo puesto', () => {
    beforeEach(async () => {
      await crear();
      await cerrarYAbrir();
      await guardarAjustesBloqueo(USUARIO.id, { pedirAlAbrir: true, segundosDeEspera: 0 });
    });

    it('se detiene antes de abrir las claves, y después sigue', async () => {
      await expect(reanudarSesion()).resolves.toEqual({ tipo: 'bloqueada', usuario: USUARIO });
      expect(estaDesbloqueada()).toBe(false);

      await expect(reabrirSesion(USUARIO.id)).resolves.toMatchObject({ tipo: 'listo' });
      expect(estaDesbloqueada()).toBe(true);
    });

    it('tras un bloqueo por inactividad se reabre sin conexión', async () => {
      await reanudarSesion({ identificado: true });
      const nota = escribir('hola');
      servidor.recibido = [];
      bloquearSesion();
      expect(estaDesbloqueada()).toBe(false);

      await expect(reabrirSesion(USUARIO.id)).resolves.toEqual({ tipo: 'reabierta' });

      expect(seLee(nota)).toBe(true);
      expect(servidor.recibido).toEqual([]);
    });
  });
});

describe('confirmar con el servidor', () => {
  beforeEach(async () => {
    await crear();
  });

  const comprobar = () =>
    (
      jest.requireMock('@shared/services/auth/servicioAutenticacion') as {
        comprobarSesion: jest.Mock;
      }
    ).comprobarSesion;

  it('sin respuesta no echa a nadie ni toca la copia', async () => {
    const copia = await leerCuentaLocal();
    comprobar().mockResolvedValueOnce({ tipo: 'sinRespuesta' });

    await expect(confirmar()).resolves.toBe('sinRespuesta');
    expect(await leerCuentaLocal()).toEqual(copia);
  });

  it('distingue una sesión que el servidor ha cerrado', async () => {
    servidor.sesion = null;

    await expect(confirmar()).resolves.toBe('cerrada');
  });

  it('la sesión de otra persona no confirma esta cuenta', async () => {
    servidor.sesion = { id: 'otra', correo: 'otra@ejemplo.test' };
    servidor.recibido = [];

    await expect(confirmar()).resolves.toBe('cerrada');
    expect(servidor.recibido).toEqual([]);
  });

  it('un fallo a medias no cuenta como cerrada', async () => {
    const copia = await leerCuentaLocal();
    servidor.fallos = { descargar: 'falla' };

    await expect(confirmar()).resolves.toBe('sinRespuesta');
    expect(await leerCuentaLocal()).toEqual(copia);
  });

  it('no tira una clave porque el servidor no la mencione', async () => {
    // Puede ser la única copia que queda de lo que se escribió con ella.
    const [soloAqui] = servidor.sobres.splice(0, 1);

    await expect(confirmar()).resolves.toBe('alDia');

    expect((await leerCuentaLocal())?.sobres).toContainEqual(soloAqui);
  });

  it('si cerró sesión mientras tanto, no vuelve a guardar la cuenta', async () => {
    const hacer = servidor.hacer.bind(servidor);
    servidor.hacer = (que, datos, efecto) => {
      if (que === 'dispositivo') void borrarCuentaLocal();
      hacer(que, datos, efecto);
    };
    try {
      await confirmar();
    } finally {
      servidor.hacer = hacer;
    }

    expect(await leerCuentaLocal()).toBeNull();
  });
});

describe('módulos que no existían al crear la cuenta', () => {
  // Cada módulo cifra con su propia clave. Una cuenta de antes no tiene la de
  // los nuevos, y la crea este teléfono: envolverla exige una clave que no sale
  // de aquí.
  const esDePlanes = (sobre: SobreClavePersistido) => sobre.dominio === 'planes';

  beforeEach(async () => {
    await crear();
    servidor.sobres = servidor.sobres.filter((sobre) => !esDePlanes(sobre));
    await coger('segundo');
    servidor.recibido = [];
  });

  it('al entrar se crea su clave, se sube y después se usa', async () => {
    const enUsoAlSubir: boolean[] = [];
    servidor.alSubirSobres = () => {
      try {
        claveDeDominio('planes');
        enUsoAlSubir.push(true);
      } catch {
        enUsoAlSubir.push(false);
      }
    };

    await expect(entrar()).resolves.toEqual(LISTO);

    // Usarla antes sería escribir con una clave que puede no existir mañana.
    expect(enUsoAlSubir).toEqual([false]);
    const enElServidor = servidor.sobres.find(esDePlanes);
    expect(claveDeDominio('planes').keyId).toBe(enElServidor?.keyId);
    expect((await leerCuentaLocal())?.sobres).toContainEqual(enElServidor);
  });

  it('si no se puede subir, se entra igual y esa clave no se usa', async () => {
    servidor.fallos = { sobres: 'falla' };

    await expect(entrar()).resolves.toEqual(LISTO);

    expect(() => claveDeDominio('planes')).toThrow();
    expect((await leerCuentaLocal())?.sobres.some(esDePlanes)).toBe(false);
    expect(claveDeDominio('diario')).toBeDefined();

    // Y se arregla solo cuando hay conexión.
    await expect(confirmar()).resolves.toBe('alDia');
    expect(claveDeDominio('planes')).toBeDefined();
    expect((await leerCuentaLocal())?.sobres.some(esDePlanes)).toBe(true);
  });

  it('si otro teléfono ya la creó, se usa la suya', async () => {
    servidor.fallos = { sobres: 'falla' };
    await entrar();
    await coger('tercero');
    await entrar();
    const suya = servidor.sobres.find(esDePlanes)?.keyId;

    await coger('segundo');
    await reanudarSesion();
    await confirmar();

    expect(claveDeDominio('planes').keyId).toBe(suya);
    expect(servidor.sobres.filter(esDePlanes)).toHaveLength(1);
  });

  it('si no falta ninguna no se sube nada', async () => {
    await entrar();
    servidor.recibido = [];

    await confirmar();

    expect(loQueRecibio()).not.toContain('sobres');
  });
});

describe('salida', () => {
  beforeEach(async () => {
    await crear();
  });

  it('cerrar sesión descarta lo que hay en memoria, pero no la clave del teléfono', async () => {
    // Es lo que permite cambiar la contraseña desde aquí sin perder nada.
    const nota = escribir('hola');
    await salir();

    expect(estaDesbloqueada()).toBe(false);
    expect(servidor.sesion).toBeNull();
    await cambiarContrasena(NUEVA);
    await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
    expect(seLee(nota)).toBe(true);
  });

  it('olvidar el dispositivo sí la borra', async () => {
    await olvidarEsteDispositivo(USUARIO.id);

    expect(almacen.has(`qfaith.clave_maestra.${USUARIO.id}`)).toBe(false);
    expect(servidor.sesion).toBeNull();
  });

  it.each([
    ['salir', () => salir()],
    ['olvidar el dispositivo', () => olvidarEsteDispositivo(USUARIO.id)],
  ])('%s borra la copia aunque el servidor falle', async (_caso, accion) => {
    servidor.fallos = { cerrarSesion: 'falla' };

    await expect(accion()).rejects.toThrow();

    expect(await leerCuentaLocal()).toBeNull();
    expect(estaDesbloqueada()).toBe(false);
  });

  it.each([
    ['salir', salir],
    [
      'olvidar el dispositivo',
      (salida: DependenciasSalida) => olvidarEsteDispositivo(USUARIO.id, salida),
    ],
  ])('%s retira los avisos programados', async (_caso, accion) => {
    // No es limpieza, es privacidad: «tu momento de oración» a las diez
    // seguiría apareciendo en la pantalla bloqueada de un teléfono compartido.
    const olvidarTodo = jest.fn(async () => undefined);

    await accion({ notificaciones: { olvidarTodo } });

    expect(olvidarTodo).toHaveBeenCalled();
  });

  it('la sesión del servidor aguanta hasta que sube lo que falta; aquí se cierra ya', async () => {
    let acabar: () => void = () => undefined;
    const saliendo = salir({ ultimaRonda: new Promise((resolver) => (acabar = resolver)) });
    await new Promise((resolver) => setTimeout(resolver, 0));

    expect(estaDesbloqueada()).toBe(false);
    expect(await leerCuentaLocal()).toBeNull();
    expect(servidor.sesion).not.toBeNull();

    acabar();
    await saliendo;
    expect(servidor.sesion).toBeNull();
  });

  it('si no se pueden retirar, se sale igual', async () => {
    // Quedarse dentro por no haber podido cancelar un recordatorio sería el
    // peor de los dos males.
    const olvidarTodo = async () => {
      throw new Error('el sistema de notificaciones no responde');
    };

    await expect(salir({ notificaciones: { olvidarTodo } })).resolves.toBeUndefined();
    expect(servidor.sesion).toBeNull();
    expect(estaDesbloqueada()).toBe(false);
  });
});

describe('el bloqueo, al entrar sin que la contraseña abra nada', () => {
  // En la pantalla de bloqueo se puede cerrar la sesión. Con el teléfono de otra persona en la
  // mano, eso no puede ser más fácil que identificarse.
  let nota: Escrito;
  const ponerBloqueo = () =>
    guardarAjustesBloqueo(USUARIO.id, { pedirAlAbrir: true, segundosDeEspera: 60 });
  const conGoogle = () => entrarPorPuerta(DEPENDENCIAS, 'google');
  function bloqueadaAMedias(paso: SiguientePaso | null): Required<Bloqueada> {
    if (paso?.tipo !== 'bloqueada' || paso.seguir === undefined) {
      throw new Error(`no se detiene: ${paso?.tipo}`);
    }
    expect(paso.usuario).toEqual(USUARIO);
    expect(estaDesbloqueada()).toBe(false);
    return { ...paso, seguir: paso.seguir };
  }
  beforeEach(async () => {
    await crear();
    nota = escribir('lo más privado');
    await ponerBloqueo();
    await salir();
  });

  it('con Google se detiene, y al identificarse se entra', async () => {
    const { seguir } = bloqueadaAMedias(await conGoogle());
    // Cerrar la aplicación tampoco lo salta: no se ha apuntado que haya nadie dentro.
    await cerrarYAbrir();
    await ponerBloqueo();
    await expect(reanudarSesion()).resolves.toMatchObject({ tipo: 'volverAEntrar' });

    await expect(seguir()).resolves.toEqual(LISTO);
    expect(seLee(nota)).toBe(true);
  });

  it('con «Olvidé mi contraseña» también, y sin haber cambiado nada en el servidor', async () => {
    // El código llega a un correo que está abierto en ese mismo teléfono.
    await cambiarContrasena(NUEVA);
    const { recuperacion } = servidor;

    const { seguir } = bloqueadaAMedias(await entrar(NUEVA));

    // Si ya lo hubiera vuelto a cerrar, bastaría con irse a otro teléfono.
    expect(servidor.recuperacion).toBe(recuperacion);
    await coger('segundo');
    pideLaAnterior(await entrar(NUEVA));
    await coger('primero');
    await ponerBloqueo();
    servidor.sesion = USUARIO;
    await expect(seguir()).resolves.toEqual(LISTO);
    expect(seLee(nota)).toBe(true);
    await coger('segundo');
    await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
  });

  it('si falla después de identificarse, se puede repetir', async () => {
    const { seguir } = bloqueadaAMedias(await conGoogle());
    servidor.fallos = { descargar: 'falla' };

    await expect(seguir()).rejects.toThrow('falla descargar');
    expect(estaDesbloqueada()).toBe(false);
    await expect(seguir()).resolves.toEqual(LISTO);
  });

  it('a quien escribe la que lo abre no se le pide nada más', async () => {
    await expect(entrar()).resolves.toEqual(LISTO);
  });

  it('en un teléfono sin nada con qué identificarse no se detiene', async () => {
    jest
      .mocked(AutenticacionLocal.getEnrolledLevelAsync)
      .mockResolvedValueOnce(AutenticacionLocal.SecurityLevel.NONE);

    await expect(conGoogle()).resolves.toEqual(LISTO);
  });
});

describe('dos personas en el mismo teléfono', () => {
  const OTRA = { id: 'usuario-2', correo: 'otra@ejemplo.test' };

  it('que entre la segunda no le quita a la primera con qué abrir lo suyo', async () => {
    await crear();
    const nota = escribir('lo de la primera');
    await salir();
    const deLaPrimera = {
      sobres: [...servidor.sobres],
      recuperacion: servidor.recuperacion,
      quienDicen: USUARIO,
      correo: USUARIO.correo,
    };

    Object.assign(servidor, { quienDicen: OTRA, correo: '', sobres: [], recuperacion: null });
    const paso = await entrarPorPuerta(DEPENDENCIAS, 'google');
    if (paso?.tipo !== 'elegirContrasena') throw new Error(`no la pide: ${paso?.tipo}`);
    await paso.conContrasena('tres palabras distintas');
    await salir();

    // La primera cuenta con esto para «Olvidé mi contraseña»: lo escrito se abre aquí.
    Object.assign(servidor, deLaPrimera);
    await cambiarContrasena(NUEVA);
    await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
    expect(seLee(nota)).toBe(true);
  });
});

describe('con Google o con Apple', () => {
  const conGoogle = () => entrarPorPuerta(DEPENDENCIAS, 'google');

  /** El paso que pide la contraseña, comprobando cuál de los dos es. */
  function queLaPida(paso: SiguientePaso | null, tipo: 'elegirContrasena' | 'escribirContrasena') {
    expect(paso).toMatchObject({ tipo, puerta: 'google', correo: USUARIO.correo });
    if (paso?.tipo !== tipo) throw new Error(`no la pide: ${paso?.tipo}`);
    return paso.conContrasena;
  }
  const elegir = async (contrasena = CONTRASENA) =>
    queLaPida(await conGoogle(), 'elegirContrasena')(contrasena);
  const escribirla = async (contrasena = CONTRASENA) =>
    queLaPida(await conGoogle(), 'escribirContrasena')(contrasena);
  /** Lo que ha llegado desde la última vez que se miró. */
  const loNuevo = () => servidor.recibido.splice(0).map(({ que }) => que);
  const aSalvoDelServidor = (contrasena: string) => {
    const todo = JSON.stringify(servidor.recibido);
    expect(todo).not.toContain(contrasena);
    expect(todo).not.toContain(Buffer.from(contrasena).toString('base64'));
  };

  it('quien lo deja a medias sigue fuera, y no se pregunta nada', async () => {
    servidor.quienDicen = null;
    await expect(conGoogle()).resolves.toBeNull();
    await expect(retomarGoogle(DEPENDENCIAS)).resolves.toBeNull();
    expect(loNuevo()).toEqual(['google', 'google']);
  });

  it('por las dos se llega a lo mismo, y también al retomarlo', async () => {
    await expect(entrarPorPuerta(DEPENDENCIAS, 'apple')).resolves.toMatchObject({
      tipo: 'elegirContrasena',
      puerta: 'apple',
    });
    queLaPida(await retomarGoogle(DEPENDENCIAS), 'elegirContrasena');
  });

  describe('sin nada escrito todavía', () => {
    it('se elige la contraseña, y queda una cuenta como las demás', async () => {
      await expect(elegir()).resolves.toEqual(LISTO);
      // La contraseña antes que las claves, y el sobre de recuperación el último.
      expect(loNuevo()).toEqual([
        'google',
        'descargar',
        'descargar',
        'cambiar',
        'dispositivo',
        'sobres',
        'recuperacion',
        'marca',
      ]);

      const nota = escribir('hola');
      await coger('segundo');
      servidor.correo = USUARIO.correo;
      await expect(entrar()).resolves.toEqual(LISTO);
      expect(seLee(nota)).toBe(true);
    });

    it('al servidor le llega el secreto de siempre, y nunca la contraseña', async () => {
      await elegir();

      expect(servidor.recibido.find(({ que }) => que === 'cambiar')?.datos).toEqual({
        actual: null,
        nueva: expect.stringMatching(/^Q1\./),
        marca: expect.any(String),
      });
      aSalvoDelServidor(CONTRASENA);
    });

    it.each(['cambiar', 'dispositivo', 'sobres', 'recuperacion'] as const)(
      'si se corta en «%s» no hay nada a medias, y se vuelve a pedir',
      async (que) => {
        const conContrasena = queLaPida(await conGoogle(), 'elegirContrasena');
        servidor.fallos = { [que]: 'falla' };
        await expect(conContrasena(CONTRASENA)).rejects.toThrow(`falla ${que}`);
        expect(estaDesbloqueada()).toBe(false);
        expect(servidor.recuperacion).toBeNull();

        // Repitiéndolo ahí mismo, o después de cerrar la aplicación y con otra contraseña.
        await cerrarYAbrir();
        await expect(reanudarSesion()).resolves.toMatchObject({ tipo: 'volverAEntrar' });
        await expect(elegir(NUEVA)).resolves.toEqual(LISTO);
        servidor.correo = USUARIO.correo;
        await coger('segundo');
        await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
      },
    );

    it('si no se sabe si llegó, no se crean claves con una que quizá no valga', async () => {
      const conContrasena = queLaPida(await conGoogle(), 'elegirContrasena');
      servidor.fallos = { cambiar: 'sinRespuesta' };

      await expect(conContrasena(CONTRASENA)).rejects.toMatchObject({
        claveMensaje: 'errores.cuenta.sinConexion',
      });
      expect(loNuevo()).not.toContain('sobres');
      await expect(conContrasena(CONTRASENA)).resolves.toEqual(LISTO);
    });

    it('si se terminó mientras tanto en otro teléfono, no se la cambia', async () => {
      const conContrasena = queLaPida(await conGoogle(), 'elegirContrasena');
      const sesion = servidor.sesion;
      await coger('segundo');
      await elegir(CONTRASENA);
      const { secreto } = servidor;
      const nota = escribir('en el segundo');
      await coger('primero');
      servidor.sesion = sesion;

      const paso = await conContrasena(NUEVA);

      expect(servidor.secreto).toBe(secreto);
      await expect(queLaPida(paso, 'escribirContrasena')(CONTRASENA)).resolves.toEqual(LISTO);
      expect(seLee(nota)).toBe(true);
    });

    it('un alta con el correo que se cortó se puede terminar por aquí', async () => {
      servidor.confirmaCorreo = true;
      await crear();
      await expect(elegir(NUEVA)).resolves.toEqual(LISTO);
      await coger('segundo');
      await expect(entrar(NUEVA)).resolves.toEqual(LISTO);
    });
  });

  describe('en un teléfono que ya la tenía', () => {
    it('se entra sin escribir la contraseña, y se lee todo', async () => {
      await crear();
      const nota = escribir('hola');
      await salir();
      expect(estaDesbloqueada()).toBe(false);
      loNuevo();

      await expect(conGoogle()).resolves.toEqual(LISTO);

      expect(seLee(nota)).toBe(true);
      expect(loNuevo()).toEqual(['google', 'descargar', 'dispositivo', 'marca', 'dispositivo']);
      // La próxima vez se abre sola, como si hubiera entrado con el correo.
      await cerrarYAbrir();
      await expect(reanudarSesion()).resolves.toMatchObject({ tipo: 'listo' });
    });

    describe('pero la contraseña ya no es la que se escribió en él', () => {
      let nota: Escrito;
      beforeEach(async () => {
        await crear();
        nota = escribir('hola');
      });
      const alCambiarlaDesdeOtro = async () => {
        await coger('segundo');
        await entrar();
        await cambiarDesdeDentro(DEPENDENCIAS, USUARIO, { actual: CONTRASENA, nueva: NUEVA });
        await coger('primero');
      };
      /** Se cambia el secreto, pero el sobre se queda sin subir. */
      const seCortaAlSubirElSobre = () => {
        servidor.alHacer = (que) => {
          if (que === 'cambiar') servidor.fallos = { recuperacion: 'falla' };
        };
      };

      it('la pide: quien la cambia espera que los demás se queden fuera', async () => {
        await alCambiarlaDesdeOtro();

        const conContrasena = queLaPida(await conGoogle(), 'escribirContrasena');
        expect(estaDesbloqueada()).toBe(false);
        await expect(conContrasena(CONTRASENA)).rejects.toMatchObject({
          claveMensaje: 'errores.cuenta.contrasenaNoAbre',
        });
        await expect(conContrasena(NUEVA)).resolves.toEqual(LISTO);

        expect(seLee(nota)).toBe(true);
        // Y desde entonces, otra vez sin escribirla.
        await salir();
        await expect(conGoogle()).resolves.toEqual(LISTO);
      });

      it('también si lo que ha cambiado es el correo', async () => {
        await coger('segundo');
        await entrar();
        const nuevo = 'nuevo@ejemplo.test';
        await pedirCambioDeCorreo(DEPENDENCIAS, USUARIO, { correo: nuevo, contrasena: CONTRASENA });
        await confirmarCambioDeCorreo(USUARIO, { en: 'nuevo', codigo: '111111' });
        await confirmarCuenta(DEPENDENCIAS, { ...USUARIO, correo: nuevo });
        await coger('primero');
        servidor.quienDicen = { ...USUARIO, correo: nuevo };

        await expect(conGoogle()).resolves.toMatchObject({ tipo: 'escribirContrasena' });
      });

      it('con «Olvidé mi contraseña», aquí se arregla para todos los demás', async () => {
        await coger('nuevo');
        await cambiarContrasena(NUEVA);
        const enElNuevo = pideLaAnterior(await entrar(NUEVA));
        await coger('primero');

        await expect(escribirla(NUEVA)).resolves.toEqual(LISTO);

        // Lo que se le dice en el nuevo: «Entra allí con tu contraseña nueva y vuelve aquí».
        await coger('nuevo');
        servidor.sesion = USUARIO;
        await expect(enElNuevo.conAnterior('ni idea')).resolves.toEqual(LISTO);
        expect(seLee(nota)).toBe(true);
        await coger('tercero');
        await expect(escribirla(NUEVA)).resolves.toEqual(LISTO);
      });

      it('la que se puso con «Olvidé mi contraseña» vale aunque no abra el sobre', async () => {
        await salir();
        await cambiarContrasena(NUEVA);
        // Con la de antes sí se abriría. Entrar con ella dejaría el sobre como está, y en el
        // siguiente teléfono la buena no valdría.
        await expect(escribirla(CONTRASENA)).rejects.toMatchObject({
          claveMensaje: 'errores.cuenta.contrasenaDeAntes',
        });
        expect(estaDesbloqueada()).toBe(false);

        await coger('segundo');
        const paso = pideLaAnterior(await escribirla(NUEVA));
        await expect(paso.conAnterior(CONTRASENA)).resolves.toEqual(LISTO);
        expect(seLee(nota)).toBe(true);
        await coger('tercero');
        await expect(escribirla(NUEVA)).resolves.toEqual(LISTO);
      });

      it('si se cambió aquí y no llegó a subir el sobre, lo termina quien la escribe', async () => {
        seCortaAlSubirElSobre();
        await cambiarDesdeDentro(DEPENDENCIAS, USUARIO, { actual: CONTRASENA, nueva: NUEVA });
        servidor.alHacer = null;
        // Al salir se pierde lo que quedaba por subir.
        await salir();

        await expect(escribirla(NUEVA)).resolves.toEqual(LISTO);

        await coger('segundo');
        await expect(escribirla(NUEVA)).resolves.toEqual(LISTO);
        expect(seLee(nota)).toBe(true);
      });

      it('si lo sube después, ya consta y no se vuelve a pedir', async () => {
        seCortaAlSubirElSobre();
        await cambiarDesdeDentro(DEPENDENCIAS, USUARIO, { actual: CONTRASENA, nueva: NUEVA });
        servidor.alHacer = null;
        await expect(confirmar()).resolves.toBe('alDia');
        await salir();

        await expect(conGoogle()).resolves.toEqual(LISTO);
      });

      it('cambiada aquí sin cortes, tampoco', async () => {
        await cambiarDesdeDentro(DEPENDENCIAS, USUARIO, { actual: CONTRASENA, nueva: NUEVA });
        await salir();

        await expect(conGoogle()).resolves.toEqual(LISTO);
      });
    });

    it('si no se pudo apuntar que se escribió, se entra igual y la próxima vez se pide', async () => {
      await crear();
      await salir();
      servidor.fallos = { marca: 'falla' };
      await expect(entrar()).resolves.toEqual(LISTO);
      await salir();

      await expect(escribirla()).resolves.toEqual(LISTO);
    });

    it('si no se puede saber si ha cambiado, no se entra a ciegas', async () => {
      await crear();
      await salir();
      servidor.fallos = { marca: 'falla' };

      await expect(conGoogle()).rejects.toThrow('falla marca');
      expect(estaDesbloqueada()).toBe(false);
    });

    it('un alta que se cortó antes no hace que se pida siempre', async () => {
      servidor.fallos = { recuperacion: 'falla' };
      await expect(crear()).rejects.toThrow();
      // Los sobres de aquel intento siguen en el servidor, y no los abre nadie.
      await entrar();
      await salir();
      await expect(conGoogle()).resolves.toEqual(LISTO);
    });

    it('si se le retiró el acceso, hay que escribirla: entonces vuelve como uno nuevo', async () => {
      await crear();
      const nota = escribir('hola');
      await salir();
      servidor.retirados = [...servidor.instalaciones];

      const conContrasena = queLaPida(await conGoogle(), 'escribirContrasena');
      expect(estaDesbloqueada()).toBe(false);
      await expect(conContrasena(CONTRASENA)).resolves.toMatchObject({
        tipo: 'listo',
        dispositivoId: 'dispositivo-1',
      });
      expect(seLee(nota)).toBe(true);
    });
  });

  describe('en un teléfono nuevo', () => {
    it('hace falta la contraseña, y al servidor le llega lo mismo que con el correo', async () => {
      await crear();
      const nota = escribir('hola');
      await coger('segundo');
      loNuevo();

      await expect(escribirla()).resolves.toEqual(LISTO);

      expect(seLee(nota)).toBe(true);
      aSalvoDelServidor(CONTRASENA);
      expect(servidor.recibido.find(({ que }) => que === 'entrar')?.datos).toEqual({
        correo: USUARIO.correo,
        secreto: servidor.secreto,
      });
    });

    it('mal escrita se dice, no toca nada y se puede repetir', async () => {
      await crear();
      await coger('segundo');
      const conContrasena = queLaPida(await conGoogle(), 'escribirContrasena');
      const { recuperacion } = servidor;

      await expect(conContrasena(NUEVA)).rejects.toMatchObject({
        claveMensaje: 'errores.cuenta.contrasenaNoAbre',
      });
      expect(servidor.recuperacion).toBe(recuperacion);
      expect(estaDesbloqueada()).toBe(false);
      await expect(conContrasena(CONTRASENA)).resolves.toEqual(LISTO);
    });

    it('se abre también si falta que el otro termine de cambiar el correo', async () => {
      await crear();
      const nota = escribir('hola');
      await coger('segundo');
      // El correo ya es el nuevo, y el secreto y el sobre todavía salen del de antes.
      servidor.quienDicen = { ...USUARIO, correo: 'nuevo@ejemplo.test' };
      servidor.correo = 'nuevo@ejemplo.test';

      const paso = await conGoogle();
      if (paso?.tipo !== 'escribirContrasena') throw new Error('no la pide');
      await expect(paso.conContrasena(CONTRASENA)).resolves.toMatchObject({ tipo: 'listo' });
      expect(seLee(nota)).toBe(true);
    });

    it.each(['descargar', 'dispositivo'] as const)(
      'si se corta en «%s» no se entra, y se sigue por la misma puerta',
      async (que) => {
        await crear();
        await coger('segundo');
        servidor.fallos = { [que]: 'falla' };
        await expect(conGoogle()).rejects.toThrow(`falla ${que}`);
        const conContrasena = queLaPida(await conGoogle(), 'escribirContrasena');
        servidor.fallos = { [que]: 'falla' };
        await expect(conContrasena(CONTRASENA)).rejects.toThrow(`falla ${que}`);

        await cerrarYAbrir();
        await expect(reanudarSesion()).resolves.toEqual({
          tipo: 'volverAEntrar',
          correo: USUARIO.correo,
        });
        await expect(escribirla()).resolves.toEqual(LISTO);
      },
    );
  });

  describe('si alguien empezó de nuevo en otro teléfono', () => {
    let nota: Escrito;
    beforeEach(async () => {
      await crear();
      nota = escribir('antes');
      await salir();
      await cambiarContrasena(NUEVA);
      await coger('segundo');
      await pideLaAnterior(await entrar(NUEVA)).empezarDeNuevo();
      await coger('primero');
    });

    it('este ya no lo abre todo: la pide, y con ella se juntan', async () => {
      const deAhora = (await coger('segundo'), await reanudarSesion(), escribir('después'));
      await coger('primero');

      await expect(escribirla(NUEVA)).resolves.toEqual(LISTO);

      expect([nota, deAhora].map(seLee)).toEqual([true, true]);
      await salir();
      await expect(conGoogle()).resolves.toEqual(LISTO);
    });

    it('con la de antes no se abre, y sobre todo no se vuelve a cerrar con ella', async () => {
      const { recuperacion } = servidor;
      await expect(escribirla(CONTRASENA)).rejects.toMatchObject({
        claveMensaje: 'errores.cuenta.contrasenaNoAbre',
      });
      expect(servidor.recuperacion).toBe(recuperacion);
      // La clave de lo de antes sigue en el teléfono: puede ser la última copia.
      expect(await leerClaveMaestra(USUARIO.id)).not.toBeNull();
      expect(estaDesbloqueada()).toBe(false);
    });
  });

  it('en el teléfono de otra persona no se usa su clave ni se toca lo suyo', async () => {
    await crear();
    await salir();
    const suClave = await leerClaveMaestra(USUARIO.id);
    const deAna = { sobres: [...servidor.sobres], recuperacion: servidor.recuperacion };

    // Entra otra, que todavía no tiene nada.
    const OTRA = { id: 'usuario-2', correo: 'otra@ejemplo.test' };
    Object.assign(servidor, { quienDicen: OTRA, sobres: [], recuperacion: null });
    const paso = await conGoogle();
    expect(paso).toMatchObject({ tipo: 'elegirContrasena', correo: OTRA.correo });
    // Lo deja, y no ha pasado nada.
    await salir();
    expect(await leerClaveMaestra(USUARIO.id)).toBe(suClave);

    // Otra que ya tiene lo suyo: tampoco se intenta con la clave que hay.
    Object.assign(servidor, deAna);
    await expect(conGoogle()).resolves.toMatchObject({ tipo: 'escribirContrasena' });
    expect(estaDesbloqueada()).toBe(false);
  });
});
