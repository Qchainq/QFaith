// Un sermón de la iglesia: qué se predicó, quién y dónde volver a oírlo. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard } from 'react-native';

import { SeccionPasajes } from '@modules/biblia/components/SeccionPasajes';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { juntarConLoDeAhora } from '@modules/iglesia/use-cases/juntarConLoDeAhora';
import type { Predicacion } from '@modules/predicaciones/models/predicacion';
import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { LARGOS } from '@shared/services/supabase/repositorioOrganizarIglesia';

import { TraerPredicacion } from '../components/TraerPredicacion';
import type { FormularioPublicacion } from '../models/publicacion';
import { deUnaPredicacion } from '../use-cases/publicarSermon';

export interface PropsPantallaPublicar {
  readonly partida: FormularioPublicacion;
  readonly esNuevo: boolean;
  readonly aMedias?: AMedias<FormularioPublicacion>;
  /** Las propias, por si el sermón es una de ellas. */
  readonly predicaciones: readonly Predicacion[];
  /** Cómo se le ve en la iglesia: si trae una predicación suya, la predicó. */
  readonly miNombre: string | null;
  /** Cómo está ahora, si ya existe: alguien más ha podido cambiarlo. */
  readonly leerLoDeAhora?: (() => Promise<FormularioPublicacion | null>) | undefined;
  readonly alGuardar: (escrito: FormularioPublicacion) => Promise<void>;
  /** Deja de verse en la iglesia. Falta si todavía no se ve. */
  readonly alRetirar?: (() => Promise<void>) | undefined;
  readonly alCancelar: () => void;
}

export function PantallaPublicar({
  partida,
  esNuevo,
  aMedias,
  predicaciones,
  miNombre,
  leerLoDeAhora,
  alGuardar,
  alRetirar,
  alCancelar,
}: PropsPantallaPublicar) {
  const { t } = useTranslation();
  const formulario = useFormulario<FormularioPublicacion>({
    partida,
    esNuevo,
    aMedias,
    loQueCuenta: ({ id: _, ...escrito }) => escrito,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  const [trayendo, setTrayendo] = useState(false);

  const guardar = () =>
    intentar(async () => {
      await alGuardar(await juntarConLoDeAhora(formulario, leerLoDeAhora));
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      forma="formulario"
      titulo={t(`sermones.publicar.${esNuevo ? 'nuevo' : 'editar'}`)}
      alVolver={alCancelar}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t(
          enMarcha
            ? 'comun.guardando'
            : valores.publicado && !partida.publicado
              ? 'sermones.publicar.publicar'
              : 'comun.guardar',
        ),
        cargando: enMarcha,
        deshabilitado: valores.titulo.trim() === '',
        alPulsar: () => {
          Keyboard.dismiss();
          void guardar();
        },
      }}
      encima={
        trayendo
          ? {
              titulo: t('sermones.publicar.traer'),
              alCerrar: () => setTrayendo(false),
              contenido: (
                <TraerPredicacion
                  predicaciones={predicaciones}
                  alElegir={(predicacion) => {
                    cambiar({
                      ...deUnaPredicacion(predicacion),
                      // Lo que ya se hubiera escrito manda.
                      ...(valores.quienPredico.trim() === '' && miNombre !== null
                        ? { quienPredico: miNombre }
                        : {}),
                    });
                    setTrayendo(false);
                  }}
                />
              ),
            }
          : null
      }
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        {esNuevo && predicaciones.length > 0 ? (
          <Boton
            variante="secundario"
            icono="predicacion"
            etiqueta={t('sermones.publicar.traer')}
            onPress={() => {
              Keyboard.dismiss();
              setTrayendo(true);
            }}
          />
        ) : null}
        <CampoTexto
          etiqueta={t('sermones.publicar.titulo')}
          value={valores.titulo}
          onChangeText={(titulo) => cambiar({ titulo })}
          maxLength={LARGOS.tituloDeSermon}
        />
        <CampoTexto
          etiqueta={t('sermones.publicar.quien')}
          opcional
          value={valores.quienPredico}
          onChangeText={(quienPredico) => cambiar({ quienPredico })}
          autoCapitalize="words"
          maxLength={LARGOS.quienPredico}
        />
        <CampoFecha
          etiqueta={t('sermones.publicar.fecha')}
          valor={valores.fecha}
          cuando="pasado"
          alCambiar={(fecha) => cambiar({ fecha })}
        />
        <SeccionPasajes escritos={valores} alCambiar={cambiar} />
        {valores.sueltos.length === 0 ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('sermones.publicar.sueltos', { pasajes: valores.sueltos.join(' · ') })}
          </Texto>
        )}
        <CampoTexto
          etiqueta={t('sermones.publicar.resumen')}
          opcional
          value={valores.resumen}
          onChangeText={(resumen) => cambiar({ resumen })}
          multiline
          lineas={4}
          maxLength={LARGOS.resumenDeSermon}
        />
        <CampoTexto
          etiqueta={t('sermones.publicar.video')}
          opcional
          placeholder={t('sermones.publicar.enlaceEjemplo')}
          value={valores.video}
          onChangeText={(video) => cambiar({ video })}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={LARGOS.web}
        />
        <CampoTexto
          etiqueta={t('sermones.publicar.audio')}
          opcional
          placeholder={t('sermones.publicar.enlaceEjemplo')}
          value={valores.audio}
          onChangeText={(audio) => cambiar({ audio })}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={LARGOS.web}
        />
        <GrupoFilas>
          <Interruptor
            icono="ver"
            etiqueta={t('sermones.publicar.publicado')}
            detalle={t(
              valores.publicado ? 'sermones.publicar.publicadoSi' : 'sermones.publicar.publicadoNo',
            )}
            valor={valores.publicado}
            alCambiar={(publicado) => cambiar({ publicado })}
          />
        </GrupoFilas>
        {alRetirar === undefined ? null : (
          <BotonConPregunta
            etiqueta={t('sermones.publicar.retirar')}
            pregunta={t('sermones.publicar.retirarQuePasa')}
            confirmar={t('sermones.publicar.retirarSi')}
            alConfirmar={() =>
              void intentar(async () => {
                await alRetirar();
                await descartar();
              }, 'errores.cambio')
            }
            deshabilitado={enMarcha}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
