import { textoCorriente } from '../textoCorriente';

it('quita los signos de formato y deja lo que dicen', () => {
  expect(
    textoCorriente(
      [
        '# El Salmo 23',
        '',
        '> Jehová es mi pastor',
        '',
        'David habla de **confianza**, no de *ausencia* de problemas. ***Siempre***.',
        '',
        '---',
        '* Léelo despacio',
        '+ Escribe `una` idea',
        '',
        'Mira [esta guía](https://ejemplo.invalid/guia).',
      ].join('\n'),
    ),
  ).toBe(
    [
      'El Salmo 23',
      '',
      'Jehová es mi pastor',
      '',
      'David habla de confianza, no de ausencia de problemas. Siempre.',
      '',
      '- Léelo despacio',
      '- Escribe una idea',
      '',
      'Mira esta guía.',
    ].join('\n'),
  );
});

it.each([
  'Salmo 23:1-3 y 1 Juan 4:8.',
  '1. Lee el pasaje\n2. Escribe una idea',
  '- Ora\n- Descansa',
  'Son 3 * 4 = 12, o 2 * 6.',
  'Cuesta #1 y a > b.',
  '¿Y tú? _',
  'nombre_de_archivo y otro_mas',
])('lo que ya es texto corriente no cambia: %j', (texto) => {
  expect(textoCorriente(texto)).toBe(texto);
});

it('quita también lo que no se ve', () => {
  expect(textoCorriente('Dios me di\u200bjo\u00ad')).toBe('Dios me dijo');
});
