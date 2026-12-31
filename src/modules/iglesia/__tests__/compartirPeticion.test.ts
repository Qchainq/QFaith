// Compartir una petición y leer las compartidas, entre varias personas.
//
// Es lo que la batería SQL no puede ver: que el texto se sella antes de salir, que
// nunca se degrada a subirlo sin cifrar, y que cada copia la abre quien debe.
import {
  abrirSobreSellado,
  contextoDeComparticion,
  derivarParDeCompartir,
} from '@shared/services/crypto/comparticion';
import { generarClaveMaestra } from '@shared/services/crypto/servicioCriptografia';
import {
  MAXIMO_DE_DESTINATARIOS,
  MAXIMO_DE_RECIBIDAS,
  type Camino,
} from '@shared/services/supabase/repositorioComparticion';
import {
  crearIglesiaEnMemoria,
  errorDeRed,
  type IglesiaEnMemoria,
} from '@shared/testing/iglesiaEnMemoria';

import {
  alcanceDe,
  compartirPeticion,
  destinosPosibles,
  dondeEstaCompartida,
  hacerConLoRecibido,
  recibidasDe,
  retirarComparticion,
} from '../use-cases/compartirPeticion';

const MARTA = 'marta';
const PETICION = 'peticion-1';
const TODA_LA_IGLESIA: Camino = { via: 'church', id: 'iglesia-1' };
const EL_GRUPO: Camino = { via: 'group', id: 'g1' };
const CONTENIDO = { titulo: 'Por el viaje', detalle: 'Salen el martes temprano.' };

const maestras = new Map<string, Uint8Array>();
/** Se deriva cada vez, como en la aplicación: quien la pide la borra al acabar. */
const parDe = (quien: string) => () => {
  if (!maestras.has(quien)) maestras.set(quien, generarClaveMaestra());
  return derivarParDeCompartir(maestras.get(quien)!);
};

let iglesia: IglesiaEnMemoria;
const conClave = (...quienes: readonly string[]): void => {
  for (const quien of quienes) iglesia.datos.claves.set(quien, parDe(quien)().publicaBase64);
};
const enviar = async (
  camino: Camino = TODA_LA_IGLESIA,
  cambios: Partial<Parameters<typeof compartirPeticion>[1]> = {},
  quien = MARTA,
): Promise<number> => {
  const { comparticion } = iglesia.para(quien);
  const { personas } = await alcanceDe(comparticion, camino);
  return compartirPeticion(comparticion, {
    usuarioId: quien,
    peticionId: PETICION,
    contenido: CONTENIDO,
    camino,
    personas,
    caducaEn: null,
    subir: async () => undefined,
    ...cambios,
  });
};
const leer = (quien: string) => recibidasDe(iglesia.para(quien), quien, parDe(quien));

beforeEach(() => {
  iglesia = crearIglesiaEnMemoria();
  iglesia.entra(MARTA, 'Marta');
  iglesia.entra('elisa', 'Elisa', 'pastor');
  iglesia.entra('ana', 'Ana');
  iglesia.grupo('g1', 'Jóvenes', MARTA, 'ana');
  iglesia.datos.nube.add(PETICION);
  conClave(MARTA, 'elisa', 'ana');
});

