// Confirmar el correo de una cuenta nueva, con el SDK, el servicio y el caso de uso de verdad.
//
// Por separado las dos piezas estaban bien y juntas no: el servicio daba por bueno que no se
// pudiera poner la contraseña, y el caso de uso daba la confirmación por terminada. La cuenta
// quedaba abierta con la de quien la hubiera creado antes. Solo es mentira el servidor, que
// contesta como el código público de Supabase (signup, verify, token, resend y user).
import { bloquear } from '@shared/services/keys/servicioClaves';
import { soltarClienteSupabase } from '@shared/services/supabase/clienteSupabase';

import { crearCuenta, type ConfirmarCorreo } from '../accesoACuenta';

const CORREO = 'persona@ejemplo.test';
const MIA = 'lámpara violín montaña';
const DE_OTRO = 'puente cometa naranja';

jest.mock('@shared/services/crypto/contrasena', () => {
  const real = jest.requireActual('@shared/services/crypto/contrasena');
  const { llaveDePrueba } = jest.requireActual('@shared/testing/llave');
  return {
    ...real,
    // De verdad cuesta segundos, y aquí basta con que dos contraseñas den dos secretos.
    derivarDeContrasena: async ({ contrasena }: { contrasena: string }) => ({
      secretoDeAcceso: `Q1.${contrasena}`,
      llaveDeSobre: llaveDePrueba(),
    }),
  };
});

const mockDescargar = jest.fn();
jest.mock('@shared/services/supabase/repositorioClaves', () => ({
  descargarMaterialCuenta: () => mockDescargar(),
  subirSobresDeClave: async () => undefined,
  subirSobreRecuperacion: async () => undefined,
}));
jest.mock('@shared/services/supabase/repositorioDispositivos', () => ({
  ...jest.requireActual('@shared/services/supabase/repositorioDispositivos'),
  asegurarDispositivo: async () => ({ id: 'dispositivo-1', retirado: false }),
}));

const USUARIO = {
  id: '11111111-1111-4111-8111-111111111111',
  email: CORREO,
  aud: 'authenticated',
  user_metadata: {},
  app_metadata: {},
};
const base64url = (valor: unknown) => Buffer.from(JSON.stringify(valor)).toString('base64url');
const SESION = {
  access_token: [
    base64url({ alg: 'HS256', typ: 'JWT' }),
    base64url({ sub: USUARIO.id, exp: 4_102_444_800 }),
    'firma',
  ].join('.'),
  refresh_token: 'renovar',
  token_type: 'bearer',
  expires_in: 3600,
  user: USUARIO,
};

const cuenta = {
  secreto: null as string | null,
  confirmada: false,
  codigo: null as string | null,
  correosMandados: 0,
  /** «Require current password when updating», en el panel de Supabase. */
  pideLaDeAhora: false,
};
/** Lo que contesta la próxima vez una ruta, en vez de lo suyo. */
let fallos: Record<string, 'sinRed' | { readonly estado: number; readonly codigo: string }>;
let pedido: string[];

const contesta = (estado: number, datos: unknown) =>
  new Response(JSON.stringify(datos), {
    status: estado,
    headers: { 'Content-Type': 'application/json', 'x-supabase-api-version': '2024-01-01' },
  });
const rechaza = (estado: number, codigo: string) =>
  contesta(estado, { code: codigo, message: `falla ${CORREO}` });

function mandarCodigo(): void {
  cuenta.correosMandados += 1;
  cuenta.codigo = String(100_000 + cuenta.correosMandados);
}

