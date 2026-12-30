// Exportar de punta a punta: pantalla, claves, almacén y cifrado reales.
//
// Lo que se vigila aquí es lo que la persona ve y lo que se lleva. Tres cosas
// que no pueden fallar: que el aviso esté **antes** de generar el archivo, que
// lo que sale no lleve ninguna clave dentro, y que solo se diga «guardada»
// cuando lo está.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import * as AutenticacionLocal from 'expo-local-authentication';
import { Platform } from 'react-native';

import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearRepositorioArchivos } from '@modules/archivos/repositories/repositorioArchivos';
import { crearRepositorioDiario } from '@modules/diario/repositories/repositorioDiario';
import {
  AJUSTES_DE_PARTIDA,
  PERFIL_DE_PARTIDA,
} from '@modules/perfil/repositories/repositorioCuenta';
import { borrarCopias, guardarCopia } from '@shared/database/copiaDeCuenta';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { cifrar } from '@shared/services/crypto/servicioCriptografia';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import type { CarpetaElegida, SelectorDeCarpeta } from '@shared/services/storage/guardarEnCarpeta';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { ExportarContenedor } from '../screens/ExportarContenedor';
import { CAMPOS_PROHIBIDOS } from '../models/exportacion';

const USUARIO = 'usuario-1';
const DIARIO = 'Le confesé a Dios algo que no le he dicho a nadie.';
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
});

/** Escribe una entrada con el repositorio de verdad del diario. */
async function escribirDiario(): Promise<void> {
  const diario = crearRepositorioDiario({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    claveDiario: () => claveDeDominio('diario'),
    claveHash: () => clavesDerivadas().claveHash,
  });
  await diario.guardar({
    titulo: 'Confesión',
    cuerpo: DIARIO,
    etiquetas: [],
    tipo: 'reflection',
    fecha: '2026-08-04',
  });
}

const archivosDeLaCuenta = () =>
  crearRepositorioArchivos({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    local: sincronizacion.almacenamientoLocal,
    remoto: sincronizacion.almacenamientoRemoto,
    usuarioId: USUARIO,
    claveMedios: () => claveDeDominio('medios'),
    claveEnvoltorio: () => clavesDerivadas().claveEnvoltorio,
    claveHash: () => clavesDerivadas().claveHash,
  });
const adjuntar = (nombre: string) =>
  archivosDeLaCuenta().adjuntar({
    origen: 'journal',
    origenId: 'entrada-1',
    tipo: 'application/pdf',
    nombre,
    contenido: new TextEncoder().encode(`dentro de ${nombre}`),
  });

/** Una carpeta que se queda con lo que le escriben. */
function carpetaDePrueba() {
  const archivos = new Map<string, string>();
  const dentroDe = (ruta: string): CarpetaElegida => ({
    crear: (nombre) =>
      archivos.has(`${ruta}${nombre}`)
        ? null
        : {
            escribir: (contenido) =>
              void archivos.set(
                `${ruta}${nombre}`,
                typeof contenido === 'string' ? contenido : new TextDecoder().decode(contenido),
              ),
            borrar: () => void archivos.delete(`${ruta}${nombre}`),
          },
    crearCarpeta: (nombre) => ({
      ...dentroDe(`${ruta}${nombre}/`),
      borrar: () => {
        throw new Error('no debería hacer falta');
      },
    }),
  });
  const selector: SelectorDeCarpeta = { elegir: async () => dentroDe('') };
  return { archivos, selector };
}

const alVolver = jest.fn();

const montar = (selector: SelectorDeCarpeta = carpetaDePrueba().selector) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      <ExportarContenedor alVolver={alVolver} selector={selector} />
    </ProveedorSincronizacion>,
  );

const pulsar = async (nombre: string) => {
  const boton = await screen.findByRole('button', { name: nombre });
  await act(async () => {
    fireEvent.press(boton);
    // React Query avisa en el turno siguiente. Sin esperarlo, comprobar que
    // algo **no** aparece se haría sobre la pantalla de antes.
    await new Promise((resolver) => setTimeout(resolver, 20));
  });
};
const generar = () => pulsar('Preparar mi copia');
const guardar = () => pulsar('Guardar en una carpeta');

