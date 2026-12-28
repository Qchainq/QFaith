// Con el cifrado y las claves de verdad, un servidor de mentira y varios
// teléfonos.
//
// Con las claves simuladas estas pruebas solo dirían en qué orden se llaman unas
// funciones. Lo que importa es otra cosa: que lo escrito se siga leyendo, en
// este teléfono y en los demás, después de cambiar la contraseña, de perder la
// conexión a mitad o de empezar de nuevo.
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
  type ContrasenaAnterior,
  type SiguientePaso,
} from '../accesoACuenta';
import { cambiarContrasena as cambiarDesdeDentro } from '../cambiarContrasena';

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
  | 'meRetiraron';

const mockServidor = {
  secreto: null as string | null,
  /** La que se guarda a la vez que el secreto. */
  marca: null as string | null,
  /** Quién entra con ese correo. */
  dueno: null as { id: string; correo: string } | null,
  sesion: null as typeof USUARIO | null,
  otros: (): Record<string, { sesion: unknown }> => ({}),
  /** Los identificadores que se han dado de alta, y los que se han retirado. */
  instalaciones: [] as string[],
  retirados: [] as string[],
  sobres: [] as SobreClavePersistido[],
  recuperacion: null as SobreRecuperacion | null,
  confirmaCorreo: false,
  /** Lo que falla la próxima vez. `sinRespuesta`: se hace, pero no se sabe. */
  fallos: {} as Partial<Record<Operacion, 'falla' | 'sinRespuesta'>>,
  /** Todo lo que ha recibido, en orden. */
  recibido: [] as { que: string; datos: unknown }[],
  alSubirSobres: null as (() => void) | null,
  /** Lo que pasa en el teléfono mientras se deriva o el servidor contesta. */
  alDerivar: null as ((contrasena: string) => unknown) | null,
  alHacer: null as ((que: string) => unknown) | null,

  hacer(que: Operacion, datos: unknown, efecto: () => void) {
    this.recibido.push({ que, datos });
    this.alHacer?.(que);
    const fallo = this.fallos[que];
    delete this.fallos[que];
    if (fallo === 'falla') throw new Error(`falla ${que}`);
    efecto();
    if (fallo === 'sinRespuesta') throw new Error(`sin respuesta de ${que}`);
  },
};
const servidor = mockServidor;

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  registrar: async ({ correo, secreto }: { correo: string; secreto: string }) => {
    mockServidor.recibido.push({ que: 'registrar', datos: { correo, secreto } });
    mockServidor.secreto = secreto;
    if (!mockServidor.confirmaCorreo) mockServidor.sesion = USUARIO;
    return { usuario: USUARIO, conSesion: !mockServidor.confirmaCorreo };
  },
  iniciarSesion: async ({ correo, secreto }: { correo: string; secreto: string }) => {
    mockServidor.recibido.push({ que: 'entrar', datos: { correo, secreto } });
    if (secreto !== mockServidor.secreto) {
      const { ErrorApp } = jest.requireActual('@shared/errores/erroresApp');
      throw new ErrorApp({
        codigo: 'CREDENCIALES_INVALIDAS',
        categoria: 'autenticacion',
        claveMensaje: 'errores.cuenta.credencialesInvalidas',
        puedeReintentarse: false,
      });
    }
    mockServidor.sesion = mockServidor.dueno ?? USUARIO;
    return { usuario: mockServidor.sesion, conSesion: true };
  },
  // `falla`: la rechaza. `sinRespuesta`: la cambia y no se sabe. Con `marca` en
  // `falla` además, tampoco se llega a cambiar.
  cambiarContrasena: async (datos: { actual: string; nueva: string; marca: string }) => {
    const noLlega = mockServidor.fallos.marca === 'falla';
    try {
      mockServidor.hacer('cambiar', datos, () => {
        if (datos.actual !== mockServidor.secreto) throw new Error('no es la actual');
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
  servidor.sesion = null;
  for (const telefono of Object.values(telefonos)) telefono.sesion = null;
}

function pideLaAnterior(paso: SiguientePaso): ContrasenaAnterior {
  if (paso.tipo !== 'contrasenaAnterior') throw new Error(`no la pide: ${paso.tipo}`);
  return paso;
}

const LISTO = {
  tipo: 'listo',
  usuario: USUARIO,
  dispositivoId: expect.stringMatching(/^dispositivo-\d+$/),
};

beforeEach(async () => {
  Object.assign(servidor, {
    secreto: null,
    marca: null,
    dueno: null,
    otros: () => telefonos,
    instalaciones: [],
    retirados: [],
    sesion: null,
    sobres: [],
    recuperacion: null,
    confirmaCorreo: false,
    fallos: {},
    recibido: [],
    alSubirSobres: null,
    alDerivar: null,
    alHacer: null,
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
    expect(loQueRecibio()).toEqual(['registrar', 'dispositivo', 'sobres', 'recuperacion']);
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

  it('si hay que confirmar el correo, las claves se estrenan al volver', async () => {
    // Sin sesión no hay token, y sin token no se pueden subir los sobres.
    servidor.confirmaCorreo = true;

    await expect(crear()).resolves.toEqual({ tipo: 'confirmarCorreo' });
    expect(loQueRecibio()).toEqual(['registrar']);
    expect(estaDesbloqueada()).toBe(false);

    await expect(entrar()).resolves.toEqual(LISTO);
    const nota = escribir('hola');
    await coger('segundo');
    await entrar();
    expect(seLee(nota)).toBe(true);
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
    // Ya se sabía que la contraseña estaba cambiada.
    expect(loQueRecibio()).not.toContain('marca');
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
    await olvidarEsteDispositivo();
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
    almacen.delete('qfaith.clave_maestra');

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
    await olvidarEsteDispositivo();

    expect(almacen.has('qfaith.clave_maestra')).toBe(false);
    expect(servidor.sesion).toBeNull();
  });

  it.each([
    ['salir', () => salir()],
    ['olvidar el dispositivo', () => olvidarEsteDispositivo()],
  ])('%s borra la copia aunque el servidor falle', async (_caso, accion) => {
    servidor.fallos = { cerrarSesion: 'falla' };

    await expect(accion()).rejects.toThrow();

    expect(await leerCuentaLocal()).toBeNull();
    expect(estaDesbloqueada()).toBe(false);
  });

  it.each([
    ['salir', salir],
    ['olvidar el dispositivo', olvidarEsteDispositivo],
  ])('%s retira los avisos programados', async (_caso, accion) => {
    // No es limpieza, es privacidad: «tu momento de oración» a las diez
    // seguiría apareciendo en la pantalla bloqueada de un teléfono compartido.
    const olvidarTodo = jest.fn(async () => undefined);

    await accion({ notificaciones: { olvidarTodo } });

    expect(olvidarTodo).toHaveBeenCalled();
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