const servidor: typeof fetch = async (entrada, opciones) => {
  const ruta = new URL(String(entrada)).pathname.replace('/auth/v1', '');
  const cuerpo = typeof opciones?.body === 'string' ? JSON.parse(opciones.body) : {};
  pedido.push(`${opciones?.method ?? 'GET'} ${ruta}`);
  const fallo = fallos[ruta];
  delete fallos[ruta];
  if (fallo === 'sinRed') throw new TypeError('Network request failed');
  if (fallo !== undefined) return rechaza(fallo.estado, fallo.codigo);
  switch (ruta) {
    case '/signup':
      // Repetirlo manda otro código, pero la contraseña sigue siendo la primera.
      if (!cuenta.confirmada) {
        cuenta.secreto ??= cuerpo.password;
        mandarCodigo();
      }
      return contesta(200, USUARIO);
    case '/verify':
      if (cuenta.codigo === null || cuerpo.token !== cuenta.codigo) {
        return rechaza(403, 'otp_expired');
      }
      cuenta.codigo = null;
      cuenta.confirmada = true;
      return contesta(200, SESION);
    case '/user':
      if (opciones?.method === 'GET') return contesta(200, USUARIO);
      // Lo mira antes de ver si es la misma.
      if (cuenta.pideLaDeAhora && cuerpo.current_password !== cuenta.secreto) {
        return rechaza(400, 'current_password_mismatch');
      }
      if (cuerpo.password === cuenta.secreto) return rechaza(422, 'same_password');
      cuenta.secreto = cuerpo.password;
      return contesta(200, USUARIO);
    case '/resend':
      if (!cuenta.confirmada) mandarCodigo();
      return contesta(200, {});
    case '/token':
      if (cuerpo.password !== cuenta.secreto) return rechaza(400, 'invalid_credentials');
      return cuenta.confirmada ? contesta(200, SESION) : rechaza(400, 'email_not_confirmed');
    case '/logout':
      return new Response(null, { status: 204 });
    default:
      throw new TypeError('Network request failed');
  }
};

beforeEach(() => {
  Object.assign(cuenta, {
    secreto: null,
    confirmada: false,
    codigo: null,
    correosMandados: 0,
    pideLaDeAhora: false,
  });
  fallos = {};
  pedido = [];
  mockDescargar.mockReset().mockResolvedValue({ sobresClaves: [], sobreRecuperacion: null });
  jest.spyOn(globalThis, 'fetch').mockImplementation(servidor);
});
afterEach(() => {
  soltarClienteSupabase();
  bloquear();
  jest.restoreAllMocks();
});

async function crear(contrasena = MIA): Promise<ConfirmarCorreo> {
  const paso = await crearCuenta({ plataforma: 'ios' }, { correo: CORREO, contrasena });
  if (paso.tipo !== 'confirmarCorreo') throw new Error(`no lo pide: ${paso.tipo}`);
  return paso;
}
const codigo = () => cuenta.codigo ?? 'no llegó ninguno';
const ENTRA = expect.objectContaining({ tipo: 'listo' });

describe('si el código vale y la contraseña no se llega a poner', () => {
  let paso: ConfirmarCorreo;
  let elCodigo: string;

  beforeEach(async () => {
    // Alguien se adelantó con ese correo, o fue ella misma con otra contraseña.
    cuenta.secreto = `Q1.${DE_OTRO}`;
    paso = await crear();
    elCodigo = codigo();
    pedido = [];
  });

  it.each(['conCodigo', 'yaConfirmado'] as const)(
    'se dice lo que ha pasado, y con «%s» se pone y se entra',
    async (como) => {
      fallos['/user'] = 'sinRed';
      await expect(paso.conCodigo(elCodigo)).rejects.toMatchObject({
        claveMensaje: 'errores.cuenta.sinConexion',
      });
      // Entrar no serviría de nada: la que vale es la otra.
      expect(pedido).toEqual(['POST /verify', 'PUT /user']);

      pedido = [];
      await expect(paso[como](elCodigo)).resolves.toEqual(ENTRA);

      expect(cuenta.secreto).toBe(`Q1.${MIA}`);
      expect(pedido.slice(0, 3)).toEqual(['PUT /user', 'POST /logout', 'POST /token']);
    },
  );

  it.each([
    { estado: 503, codigo: 'unexpected_failure' },
    { estado: 429, codigo: 'over_request_rate_limit' },
  ])('un %j tampoco es definitivo: se repite tantas veces como haga falta', async (fallo) => {
    for (const _ of [1, 2, 3]) {
      fallos['/user'] = fallo;
      await expect(paso.conCodigo(elCodigo)).rejects.toMatchObject({ puedeReintentarse: true });
    }

    await expect(paso.conCodigo(elCodigo)).resolves.toEqual(ENTRA);
    expect(cuenta.secreto).toBe(`Q1.${MIA}`);
  });

  it('si llegó y solo se perdió la respuesta, ya es la suya', async () => {
    fallos['/user'] = 'sinRed';
    await expect(paso.conCodigo(elCodigo)).rejects.toMatchObject({ codigo: 'RED_NO_DISPONIBLE' });
    cuenta.secreto = `Q1.${MIA}`;

    await expect(paso.conCodigo(elCodigo)).resolves.toEqual(ENTRA);
  });

  it.each(['conCodigo', 'yaConfirmado'] as const)(
    'si el servidor no la admite, se manda a «Olvidé mi contraseña», y «%s» dice lo mismo',
    async (como) => {
      cuenta.pideLaDeAhora = true;
      const SOLO_QUEDA_OTRA = { claveMensaje: 'autenticacion.confirmarCorreo.faltaContrasena' };

      await expect(paso.conCodigo(elCodigo)).rejects.toMatchObject(SOLO_QUEDA_OTRA);
      await expect(paso[como](elCodigo)).rejects.toMatchObject(SOLO_QUEDA_OTRA);

      expect(cuenta.confirmada).toBe(true);
      expect(pedido).not.toContain('POST /token');
    },
  );

  it('no se ofrece otro código, que ya no llegaría', async () => {
    fallos['/user'] = 'sinRed';
    await paso.conCodigo(elCodigo).catch(() => undefined);
    const { correosMandados } = cuenta;

    await expect(paso.pedirOtro()).rejects.toMatchObject({
      claveMensaje: 'autenticacion.confirmarCorreo.yaEsta',
    });
    expect(cuenta.correosMandados).toBe(correosMandados);
  });

  it('al dejarlo se cierra la sesión que abrió el código', async () => {
    fallos['/user'] = 'sinRed';
    await paso.conCodigo(elCodigo).catch(() => undefined);
    pedido = [];

    await paso.dejarlo();
    expect(pedido).toEqual(['POST /logout']);
    // Y una sola vez.
    await paso.dejarlo();
    expect(pedido).toEqual(['POST /logout']);
  });

  it('también si se dejó mientras se estaba poniendo', async () => {
    fallos['/user'] = 'sinRed';
    const intento = paso.conCodigo(elCodigo).catch(() => undefined);
    await paso.dejarlo();
    expect(pedido).not.toContain('POST /logout');

    await intento;
    expect(pedido.at(-1)).toBe('POST /logout');
  });
});