describe('antes de generarla', () => {
  beforeEach(() => escribirDiario());

  it('dice qué va y cuánto hay, sin abrir nada ni pedir que se identifique', async () => {
    montar();

    expect(await screen.findByLabelText('Diario: 1 entrada')).toBeTruthy();
    expect(AutenticacionLocal.authenticateAsync).not.toHaveBeenCalled();
  });

  it('avisa de que el archivo sale sin cifrar', async () => {
    // Antes, no después: quien pulsa ya sabe que va a tener toda su vida
    // espiritual junta y legible en un archivo.
    montar();

    expect(await screen.findByText('Sale sin cifrar')).toBeTruthy();
  });

  it('explica que solo el teléfono puede hacerlo', async () => {
    // No es una nota técnica: es por qué esta pantalla está aquí y no en un
    // panel de soporte.
    montar();

    expect(await screen.findByText(/ni nosotros podemos hacerlo por ti/)).toBeTruthy();
  });
});

describe('quién la prepara', () => {
  it('hay que identificarse: un teléfono abierto no basta para llevárselo todo', async () => {
    await escribirDiario();
    jest
      .mocked(AutenticacionLocal.authenticateAsync)
      .mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    montar();

    await generar();

    expect(await screen.findByText(/No hemos podido confirmar que eres tú/)).toBeTruthy();
    expect(screen.queryByText('Tu copia está lista.')).toBeNull();

    await generar();
    expect(await screen.findByText('Tu copia está lista.')).toBeTruthy();
  });
});

describe('lo que se lleva', () => {
  it('el contenido sale legible', async () => {
    await escribirDiario();
    montar();

    await generar();

    expect(await screen.findByText('Tu copia está lista.')).toBeTruthy();
    expect(await screen.findByLabelText('Diario: 1 entrada')).toBeTruthy();
  });

  it('van también su nombre y sus ajustes, con lo que cambió sin red', async () => {
    await escribirDiario();
    await guardarCopia('perfil', USUARIO, {
      fila: { id: USUARIO, ...PERFIL_DE_PARTIDA, display_name: 'Ana' },
      cambios: { display_name: { antes: 'Ana', ahora: 'Ana María' } },
    });
    await guardarCopia('ajustes', USUARIO, {
      fila: { user_id: USUARIO, ...AJUSTES_DE_PARTIDA, theme: 'dark' },
      cambios: {},
    });
    const { archivos, selector } = carpetaDePrueba();
    montar(selector);

    await generar();
    await guardar();

    const [guardado = ''] = [...archivos.values()];
    expect(JSON.parse(guardado).cuenta).toMatchObject({
      perfil: { nombre: 'Ana María' },
      ajustes: { tema: 'dark' },
    });
    await borrarCopias(USUARIO);
  });

  it('las fotos y los archivos van al lado, abiertos, también los de la papelera', async () => {
    await adjuntar('carta.pdf');
    await archivosDeLaCuenta().retirar((await adjuntar('quitada.pdf')).id);
    const { archivos, selector } = carpetaDePrueba();
    montar(selector);

    await generar();
    await guardar();

    expect(await screen.findByText(/está guardada en la carpeta/)).toBeTruthy();
    expect(screen.queryByText(/no hemos podido incluir/)).toBeNull();
    const rutas = [...archivos.keys()];
    expect(rutas).toHaveLength(3);
    expect(new Set(rutas.map((ruta) => ruta.split('/')[0])).size).toBe(1);
    const abiertos = [...archivos.values()];
    expect(abiertos).toEqual(
      expect.arrayContaining(['dentro de carta.pdf', 'dentro de quitada.pdf']),
    );
  });

  it('si uno no se ha podido traer, lo dice: puede ir a borrar su cuenta después', async () => {
    const { id } = await adjuntar('carta.pdf');
    await sincronizacion.almacenamientoLocal.borrar(`${USUARIO}/${id}`);
    const { archivos, selector } = carpetaDePrueba();
    montar(selector);

    await generar();
    await guardar();

    expect(await screen.findByText(/Hay 1 archivo que no hemos podido incluir/)).toBeTruthy();
    expect(archivos.size).toBe(1);
  });

  it('el archivo que se guarda no lleva ninguna clave', async () => {
    // Alguien puede compartir su exportación pensando que es «solo mi
    // diario»; si llevara la clave dentro estaría entregando también todo lo
    // que suba en el futuro.
    await escribirDiario();
    const { archivos, selector } = carpetaDePrueba();
    montar(selector);

    await generar();
    await guardar();

    const [guardado = ''] = [...archivos.values()];
    expect(guardado).toContain(DIARIO);
    for (const campo of CAMPOS_PROHIBIDOS) {
      expect(guardado).not.toContain(`"${campo}"`);
    }
  });

  it('solo se enseñan los módulos con algo dentro', async () => {
    // Una lista de dieciocho ceros no informa, agobia.
    await escribirDiario();
    montar();

    await generar();

    expect(await screen.findByLabelText('Diario: 1 entrada')).toBeTruthy();
    expect(screen.queryByLabelText(/^Hábitos/)).toBeNull();
  });

  it('una cuenta vacía lo dice sin dar a entender que algo falló', async () => {
    montar();

    expect(
      await screen.findByText('Todavía no hay nada en este teléfono que puedas llevarte.'),
    ).toBeTruthy();
    // Y no se ofrece preparar un archivo vacío.
    expect(screen.queryByRole('button', { name: 'Preparar mi copia' })).toBeNull();
  });
});

