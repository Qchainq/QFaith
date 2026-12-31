// «Repasar lo pendiente»: de una en una, qué se hace con lo que quedó de otros días.
//
// Una lista de veinte cosas sin hacer pesa, y no se empieza. Una sola, con seis casillas debajo,
// se decide en un segundo. Cada una se guarda al tocarla y lo último se deshace. No se cuenta
// cuánto hace de nada, y se puede dejar cualquiera como está (invariante 12).
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Boton } from '@shared/components/Boton';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Insignia } from '@shared/components/Insignia';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pareja } from '@shared/components/Pareja';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { cabenTramos, Tramos } from '@shared/components/Tramos';
import { enumerar } from '@shared/i18n/enumerar';
import { diaDesdeHoy } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { TINTE_DE, useParaElDia } from '../../components/aspecto';
import { Aparece } from '../../components/manana/Aparece';
import { LoDecidido } from '../../components/manana/LoDecidido';
import { QueHacerConElla } from '../../components/manana/QueHacerConElla';
import { useDuracionLegible } from '../../components/organizar/aspecto';
import { useDecididas } from '../../hooks/useDecidir';
import { useCambiarDia } from '../../hooks/useOrganizar';
import { clavesDeAgenda } from '../../hooks/useRepositorioAgenda';
import type { Apunte } from '../../models/apunte';
import { claveDe, type Renglon } from '../../models/renglon';
import { resumenDe, type Decision } from '../../use-cases/organizar/decidir';
import { reunirTareas } from '../../use-cases/reunirDias';
import type { PropsHerramienta } from './herramienta';

/**
 * Las que hoy se dejaron como están. Quien abre una para cambiarla y vuelve sigue por donde iba,
 * y no otra vez por la primera.
 */
function useDejadas(hoy: string) {
  const cliente = useQueryClient();
  const { usuarioId } = useSincronizacion();
  const queryKey = [...clavesDeAgenda.todo(usuarioId), 'dejadas', hoy];
  return {
    leer: (): readonly string[] => cliente.getQueryData<readonly string[]>(queryKey) ?? [],
    anotar: (clave: string): void => {
      cliente.setQueryData<readonly string[]>(queryKey, (antes = []) => [
        ...antes.filter((una) => una !== clave),
        clave,
      ]);
    },
  };
}

/** Primero las que no se han mirado hoy. */
const enOrden = (renglones: readonly Renglon[], dejadas: readonly string[]): readonly Renglon[] => [
  ...renglones.filter((uno) => !dejadas.includes(claveDe(uno))),
  ...renglones.filter((uno) => dejadas.includes(claveDe(uno))),
];

