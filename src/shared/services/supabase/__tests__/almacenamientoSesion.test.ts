// El almacenamiento de la sesión guarda tokens: si se trocea mal, el usuario
// aparece desconectado cada vez que abre la aplicación, o peor, quedan restos
// de una sesión anterior legibles en el almacén.
import * as AlmacenSeguro from 'expo-secure-store';

import { almacenamientoSesionSegura } from '../almacenamientoSesion';

const CLAVE = 'sb-proyecto-auth-token';

// El doble de `expo-secure-store` expone su mapa para poder mirar por dentro.
const almacenInterno = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;

beforeEach(() => {
  almacenInterno.clear();
});

describe('almacenamiento seguro de la sesión', () => {
  it('devuelve null cuando no hay nada guardado', async () => {
    await expect(almacenamientoSesionSegura.getItem(CLAVE)).resolves.toBeNull();
  });

  it('conserva un valor corto tal cual', async () => {
    await almacenamientoSesionSegura.setItem(CLAVE, 'sesion-breve');
    await expect(almacenamientoSesionSegura.getItem(CLAVE)).resolves.toBe('sesion-breve');
  });

  it('trocea los valores que superan el límite del almacén seguro', async () => {
    // Una sesión de Supabase real ronda este tamaño: el JWT lleva las
    // reclamaciones y el usuario completo.
    const sesion = 'x'.repeat(5000);
    await almacenamientoSesionSegura.setItem(CLAVE, sesion);

    const trozos = [...almacenInterno.keys()].filter((clave) => /\.\d+$/.test(clave));
    expect(trozos.length).toBeGreaterThan(1);
    trozos.forEach((clave) => {
      expect((almacenInterno.get(clave) ?? '').length).toBeLessThanOrEqual(2048);
    });

    await expect(almacenamientoSesionSegura.getItem(CLAVE)).resolves.toBe(sesion);
  });

  it('no deja restos cuando el valor nuevo es más corto que el anterior', async () => {
    await almacenamientoSesionSegura.setItem(CLAVE, 'y'.repeat(6000));
    await almacenamientoSesionSegura.setItem(CLAVE, 'corta');

    await expect(almacenamientoSesionSegura.getItem(CLAVE)).resolves.toBe('corta');
    // Ningún trozo puede seguir conteniendo material de la sesión anterior.
    [...almacenInterno.values()].forEach((valor) => {
      expect(valor).not.toContain('yyyy');
    });
  });

  it('descarta el valor entero si falta un trozo, y leerlo no borra nada', async () => {
    await almacenamientoSesionSegura.setItem(CLAVE, 'z'.repeat(5000));
    // Un almacén dañado.
    const trozo = [...almacenInterno.keys()].find((clave) => clave.endsWith('.1')) ?? '';
    almacenInterno.delete(trozo);
    const quedaban = almacenInterno.size;

    // Media sesión es peor que ninguna: el cliente creería tener
    // credenciales válidas y fallaría en cada petición.
    await expect(almacenamientoSesionSegura.getItem(CLAVE)).resolves.toBeNull();
    expect(almacenInterno.size).toBe(quedaban);

    // Lo que quedó no sobrevive a guardar otra.
    await almacenamientoSesionSegura.setItem(CLAVE, 'nueva');
    expect([...almacenInterno.values()].some((valor) => valor.includes('z'))).toBe(false);
  });

  it('borra todos los trozos al eliminar', async () => {
    await almacenamientoSesionSegura.setItem(CLAVE, 'w'.repeat(7000));
    await almacenamientoSesionSegura.removeItem(CLAVE);

    expect(almacenInterno.size).toBe(0);
    await expect(almacenamientoSesionSegura.getItem(CLAVE)).resolves.toBeNull();
  });

  it('borra los trozos aunque se haya perdido el recuento', async () => {
    // Un guardado interrumpido puede dejar los trozos sin su recuento. Si el
    // borrado se fía solo del recuento, ahí se queda material de sesión
    // legible después de cerrar sesión.
    await almacenamientoSesionSegura.setItem(CLAVE, 'z'.repeat(5000));
    almacenInterno.delete(`${CLAVE}.n`);

    await almacenamientoSesionSegura.removeItem(CLAVE);

    expect(almacenInterno.size).toBe(0);
  });

  it('guarda con la opción que impide que la sesión viaje en una copia del sistema', async () => {
    await almacenamientoSesionSegura.setItem(CLAVE, 'sesion');

    expect(AlmacenSeguro.setItemAsync).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      expect.objectContaining({
        keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      }),
    );
  });

  it('normaliza claves con caracteres que el almacén seguro no admite', async () => {
    await almacenamientoSesionSegura.setItem('sb:proyecto/auth token', 'valor');
    [...almacenInterno.keys()].forEach((clave) => {
      expect(clave).toMatch(/^[A-Za-z0-9._-]+$/);
    });
    await expect(almacenamientoSesionSegura.getItem('sb:proyecto/auth token')).resolves.toBe(
      'valor',
    );
  });
});

