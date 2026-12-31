// Los campos de cómo empezó un camino. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Boton } from '@shared/components/Boton';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { ETAPAS } from '../models/etapas';
import type { FormularioInicio } from '../models/formularios';
import { LARGO_DEL_PUNTO_DE_PARTIDA, type ContenidoProceso } from '../models/registros';
import { CabenPocas } from './CabenPocas';
import { Entrada } from './Entrada';
import { useGuiaEncima } from './Guia';

export interface PropsEscribirInicio {
  readonly nombre: string;
  readonly hoy: string;
  /** El que se corrige. Sin él, se empieza. */
  readonly proceso?: Pick<ContenidoProceso, 'inicio' | 'puntoDePartida'> | undefined;
  readonly aMedias?: AMedias<FormularioInicio>;
  readonly alGuardar: (escrito: FormularioInicio) => Promise<void>;
  readonly alVolver: () => void;
}

export function EscribirInicio({
  nombre,
  hoy,
  proceso,
  aMedias,
  alGuardar,
  alVolver,
}: PropsEscribirInicio) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const esNuevo = proceso === undefined;
  const guia = useGuiaEncima();
  const formulario = useFormulario<FormularioInicio>({
    partida: {
      inicio: proceso?.inicio ?? hoy,
      puntoDePartida: proceso?.puntoDePartida ?? '',
      etapa: null,
    },
    esNuevo,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  const accion = esNuevo ? 'acompanamiento.proceso.empezar.boton' : 'comun.guardar';

  return (
    <PantallaBase
      forma="formulario"
      titulo={t(`acompanamiento.proceso.empezar.${esNuevo ? 'titulo' : 'corregir'}`)}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      encima={guia.encima}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : accion),
        cargando: enMarcha,
        alPulsar: () =>
          void intentar(async () => {
            await alGuardar(valores);
            await descartar();
          }, 'errores.guardar'),
      }}
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} />
        {esNuevo ? (
          <Entrada
            titulo={t('acompanamiento.proceso.empezar.saludo', { nombre })}
            texto={t('acompanamiento.proceso.empezar.entrada')}
          />
        ) : null}
        <CampoFecha
          etiqueta={t('acompanamiento.proceso.empezar.desde')}
          cuando="pasado"
          obligatoria
          valor={valores.inicio}
          alCambiar={(inicio) => cambiar({ inicio })}
        />
        <View style={{ gap: espaciado.sm }}>
          <CampoTexto
            etiqueta={t('acompanamiento.proceso.empezar.partida')}
            ayuda={t('acompanamiento.proceso.empezar.partidaAyuda')}
            opcional
            value={valores.puntoDePartida}
            onChangeText={(puntoDePartida) => cambiar({ puntoDePartida })}
            maxLength={LARGO_DEL_PUNTO_DE_PARTIDA}
            multiline
            lineas={4}
            autoCapitalize="sentences"
          />
          <CabenPocas texto={valores.puntoDePartida} largo={LARGO_DEL_PUNTO_DE_PARTIDA} />
          <NotaPrivada
            alineada="inicio"
            texto={t('acompanamiento.proceso.empezar.soloTuyo', { nombre })}
          />
        </View>
        {/* Después se cambia en su sitio, y queda en la historia. */}
        {esNuevo ? (
          <Opciones
            titulo={t('acompanamiento.proceso.empezar.etapa')}
            opcional
            opciones={[
              { valor: null, etiqueta: t('acompanamiento.sinEtapa') },
              ...ETAPAS.map((etapa) => ({
                valor: etapa,
                etiqueta: t(`acompanamiento.etapas.${etapa}.nombre`),
              })),
            ]}
            valor={valores.etapa}
            alElegir={(etapa) => cambiar({ etapa })}
          />
        ) : null}
        {esNuevo ? (
          <Boton
            variante="texto"
            icono="luz"
            etiqueta={t('acompanamiento.proceso.empezar.guia')}
            onPress={guia.abrir}
          />
        ) : null}
      </Desplazable>
    </PantallaBase>
  );
}
