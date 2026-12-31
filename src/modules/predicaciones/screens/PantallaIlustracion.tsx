// Apuntar una ilustración, o corregirla. Una hoja: lo que se cuenta, y con qué pasaje va.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { SeccionPasajes } from '@modules/biblia/components/SeccionPasajes';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { useIntento } from '@shared/errores/fallos';
import { useSalida } from '@shared/navigation/salida';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import {
  LARGO_DE_UNA_ILUSTRACION,
  LARGO_DEL_TITULO,
  type BorradorIlustracion,
  type Ilustracion,
  type Predicacion,
} from '../models/predicacion';
import {
  formularioDeIlustracion,
  ilustracionEscrita,
  type FormularioIlustracion,
} from '../use-cases/formularioIlustracion';

export interface PropsPantallaIlustracion {
  /** Sin ella, es nueva. */
  readonly ilustracion?: Ilustracion | undefined;
  /** En cuáles está. */
  readonly usadaEn: readonly Predicacion[];
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioIlustracion>;
  readonly alGuardar: (escrita: Omit<BorradorIlustracion, 'marca'>) => Promise<void>;
  readonly alEliminar: () => Promise<void>;
  readonly alAbrirPredicacion: (id: string) => void;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alCancelar: () => void;
}

export function PantallaIlustracion({
  ilustracion,
  usadaEn,
  aMedias,
  alGuardar,
  alEliminar,
  alAbrirPredicacion,
  alLeer,
  alCancelar,
}: PropsPantallaIlustracion) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const formulario = useFormulario<FormularioIlustracion>({
    partida: formularioDeIlustracion(ilustracion),
    esNuevo: ilustracion === undefined,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        ...(ilustracion === undefined ? {} : { id: ilustracion.id }),
        ...ilustracionEscrita(t, valores),
      });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t('predicaciones.ilustraciones.una')}
      forma="formulario"
      enHoja
      alVolver={alCancelar}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        alPulsar: () => void guardar(),
        cargando: enMarcha,
      }}
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} />
        <View style={{ gap: espaciado.md }}>
          <CampoTexto
            enLaHoja="titulo"
            etiqueta={t('predicaciones.ilustraciones.tituloDe')}
            placeholder={t('predicaciones.ilustraciones.tituloDe')}
            value={valores.titulo}
            onChangeText={(escrito) => cambiar({ titulo: escrito.replace(/\n/g, ' ') })}
            maxLength={LARGO_DEL_TITULO}
            autoCapitalize="sentences"
            multiline
            lineas={1}
            submitBehavior="blurAndSubmit"
          />
          <CampoTexto
            enLaHoja="texto"
            etiqueta={t('predicaciones.ilustraciones.texto')}
            placeholder={t('predicaciones.ilustraciones.texto')}
            value={valores.texto}
            onChangeText={(escrito) => cambiar({ texto: escrito })}
            maxLength={LARGO_DE_UNA_ILUSTRACION}
            autoCapitalize="sentences"
            autoFocus={ilustracion === undefined && valores.texto === ''}
            multiline
            lineas={7}
          />
        </View>
        <SeccionPasajes escritos={valores} alCambiar={cambiar} alLeer={alLeer} />
        {usadaEn.length === 0 ? null : <DondeEsta usadaEn={usadaEn} alAbrir={alAbrirPredicacion} />}
        {ilustracion === undefined ? null : (
          <BotonConPregunta
            etiqueta={t('predicaciones.eliminar.accion')}
            pregunta={`${t('predicaciones.eliminar.pregunta')} ${t('predicaciones.eliminar.ayuda')}`}
            confirmar={t('predicaciones.eliminar.accion')}
            deshabilitado={enMarcha}
            alConfirmar={() =>
              void intentar(async () => {
                await descartar();
                await alEliminar();
              }, 'errores.eliminar')
            }
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

function DondeEsta({
  usadaEn,
  alAbrir,
}: {
  readonly usadaEn: readonly Predicacion[];
  readonly alAbrir: (id: string) => void;
}) {
  const { t } = useTranslation();
  // Irse a una de ellas también pregunta, si hay algo sin guardar.
  const salir = useSalida();
  return (
    <Seccion
      titulo={t('predicaciones.ilustraciones.dondeEsta')}
      descripcion={t('predicaciones.ilustraciones.dondeEstaAyuda')}
    >
      <GrupoFilas>
        {usadaEn.map(({ id, titulo, clase }) => (
          <Fila
            key={id}
            icono="predicacion"
            tinte="azul"
            titulo={titulo}
            detalle={t(`predicaciones.clases.${clase}`)}
            alPulsar={() => salir(() => alAbrir(id))}
          />
        ))}
      </GrupoFilas>
    </Seccion>
  );
}