it('si el proyecto pide la contraseña actual para cambiarla, quien solo se dio de alta entra igual', async () => {
  cuenta.pideLaDeAhora = true;
  const paso = await crear();

  await expect(paso.conCodigo(codigo())).resolves.toEqual(ENTRA);
});

describe('con el código ya gastado', () => {
  let paso: ConfirmarCorreo;

  /** El intento de antes llegó, y lo que se perdió fue la respuesta. */
  async function gastado(contrasena = MIA): Promise<string> {
    paso = await crear(contrasena);
    const elCodigo = codigo();
    cuenta.codigo = null;
    cuenta.confirmada = true;
    return elCodigo;
  }

  it('entra si la contraseña es la suya', async () => {
    const elCodigo = await gastado();

    await expect(paso.conCodigo(elCodigo)).resolves.toEqual(ENTRA);
  });

  it('si lo que falla es la red, no manda a esperar otro código', async () => {
    const elCodigo = await gastado();
    fallos['/token'] = 'sinRed';
    await expect(paso.conCodigo(elCodigo)).rejects.toMatchObject({
      claveMensaje: 'errores.cuenta.sinConexion',
    });

    mockDescargar.mockRejectedValueOnce(new Error('se corta al bajar las claves'));
    await expect(paso.conCodigo(elCodigo)).rejects.toThrow('se corta al bajar las claves');
  });

  it('si no se puede entrar porque la contraseña es otra o falta confirmarlo, era el código', async () => {
    cuenta.secreto = `Q1.${DE_OTRO}`;
    const elCodigo = await gastado();
    const NO_VALE = { claveMensaje: 'errores.cuenta.codigoNoValido' };
    await expect(paso.conCodigo(elCodigo)).rejects.toMatchObject(NO_VALE);

    cuenta.confirmada = false;
    cuenta.secreto = `Q1.${MIA}`;
    await expect(paso.conCodigo('000000')).rejects.toMatchObject(NO_VALE);
  });
});

it('«Ya lo he confirmado» dice lo mismo haya o no una cuenta con ese correo', async () => {
  const error = async () =>
    (await crear()).yaConfirmado().then(
      () => null,
      (causa: Error) => ({ ...causa, mensaje: causa.message }),
    );
  const sinCuenta = await error();
  Object.assign(cuenta, { secreto: `Q1.${DE_OTRO}`, confirmada: true, codigo: null });
  const conCuenta = await error();

  expect(sinCuenta).toMatchObject({ claveMensaje: 'autenticacion.confirmarCorreo.todaviaNo' });
  expect(conCuenta).toEqual(sinCuenta);
});