describe('enviar', () => {
  it('la leen a quienes se manda, con su nombre', async () => {
    expect(await enviar()).toBe(2);

    for (const quien of ['elisa', 'ana']) {
      expect(await leer(quien)).toEqual({
        peticiones: [
          {
            ...CONTENIDO,
            id: expect.any(String),
            peticionId: PETICION,
            copias: [expect.any(String)],
            via: 'church',
            deId: MARTA,
            de: 'Marta',
            recibidaEn: expect.any(String),
          },
        ],
        ilegibles: 0,
        hayMas: false,
      });
    }
    // Lo que manda uno no le llega a sí mismo.
    expect((await leer(MARTA)).peticiones).toEqual([]);
  });

  it('lo que sube no lleva ni una palabra del texto', async () => {
    await enviar();
    const crudo = JSON.stringify(iglesia.datos.copias);
    for (const palabra of ['viaje', 'martes', 'Marta']) expect(crudo).not.toContain(palabra);
  });

  it('dentro de la copia va el texto, y nada más de la petición', async () => {
    // Por descuido se le podría pasar la petición entera, con las personas apuntadas.
    const entera = { ...CONTENIDO, personas: ['Pablo'], categoria: 'familia' };
    await enviar(EL_GRUPO, { contenido: entera });
    const [copia] = iglesia.datos.copias;
    const abierta = abrirSobreSellado({
      privada: parDe('ana')().privada,
      sobre: {
        efimeraPublicaBase64: copia!.encrypted_content_key,
        criptogramaBase64: copia!.encrypted_shared_payload,
        nonceBase64: copia!.nonce,
      },
      datosAsociados: contextoDeComparticion({ peticionId: PETICION, propietarioId: MARTA }),
    });
    expect(JSON.parse(abierta)).toEqual(CONTENIDO);
  });

  it('cada copia es para una persona: la de otra no se abre', async () => {
    await enviar();
    const [deElisa, deAna] = [
      iglesia.datos.copias.find((una) => una.recipient_user_id === 'elisa')!,
      iglesia.datos.copias.find((una) => una.recipient_user_id === 'ana')!,
    ];
    expect(deElisa.encrypted_content_key).not.toBe(deAna.encrypted_content_key);

    iglesia.datos.copias = [{ ...deElisa, recipient_user_id: 'ana' }];
    expect(await leer('ana')).toMatchObject({ peticiones: [], ilegibles: 1 });
  });

  it('va atada a su petición y a quien la manda: cambiada de sitio no se abre', async () => {
    await enviar();
    const copia = iglesia.datos.copias.find((una) => una.recipient_user_id === 'ana')!;

    iglesia.datos.copias = [{ ...copia, prayer_id: 'otra' }];
    expect(await leer('ana')).toMatchObject({ peticiones: [], ilegibles: 1 });
    iglesia.datos.copias = [{ ...copia, owner_user_id: 'elisa' }];
    expect(await leer('ana')).toMatchObject({ peticiones: [], ilegibles: 1 });
  });

  it('a quien no tiene clave no se le manda, y se sabe cuántas son', async () => {
    iglesia.datos.claves.delete('ana');
    expect(await alcanceDe(iglesia.para(MARTA).comparticion, TODA_LA_IGLESIA)).toMatchObject({
      personas: [{ usuarioId: 'elisa' }],
      sinClave: 1,
    });
    expect(await enviar()).toBe(1);
    expect(iglesia.datos.copias.map((una) => una.recipient_user_id)).toEqual(['elisa']);
  });

  it('una clave rota no impide que les llegue a las demás', async () => {
    // Bastaría con que alguien publicara una para que nadie pudiera compartir.
    iglesia.datos.claves.set('ana', 'AAAA');
    expect(await enviar()).toBe(1);
    expect((await leer('elisa')).peticiones).toHaveLength(1);

    // Ni una de las que el cálculo rechaza: 32 bytes a cero.
    iglesia.datos.claves.set('elisa', `${'A'.repeat(43)}=`);
    await expect(enviar()).rejects.toMatchObject({ claveMensaje: 'compartir.sinNadie' });
  });

  it('sin nadie a quien mandársela no se manda nada', async () => {
    await expect(enviar(TODA_LA_IGLESIA, { personas: [] })).rejects.toMatchObject({
      claveMensaje: 'compartir.sinNadie',
    });
    expect(iglesia.datos.copias).toEqual([]);
  });

  it.each([
    [{ titulo: ' ', detalle: '' }, 'oracion.errores.tituloVacio'],
    [{ titulo: 'a', detalle: 'a'.repeat(2001) }, 'compartir.errores.textoLargo'],
  ])('un texto que no vale se dice antes de mandar nada', async (contenido, claveMensaje) => {
    await expect(enviar(TODA_LA_IGLESIA, { contenido })).rejects.toMatchObject({ claveMensaje });
    expect(iglesia.datos.copias).toEqual([]);
  });

  it('si alguien se ha ido mientras tanto, no le llega a nadie y se dice', async () => {
    const { personas } = await alcanceDe(iglesia.para(MARTA).comparticion, TODA_LA_IGLESIA);
    iglesia.datos.membresias.find((una) => una.user_id === 'ana')!.membership_status = 'left';

    await expect(enviar(TODA_LA_IGLESIA, { personas })).rejects.toMatchObject({
      claveMensaje: 'compartir.errores.haCambiado',
    });
    expect(iglesia.datos.copias).toEqual([]);
  });

  it('un fallo de otra cosa no se confunde con que haya cambiado quién hay', async () => {
    const { comparticion } = iglesia.para(MARTA);
    const { personas } = await alcanceDe(comparticion, TODA_LA_IGLESIA);
    await expect(
      compartirPeticion(
        { ...comparticion, compartir: async () => Promise.reject(errorDeRed()) },
        {
          usuarioId: MARTA,
          peticionId: PETICION,
          contenido: CONTENIDO,
          camino: TODA_LA_IGLESIA,
          personas,
          caducaEn: null,
          subir: async () => undefined,
        },
      ),
    ).rejects.toMatchObject({ categoria: 'conectividad' });
  });

  it('se manda a quienes se enseñaron, aunque haya llegado alguien después', async () => {
    const { personas } = await alcanceDe(iglesia.para(MARTA).comparticion, TODA_LA_IGLESIA);
    iglesia.entra('nueva', 'Nueva');
    conClave('nueva');

    expect(await enviar(TODA_LA_IGLESIA, { personas })).toBe(2);
    expect((await leer('nueva')).peticiones).toEqual([]);
  });
});

