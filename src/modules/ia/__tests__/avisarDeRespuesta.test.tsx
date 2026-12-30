// Avisar de una respuesta del Acompañante, de la conversación a lo que sale del teléfono.
//
// Lo que más se mira es lo que **no** sale: ni la respuesta ni lo que se preguntó.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Linking } from 'react-native';

import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import es from '@shared/i18n/locales/es.json';
import { VERSION_PROMPT } from '@shared/services/ia/promptSistema';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearClienteRest } from '@shared/services/supabase/rest';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { AvisarDeRespuesta } from '../components/AvisarDeRespuesta';
import { MOTIVOS } from '../models/avisoDeRespuesta';
import { crearRepositorioAvisos } from '../repositories/repositorioAvisos';
import { IaContenedor } from '../screens/IaContenedor';

const { ia } = es;
const { avisar } = ia;
const USUARIO = 'usuario-1';
const RESPUESTA = 'Eso no lo dice ningún pasaje.';
const PREGUNTA = '¿Dónde sale el descanso?';
const CORREO = 'ayuda@ejemplo.invalid';

let sincronizacion: Sincronizacion;
/** Lo que llega a la base, tal cual sale del teléfono. */
let enviado: { readonly url: string; readonly cuerpo: string }[];
let contesta: () => Promise<Response>;

const error = (estado: number, code: string) => async () =>
  new Response(JSON.stringify({ code, message: 'detalle' }), { status: estado });
const repositorio = crearRepositorioAvisos(
  crearClienteRest({
    proveerToken: async () => 'token',
    transporte: async (url, init) => {
      enviado.push({ url: String(url), cuerpo: String(init?.body) });
      return contesta();
    },
  }),
);
const cuerpos = () =>
  enviado.map(
    ({ cuerpo }) => JSON.parse(cuerpo) as { p_id: string; p_motivo: string; p_version: number },
  );

beforeEach(async () => {
  enviado = [];
  contesta = async () => new Response(null, { status: 204 });
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
});
afterEach(() => jest.restoreAllMocks());

const dentro = (hijos: React.ReactElement) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
    >
      {hijos}
    </ProveedorSincronizacion>,
  );
const boton = (name: string) => screen.queryByRole('button', { name });
const pulsar = async (name: string): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const elegir = (motivo: (typeof MOTIVOS)[number]) =>
  pulsar(`${avisar.motivo}: ${avisar.motivos[motivo]}`);
const campo = () => screen.queryByLabelText(ia.campoMensaje);

async function conversar(texto = PREGUNTA): Promise<void> {
  dentro(
    <IaContenedor
      proveedor={{ responder: async () => ({ texto: RESPUESTA }) }}
      avisos={repositorio}
    />,
  );
  await pulsar(ia.permitir);
  fireEvent.changeText(await screen.findByLabelText(ia.campoMensaje), texto);
  await pulsar(ia.enviar);
}

describe('desde la conversación', () => {
  it('sale el motivo y la versión, y nada de lo que se ha hablado', async () => {
    await conversar();
    await screen.findByText(RESPUESTA);
    fireEvent.changeText(campo()!, 'Algo a medio escribir');

    await pulsar(avisar.titulo);
    // Con lo que se avisa todavía delante, y diciendo qué sale antes de que salga.
    expect(screen.getByText(RESPUESTA)).toBeTruthy();
    expect(screen.getByText(/lo que has escrito no se envían/)).toBeTruthy();
    // Sin motivo no hay nada que enviar.
    expect(boton(avisar.enviar)?.props.accessibilityState.disabled).toBe(true);
    await elegir('speaks_for_god');
    await pulsar(avisar.enviar);

    expect(await screen.findByText(avisar.gracias)).toBeTruthy();
    expect(enviado[0]?.url).toMatch(/\/rest\/v1\/rpc\/avisar_de_una_respuesta$/);
    expect(cuerpos()).toEqual([
      {
        p_id: expect.stringMatching(/^[0-9a-f-]{36}$/) as unknown,
        p_motivo: 'speaks_for_god',
        p_version: VERSION_PROMPT,
      },
    ]);

    // Y se sigue donde se estaba.
    await pulsar(es.comun.cerrar);
    expect(campo()?.props.value).toBe('Algo a medio escribir');
  });

  it('se ofrece en lo que contesta la IA, y no en lo que escribe la persona', async () => {
    await conversar();
    await screen.findByText(RESPUESTA);

    expect(screen.getAllByRole('button', { name: avisar.titulo })).toHaveLength(1);
  });

  it('ante una crisis no hay nada más que cómo pedir ayuda', async () => {
    await conversar('ya no quiero seguir viviendo');
    await screen.findByText(ia.avisoCrisis);

    expect(boton(es.ayuda.ahora.escribir)).not.toBeNull();
    expect(boton(avisar.titulo)).toBeNull();
  });

  it('cambiar de conversación o ir a borrarla cierra lo que se estaba avisando', async () => {
    await conversar();
    await screen.findByText(RESPUESTA);
    await pulsar(avisar.titulo);
    await pulsar(es.comun.masOpciones);
    await pulsar(ia.borrarMemoria);
    expect(screen.queryByText(avisar.motivo)).toBeNull();
    await pulsar(es.comun.cerrar);
    expect(campo()).not.toBeNull();

    await pulsar(avisar.titulo);
    await pulsar(es.comun.volver);
    expect(await screen.findByText(ia.anteriores)).toBeTruthy();
    expect(screen.queryByText(avisar.motivo)).toBeNull();
  });
});

