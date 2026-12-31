// El servidor de los acompañamientos en memoria se comporta como el de verdad (migración 0047)
// donde las demás pruebas se fían de él.
import { falloDeAcompanamiento } from '@shared/services/supabase/repositorioAcompanamiento';

import { crearAcompanamientosEnMemoria } from '../acompanamientosEnMemoria';

const fallo = (promesa: Promise<unknown>) => promesa.then(() => 'ninguno', falloDeAcompanamiento);

const conDos = async () => {
  const memoria = crearAcompanamientosEnMemoria();
  const elisa = memoria.persona('elisa');
  const marta = memoria.persona('marta');
  const id = (await marta.acepta(await elisa.invita('Elisa'))) ?? '';
  return { memoria, elisa, marta, id };
};

it('un código se escribe como se quiera, vale una vez y para una sola persona', async () => {
  const { memoria, marta, id } = await conDos();
  const [suyo] = await memoria.para('elisa').servidor.mios();
  expect(suyo).toMatchObject({ id, soyMentor: true, otraPersonaId: 'marta', hoja: null });
  expect(suyo?.invitacionId).not.toBeNull();
  expect((await marta.servidor.mios())[0]).toMatchObject({ soyMentor: false, invitacionId: null });

  // La respuesta se perdió y se repite: es el mismo. Para otra persona ya no vale.
  expect(await marta.acepta('abcd-2345')).toBe(id);
  expect(await memoria.persona('ana').acepta('ABCD2345')).toBeNull();
  expect(memoria.todoLoGuardado()).not.toContain('Elisa');
});

it('caduca, no sirve a quien lo hizo, y repetir la petición no deja otra', async () => {
  const memoria = crearAcompanamientosEnMemoria();
  const elisa = memoria.persona('elisa');
  const una = { id: 'i1', codigo: 'ABCD2345', nombre: 'Elisa' };
  const vence = await elisa.servidor.invitar(una);
  expect(await elisa.servidor.invitar(una)).toBe(vence);
  expect(memoria.datos.invitaciones).toHaveLength(1);
  expect(await elisa.acepta('ABCD2345')).toBeNull();
  expect(await elisa.servidor.quienInvita('ABCD2345')).toMatchObject({ esMia: true });
  expect(await fallo(elisa.servidor.invitar({ ...una, id: 'i2' }))).toBe('codigoCogido');

  memoria.datos.invitaciones[0]!.expires_at = '2020-01-01T00:00:00.000Z';
  expect(await memoria.persona('marta').servidor.quienInvita('ABCD2345')).toBeNull();
  expect(await memoria.persona('marta').acepta('ABCD2345')).toBeNull();
});

it('cada una lee solo lo que le enseñan, y al terminar no queda ninguna hoja', async () => {
  const { memoria, elisa, marta, id } = await conDos();
  await elisa.ensena(id, { nombre: 'Elisa' });
  await marta.ensena(id, { nombre: 'Marta' });
  expect(await marta.loQueLeLlega(id)).toEqual({ nombre: 'Elisa' });
  expect(await elisa.loQueLeLlega(id)).toEqual({ nombre: 'Marta' });
  expect(memoria.todoLoGuardado()).not.toMatch(/Elisa|Marta/);

  await memoria.para('marta').iglesia.terminarMentoria({ mentoriaId: id, usuarioId: 'marta' });
  expect(memoria.datos.hojas).toEqual([]);
  expect(await elisa.servidor.mios()).toEqual([]);
  expect(
    await fallo(
      memoria
        .para('ana')
        .servidor.avisar({ acompanamientoId: id, motivo: 'control', dejarDeRecibir: true }),
    ),
  ).toBe('noEsta');
});

it('a quien se deja de recibir no se vuelve por un código', async () => {
  const { memoria, elisa, marta, id } = await conDos();
  await marta.servidor.avisar({ acompanamientoId: id, motivo: 'control', dejarDeRecibir: true });
  expect(memoria.datos.avisos).toEqual([{ de: 'marta', sobre: 'elisa', motivo: 'control' }]);
  expect(await marta.servidor.mios()).toEqual([]);
  const codigo = await elisa.invita('Elisa', 'WXYZ2345');
  expect(await marta.servidor.quienInvita(codigo)).toBeNull();
  expect(await marta.acepta(codigo)).toBeNull();
});

it('dice que no como el de verdad', async () => {
  const { memoria, elisa, id } = await conDos();
  const { datos } = memoria;
  const hoja = { cargaCifrada: 'x', efimeraPublica: 'x', nonce: 'x', resumen: 'x' };
  datos.suspendidas.add('elisa');
  expect(await fallo(elisa.servidor.publicarHoja(id, hoja))).toBe('suspendido');
  datos.suspendidas.clear();
  datos.relaciones[0]!.status = 'ended';
  expect(await fallo(elisa.servidor.publicarHoja(id, hoja))).toBe('terminado');
  for (const [red, codigo] of [
    ['cortada', 'RED_NO_DISPONIBLE'],
    ['caducada', 'REST_401'],
    ['caido', 'REST_500'],
    ['sinMigracion', 'REST_404'],
  ] as const) {
    datos.red = red;
    await expect(elisa.servidor.mios()).rejects.toMatchObject({ codigo });
  }
  expect(await fallo(elisa.servidor.mios())).toBe('noDisponible');
});
