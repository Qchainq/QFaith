import {
  esquemaCodigo,
  esquemaCorreo,
  fuerzaDeContrasena,
  primerError,
  revisarContrasenaNueva,
} from '../validacion';

describe('correo', () => {
  it('acepta correos válidos y los normaliza', () => {
    const resultado = esquemaCorreo.safeParse('  Ana.Ejemplo@Correo.INVALID  ');
    expect(resultado.success).toBe(true);
    expect(resultado.data).toBe('ana.ejemplo@correo.invalid');
  });

  it('rechaza lo que no es un correo, incluido el campo vacío', () => {
    ['', '   ', 'sin-arroba', 'a@', '@b.com', 'a b@c.com'].forEach((entrada) => {
      const resultado = esquemaCorreo.safeParse(entrada);
      expect(resultado.success).toBe(false);
      expect(primerError(resultado)).toBe('autenticacion.correoInvalido');
    });
  });
});

describe('contraseña que se está eligiendo', () => {
  const revisar = (contrasena: string) =>
    revisarContrasenaNueva(contrasena, 'marisol@correo.invalid');

  it.each([
    'lámpara violín montaña',
    'Puente7cometa!',
    'рыба солнце стена',
    'marisol canta en el coro',
  ])('acepta «%s»', (contrasena) => {
    expect(revisar(contrasena)).toBeNull();
  });

  it.each(['', '12345678', 'once letras'])('«%s» se queda corta', (contrasena) => {
    expect(revisar(contrasena)).toBe('autenticacion.contrasenaCorta');
  });

  it('cuenta letras, no lo que ocupan', () => {
    // Once emojis son veintidós unidades de texto.
    expect(revisar('🌿'.repeat(11))).toBe('autenticacion.contrasenaCorta');
  });

  // La contraseña es lo único que cierra el contenido. Una de estas se prueba
  // en el primer segundo.
  it.each([
    'aaaaaaaaaaaa',
    'abababababab',
    'contraseña123',
    'Contraseña2026',
    'password1234',
    'marisol12345',
    'Marisol.2026!',
    'qfaith123456',
    '123456789012',
    // Todas distintas, y de las primeras que se prueban.
    'abcdefghijkl',
  ])('«%s» es fácil de adivinar', (contrasena) => {
    expect(revisar(contrasena)).toBe('autenticacion.contrasenaFacil');
  });

  it('todavía sin correo, no se confunde', () => {
    expect(revisarContrasenaNueva('lámpara violín montaña', '')).toBeNull();
  });

  it.each([
    ['', 1, 'corta'],
    ['Marisol.2026!', 1, 'facil'],
    ['mesa y 4 sillas', 3, 'segura'],
    ['Puente7cometa', 2, 'vale'],
    ['lámpara violín montaña', 4, 'muySegura'],
    // Larga, pero siempre con lo mismo: no por eso cuesta más.
    ['sol mar sol mar sol mar', 2, 'vale'],
  ] as const)('de «%s» dice cuánto cuesta adivinarla', (contrasena, tramos, nombre) => {
    expect(fuerzaDeContrasena(contrasena, 'marisol@correo.invalid')).toEqual({ tramos, nombre });
  });

  it('lo que dice y lo que deja pasar van a una', () => {
    for (const contrasena of [
      'corta',
      'contraseña123',
      'Puente7cometa!',
      'lámpara violín montaña',
    ]) {
      const vale = revisar(contrasena) === null;
      expect(fuerzaDeContrasena(contrasena, 'marisol@correo.invalid').tramos > 1).toBe(vale);
    }
  });
});

describe('código del correo', () => {
  it.each(['123456', '1234567890', ' 123 456\n'])('admite «%s»', (entrada) => {
    // Cuántas cifras tiene se elige en Supabase: entre seis y diez.
    const resultado = esquemaCodigo.safeParse(entrada);
    expect(resultado.data).toBe(entrada.replace(/\s/g, ''));
  });

  it.each(['', '12345', '12345678901', '12345a', '12-34-56'])('rechaza «%s»', (entrada) => {
    expect(primerError(esquemaCodigo.safeParse(entrada))).toBe('autenticacion.codigoInvalido');
  });
});

describe('primerError', () => {
  it('devuelve null cuando la validación pasa', () => {
    expect(primerError(esquemaCodigo.safeParse('123456'))).toBeNull();
  });
});

it('da igual con qué mayúsculas se escriba el correo', () => {
  expect(revisarContrasenaNueva('marisol12345', ' Marisol@Correo.invalid')).toBe(
    'autenticacion.contrasenaFacil',
  );
});