describe('la petición tiene que estar en el servidor', () => {
  it('si falta por subir, se sube antes', async () => {
    iglesia.datos.nube.clear();
    const subir = jest.fn(async () => iglesia.datos.nube.add(PETICION));
    expect(await enviar(TODA_LA_IGLESIA, { subir })).toBe(2);
    expect(subir).toHaveBeenCalledTimes(1);
  });

  it('si ya está, no se sube nada', async () => {
    const subir = jest.fn(async () => undefined);
    await enviar(TODA_LA_IGLESIA, { subir });
    expect(subir).not.toHaveBeenCalled();
  });

  it('si no hay manera, se explica qué falta', async () => {
    iglesia.datos.nube.clear();
    await expect(enviar()).rejects.toMatchObject({
      claveMensaje: 'compartir.errores.sinSubir',
    });
    expect(iglesia.datos.copias).toEqual([]);
  });
});

describe('a quién llega cada camino', () => {
  const quienes = async (camino: Camino): Promise<readonly string[]> =>
    (await alcanceDe(iglesia.para(MARTA).comparticion, camino)).personas.map(
      (persona) => persona.usuarioId,
    );

  it('ofrece los sitios en los que se está, de menos gente a más', async () => {
    iglesia.datos.mentorias.push({
      id: 'm1',
      church_id: 'iglesia-1',
      mentor_user_id: 'elisa',
      mentee_user_id: MARTA,
      status: 'active',
    });
    expect(await destinosPosibles(iglesia.para(MARTA).iglesia, MARTA)).toEqual([
      { via: 'mentor', id: 'm1', nombre: 'Elisa', miNombre: 'Marta' },
      { via: 'pastor', id: 'iglesia-1', nombre: 'Iglesia de prueba', miNombre: 'Marta' },
      { via: 'group', id: 'g1', nombre: 'Jóvenes', miNombre: 'Marta' },
      { via: 'church', id: 'iglesia-1', nombre: 'Iglesia de prueba', miNombre: 'Marta' },
    ]);
    expect(await quienes({ via: 'mentor', id: 'm1' })).toEqual(['elisa']);
    expect(await quienes({ via: 'pastor', id: 'iglesia-1' })).toEqual(['elisa']);
    expect(await quienes(EL_GRUPO)).toEqual(['ana']);
    expect(await quienes(TODA_LA_IGLESIA)).toEqual(['ana', 'elisa']);
  });

  it('lo que está pendiente, y a quien se acompaña, no son sitios', async () => {
    iglesia.datos.membresias[0]!.membership_status = 'pending';
    iglesia.datos.deGrupo[0]!.status = 'pending';
    iglesia.datos.mentorias.push(
      {
        id: 'm1',
        church_id: 'iglesia-1',
        mentor_user_id: 'elisa',
        mentee_user_id: MARTA,
        status: 'pending',
      },
      {
        id: 'm2',
        church_id: 'iglesia-1',
        mentor_user_id: MARTA,
        mentee_user_id: 'ana',
        status: 'active',
      },
    );
    expect(await destinosPosibles(iglesia.para(MARTA).iglesia, MARTA)).toEqual([]);
  });

  it('a más gente de la que se puede no se le manda a nadie', async () => {
    const muchas = Array.from({ length: MAXIMO_DE_DESTINATARIOS + 1 }, (_, n) => ({
      user_id: `persona-${n}`,
      public_key: 'clave',
    }));
    const con = (cuantas: number) =>
      alcanceDe(
        {
          ...iglesia.para(MARTA).comparticion,
          destinatarios: async () => muchas.slice(0, cuantas),
        },
        TODA_LA_IGLESIA,
      );
    expect(await con(MAXIMO_DE_DESTINATARIOS + 1)).toEqual({
      personas: [],
      sinClave: 0,
      demasiadas: true,
    });
    expect((await con(MAXIMO_DE_DESTINATARIOS)).personas).toHaveLength(MAXIMO_DE_DESTINATARIOS);
  });
});