describe('cuando la copia no está completa', () => {
  it('lo dice: es lo peor que esta pantalla podría callarse', async () => {
    // Quien exporta antes de borrar su cuenta no tiene forma de comprobarlo
    // por su cuenta. Entregarle una copia incompleta en silencio sería
    // dejarle perder cosas creyendo que las tiene.
    await escribirDiario();

    // Un registro cifrado con la clave de otro dominio: se comporta igual que
    // uno que este dispositivo no puede abrir.
    await sincronizacion.motor.registrarCambioLocal({
      id: 'memorial-ajeno',
      tipoEntidad: 'memorials',
      sobre: cifrar({
        contenido: JSON.stringify({ texto: 'algo' }),
        clave: claveDeDominio('diario'),
        claveHash: clavesDerivadas().claveHash,
        vinculo: { usuarioId: USUARIO, tipoEntidad: 'memorials', entidadId: 'memorial-ajeno' },
      }),
      metadatos: {},
    });

    montar();
    await generar();

    expect(await screen.findByText(/1 registro que este dispositivo no puede abrir/)).toBeTruthy();
  });

  it('y no lo dice cuando sí está completa', async () => {
    await escribirDiario();
    montar();

    await generar();

    expect(screen.queryByText(/no puede abrir/)).toBeNull();
  });
});

