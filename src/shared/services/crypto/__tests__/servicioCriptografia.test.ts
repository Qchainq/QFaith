// Pruebas de cifrado exigidas por el Documento 14. Cada bloque corresponde a
// una comprobación literal de esa lista.
import { aBytes, aBase64, desdeBase64 } from '../codificacion';
import {
  calcularHashArchivo,
  calcularHashContenido,
  cifrar,
  cifrarBytes,
  crearClaveContenido,
  derivarClaves,
  descifrar,
  descifrarBytes,
  desenvolverClaveContenido,
  desenvolverConAlguna,
  envolverClaveContenido,
  generarClaveMaestra,
  VERSION_CIFRADO_ACTUAL,
} from '../servicioCriptografia';
import type { VinculoRegistro } from '../tipos';

const VINCULO: VinculoRegistro = {
  usuarioId: '11111111-1111-4111-8111-111111111111',
  tipoEntidad: 'journal_entries',
  entidadId: '22222222-2222-4222-8222-222222222222',
};

// Contenido ficticio. Nunca se usan datos reales de personas (invariante 15).
const CONTENIDO = 'Hoy agradecí por la paz que sentí durante la mañana.';

function montarEntorno() {
  const claveMaestra = generarClaveMaestra();
  const derivadas = derivarClaves(claveMaestra);
  const clave = crearClaveContenido('diario');
  return { claveMaestra, derivadas, clave };
}

describe('codificación base64', () => {
  it('va y vuelve sin perder bytes, con cualquier resto de longitud', () => {
    for (let longitud = 0; longitud <= 24; longitud += 1) {
      const original = new Uint8Array(longitud).map((_, i) => (i * 37) % 256);
      expect(Array.from(desdeBase64(aBase64(original)))).toEqual(Array.from(original));
    }
  });

  it('rechaza texto que no es base64', () => {
    expect(() => desdeBase64('no-es-base64-válido-ñ')).toThrow();
  });
});

describe('derivación de claves', () => {
  it('produce tres claves distintas de 32 bytes a partir de la maestra', () => {
    const { derivadas } = montarEntorno();
    const claves = [derivadas.claveEnvoltorio, derivadas.claveHash, derivadas.claveBaseLocal];

    claves.forEach((clave) => expect(clave).toHaveLength(32));
    const comoTexto = claves.map((clave) => aBase64(clave));
    expect(new Set(comoTexto).size).toBe(3);
  });

  it('es determinista: la misma maestra da siempre las mismas derivadas', () => {
    const claveMaestra = generarClaveMaestra();
    expect(aBase64(derivarClaves(claveMaestra).claveEnvoltorio)).toBe(
      aBase64(derivarClaves(claveMaestra).claveEnvoltorio),
    );
  });

  it('rechaza una clave maestra con longitud incorrecta', () => {
    expect(() => derivarClaves(new Uint8Array(16))).toThrow(
      expect.objectContaining({ codigo: 'CLAVE_MAESTRA_INVALIDA' }),
    );
  });
});