describe('dónde está compartida, y retirarla', () => {
  const donde = (ahora?: Date) =>
    dondeEstaCompartida(
      iglesia.para(MARTA).comparticion,
      { peticionId: PETICION, usuarioId: MARTA },
      ahora,
    );

  it('cuenta las personas de cada sitio, y retirar es de un sitio cada vez', async () => {
    const caducaEn = '2099-01-01T00:00:00.000Z';
    await enviar();
    await enviar(EL_GRUPO, { caducaEn });
    expect(await donde()).toEqual([
      { ...TODA_LA_IGLESIA, personas: 2, caducaEn: null },
      { ...EL_GRUPO, personas: 1, caducaEn },
    ]);

    await retirarComparticion(iglesia.para(MARTA).comparticion, {
      peticionId: PETICION,
      usuarioId: MARTA,
      camino: TODA_LA_IGLESIA,
    });
    expect(await donde()).toEqual([{ ...EL_GRUPO, personas: 1, caducaEn }]);
    expect((await leer('elisa')).peticiones).toEqual([]);
    expect((await leer('ana')).peticiones).toHaveLength(1);
  });

  it('lo caducado ya no está compartido', async () => {
    await enviar(EL_GRUPO, { caducaEn: '2099-01-01T00:00:00.000Z' });
    expect(await donde(new Date('2098-12-31T23:59:59.000Z'))).toHaveLength(1);
    expect(await donde(new Date('2099-01-01T00:00:00.000Z'))).toEqual([]);
  });
});

