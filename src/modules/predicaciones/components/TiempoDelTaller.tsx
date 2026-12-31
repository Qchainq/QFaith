// En el camino de una: cuánto tiempo hay apartado para prepararla, y si no hay, ofrecerlo.
//
// Quien lo tiene puesto en su horario no tiene que pedirlo: al darle día se aparta solo, se
// dice qué se ha apartado y se puede deshacer. Solo entonces: ni al cambiar otra cosa, ni si
// ya había algo, ni porque el día haya llegado de otro teléfono.
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { elDiaDe } from '@modules/agenda/hooks/useAhora';
import { useOrganizado } from '@modules/agenda/hooks/useOrganizar';
import { repartirPreparacion } from '@modules/agenda/use-cases/organizar/prepararPredicacion';
import { Aviso } from '@shared/components/Aviso';
import { useIntento } from '@shared/errores/fallos';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { useTema } from '@shared/theme/ProveedorTema';

import {
  conDiaPorDelante,
  useApartarTiempo,
  useDondePreparar,
  useTiempoApartado,
  type RatosApartados,
} from '../hooks/useTiempoParaPreparar';
import type { Predicacion } from '../models/predicacion';
import {
  FilaDelTiempo,
  LoRecienApartado,
  RatosFueraDeSitio,
  RecienQuitados,
  useLoQuitado,
} from './LoDelTiempo';

export interface PropsTiempoDelTaller {
  readonly predicacion: Predicacion;
  readonly ahora: Date;
  /** El día que se le acaba de dar aquí, si no tenía ninguno. */
  readonly conDia: string | undefined;
  readonly recien: RatosApartados | undefined;
  /** Sin nada, es que se ha deshecho. */
  readonly alApartarse: (recien: RatosApartados | undefined) => void;
  readonly alVerlo: () => void;
  readonly alApartar: () => void;
}

export function TiempoDelTaller({
  predicacion,
  ahora,
  conDia,
  recien,
  alApartarse,
  alVerlo,
  alApartar,
}: PropsTiempoDelTaller) {
  const { espaciado } = useTema();
  const tiempo = useTiempoApartado(predicacion, ahora);
  const { sola } = useOrganizado().horario.preparacion;
  const { quitar, devolver, deshacer } = useApartarTiempo(predicacion, ahora);
  const { quitado, ...quitando } = useLoQuitado(quitar);
  if (tiempo === null) return null;

  const { minutos, porVenir, fuera } = tiempo;
  const porDelante = conDiaPorDelante(predicacion, ahora);
  const sinNada = minutos === 0 && fuera.length === 0;
  const seOfrece = porDelante && sinNada;
  if (!seOfrece && sinNada && quitado === null && recien === undefined) return null;
  return (
    <View style={{ gap: espaciado.md }}>
      {seOfrece && sola && conDia === predicacion.fecha ? (
        <ApartarloSolo
          predicacion={predicacion}
          fecha={conDia}
          ahora={ahora}
          alApartarse={alApartarse}
        />
      ) : null}
      {recien === undefined ? null : (
        <LoRecienApartado
          apartados={recien}
          hoy={elDiaDe(ahora)}
          alDeshacer={async (hecho) => {
            await deshacer(hecho);
            alApartarse(undefined);
          }}
        />
      )}
      {quitado === null ? null : (
        <RecienQuitados
          cuantos={quitado.cuantos}
          alDevolver={async () => {
            await devolver(quitado.que);
            quitando.olvidar();
          }}
        />
      )}
      {fuera.length === 0 ? null : (
        <RatosFueraDeSitio
          cuantos={fuera.length}
          conDia={predicacion.fecha !== null}
          alRepartir={porDelante ? alApartar : undefined}
          alQuitar={() => quitando.quitar(fuera)}
        />
      )}
      {seOfrece || minutos > 0 ? (
        <FilaDelTiempo
          minutos={minutos}
          proximo={porVenir[0]}
          hoy={elDiaDe(ahora)}
          alAbrir={minutos > 0 ? alVerlo : alApartar}
        />
      ) : null}
    </View>
  );
}

/** Una vez, y solo una. Hasta no saber qué hay en la agenda, espera. */
function ApartarloSolo({
  predicacion,
  fecha,
  ahora,
  alApartarse,
}: Pick<PropsTiempoDelTaller, 'predicacion' | 'ahora' | 'alApartarse'> & {
  readonly fecha: string;
}) {
  const { t } = useTranslation();
  const { donde, preparacion, cargando, sinCargar } = useDondePreparar(fecha, ahora);
  const { apartar } = useApartarTiempo(predicacion, ahora);
  const { error, intentar } = useIntento();
  const yaMirado = useRef(false);
  const seSabe = !cargando && sinCargar === null;
  useEffect(() => {
    if (!seSabe || yaMirado.current) return;
    yaMirado.current = true;
    const { huecos, faltan } = repartirPreparacion(donde, { fecha, ...preparacion });
    // Sin sitio no hay nada que contar: ahí debajo se sigue ofreciendo.
    if (huecos.length === 0) return;
    void intentar(
      async () => alApartarse(await apartar({ huecos, faltan, solos: true, vez: generarUuid() })),
      'errores.guardar',
    );
  }, [seSabe, donde, fecha, preparacion, apartar, alApartarse, intentar]);
  return error === null ? null : <Aviso clase="error" texto={t(error)} />;
}
