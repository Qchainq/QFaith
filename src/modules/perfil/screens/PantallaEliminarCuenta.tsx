// Eliminación de la cuenta. Pantalla pura.
//
// Dice la verdad incómoda antes de que la persona decida: **no podemos leer
// su contenido, así que tampoco podemos devolvérselo.** Ese es el precio real
// del cifrado de extremo a extremo, y ocultarlo aquí sería mentir justo donde
// más importa.
//
// Hay confirmación, pero no obstáculos artificiales: ni escribir «ELIMINAR»,
// ni contar los días, ni una encuesta de salida. El periodo de gracia ya
// protege de la decisión impulsiva, y todo lo demás sería retener a alguien
// por cansancio.
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View, type ScrollView } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { DIAS_DE_GRACIA, diasHastaElBorrado, type SolicitudEliminacion } from '../models/perfil';

/** Menos alto que esto, contando la letra, y el pie taparía lo que hay que leer antes. */
const ALTO_CON_TODO_ABAJO = 440;

export type FalloEliminacion = 'errorConsultar' | 'errorSolicitar' | 'errorCancelar';

export interface PropsPantallaEliminarCuenta {
  readonly pendiente: SolicitudEliminacion | null;
  readonly confirmando: boolean;
  readonly trabajando?: boolean;
  /** Qué no ha salido bien. Aquí un fallo callado es creer lo contrario de lo que hay. */
  readonly fallo?: FalloEliminacion | null;
  /** Se acaba de cancelar, y conviene que se diga. */
  readonly cancelada?: boolean;
  readonly alPedirConfirmacion: () => void;
  readonly alConfirmar: () => void;
  readonly alCancelarConfirmacion: () => void;
  readonly alCancelarEliminacion: (solicitudId: string) => void;
  readonly alExportar: () => void;
  readonly alVolver: () => void;
  readonly ahora?: Date;
}

export function PantallaEliminarCuenta({
  pendiente,
  confirmando,
  trabajando = false,
  fallo = null,
  cancelada = false,
  alPedirConfirmacion,
  alConfirmar,
  alCancelarConfirmacion,
  alCancelarEliminacion,
  alExportar,
  alVolver,
  ahora = new Date(),
}: PropsPantallaEliminarCuenta) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { height, fontScale } = useWindowDimensions();
  const cabeAbajo = height / fontScale >= ALTO_CON_TODO_ABAJO;

  // Con letra grande se pide desde abajo del todo, y lo que ha pasado se dice arriba.
  const cuerpo = useRef<ScrollView>(null);
  const solicitudId = pendiente?.id;
  useEffect(() => {
    if (solicitudId !== undefined || cancelada) cuerpo.current?.scrollTo({ y: 0, animated: false });
  }, [solicitudId, cancelada]);

  const elFallo =
    fallo === null ? null : <Aviso clase="error" texto={t(`perfil.eliminar.${fallo}`)} />;

  const plazo = (
    <NotaPrivada icono="historial" texto={t('perfil.eliminar.plazo', { count: DIAS_DE_GRACIA })} />
  );
  const solicitar = (
    <Boton
      variante="secundario"
      destructivo
      etiqueta={t('perfil.eliminar.solicitar')}
      onPress={alPedirConfirmacion}
    />
  );

  const pie =
    confirmando && pendiente === null ? (
      <HojaInferior titulo={t('perfil.eliminar.pregunta')} alCerrar={alCancelarConfirmacion}>
        <Texto>{t('perfil.eliminar.confirmacion', { count: DIAS_DE_GRACIA })}</Texto>
        {elFallo}
        <Boton
          destructivo
          etiqueta={t('perfil.eliminar.confirmar')}
          onPress={alConfirmar}
          cargando={trabajando}
        />
      </HojaInferior>
    ) : (
      <View style={{ gap: espaciado.sm + espaciado.xs }}>
        {elFallo}
        {pendiente === null ? (
          <>
            {cabeAbajo ? plazo : null}
            <Boton etiqueta={t('perfil.eliminar.conservar')} onPress={alVolver} />
            {cabeAbajo ? solicitar : null}
          </>
        ) : (
          // Cancelar tiene que ser lo más fácil de esta pantalla: es el único
          // motivo por el que existe el periodo de gracia.
          <Boton
            etiqueta={t('perfil.eliminar.conservar')}
            accessibilityHint={t('perfil.eliminar.cancelar')}
            onPress={() => alCancelarEliminacion(pendiente.id)}
            cargando={trabajando}
          />
        )}
      </View>
    );

  return (
    <PantallaBase
      titulo={t('perfil.eliminar.titulo')}
      alVolver={alVolver}
      sinArco
      sinPestanas
      pie={pie}
    >
      <Desplazable ref={cuerpo} separacion="lg">
        {cancelada && pendiente === null ? (
          <Aviso clase="hecho" texto={t('perfil.eliminar.cancelada')} />
        ) : null}

        {/* Con título y sin `clase`: explica, no es que algo haya fallado. */}
        {pendiente === null ? (
          <Aviso
            tinte="error"
            icono="papelera"
            titulo={t('perfil.eliminar.aviso.titulo')}
            texto={t('perfil.eliminar.aviso.texto')}
          />
        ) : (
          <Aviso
            tinte="error"
            icono="historial"
            titulo={t('perfil.eliminar.pendiente', {
              count: diasHastaElBorrado(pendiente, ahora),
            })}
            texto={t('perfil.eliminar.pendienteTexto')}
          />
        )}

        <Seccion titulo={t('perfil.eliminar.antes')}>
          <GrupoFilas>
            <Fila
              icono="exportar"
              tinte="oliva"
              titulo={t('exportacion.titulo')}
              detalle={t('perfil.detalles.exportacion')}
              alPulsar={alExportar}
            />
          </GrupoFilas>
        </Seccion>

        {pendiente !== null || cabeAbajo ? null : (
          <>
            {plazo}
            {solicitar}
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