describe('leer lo recibido', () => {
  it('la misma por dos sitios se lee una vez; si dicen cosas distintas, las dos', async () => {
    await enviar();
    await enviar(EL_GRUPO);
    expect((await leer('ana')).peticiones.map((una) => una.via)).toEqual(['group']);

    await enviar(EL_GRUPO, { contenido: { ...CONTENIDO, detalle: 'Contado con más calma.' } });
    expect((await leer('ana')).peticiones.map((una) => una.detalle)).toEqual([
      'Contado con más calma.',
      CONTENIDO.detalle,
    ]);
  });

  it('quien no ha puesto nombre sale sin nombre, no con su identificador', async () => {
    iglesia.datos.membresias[0]!.display_name = null;
    await enviar();
    expect((await leer('ana')).peticiones[0]?.de).toBeNull();
  });

  it('un contenido que no es el que toca no se enseña', async () => {
    // Un cliente cambiado podría sellar cualquier cosa.
    await enviar();
    const [copia] = iglesia.datos.copias;
    iglesia.datos.copias = [{ ...copia!, shared_via: 'telepatia' }];
    const { comparticion, iglesia: repo } = iglesia.para('ana');
    expect(
      await recibidasDe(
        {
          iglesia: repo,
          comparticion: { ...comparticion, recibidas: async () => iglesia.datos.copias },
        },
        'ana',
        parDe('ana'),
      ),
    ).toMatchObject({ peticiones: [], ilegibles: 1 });
  });

  it('cuando se trae el máximo, se dice que hay más', async () => {
    await enviar();
    const copia = iglesia.datos.copias.find((una) => una.recipient_user_id === 'ana')!;
    const { comparticion, iglesia: repo } = iglesia.para('ana');
    const con = (cuantas: number) =>
      recibidasDe(
        {
          iglesia: repo,
          comparticion: {
            ...comparticion,
            recibidas: async () => Array.from({ length: cuantas }, () => copia),
          },
        },
        'ana',
        parDe('ana'),
      );
    expect((await con(MAXIMO_DE_RECIBIDAS)).hayMas).toBe(true);
    expect((await con(MAXIMO_DE_RECIBIDAS - 1)).hayMas).toBe(false);
  });

  it('la clave privada no se queda en la memoria, tampoco si algo falla', async () => {
    await enviar();
    const par = parDe('ana')();
    await recibidasDe(iglesia.para('ana'), 'ana', () => par);
    expect(par.privada.every((byte) => byte === 0)).toBe(true);
  });
});

describe('hacer algo con lo recibido', () => {
  it('quitar una que llegó por dos sitios quita las dos: si no, volvería a salir', async () => {
    await enviar();
    await enviar(EL_GRUPO);
    const [peticion] = (await leer('ana')).peticiones;
    expect(peticion?.copias).toHaveLength(2);

    await hacerConLoRecibido(iglesia.para('ana').comparticion, {
      hacer: 'quitar',
      peticion: peticion!,
    });
    expect((await leer('ana')).peticiones).toEqual([]);
    expect((await leer('elisa')).peticiones).toHaveLength(1);
  });

  it('si ya no queda ni la copia, se dice eso y no que falla el servicio', async () => {
    await enviar();
    const [peticion] = (await leer('ana')).peticiones;
    iglesia.datos.copias = [];

    const { comparticion } = iglesia.para('ana');
    await expect(
      hacerConLoRecibido(comparticion, { hacer: 'dejarDeRecibir', peticion: peticion! }),
    ).rejects.toMatchObject({ claveMensaje: 'compartir.recibidas.yaNoEsta' });
    await expect(
      hacerConLoRecibido(
        { ...comparticion, dejarDeRecibir: () => Promise.reject(errorDeRed()) },
        { hacer: 'dejarDeRecibir', peticion: peticion! },
      ),
    ).rejects.toMatchObject({ categoria: 'conectividad' });
  });
});

describe('quien no puede compartir', () => {
  it('lo sabe, en vez de creer que no hay nadie', async () => {
    iglesia.datos.suspendidas.add(MARTA);
    const { comparticion } = iglesia.para(MARTA);
    await expect(alcanceDe(comparticion, TODA_LA_IGLESIA)).rejects.toMatchObject({
      claveMensaje: 'compartir.errores.suspendido',
    });
    await expect(
      alcanceDe(
        { ...comparticion, destinatarios: () => Promise.reject(errorDeRed()) },
        TODA_LA_IGLESIA,
      ),
    ).rejects.toMatchObject({ categoria: 'conectividad' });
  });
});