export function Repasar({
  agenda: { hay },
  cuando: { hoy },
  conocidos,
  alVolver,
  alVerAgenda,
  alAbrir,
  alIr,
}: PropsHerramienta) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { deAntes, sinDia } = useMemo(() => reunirTareas(hay, hoy), [hay, hoy]);
  const dejadas = useDejadas(hoy);
  const decididas = useDecididas(hay, hoy);
  const { error, enMarcha } = decididas;
  const cambiarDia = useCambiarDia();

  // La lista se queda como estaba al empezar: lo que se decide desaparece de lo pendiente, y se
  // tiene que poder volver a ello.
  const [cola, setCola] = useState(() => enOrden(deAntes, dejadas.leer()));
  const [cual, setCual] = useState(0);
  const [haciaAtras, setHaciaAtras] = useState(false);
  const [ultima, setUltima] = useState<Renglon | null>(null);

  const una = cola[cual];
  const clave = una === undefined ? '' : claveDe(una);
  const decidida = una === undefined ? undefined : decididas.de(una);
  const lasDeSinDia = cola.some(({ dia }) => dia === '');

  const ir = (a: number): void => {
    setHaciaAtras(a < cual);
    setCual(a);
    // Al llegar al final, aunque se hayan dejado todas: hoy ya se ha mirado.
    if (a >= cola.length && !lasDeSinDia) {
      cambiarDia.mutate({ dia: hoy, cambio: { repasado: true } });
    }
  };
  const alDecidir = async (decision: Decision): Promise<void> => {
    if (una === undefined || !(await decididas.decidir(una, decision))) return;
    setUltima(una);
    ir(cual + 1);
  };
  const alDeshacer = async (deCual: Renglon): Promise<void> => {
    if (!(await decididas.deshacer(deCual))) return;
    setUltima(null);
    const donde = cola.indexOf(deCual);
    setHaciaAtras(donde < cual);
    setCual(donde);
  };

  const titulo = t('agenda.organizar.repasar.titulo');
  const mirarSinDia = (): void => {
    setCola(enOrden(sinDia, dejadas.leer()));
    setCual(0);
    setUltima(null);
  };
  const lasQueNoTienenDia =
    sinDia.length === 0 || lasDeSinDia ? null : (
      <Boton
        variante="secundario"
        etiqueta={t('agenda.organizar.repasar.verSinDia', { count: sinDia.length })}
        onPress={mirarSinDia}
      />
    );

  if (cola.length === 0) {
    return (
      <PantallaBase titulo={titulo} alVolver={alVolver}>
        <Desplazable>
          <EstadoVacio
            loTuyo
            icono="hoja"
            tinte="oliva"
            titulo={t('agenda.organizar.repasar.nada.titulo')}
            mensaje={t(`agenda.organizar.repasar.nada.${sinDia.length === 0 ? 'todo' : 'conDia'}`)}
          >
            {lasQueNoTienenDia ?? (
              <Boton
                variante="secundario"
                etiqueta={t('agenda.organizar.manana.titulo')}
                onPress={() => alIr('manana')}
              />
            )}
          </EstadoVacio>
        </Desplazable>
      </PantallaBase>
    );
  }

  const conLaUltima = ultima === null ? undefined : decididas.de(ultima);
  const deshacerLaUltima =
    ultima === null || conLaUltima === undefined ? null : (
      <LoDecidido
        de={ultima.titulo}
        conSuNombre
        decision={conLaUltima}
        hoy={hoy}
        ocupado={enMarcha}
        alDeshacer={() => void alDeshacer(ultima)}
      />
    );

  if (una === undefined) {
    const suyas = cola.flatMap((cual) => decididas.de(cual) ?? []);
    const partes = resumenDe(suyas, hoy).map(({ destino, cuantas }) =>
      t(`agenda.organizar.repasar.resumen.${destino}`, { count: cuantas }),
    );
    const sinTocar = cola.length - suyas.length;
    return (
      <PantallaBase
        titulo={titulo}
        forma="clara"
        seCierra
        sinPestanas
        alVolver={alVolver}
        fallo={error}
        pie={
          <>
            {deshacerLaUltima}
            <Boton
              etiqueta={t('agenda.organizar.repasar.verElDia')}
              onPress={() => alVerAgenda(hoy, 'dia')}
            />
          </>
        }
      >
        <Desplazable>
          <EstadoVacio
            icono="hecho"
            tinte="oliva"
            titulo={t(`agenda.organizar.repasar.fin.${partes.length === 0 ? 'igual' : 'titulo'}`)}
            mensaje={
              partes.length === 0
                ? t('agenda.organizar.repasar.fin.sinCambios')
                : [
                    t('agenda.organizar.repasar.fin.resumen', {
                      resumen: enumerar(partes, i18n.language),
                    }),
                    sinTocar === 0
                      ? null
                      : t('agenda.organizar.repasar.fin.comoEstaban', { count: sinTocar }),
                  ]
                    .filter(Boolean)
                    .join(' ')
            }
          >
            {lasQueNoTienenDia}
          </EstadoVacio>
        </Desplazable>
      </PantallaBase>
    );
  }

  const enCual = t('agenda.organizar.repasar.cual', { cual: cual + 1, total: cola.length });
  const suPuede = decididas.puede(una);
  return (
    <PantallaBase
      titulo={titulo}
      forma="clara"
      descripcion={enCual}
      cabeceraSeVa
      seCierra
      sinPestanas
      bajoElTitulo={
        cabenTramos(cola.length) ? (
          <Tramos etiqueta={enCual} total={cola.length} hechos={cual} actual={cual + 1} />
        ) : (
          <BarraDeProgreso fina etiqueta={enCual} parte={cual / cola.length} />
        )
      }
      alVolver={alVolver}
      fallo={error}
      pie={
        <>
          {decidida === undefined ? deshacerLaUltima : null}
          <Pareja>
            <Boton
              variante="secundario"
              icono="volver"
              etiqueta={t('agenda.organizar.repasar.anterior')}
              deshabilitado={cual === 0 || enMarcha}
              onPress={() => ir(cual - 1)}
            />
            <Boton
              variante="secundario"
              iconoFinal="seguir"
              etiqueta={t(
                `agenda.organizar.repasar.${decidida === undefined ? 'saltar' : 'siguiente'}`,
              )}
              deshabilitado={enMarcha}
              onPress={() => {
                if (decidida === undefined) dejadas.anotar(clave);
                ir(cual + 1);
              }}
            />
          </Pareja>
        </>
      }
    >
      <Desplazable key={clave} separacion="lg">
        <Aparece clave={clave} haciaAtras={haciaAtras}>
          <LaCosa
            renglon={una}
            apunte={hay.apuntes.find(({ id }) => id === una.id)}
            hoy={hoy}
            alAbrir={decidida === undefined ? () => alAbrir(una) : null}
          />
          {decidida === undefined ? (
            <Tramo style={{ gap: espaciado.sm }}>
              <QueHacerConElla
                puede={suPuede}
                dia={una.dia}
                hoy={hoy}
                conocidos={conocidos}
                ocupado={enMarcha}
                alDecidir={(decision) => void alDecidir(decision)}
              />
              {suPuede.has('quitar') ? (
                <Boton
                  compacto
                  variante="texto"
                  icono="papelera"
                  etiqueta={t('agenda.organizar.repasar.quitar')}
                  deshabilitado={enMarcha}
                  onPress={() => void alDecidir({ que: 'quitar' })}
                />
              ) : null}
            </Tramo>
          ) : (
            <Superficie relleno="md">
              <LoDecidido
                de={una.titulo}
                decision={decidida}
                hoy={hoy}
                ocupado={enMarcha}
                alDeshacer={() => void alDeshacer(una)}
              />
            </Superficie>
          )}
        </Aparece>
      </Desplazable>
    </PantallaBase>
  );
}

