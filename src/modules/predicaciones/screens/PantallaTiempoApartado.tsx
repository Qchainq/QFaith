// El tiempo que hay apartado para preparar una: cuándo es cada rato, quitar el que no sirva y
// apartar más.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useDuracionLegible, useHuecoLegible } from '@modules/agenda/components/organizar/aspecto';
import type { Apunte } from '@modules/agenda/models/apunte';
import type { TiempoApartado } from '@modules/agenda/use-cases/organizar/prepararPredicacion';
import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { useCuando } from '../components/cuando';
import {
  comoRato,
  LoRecienApartado,
  RatosFueraDeSitio,
  RecienQuitados,
  useLoQuitado,
} from '../components/LoDelTiempo';
import type { ApartarTiempo, RatosApartados } from '../hooks/useTiempoParaPreparar';
import type { Predicacion } from '../models/predicacion';

export interface PropsPantallaTiempoApartado {
  readonly predicacion: Predicacion;
  readonly tiempo: TiempoApartado;
  readonly hoy: string;
  readonly recien: RatosApartados | undefined;
  readonly quitar: ApartarTiempo['quitar'];
  readonly devolver: ApartarTiempo['devolver'];
  readonly alDeshacer: (hecho: RatosApartados['hecho']) => Promise<void>;
  /** Todavía puede hacer falta: tiene un día por delante. */
  readonly alApartar?: (() => void) | undefined;
  /** Lleva a esa cita de la agenda. */
  readonly alAbrirRato?: ((id: string) => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaTiempoApartado({
  predicacion,
  tiempo,
  hoy,
  recien,
  quitar,
  devolver,
  alDeshacer,
  alApartar,
  alAbrirRato,
  alVolver,
}: PropsPantallaTiempoApartado) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const legible = useHuecoLegible(hoy);
  const duracion = useDuracionLegible();
  const { titulo, fecha } = predicacion;
  const cuando = useCuando(hoy)(predicacion) ?? t('predicaciones.grupos.sinFecha');
  const quitando = useLoQuitado(quitar);
  const { error, enMarcha, intentar } = useIntento();
  const { porVenir, fuera, tenidos } = tiempo;
  const { quitado } = quitando;

  const elRato = (rato: Apunte) => {
    const cual = legible(comoRato(rato));
    return (
      <Fila
        key={rato.id}
        icono="predicacion"
        tinte="azul"
        titulo={cual}
        {...(alAbrirRato === undefined ? {} : { alPulsar: () => alAbrirRato(rato.id) })}
        quitar={{
          nombre: t('predicaciones.preparar.quitarEse', { cuando: cual }),
          alPulsar: () => {
            if (!enMarcha) void intentar(() => quitando.quitar([rato]), 'errores.eliminar');
          },
        }}
      />
    );
  };

  return (
    <PantallaBase
      titulo={t('predicaciones.preparar.titulo')}
      forma="centrada"
      alVolver={alVolver}
      fallo={error}
    >
      <Desplazable separacion="ml">
        <View style={{ gap: espaciado.xs }}>
          <Texto nivel="tituloSecundario" serif accessibilityRole="header">
            {titulo}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {cuando}
          </Texto>
        </View>
        {quitado !== null ? (
          <RecienQuitados
            cuantos={quitado.cuantos}
            alDevolver={async () => {
              await devolver(quitado.que);
              quitando.olvidar();
            }}
          />
        ) : recien === undefined ? null : (
          <LoRecienApartado apartados={recien} hoy={hoy} alDeshacer={alDeshacer} />
        )}
        {fuera.length === 0 ? null : (
          <RatosFueraDeSitio
            cuantos={fuera.length}
            conDia={fecha !== null}
            alRepartir={alApartar}
            alQuitar={() => quitando.quitar(fuera)}
          />
        )}
        <Seccion titulo={t('predicaciones.preparar.porVenir')}>
          {porVenir.length === 0 ? (
            <CajaPunteada texto={t('predicaciones.preparar.ninguno')} />
          ) : (
            <GrupoFilas>{porVenir.map(elRato)}</GrupoFilas>
          )}
          {tenidos === 0 ? null : (
            <Texto nivel="nota" tono="secundario">
              {t('predicaciones.preparar.tenidos', { tiempo: duracion(tenidos) })}
            </Texto>
          )}
        </Seccion>
        {alApartar === undefined || fuera.length > 0 ? null : (
          <Boton
            variante="secundario"
            icono="anadir"
            etiqueta={t('predicaciones.preparar.mas')}
            onPress={alApartar}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
