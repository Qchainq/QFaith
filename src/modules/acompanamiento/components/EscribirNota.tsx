// Los campos de una nota protegida. Pantalla pura: quien la pinta ya la ha puesto detrás de su
// puerta.
//
// Ayuda a escribir poco y a pensarlo antes, y no impide nada.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import type { FormularioNota } from '../models/formularioNota';
import {
  CONSENTIMIENTOS,
  LARGO_DE_UNA_NOTA,
  type ContenidoNota,
  type DentroDeNota,
} from '../models/registros';
import { repasarMasAdelante, tocaRepasar } from '../use-cases/cuidar';
import { useAyudaAntes } from './AyudaAntes';
import { CabenPocas } from './CabenPocas';
import { useGuiaEncima } from './Guia';
import { SiEsGrave } from './SiEsGrave';

export interface PropsEscribirNota {
  readonly nombre: string;
  readonly hoy: string;
  /** La que se corrige, ya abierta. Sin ella, es nueva. */
  readonly nota?: (Pick<ContenidoNota, 'dia' | 'repasar'> & DentroDeNota) | undefined;
  readonly aMedias?: AMedias<FormularioNota>;
  readonly alGuardar: (escrito: FormularioNota) => Promise<void>;
  /** Solo al corregir. */
  readonly alEliminar?: (() => Promise<void>) | undefined;
  readonly alVolver: () => void;
}

/** En una que solo tiene el día o la fecha de repasarla no hay nada que perder. */
const loQueCuenta = ({ texto, ...resto }: FormularioNota): unknown =>
  texto.trim() === '' ? '' : { texto: texto.trim(), ...resto };

export function EscribirNota({
  nombre,
  hoy,
  nota,
  aMedias,
  alGuardar,
  alEliminar,
  alVolver,
}: PropsEscribirNota) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const guia = useGuiaEncima();
  const formulario = useFormulario<FormularioNota>({
    partida:
      nota === undefined
        ? { dia: hoy, texto: '', consentimiento: null, repasar: repasarMasAdelante(hoy) }
        : {
            dia: nota.dia,
            texto: nota.texto,
            consentimiento: nota.consentimiento,
            repasar: nota.repasar,
          },
    esNuevo: nota === undefined,
    loQueCuenta,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  const ayuda = useAyudaAntes(valores.texto, t('comun.guardar'));
  const guardar = (escrito: FormularioNota): void =>
    void intentar(async () => {
      await alGuardar(escrito);
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      forma="formulario"
      titulo={t('acompanamiento.notas.una.titulo')}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      encima={guia.encima}
      pie={ayuda.hoja ?? undefined}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : 'comun.guardar'),
        cargando: enMarcha,
        deshabilitado: valores.texto.trim() === '' || (nota !== undefined && !sinGuardar),
        alPulsar: () => guardar(valores),
      }}
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} />
        {nota !== undefined && tocaRepasar(nota, hoy) && !sinGuardar ? (
          <Aviso texto={t('acompanamiento.notas.una.repasarAhora')} tinte="arcilla">
            <Boton
              variante="texto"
              etiqueta={t('acompanamiento.notas.una.seguir')}
              deshabilitado={enMarcha}
              onPress={() => guardar({ ...valores, repasar: repasarMasAdelante(hoy) })}
            />
          </Aviso>
        ) : null}
        <Texto tono="secundario">{t('acompanamiento.notas.una.consejo')}</Texto>
        <CampoTexto
          etiqueta={t('acompanamiento.notas.una.texto')}
          value={valores.texto}
          onChangeText={(texto) => cambiar({ texto })}
          maxLength={LARGO_DE_UNA_NOTA}
          multiline
          lineas={5}
          autoCapitalize="sentences"
        />
        <CabenPocas texto={valores.texto} largo={LARGO_DE_UNA_NOTA} />
        {/* Se escribe de otra persona: primero, qué hacer por ella. */}
        <SiEsGrave texto={valores.texto} alAbrirGuia={guia.abrir} />
        {ayuda.tarjeta}
        <Tramo style={{ gap: espaciado.sm }}>
          <Opciones
            titulo={t('acompanamiento.notas.una.sabe.titulo', { nombre })}
            opciones={CONSENTIMIENTOS.map((valor) => ({
              valor,
              etiqueta: t(`acompanamiento.notas.una.sabe.${valor}`),
            }))}
            valor={valores.consentimiento}
            alElegir={(consentimiento) => cambiar({ consentimiento })}
          />
          {valores.consentimiento === null ? null : (
            <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
              {t(`acompanamiento.notas.una.sabe.ayuda.${valores.consentimiento}`)}
            </Texto>
          )}
        </Tramo>
        <CampoFecha
          etiqueta={t('acompanamiento.notas.una.dia')}
          cuando="pasado"
          obligatoria
          valor={valores.dia}
          alCambiar={(dia) => cambiar({ dia })}
        />
        <Tramo style={{ gap: espaciado.sm }}>
          <CampoFecha
            etiqueta={t('acompanamiento.notas.una.repasar')}
            cuando="porVenir"
            opcional
            valor={valores.repasar ?? ''}
            alCambiar={(dia) => cambiar({ repasar: dia === '' ? null : dia })}
          />
          <Texto nivel="nota" tono="secundario">
            {t('acompanamiento.notas.una.repasarAyuda')}
          </Texto>
        </Tramo>
        <NotaPrivada alineada="inicio" texto={t('acompanamiento.notas.una.privado', { nombre })} />
        {alEliminar === undefined ? null : (
          <BotonConPregunta
            etiqueta={t('acompanamiento.notas.una.eliminar')}
            pregunta={t('acompanamiento.notas.una.eliminarPregunta')}
            confirmar={t('acompanamiento.notas.una.eliminarConfirmar')}
            deshabilitado={enMarcha}
            alConfirmar={() =>
              void intentar(async () => {
                await alEliminar();
                await descartar();
              }, 'errores.eliminar')
            }
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
