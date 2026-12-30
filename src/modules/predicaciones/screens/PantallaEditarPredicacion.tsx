// Apuntar una predicación o una enseñanza, o cambiar lo apuntado. Solo el título es
// obligatorio: lo demás llega mientras se prepara.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';

import { SeccionPasajes } from '@modules/biblia/components/SeccionPasajes';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { SituacionDelAviso } from '@modules/notificaciones/components/SituacionDelAviso';
import { Boton } from '@shared/components/Boton';
import { Calendario } from '@shared/components/Calendario';
import { CampoHora } from '@shared/components/CampoHora';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { ListaPorMarcar, sinVacios } from '@shared/components/ListaPorMarcar';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Rotulo } from '@shared/components/Rotulo';
import { Segmentos } from '@shared/components/Segmentos';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { EL_PRIMER_DIA, mesDe } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { antelacionLegible } from '@shared/services/contenido/agenda';
import { CLASES_DE_PREDICACION } from '@shared/services/contenido/lider';
import type { Referencia } from '@shared/services/contenido/referencia';
import { leerHora } from '@shared/services/notificaciones/programacion';
import { useTema } from '@shared/theme/ProveedorTema';

import { useCuando } from '../components/cuando';
import type {
  BorradorPredicacion,
  FormularioPredicacion,
  Predicacion,
} from '../models/predicacion';
import {
  avisoDelFormulario,
  borradorDe,
  formularioDe,
  formularioNuevo,
} from '../use-cases/formularioPredicacion';

const ANOS_POR_DELANTE = 19;
const UN_DIA = 24 * 60;
/** Las mismas que ofrece la agenda. */
const ANTELACIONES: readonly (number | null)[] = [null, 0, 10, 30, 60, UN_DIA];

export interface PropsPantallaEditarPredicacion {
  readonly predicacion?: Predicacion | undefined;
  /** De una nueva, el día que se estaba mirando. */
  readonly dia?: string | undefined;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioPredicacion>;
  readonly guardando?: boolean;
  /** Para decir antes de guardar si el aviso va a sonar. */
  readonly avisos: AvisosDelFormulario;
  readonly alGuardar: (borrador: BorradorPredicacion) => Promise<void>;
  readonly alCancelar: () => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
}

type FilaAbierta = 'dia' | 'hora' | 'aviso' | 'lugar';

