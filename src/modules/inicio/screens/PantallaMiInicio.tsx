// «Mi Inicio»: cómo quiere cada quien que le acompañe la aplicación. Pantalla pura.
//
// Todo se guarda al tocarlo. Nada de lo que se elige aquí esconde una función: cambia lo que se
// propone primero, y lo demás sigue en Explorar.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  EXPERIENCIAS,
  PASOS_DEL_CAMINO,
  RITMOS,
  type Experiencia,
  type PasoElegible,
  type Ritmo,
} from '@modules/agenda/models/organizacion';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Desplazable } from '@shared/components/Desplazable';
import { Elecciones } from '@shared/components/Elecciones';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Rotulo } from '@shared/components/Rotulo';
import { Seccion } from '@shared/components/Seccion';
import { Segmentos } from '@shared/components/Segmentos';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { ASPECTO_DE_PASO } from '../components/aspectoDeModulos';
import type { CambioDeMiInicio } from '../hooks/useMiExperiencia';
import { alternarPaso } from '../use-cases/experienciaDe';

export interface PropsPantallaMiInicio {
  /** `null` mientras no haya elegido: entonces vale `propuesta`, por lo que usa. */
  readonly elegida: Experiencia | null;
  readonly propuesta: Experiencia;
  readonly pasos: readonly PasoElegible[];
  readonly ritmo: Ritmo;
  /** Si sus personas salen en Inicio. `null` si no tiene a nadie, o si aún no se sabe. */
  readonly personas: boolean | null;
  readonly alCambiar: (cambio: CambioDeMiInicio) => void;
  readonly alCambiarPersonas: (salen: boolean) => void;
  /** Lleva a donde se elige qué se tiene a mano. */
  readonly alAbrirAccesos: () => void;
  readonly cargando?: boolean;
  readonly sinCargar?: CargaFallida | null;
  /** Clave de i18n de lo último que se tocó y no se pudo guardar. */
  readonly fallo?: string | null;
}

export function PantallaMiInicio({
  elegida,
  propuesta,
  pasos,
  ritmo,
  personas,
  alCambiar,
  alCambiarPersonas,
  alAbrirAccesos,
  cargando = false,
  sinCargar = null,
  fallo = null,
}: PropsPantallaMiInicio) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const base = { titulo: t('miInicio.titulo'), descripcion: t('miInicio.descripcion'), fallo };
  if (cargando) return <PantallaBase {...base} mensajeCargando={t('comun.cargando')} />;
  if (sinCargar !== null) {
    // Sin saber lo que eligió no se le puede enseñar otra cosa como si fuera lo suyo.
    return (
      <PantallaBase {...base}>
        <AvisoDeCarga carga={sinCargar} />
      </PantallaBase>
    );
  }
  return (
    <PantallaBase {...base} cabeceraSeVa>
      <Desplazable separacion="xl">
        <Seccion titulo={t('miInicio.experiencia.titulo')}>
          <Elecciones
            titulo={t('miInicio.experiencia.elige')}
            opciones={EXPERIENCIAS.map((valor) => ({
              valor,
              titulo: t(`miInicio.experiencias.${valor}.nombre`),
              detalle: t(`miInicio.experiencias.${valor}.paraQuien`),
            }))}
            valor={elegida}
            alElegir={(experiencia) => alCambiar({ experiencia })}
          />
          <Texto nivel="nota" tono="secundario">
            {elegida === null
              ? t('miInicio.experiencia.propuesta', {
                  nombre: t(`miInicio.experiencias.${propuesta}.nombre`),
                })
              : t('miInicio.experiencia.nada')}
          </Texto>
        </Seccion>

        <Seccion
          titulo={t('miInicio.camino.titulo')}
          descripcion={t('miInicio.camino.descripcion')}
        >
          <GrupoFilas>
            {PASOS_DEL_CAMINO.map((paso) => (
              <Interruptor
                key={paso}
                {...ASPECTO_DE_PASO[paso]}
                etiqueta={t(`miInicio.pasos.${paso}.nombre`)}
                detalle={t(`miInicio.pasos.${paso}.detalle`)}
                valor={pasos.includes(paso)}
                alCambiar={() => alCambiar({ pasos: [...alternarPaso(pasos, paso)] })}
              />
            ))}
          </GrupoFilas>
          {pasos.length === 1 ? <Nota texto={t('miInicio.camino.alMenosUno')} /> : null}

          <View style={{ gap: espaciado.sm, marginTop: espaciado.sm }}>
            <Rotulo texto={t('miInicio.ritmo.titulo')} />
            <Segmentos
              esAjuste
              nombre={t('miInicio.ritmo.titulo')}
              opciones={RITMOS.map((valor) => ({
                valor,
                etiqueta: t(`miInicio.ritmo.${valor}.nombre`),
              }))}
              valor={ritmo}
              alElegir={(elegido) => alCambiar({ ritmo: elegido })}
            />
            <Nota texto={t(`miInicio.ritmo.${ritmo}.detalle`)} />
          </View>
        </Seccion>

        <GrupoFilas>
          <Fila
            icono="accesos"
            titulo={t('inicio.accesos.titulo')}
            detalle={t('miInicio.accesos')}
            alPulsar={alAbrirAccesos}
          />
          {personas === null ? null : (
            <Interruptor
              icono="persona"
              tinte="arcilla"
              etiqueta={t('miInicio.personas.nombre')}
              detalle={t('miInicio.personas.detalle')}
              valor={personas}
              alCambiar={alCambiarPersonas}
            />
          )}
        </GrupoFilas>

        <NotaPrivada texto={t('miInicio.privado')} />
      </Desplazable>
    </PantallaBase>
  );
}

/** Lo que pasa con lo que se acaba de tocar: se dice también a quien no lo ve cambiar. */
const Nota = ({ texto }: { readonly texto: string }) => (
  <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
    {texto}
  </Texto>
);