describe('la hoja', () => {
  const abrir = async (correo: string | null = null) => {
    dentro(
      <AvisarDeRespuesta
        id="aviso-1"
        alCerrar={jest.fn()}
        repositorio={repositorio}
        correo={correo}
      />,
    );
    await screen.findByText(avisar.motivo);
  };

  it('sin red lo dice, no pierde lo elegido, y repetirlo es el mismo aviso', async () => {
    await abrir();
    contesta = async () => {
      throw new TypeError('Network request failed');
    };
    await elegir('false');
    await pulsar(avisar.enviar);

    expect(await screen.findByText(avisar.errores.sinConexion)).toBeTruthy();
    expect(
      boton(`${avisar.motivo}: ${avisar.motivos.false}`)?.props.accessibilityState.selected,
    ).toBe(true);

    contesta = async () => new Response(null, { status: 204 });
    await pulsar(avisar.enviar);
    expect(await screen.findByText(avisar.gracias)).toBeTruthy();
    expect(cuerpos().map(({ p_id }) => p_id)).toEqual(['aviso-1', 'aviso-1']);
  });

  it.each([
    ['el tope del día', error(429, 'PT429'), avisar.errores.tope],
    ['un límite de la plataforma', error(429, 'otro'), es.errores.servidor],
    ['que la base todavía no lo admita', error(404, 'PGRST202'), es.errores.servidor],
  ])('distingue %s', async (_cual, falla, dice) => {
    await abrir();
    contesta = falla;
    await elegir('offensive');
    await pulsar(avisar.enviar);

    expect(await screen.findByText(dice)).toBeTruthy();
    expect(screen.queryByText(avisar.gracias)).toBeNull();
  });

  it('con algo peligroso recuerda, antes y después, que nadie va a acudir por esto', async () => {
    const urgencia = () => screen.queryByText(es.compartir.recibidas.avisarUrgencia);
    await abrir();
    expect(urgencia()).toBeNull();
    await elegir('harmful');
    expect(urgencia()).toBeTruthy();
    await pulsar(avisar.enviar);
    await screen.findByText(avisar.gracias);
    expect(urgencia()).toBeTruthy();
  });

  it('sin un correo al que escribir no se ofrece', async () => {
    await abrir();
    expect(screen.queryByText(avisar.notaConCorreo)).toBeNull();
    await elegir('other');
    await pulsar(avisar.enviar);
    await screen.findByText(avisar.gracias);
    expect(boton(avisar.escribir)).toBeNull();
  });

  it('con él se puede contar más, y si no hay con qué escribir se da la dirección', async () => {
    const abrirCorreo = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await abrir(CORREO);
    expect(screen.getByText(avisar.notaConCorreo)).toBeTruthy();
    await elegir('other');
    await pulsar(avisar.enviar);
    await screen.findByText(avisar.contarMas);
    await pulsar(avisar.escribir);

    // Empezado solo con el asunto: lo demás lo pone la persona.
    expect(abrirCorreo).toHaveBeenCalledWith(
      `mailto:${CORREO}?subject=${encodeURIComponent(avisar.asunto)}&body=`,
    );

    abrirCorreo.mockRejectedValue(new Error('sin aplicación de correo'));
    await pulsar(avisar.escribir);
    await waitFor(() => expect(screen.getByText(new RegExp(CORREO))).toBeTruthy());
  });
});

it('los motivos son los que admite la base, y todos tienen su texto', () => {
  const sql = readFileSync(
    join(__dirname, '../../../../supabase/migrations/0036_avisar_de_una_respuesta.sql'),
    'utf8',
  );
  const [, lista = ''] = /check \(reason in \(([^)]*)\)\)/.exec(sql) ?? [];
  expect([...lista.matchAll(/'(\w+)'/g)].map(([, motivo]) => motivo)).toEqual([...MOTIVOS]);
  expect(Object.keys(avisar.motivos)).toEqual([...MOTIVOS]);
});