const NOTAS_A_LA_VISTA = 4;

/** Lo que hace falta para decidir sin tener que abrirla. */
function LaCosa({
  renglon,
  apunte,
  hoy,
  alAbrir,
}: {
  readonly renglon: Renglon;
  readonly apunte: Apunte | undefined;
  readonly hoy: string;
  readonly alAbrir: (() => void) | null;
}) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const paraElDia = useParaElDia(hoy);
  const duracion = useDuracionLegible();
  const { de, dia, titulo, lugar, deQue, lleva, espera } = renglon;
  const paraCuando =
    dia === ''
      ? t('agenda.organizar.repasar.era.sinDia')
      : diaDesdeHoy(dia, i18n.language, hoy).cual === 'ayer'
        ? t('agenda.organizar.repasar.era.ayer')
        : t('agenda.organizar.repasar.era.otro', { paraCuando: paraElDia(dia) });
  const detalles = [
    deQue ?? null,
    lugar === '' ? null : lugar,
    lleva === undefined ? null : t('agenda.organizar.repasar.lleva', { cuanto: duracion(lleva) }),
    espera === undefined ? null : t('agenda.tareas.espera', { titulo: espera }),
  ].filter((uno) => uno !== null);
  return (
    <Superficie separacion="sm" relleno="lg">
      <Insignia texto={t(`agenda.origen.${de}`)} tinte={TINTE_DE[de]} />
      <Texto nivel="tituloSecundario" serif accessibilityRole="header">
        {titulo}
      </Texto>
      <Texto tono="secundario">{paraCuando}</Texto>
      {detalles.length === 0 ? null : (
        <Texto nivel="nota" tono="secundario">
          {detalles.join(' · ')}
        </Texto>
      )}
      {apunte === undefined || apunte.notas === '' ? null : (
        <Texto nivel="nota" numberOfLines={NOTAS_A_LA_VISTA}>
          {apunte.notas}
        </Texto>
      )}
      {alAbrir === null ? null : (
        <View style={{ alignSelf: 'flex-start', marginBottom: -espaciado.sm }}>
          <Boton
            compacto
            variante="texto"
            iconoFinal="seguir"
            etiqueta={t('agenda.organizar.repasar.verla')}
            onPress={alAbrir}
          />
        </View>
      )}
    </Superficie>
  );
}