describe('guardarla', () => {
  beforeEach(() => escribirDiario());

  it('no se ofrece hasta que la copia existe', async () => {
    montar();
    await screen.findByRole('button', { name: 'Preparar mi copia' });

    expect(screen.queryByRole('button', { name: 'Guardar en una carpeta' })).toBeNull();
  });

  it('acaba en la carpeta elegida, con su fecha en el nombre, y se dice', async () => {
    const { archivos, selector } = carpetaDePrueba();
    montar(selector);
    await generar();
    expect(screen.queryByText(/está guardada/)).toBeNull();

    await guardar();

    expect(await screen.findByText(/está guardada en la carpeta que elegiste/)).toBeTruthy();
    expect([...archivos.keys()]).toEqual([
      expect.stringMatching(/^agenda-de-lider-\d{4}-\d{2}-\d{2}\.json$/),
    ]);
    expect(JSON.parse([...archivos.values()][0]!)).toMatchObject({ ilegiblesEnTotal: 0 });
  });

  it('una segunda el mismo día no pisa la primera', async () => {
    const { archivos, selector } = carpetaDePrueba();
    montar(selector);
    await generar();
    await guardar();
    await guardar();

    expect(archivos.size).toBe(2);
    expect([...archivos.keys()][1]).toMatch(/-2\.json$/);
  });

  it('cerrar el selector no es un error ni dice que se guardó', async () => {
    montar({ elegir: async () => null });
    await generar();
    await guardar();

    expect(screen.queryByText(/está guardada/)).toBeNull();
    expect(screen.queryByText(/No hemos podido (guardar|preparar)/)).toBeNull();
    // Y se puede volver a intentar.
    expect(screen.getByRole('button', { name: 'Guardar en una carpeta' })).toBeEnabled();
  });

  it('si la carpeta no la admite, lo dice y deja probar con otra', async () => {
    montar({ elegir: () => Promise.reject(new Error('content://carpeta/privada')) });
    await generar();
    await guardar();

    expect(await screen.findByText(/No hemos podido guardar la copia/)).toBeTruthy();
    expect(screen.queryByText(/está guardada/)).toBeNull();
    expect(screen.queryByText(/content:/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Guardar en una carpeta' })).toBeEnabled();
  });

  it('al prepararla de nuevo ya no dice que está guardada', async () => {
    // La que está guardada es la anterior, sin lo que se haya escrito después.
    montar();
    await generar();
    await guardar();
    expect(await screen.findByText(/está guardada/)).toBeTruthy();

    await pulsar('Prepararla de nuevo');

    expect(await screen.findByText('Tu copia está lista.')).toBeTruthy();
    expect(screen.queryByText(/está guardada/)).toBeNull();
  });

  it('en Android avisa de que Descargas no se puede elegir', async () => {
    const plataforma = jest.replaceProperty(Platform, 'OS', 'android');
    montar();
    await generar();
    expect(await screen.findByText(/no deja elegir la carpeta Descargas/)).toBeTruthy();

    plataforma.restore();
  });

  it('y en iPhone no, porque allí sí se puede', async () => {
    montar();
    await generar();

    expect(screen.queryByText(/carpeta Descargas/)).toBeNull();
  });
});

describe('si no se pudo comprobar con el servidor', () => {
  const AVISO = /comprobar si falta algo de otro dispositivo/;
  const terminar = () =>
    useEstadoSincronizacion.getState().terminar({
      enviados: 0,
      recibidos: 0,
      instante: '2026-08-04T10:00:00.000Z',
    });

  beforeEach(async () => {
    useEstadoSincronizacion.getState().reiniciar();
    await escribirDiario();
  });
  afterEach(() => useEstadoSincronizacion.getState().reiniciar());

  it('lo dice, y la copia se hace igual', async () => {
    montar();
    await generar();

    expect(await screen.findByText(AVISO)).toBeTruthy();
    expect(screen.getByLabelText('Diario: 1 entrada')).toBeTruthy();
  });

  it('también si la última vez falló', async () => {
    terminar();
    useEstadoSincronizacion.getState().fallar('errores.sinConexion');
    montar();
    await generar();

    expect(await screen.findByText(AVISO)).toBeTruthy();
  });

  it('y con todo al día no lo dice', async () => {
    terminar();
    montar();
    await generar();

    expect(await screen.findByText('Tu copia está lista.')).toBeTruthy();
    expect(screen.queryByText(AVISO)).toBeNull();
  });
});

describe('cuando no se puede preparar', () => {
  it('lo dice y deja intentarlo otra vez', async () => {
    await escribirDiario();
    const { almacen } = sincronizacion;
    montar();
    // Lo que se enseña antes ya se ha contado.
    await screen.findByLabelText('Diario: 1 entrada');
    jest.spyOn(almacen, 'listar').mockRejectedValueOnce(new Error('disco'));

    await generar();
    expect(await screen.findByText(/No hemos podido preparar tu copia/)).toBeTruthy();

    await generar();
    expect(await screen.findByLabelText('Diario: 1 entrada')).toBeTruthy();
    expect(screen.queryByText(/No hemos podido (guardar|preparar)/)).toBeNull();
  });
});

it('siempre hay forma de volver', async () => {
  await escribirDiario();
  montar();
  await pulsar('Volver');
  expect(alVolver).toHaveBeenCalledTimes(1);

  await generar();
  await pulsar('Volver');
  expect(alVolver).toHaveBeenCalledTimes(2);
});

it('al salir no queda en memoria una copia descifrada', async () => {
  // Con un cliente como el de la aplicación, que guarda los resultados cinco
  // minutos. El de las demás pruebas los tira enseguida y no lo notaría.
  await escribirDiario();
  const cliente = new QueryClient();
  const { unmount } = renderizar(
    <QueryClientProvider client={cliente}>
      <ProveedorSincronizacion
        usuarioId={USUARIO}
        dispositivoId="dispositivo-1"
        construir={async () => sincronizacion}
        sincronizarEnSegundoPlano={false}
      >
        <ExportarContenedor alVolver={alVolver} selector={carpetaDePrueba().selector} />
      </ProveedorSincronizacion>
    </QueryClientProvider>,
  );
  await generar();
  await guardar();
  expect(await screen.findByText(/está guardada/)).toBeTruthy();

  unmount();
  await new Promise((resolver) => setTimeout(resolver, 20));
  const restos = cliente.getMutationCache().getAll().length;
  cliente.clear();

  expect(restos).toBe(0);
});