export function PantallaEditarPredicacion({
  predicacion,
  dia,
  aMedias,
  guardando = false,
  avisos,
  alGuardar,
  alCancelar,
  alLeer,
}: PropsPantallaEditarPredicacion) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const legible = useFechaLegible();
  const horaLegible = useHoraLegible();
  const esNueva = predicacion === undefined;
  // Los pasos de una nueva llevan un identificador: han de ser los mismos cada vez que se pinta.
  const [partida] = useState(() =>
    predicacion === undefined ? formularioNuevo(t, dia) : formularioDe(predicacion),
  );
  const formulario = useFormulario<FormularioPredicacion>({
    partida,
    esNuevo: esNueva,
    aMedias,
    // Añadir un paso, sin escribirlo, no es haber cambiado nada.
    loQueCuenta: ({ pasos, ...resto }) => ({ ...resto, pasos: sinVacios(pasos) }),
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { titulo, clase, fecha, hora, aviso, lugar, idea, bosquejo, pasos } = valores;
  const { error, intentar } = useIntento();
  const [abierta, setAbierta] = useState<FilaAbierta | null>(null);

  const ahora = new Date();
  const hoy = diaDe(ahora.toISOString());
  const cuando = useCuando(hoy);
  const horaLeida = leerHora(hora);
  const pedido = avisoDelFormulario(valores, ahora);
  const situacion = pedido === undefined ? null : avisos.situacionDe(pedido);

  const guardar = () =>
    intentar(async () => {
      const borrador = borradorDe(t, { ...valores, pasos: [...sinVacios(pasos)] });
      await alGuardar({
        ...(predicacion === undefined ? {} : { id: predicacion.id }),
        ...borrador,
      });
      await descartar();
    }, 'errores.guardar');

  const fila = (
    cual: FilaAbierta,
    icono: NombreIcono,
    valor: string | null,
    vacio: string,
    dentro: ReactNode,
  ) => (
    <FilaDesplegable
      key={cual}
      icono={icono}
      nombre={t(`agenda.escribir.${cual}`)}
      valor={valor ?? vacio}
      vacia={valor === null}
      abierta={abierta === cual}
      alAlternar={() => setAbierta(abierta === cual ? null : cual)}
    >
      {dentro}
    </FilaDesplegable>
  );

  return (
    <PantallaBase
      titulo={t(esNueva ? 'predicaciones.formulario.nueva' : 'predicaciones.editar')}
      forma="formulario"
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        alPulsar: () => void guardar(),
        cargando: guardando,
      }}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('predicaciones.formulario.titulo')}
          value={titulo}
          onChangeText={(escrito) => cambiar({ titulo: escrito })}
          autoCapitalize="sentences"
        />
        <Segmentos
          nombre={t('predicaciones.formulario.clase')}
          esAjuste
          opciones={CLASES_DE_PREDICACION.map((valor) => ({
            valor,
            etiqueta: t(`predicaciones.clases.${valor}`),
          }))}
          valor={clase}
          alElegir={(elegida) => cambiar({ clase: elegida })}
        />
        {/* Aquí y no dentro de su fila: cerrada, nadie sabría que no va a sonar. */}
        {situacion === null && avisos.error === null ? null : (
          <Superficie relleno="md">
            <SituacionDelAviso situacion={situacion} avisos={avisos} />
          </Superficie>
        )}

        <Tramo>
          <GrupoFilas>
            {fila(
              'dia',
              'calendario',
              fecha === '' ? null : cuando({ fecha, hora: null }),
              t('predicaciones.grupos.sinFecha'),
              <>
                <Calendario
                  tarjeta="sin"
                  elegidos={fecha === '' ? [] : [fecha]}
                  empezarEn={fecha === '' ? hoy : fecha}
                  hoy={hoy}
                  desde={EL_PRIMER_DIA}
                  hasta={`${mesDe(hoy).ano + ANOS_POR_DELANTE}-12-31`}
                  alElegir={(elegido) => {
                    cambiar({ fecha: elegido });
                    setAbierta(null);
                    // El calendario desaparece: sin esto no se sabría si ha valido.
                    AccessibilityInfo.announceForAccessibility(legible(elegido));
                  }}
                />
                {fecha === '' ? null : (
                  <Boton
                    variante="texto"
                    etiqueta={t('predicaciones.formulario.quitarDia')}
                    onPress={() => {
                      // Sin día no hay a qué hora, ni de qué avisar.
                      cambiar({ fecha: '', hora: '', aviso: null });
                      setAbierta(null);
                    }}
                  />
                )}
              </>,
            )}
            {fecha === ''
              ? null
              : fila(
                  'hora',
                  'historial',
                  hora === '' ? null : horaLeida === null ? hora : horaLegible(horaLeida),
                  t('agenda.sinHora'),
                  <>
                    <CampoHora
                      conAyuda
                      etiqueta={t('agenda.escribir.empieza')}
                      valor={hora}
                      alCambiar={(escrita) => cambiar({ hora: escrita })}
                    />
                    {hora === '' ? null : (
                      <Boton
                        variante="texto"
                        etiqueta={t('agenda.sinHora')}
                        onPress={() => cambiar({ hora: '' })}
                      />
                    )}
                  </>,
                )}
            {fecha === ''
              ? null
              : fila(
                  'aviso',
                  'notificaciones',
                  aviso === null
                    ? null
                    : t('agenda.escribir.avisoDe', { cuando: antelacionLegible(t, aviso) }),
                  t('agenda.escribir.sinAviso'),
                  <>
                    <Opciones
                      opciones={[...new Set([...ANTELACIONES, aviso])].map((minutos) => ({
                        valor: minutos,
                        etiqueta:
                          minutos === null
                            ? t('agenda.escribir.sinAviso')
                            : antelacionLegible(t, minutos),
                      }))}
                      valor={aviso}
                      alElegir={(minutos) => cambiar({ aviso: minutos })}
                    />
                    {aviso !== null && hora === '' ? (
                      <Texto nivel="nota" tono="secundario">
                        {t('agenda.escribir.avisoSinHora')}
                      </Texto>
                    ) : null}
                    <NotaPrivada
                      alineada="inicio"
                      texto={t('predicaciones.formulario.avisoPrivado')}
                    />
                  </>,
                )}
            {fila(
              'lugar',
              'lugar',
              lugar.trim() === '' ? null : lugar,
              t('agenda.escribir.sinLugar'),
              <CampoTexto
                etiqueta={t('agenda.escribir.lugar')}
                value={lugar}
                onChangeText={(escrito) => cambiar({ lugar: escrito })}
                autoCapitalize="sentences"
              />,
            )}
          </GrupoFilas>
        </Tramo>

        <SeccionPasajes escritos={valores} alCambiar={cambiar} alLeer={alLeer} />
        <CampoTexto
          etiqueta={t('predicaciones.idea.titulo')}
          opcional
          ayuda={t('predicaciones.idea.ayuda')}
          value={idea}
          onChangeText={(escrito) => cambiar({ idea: escrito })}
          multiline
          numberOfLines={2}
          autoCapitalize="sentences"
        />
        <CampoTexto
          etiqueta={t('predicaciones.bosquejo.titulo')}
          opcional
          value={bosquejo}
          onChangeText={(escrito) => cambiar({ bosquejo: escrito })}
          multiline
          numberOfLines={8}
          autoCapitalize="sentences"
        />
        <View style={{ gap: espaciado.sm }}>
          <Rotulo texto={t('predicaciones.pasos.titulo')} opcional />
          <Superficie relleno="md">
            <ListaPorMarcar
              pasos={pasos}
              alCambiar={(cuales) => cambiar({ pasos: [...cuales] })}
              campo={t('predicaciones.pasos.uno')}
              anadir={t('predicaciones.pasos.anadir')}
              quitar={(texto) => t('predicaciones.pasos.quitar', { texto })}
            />
          </Superficie>
        </View>
        <NotaPrivada texto={t('predicaciones.formulario.privacidad')} />
      </Desplazable>
    </PantallaBase>
  );
}