describe('leer y guardar a la vez', () => {
  // Comparar textos de miles de letras llena la pantalla si falla: se compara su principio.
  const deQuien = (valor: string | null) => (valor === null ? null : `${valor[0]}${valor.length}`);

  it.each([
    ['más corto', 5000, 100],
    ['más largo', 2000, 5000],
  ])('uno %s: se lee el de antes o el de ahora, y queda el de ahora', async (_caso, a, b) => {
    // Es lo que pasa cuando el SDK renueva la sesión mientras se pide el token.
    await almacenamientoSesionSegura.setItem(CLAVE, 'v'.repeat(a));
    const guardando = almacenamientoSesionSegura.setItem(CLAVE, 'n'.repeat(b));
    const lecturas: Promise<string | null>[] = [];
    for (let vez = 0; vez < 40; vez += 1) {
      lecturas.push(almacenamientoSesionSegura.getItem(CLAVE));
      await Promise.resolve();
    }
    await guardando;

    for (const leido of await Promise.all(lecturas)) {
      expect([`v${a}`, `n${b}`]).toContain(deQuien(leido));
    }
    expect(deQuien(await almacenamientoSesionSegura.getItem(CLAVE))).toBe(`n${b}`);
  });

  it('salir mientras se guarda no deja la sesión dentro', async () => {
    void almacenamientoSesionSegura.setItem(CLAVE, 'v'.repeat(5000));
    await almacenamientoSesionSegura.removeItem(CLAVE);

    expect(almacenInterno.size).toBe(0);
  });
});

describe('si el sistema cierra la aplicación a mitad', () => {
  /** Cómo estaba el almacén después de cada paso de una tarea. */
  async function pasosDe(tarea: () => Promise<void>): Promise<Map<string, string>[]> {
    const fotos = [new Map(almacenInterno)];
    const { setItemAsync, deleteItemAsync } = AlmacenSeguro as jest.Mocked<typeof AlmacenSeguro>;
    setItemAsync.mockImplementation(async (clave, valor) => {
      almacenInterno.set(clave, valor);
      fotos.push(new Map(almacenInterno));
    });
    deleteItemAsync.mockImplementation(async (clave) => {
      almacenInterno.delete(clave);
      fotos.push(new Map(almacenInterno));
    });
    await tarea();
    // Una copia: lo que se guarde a partir de aquí también pasa por estos dobles.
    return [...fotos];
  }

  const volverA = (foto: ReadonlyMap<string, string>): void => {
    almacenInterno.clear();
    foto.forEach((valor, clave) => almacenInterno.set(clave, valor));
  };

  it.each([
    ['más corto', 5000, 100],
    ['igual', 5000, 5000],
    ['más largo', 100, 5000],
  ])('al guardar uno %s, queda entero el de antes o el de ahora', async (_caso, a, b) => {
    await almacenamientoSesionSegura.setItem(CLAVE, 'v'.repeat(a));
    const fotos = await pasosDe(() => almacenamientoSesionSegura.setItem(CLAVE, 'n'.repeat(b)));

    const leidos: (string | undefined)[] = [];
    for (const foto of fotos) {
      volverA(foto);
      const leido = await almacenamientoSesionSegura.getItem(CLAVE);
      leidos.push(leido?.[0]);
      expect(leido === 'v'.repeat(a) || leido === 'n'.repeat(b)).toBe(true);

      // Y lo que quedara a medias desaparece la siguiente vez, esté donde esté.
      await almacenamientoSesionSegura.setItem(CLAVE, 'w');
      expect([...almacenInterno.values()].some((valor) => /[vn]/.test(valor))).toBe(false);
    }
    expect(leidos[0]).toBe('v');
    expect(leidos.at(-1)).toBe('n');
  });

  it('al salir, deja de haber sesión desde el primer momento', async () => {
    await almacenamientoSesionSegura.setItem(CLAVE, 'v'.repeat(5000));
    const [, ...fotos] = await pasosDe(() => almacenamientoSesionSegura.removeItem(CLAVE));

    for (const foto of fotos) {
      volverA(foto);
      expect(await almacenamientoSesionSegura.getItem(CLAVE)).toBeNull();
      await almacenamientoSesionSegura.removeItem(CLAVE);
      expect(almacenInterno.size).toBe(0);
    }
  });
});

describe('lo que guardó una versión anterior', () => {
  const deAntes = 'v'.repeat(4000);
  beforeEach(() => {
    almacenInterno.set(`${CLAVE}.0`, deAntes.slice(0, 1800));
    almacenInterno.set(`${CLAVE}.1`, deAntes.slice(1800, 3600));
    almacenInterno.set(`${CLAVE}.2`, deAntes.slice(3600));
    almacenInterno.set(`${CLAVE}.n`, '3');
  });

  it('se sigue leyendo: actualizar no saca a nadie de su cuenta', async () => {
    expect((await almacenamientoSesionSegura.getItem(CLAVE)) === deAntes).toBe(true);
  });

  it('no deja restos al guardar otra ni al salir', async () => {
    const conLoDeAntes = new Map(almacenInterno);

    await almacenamientoSesionSegura.setItem(CLAVE, 'nueva');
    await expect(almacenamientoSesionSegura.getItem(CLAVE)).resolves.toBe('nueva');
    expect([...almacenInterno.values()].some((valor) => valor.includes('vv'))).toBe(false);

    almacenInterno.clear();
    conLoDeAntes.forEach((valor, clave) => almacenInterno.set(clave, valor));
    await almacenamientoSesionSegura.removeItem(CLAVE);
    expect(almacenInterno.size).toBe(0);
  });
});