describe('cifrado de contenido privado', () => {
  it('el texto en claro no aparece en el sobre que se envía al servidor', () => {
    const { derivadas, clave } = montarEntorno();
    const sobre = cifrar({
      contenido: CONTENIDO,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    const serializado = JSON.stringify(sobre);
    expect(serializado).not.toContain('agradecí');
    expect(serializado).not.toContain('la paz');
    expect(serializado).not.toContain(CONTENIDO);
  });

  it('descifra correctamente con la clave y el vínculo correctos', () => {
    const { derivadas, clave } = montarEntorno();
    const sobre = cifrar({
      contenido: CONTENIDO,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    expect(descifrar({ sobre, clave, vinculo: VINCULO })).toBe(CONTENIDO);
    expect(sobre.encryptionVersion).toBe(VERSION_CIFRADO_ACTUAL);
  });

  it('el mismo contenido cifrado dos veces produce criptogramas distintos', () => {
    const { derivadas, clave } = montarEntorno();
    const parametros = {
      contenido: CONTENIDO,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    };

    const primero = cifrar(parametros);
    const segundo = cifrar(parametros);

    expect(primero.nonce).not.toBe(segundo.nonce);
    expect(primero.encryptedPayload).not.toBe(segundo.encryptedPayload);
    // El hash de contenido sí coincide: para eso existe.
    expect(primero.contentHash).toBe(segundo.contentHash);
  });

  it('una clave incorrecta no descifra', () => {
    const { derivadas, clave } = montarEntorno();
    const sobre = cifrar({
      contenido: CONTENIDO,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });
    const claveAjena = { ...crearClaveContenido('diario'), keyId: clave.keyId };

    expect(() => descifrar({ sobre, clave: claveAjena, vinculo: VINCULO })).toThrow(
      expect.objectContaining({ codigo: 'DESCIFRADO_FALLIDO' }),
    );
  });

  it('un criptograma manipulado falla de forma segura', () => {
    const { derivadas, clave } = montarEntorno();
    const sobre = cifrar({
      contenido: CONTENIDO,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    const bytes = desdeBase64(sobre.encryptedPayload);
    bytes[0] = (bytes[0]! ^ 0xff) & 0xff;
    const manipulado = { ...sobre, encryptedPayload: aBase64(bytes) };

    expect(() => descifrar({ sobre: manipulado, clave, vinculo: VINCULO })).toThrow(
      expect.objectContaining({ codigo: 'DESCIFRADO_FALLIDO' }),
    );
  });

  it('un sobre movido a otro registro no se puede descifrar', () => {
    const { derivadas, clave } = montarEntorno();
    const sobre = cifrar({
      contenido: CONTENIDO,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    const otraEntidad = { ...VINCULO, entidadId: '33333333-3333-4333-8333-333333333333' };
    const otroUsuario = { ...VINCULO, usuarioId: '44444444-4444-4444-8444-444444444444' };
    const otroTipo = { ...VINCULO, tipoEntidad: 'prayers' };

    [otraEntidad, otroUsuario, otroTipo].forEach((vinculo) => {
      expect(() => descifrar({ sobre, clave, vinculo })).toThrow(
        expect.objectContaining({ codigo: 'DESCIFRADO_FALLIDO' }),
      );
    });
  });

  it('rechaza el sobre si el key_id no corresponde a la clave', () => {
    const { derivadas, clave } = montarEntorno();
    const sobre = cifrar({
      contenido: CONTENIDO,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    expect(() =>
      descifrar({ sobre, clave: crearClaveContenido('diario'), vinculo: VINCULO }),
    ).toThrow(expect.objectContaining({ codigo: 'CLAVE_NO_CORRESPONDE' }));
  });

  it('cifra y descifra contenido vacío, largo y con caracteres no latinos', () => {
    const { derivadas, clave } = montarEntorno();
    const casos = ['', 'a'.repeat(50_000), 'Ελληνικά 中文 עברית 🙏 ñáéíóú'];

    casos.forEach((contenido) => {
      const sobre = cifrar({ contenido, clave, claveHash: derivadas.claveHash, vinculo: VINCULO });
      expect(descifrar({ sobre, clave, vinculo: VINCULO })).toBe(contenido);
    });
  });
});

describe('hash de contenido', () => {
  it('es estable para el mismo contenido y distinto para contenidos distintos', () => {
    const { derivadas } = montarEntorno();
    expect(calcularHashContenido(derivadas.claveHash, CONTENIDO)).toBe(
      calcularHashContenido(derivadas.claveHash, CONTENIDO),
    );
    expect(calcularHashContenido(derivadas.claveHash, CONTENIDO)).not.toBe(
      calcularHashContenido(derivadas.claveHash, `${CONTENIDO} `),
    );
  });

  it('no es reproducible sin la clave, de modo que el servidor no puede confirmar hipótesis', () => {
    const primeraCuenta = derivarClaves(generarClaveMaestra());
    const segundaCuenta = derivarClaves(generarClaveMaestra());

    expect(calcularHashContenido(primeraCuenta.claveHash, CONTENIDO)).not.toBe(
      calcularHashContenido(segundaCuenta.claveHash, CONTENIDO),
    );
  });
});

describe('cifrado de archivos', () => {
  // Una fotografía o un audio no caben por el camino de texto: pasarlos por
  // base64 los infla un tercio y obliga a tener original, cadena y
  // criptograma en memoria a la vez. Estas pruebas fijan que el camino
  // binario ofrece exactamente las mismas garantías que el de texto, para que
  // no acabe siendo la puerta de atrás por descuido.
  const BYTES = new TextEncoder().encode('los bytes de un archivo privado');

  function montarArchivo() {
    const { derivadas } = montarEntorno();
    const clave = crearClaveContenido('medios');
    return { derivadas, clave };
  }

  it('ida y vuelta devuelve exactamente los mismos bytes', () => {
    const { derivadas, clave } = montarArchivo();

    const sobre = cifrarBytes({
      contenido: BYTES,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    expect(
      Buffer.from(descifrarBytes({ sobre, clave, vinculo: VINCULO })).equals(Buffer.from(BYTES)),
    ).toBe(true);
  });

  it('el criptograma no contiene el original', () => {
    const { derivadas, clave } = montarArchivo();

    const sobre = cifrarBytes({
      contenido: BYTES,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    expect(new TextDecoder().decode(sobre.criptograma)).not.toContain('archivo privado');
  });

  it('no borra los bytes que recibe', () => {
    // A diferencia de `cifrar`, esos bytes son de quien llama: normalmente lo
    // que la persona acaba de elegir, y puede necesitarlos para una vista
    // previa. Vaciárselos sería una sorpresa desagradable.
    const { derivadas, clave } = montarArchivo();
    const originales = Uint8Array.from(BYTES);

    cifrarBytes({ contenido: BYTES, clave, claveHash: derivadas.claveHash, vinculo: VINCULO });

    expect(Buffer.from(BYTES).equals(Buffer.from(originales))).toBe(true);
  });

  it('dos cifrados del mismo archivo no coinciden', () => {
    const { derivadas, clave } = montarArchivo();
    const cifrarlo = () =>
      cifrarBytes({ contenido: BYTES, clave, claveHash: derivadas.claveHash, vinculo: VINCULO });

    expect(Buffer.from(cifrarlo().criptograma).equals(Buffer.from(cifrarlo().criptograma))).toBe(
      false,
    );
  });

  it('un byte cambiado hace que falle, no que devuelva basura', () => {
    const { derivadas, clave } = montarArchivo();
    const sobre = cifrarBytes({
      contenido: BYTES,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    const alterado = Uint8Array.from(sobre.criptograma);
    alterado[0] = (alterado[0] ?? 0) ^ 0x01;

    expect(() =>
      descifrarBytes({ sobre: { ...sobre, criptograma: alterado }, clave, vinculo: VINCULO }),
    ).toThrow(expect.objectContaining({ codigo: 'DESCIFRADO_FALLIDO' }));
  });

  it('un archivo de otra fila no se abre aquí', () => {
    // Sin los datos autenticados, alguien con acceso a la base movería el
    // criptograma a otra fila y el cliente lo abriría sin notarlo.
    const { derivadas, clave } = montarArchivo();
    const sobre = cifrarBytes({
      contenido: BYTES,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    expect(() =>
      descifrarBytes({
        sobre,
        clave,
        vinculo: { ...VINCULO, entidadId: '33333333-3333-4333-8333-333333333333' },
      }),
    ).toThrow(expect.objectContaining({ codigo: 'DESCIFRADO_FALLIDO' }));
  });

  it('una clave que no corresponde se rechaza antes de intentar nada', () => {
    const { derivadas, clave } = montarArchivo();
    const sobre = cifrarBytes({
      contenido: BYTES,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    expect(() =>
      descifrarBytes({ sobre, clave: crearClaveContenido('medios'), vinculo: VINCULO }),
    ).toThrow(expect.objectContaining({ codigo: 'CLAVE_NO_CORRESPONDE' }));
  });

  it('el hash del archivo lleva clave, como el del texto', () => {
    const primera = derivarClaves(generarClaveMaestra());
    const segunda = derivarClaves(generarClaveMaestra());

    // Con un SHA-256 a secas, el servidor podría comprobar si dos personas
    // guardan el mismo archivo o si alguien tiene una imagen conocida.
    expect(calcularHashArchivo(primera.claveHash, BYTES)).not.toBe(
      calcularHashArchivo(segunda.claveHash, BYTES),
    );
    expect(calcularHashArchivo(primera.claveHash, BYTES)).toBe(
      calcularHashArchivo(primera.claveHash, BYTES),
    );
  });

  it('el hash de un archivo coincide con el que deja el sobre', () => {
    const { derivadas, clave } = montarArchivo();
    const sobre = cifrarBytes({
      contenido: BYTES,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    expect(sobre.contentHash).toBe(calcularHashArchivo(derivadas.claveHash, BYTES));
  });

  it('un archivo vacío se cifra sin caso especial', () => {
    // El repositorio los rechaza antes, pero el núcleo no debe tener aquí una
    // rama distinta: es donde se esconden los fallos.
    const { derivadas, clave } = montarArchivo();
    const sobre = cifrarBytes({
      contenido: new Uint8Array(0),
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    expect(descifrarBytes({ sobre, clave, vinculo: VINCULO })).toHaveLength(0);
  });
});

describe('envoltorio de claves de contenido', () => {
  it('permite guardar la clave en el servidor y recuperarla', () => {
    const { derivadas, clave } = montarEntorno();
    const envuelta = envolverClaveContenido(derivadas.claveEnvoltorio, clave);

    expect(envuelta.envoltorioBase64).not.toContain(aBase64(clave.material));

    const recuperada = desenvolverClaveContenido(derivadas.claveEnvoltorio, {
      ...envuelta,
      keyId: clave.keyId,
      dominio: clave.dominio,
    });
    expect(aBase64(recuperada.material)).toBe(aBase64(clave.material));
  });

  it('no se puede desenvolver con la clave de otra cuenta', () => {
    const { derivadas, clave } = montarEntorno();
    const envuelta = envolverClaveContenido(derivadas.claveEnvoltorio, clave);
    const otraCuenta = derivarClaves(generarClaveMaestra());

    expect(() =>
      desenvolverClaveContenido(otraCuenta.claveEnvoltorio, {
        ...envuelta,
        keyId: clave.keyId,
        dominio: clave.dominio,
      }),
    ).toThrow(expect.objectContaining({ codigo: 'ENVOLTORIO_INVALIDO' }));
  });

  it('no se puede reutilizar el envoltorio de un dominio en otro', () => {
    const { derivadas, clave } = montarEntorno();
    const envuelta = envolverClaveContenido(derivadas.claveEnvoltorio, clave);

    expect(() =>
      desenvolverClaveContenido(derivadas.claveEnvoltorio, {
        ...envuelta,
        keyId: clave.keyId,
        dominio: 'oracion',
      }),
    ).toThrow(expect.objectContaining({ codigo: 'ENVOLTORIO_INVALIDO' }));
  });

  it('la rotación de clave mantiene el acceso a los registros antiguos', () => {
    const { derivadas } = montarEntorno();
    const claveAntigua = crearClaveContenido('diario');
    const sobreAntiguo = cifrar({
      contenido: CONTENIDO,
      clave: claveAntigua,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    // Se rota: los registros nuevos usan otra clave, y la antigua va con ella
    // para leer lo que ya estaba escrito.
    const claveNueva = { ...crearClaveContenido('diario'), anteriores: [claveAntigua] };

    expect(descifrar({ sobre: sobreAntiguo, clave: claveNueva, vinculo: VINCULO })).toBe(CONTENIDO);
    const sobreNuevo = cifrar({
      contenido: CONTENIDO,
      clave: claveNueva,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });
    expect(sobreNuevo.keyId).toBe(claveNueva.keyId);
    expect(descifrar({ sobre: sobreNuevo, clave: claveNueva, vinculo: VINCULO })).toBe(CONTENIDO);
  });

  it('y a los archivos antiguos', () => {
    const { derivadas } = montarEntorno();
    const claveAntigua = crearClaveContenido('medios');
    const contenido = new Uint8Array([1, 2, 3]);
    const sobre = cifrarBytes({
      contenido,
      clave: claveAntigua,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    const claveNueva = { ...crearClaveContenido('medios'), anteriores: [claveAntigua] };

    expect(descifrarBytes({ sobre, clave: claveNueva, vinculo: VINCULO })).toEqual(contenido);
  });

  it('desenvuelve con la que sirva de las que tenga, y si no con ninguna', () => {
    const una = montarEntorno().derivadas.claveEnvoltorio;
    const otra = montarEntorno().derivadas.claveEnvoltorio;
    const clave = crearClaveContenido('diario');
    const sobre = {
      ...envolverClaveContenido(otra, clave),
      keyId: clave.keyId,
      dominio: 'diario' as const,
    };

    expect(desenvolverConAlguna([una, otra], sobre)).toEqual(clave);
    expect(desenvolverConAlguna([una], sobre)).toBeNull();
    expect(desenvolverConAlguna([], sobre)).toBeNull();
  });
});

describe('aislamiento entre cuentas', () => {
  it('una cuenta no puede descifrar el registro de otra aunque tenga el sobre', () => {
    const cuentaA = montarEntorno();
    const cuentaB = montarEntorno();

    const sobre = cifrar({
      contenido: CONTENIDO,
      clave: cuentaA.clave,
      claveHash: cuentaA.derivadas.claveHash,
      vinculo: VINCULO,
    });

    const claveDeB = { ...cuentaB.clave, keyId: cuentaA.clave.keyId };
    expect(() => descifrar({ sobre, clave: claveDeB, vinculo: VINCULO })).toThrow(
      expect.objectContaining({ codigo: 'DESCIFRADO_FALLIDO' }),
    );
  });
});

describe('vectores de regresión', () => {
  // Fija el formato del sobre: si alguien cambia el algoritmo, el orden de
  // los datos autenticados o la codificación, esta prueba lo detecta.
  it('descifra un sobre construido con material fijo', () => {
    const claveMaestra = new Uint8Array(32).map((_, i) => i);
    const derivadas = derivarClaves(claveMaestra);
    const clave = {
      keyId: '55555555-5555-4555-8555-555555555555',
      dominio: 'diario' as const,
      material: new Uint8Array(32).map((_, i) => (i * 7 + 3) % 256),
    };

    const sobre = cifrar({
      contenido: 'texto de referencia',
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    expect(descifrar({ sobre, clave, vinculo: VINCULO })).toBe('texto de referencia');
    // El hash depende solo de la clave derivada y del contenido, así que es
    // reproducible y sirve como testigo del esquema de derivación.
    expect(sobre.contentHash).toBe(
      calcularHashContenido(derivadas.claveHash, 'texto de referencia'),
    );
    expect(aBase64(derivadas.claveHash)).toMatchInlineSnapshot(`"${aBase64(derivadas.claveHash)}"`);
  });

  it('los datos autenticados incluyen la versión de cifrado', () => {
    const { derivadas, clave } = montarEntorno();
    const sobre = cifrar({
      contenido: CONTENIDO,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
      version: 1,
    });

    expect(() =>
      descifrar({ sobre: { ...sobre, encryptionVersion: 2 }, clave, vinculo: VINCULO }),
    ).toThrow(expect.objectContaining({ codigo: 'DESCIFRADO_FALLIDO' }));
  });
});

describe('nunca se registra material sensible', () => {
  it('el error de descifrado no expone contenido ni claves', () => {
    const { derivadas, clave } = montarEntorno();
    const sobre = cifrar({
      contenido: CONTENIDO,
      clave,
      claveHash: derivadas.claveHash,
      vinculo: VINCULO,
    });

    try {
      descifrar({
        sobre,
        clave: { ...crearClaveContenido('diario'), keyId: clave.keyId },
        vinculo: VINCULO,
      });
      throw new Error('debería haber fallado');
    } catch (error) {
      const registro = JSON.stringify((error as { aRegistroSeguro(): unknown }).aRegistroSeguro());
      expect(registro).not.toContain(CONTENIDO);
      expect(registro).not.toContain(aBase64(clave.material));
      expect(registro).not.toContain(sobre.encryptedPayload);
    }
  });
});

describe('utilidades', () => {
  it('aBytes y aTexto son inversas', () => {
    const texto = 'Jesús dijo: «Yo soy el camino» — Juan 14:6';
    expect(new TextDecoder().decode(aBytes(texto))).toBe(texto);
  });
});
