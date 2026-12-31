// Lo que se dice del tiempo apartado para una, en su camino y donde se ve entero.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTituloDelDia } from '@modules/agenda/components/aspecto';
import { useDuracionLegible, useHuecoLegible } from '@modules/agenda/components/organizar/aspecto';
import type { Apunte } from '@modules/agenda/models/apunte';
import type { Hueco } from '@modules/agenda/use-cases/organizar/huecos';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import type { RatosApartados } from '../hooks/useTiempoParaPreparar';

/** Un rato apartado, como hueco. Siempre tienen día y hora: es lo que los hace ratos. */
export const comoRato = ({ fecha, hora, horaFin }: Apunte): Hueco => ({
  dia: fecha ?? '',
  hora: hora ?? '',
  horaFin: horaFin ?? hora ?? '',
});

/** Un aviso con lo que se puede hacer debajo. Si no sale, lo dice ahí mismo. */
function AvisoConRemedio({
  texto,
  hecho = false,
  children,
}: {
  readonly texto: string;
  readonly hecho?: boolean;
  readonly children: (
    intentar: ReturnType<typeof useIntento>['intentar'],
    enMarcha: boolean,
  ) => ReactNode;
}) {
  const { espaciado } = useTema();
  const { t } = useTranslation();
  const { error, enMarcha, intentar } = useIntento();
  return (
    <View style={{ gap: espaciado.sm }}>
      <Aviso texto={texto} clase={hecho ? 'hecho' : 'informacion'}>
        {children(intentar, enMarcha)}
      </Aviso>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </View>
  );
}

const IZQUIERDA = { alignSelf: 'flex-start' } as const;

/** Lo que se acaba de apartar. Si fue solo, cuáles: nadie los ha visto todavía. */
export function LoRecienApartado({
  apartados: { huecos, minutos, faltan, solos, hecho },
  hoy,
  alDeshacer,
}: {
  readonly apartados: RatosApartados;
  readonly hoy: string;
  readonly alDeshacer: (hecho: RatosApartados['hecho']) => Promise<void>;
}) {
  const { t } = useTranslation();
  const { colores } = useTema();
  const legible = useHuecoLegible(hoy);
  const duracion = useDuracionLegible();
  const lineas = [
    ...(solos ? huecos.map(legible) : []),
    ...(solos && faltan > 0
      ? [t('predicaciones.preparar.faltan', { tiempo: duracion(faltan) })]
      : []),
  ];
  return (
    <AvisoConRemedio
      hecho
      texto={t('predicaciones.preparar.apartados', {
        count: huecos.length,
        tiempo: duracion(minutos),
      })}
    >
      {(intentar, enMarcha) => (
        <>
          {lineas.map((linea) => (
            <Texto key={linea} nivel="nota" style={{ color: colores.tintes.oliva.color }}>
              {linea}
            </Texto>
          ))}
          <Boton
            variante="texto"
            compacto
            icono="atrasar"
            estilo={IZQUIERDA}
            etiqueta={t('predicaciones.preparar.deshacer')}
            cargando={enMarcha}
            onPress={() => void intentar(() => alDeshacer(hecho), 'errores.cambio')}
          />
        </>
      )}
    </AvisoConRemedio>
  );
}

/** Los que ya no caen antes de su día. No se tocan solos: se ofrece qué hacer. */
export function RatosFueraDeSitio({
  cuantos,
  conDia,
  alRepartir,
  alQuitar,
}: {
  readonly cuantos: number;
  /** Sigue teniendo día, aunque sea otro. */
  readonly conDia: boolean;
  /** Sin esto no hay antes de qué repartirlos. */
  readonly alRepartir?: (() => void) | undefined;
  readonly alQuitar: () => Promise<unknown>;
}) {
  const { t } = useTranslation();
  return (
    <AvisoConRemedio
      texto={t(`predicaciones.preparar.${conDia ? 'fuera' : 'sinDia'}`, { count: cuantos })}
    >
      {(intentar, enMarcha) => (
        <>
          {alRepartir === undefined ? null : (
            <Boton
              variante="texto"
              compacto
              estilo={IZQUIERDA}
              etiqueta={t('predicaciones.preparar.repartir')}
              deshabilitado={enMarcha}
              onPress={alRepartir}
            />
          )}
          <Boton
            variante="texto"
            compacto
            estilo={IZQUIERDA}
            etiqueta={t('predicaciones.preparar.quitarlos', { count: cuantos })}
            cargando={enMarcha}
            onPress={() => void intentar(alQuitar, 'errores.eliminar')}
          />
        </>
      )}
    </AvisoConRemedio>
  );
}

/** Los que se acaban de quitar, por si no se quería. */
export function RecienQuitados({
  cuantos,
  alDevolver,
}: {
  readonly cuantos: number;
  readonly alDevolver: () => Promise<void>;
}) {
  const { t } = useTranslation();
  return (
    <AvisoConRemedio hecho texto={t('predicaciones.preparar.quitados', { count: cuantos })}>
      {(intentar, enMarcha) => (
        <Boton
          variante="texto"
          compacto
          icono="atrasar"
          estilo={IZQUIERDA}
          etiqueta={t('predicaciones.preparar.deshacer')}
          cargando={enMarcha}
          onPress={() => void intentar(alDevolver, 'errores.cambio')}
        />
      )}
    </AvisoConRemedio>
  );
}

/** Cuánto hay, o si se quiere. Una línea que lleva a verlo o a apartarlo. */
export function FilaDelTiempo({
  minutos,
  proximo,
  hoy,
  alAbrir,
}: {
  readonly minutos: number;
  readonly proximo: Apunte | undefined;
  readonly hoy: string;
  readonly alAbrir: () => void;
}) {
  const { t } = useTranslation();
  const titulo = useTituloDelDia(hoy);
  const hora = useHoraLegible();
  const duracion = useDuracionLegible();
  return (
    <GrupoFilas>
      <Fila
        icono="duracion"
        tinte="azul"
        titulo={t(
          minutos === 0 ? 'predicaciones.preparar.ofrecer' : 'predicaciones.preparar.titulo',
        )}
        detalle={
          minutos === 0
            ? t('predicaciones.preparar.ofrecerAyuda')
            : proximo === undefined
              ? t('predicaciones.preparar.enTotal', { tiempo: duracion(minutos) })
              : t('predicaciones.preparar.conProximo', {
                  tiempo: duracion(minutos),
                  // Hasta qué hora ya se ve al abrirlo, y aquí partiría la línea.
                  cuando: t('agenda.organizar.hueco', {
                    dia: titulo(proximo.fecha ?? hoy),
                    horas: hora(proximo.hora ?? ''),
                  }),
                })
        }
        alPulsar={alAbrir}
      />
    </GrupoFilas>
  );
}

/** Lo último que se ha quitado, para devolverlo. */
export function useLoQuitado<Q>(quitar: (ratos: readonly Apunte[]) => Promise<Q>) {
  const [quitado, setQuitado] = useState<{ readonly cuantos: number; readonly que: Q } | null>(
    null,
  );
  return {
    quitado,
    olvidar: () => setQuitado(null),
    quitar: async (ratos: readonly Apunte[]) => {
      const que = await quitar(ratos);
      setQuitado({ cuantos: ratos.length, que });
    },
  };
}
