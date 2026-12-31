// Tener a alguien más presente durante un tiempo. Lo decide quien acompaña y no una cuenta de
// días, y nadie más lo ve.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { fechaBreve } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { CabenPocas } from '../../components/CabenPocas';
import { useGuiaEncima } from '../../components/Guia';
import { SiEsGrave } from '../../components/SiEsGrave';
import { useHacerConRegistros } from '../../hooks/useRegistros';
import { LARGO_DE_UNAS_PALABRAS, type ContenidoAtencion } from '../../models/registros';
import { cambiarAtencion } from '../../use-cases/apuntar';
import { hastaCuando } from '../../use-cases/cuidar';
import { pideAtencion } from '../../use-cases/reunir';
import type { PropsVista } from '../vista';
import { ConLoSuyo } from './ConSuProceso';

export function VistaAtencion(props: PropsVista) {
  const { t } = useTranslation();
  return (
    <ConLoSuyo {...props} titulo={t('acompanamiento.atencion.titulo')}>
      {({ atencion }) => (
        <Escribirla {...props} puesta={pideAtencion(atencion, props.hoy) ? atencion : null} />
      )}
    </ConLoSuyo>
  );
}

function Escribirla({
  persona,
  hoy,
  puesta,
  alTocar,
  alVolver,
}: Pick<PropsVista, 'persona' | 'hoy' | 'alTocar' | 'alVolver'> & {
  /** La que hay ahora. La de otra temporada no cuenta: se empieza de nuevas. */
  readonly puesta: ContenidoAtencion | null;
}) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const legible = useFechaLegible();
  const { hacer } = useHacerConRegistros();
  const guia = useGuiaEncima();
  const aLaMano = hastaCuando(hoy);
  // Lo de cuando se abrió: al guardar se relee, y lo escrito no puede cambiar debajo.
  const [antes] = useState({
    hasta:
      puesta === null
        ? (aLaMano.find(({ cual }) => cual === 'dosSemanas')?.dia ?? null)
        : puesta.hasta,
    motivo: puesta?.motivo ?? '',
  });
  const [valores, setValores] = useState(antes);
  const { error, enMarcha, intentar } = useIntento(valores);
  const { hasta, motivo } = valores;
  const sinGuardar = hasta !== antes.hasta || motivo.trim() !== antes.motivo;
  useEffect(() => alTocar(sinGuardar), [alTocar, sinGuardar]);

  const guardar = (
    como: Parameters<typeof cambiarAtencion>[2],
    fallo: 'errores.guardar' | 'errores.cambio',
  ) =>
    void intentar(async () => {
      await hacer((donde) => cambiarAtencion(donde, persona.id, como));
      alTocar(false);
      alVolver();
    }, fallo);

  // La que ya se dijo, si no es ninguna de las de ahora.
  const { hasta: yaDicho } = antes;
  const deAntes = aLaMano.some(({ dia }) => dia === yaDicho) ? null : yaDicho;
  return (
    <PantallaBase
      forma="formulario"
      titulo={t('acompanamiento.atencion.titulo')}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      fallo={error}
      encima={guia.encima}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : 'comun.guardar'),
        cargando: enMarcha,
        deshabilitado: puesta !== null && !sinGuardar,
        alPulsar: () => guardar({ desde: puesta?.desde ?? hoy, hasta, motivo }, 'errores.guardar'),
      }}
    >
      <Desplazable separacion="lg">
        <Texto tono="secundario">
          {t('acompanamiento.atencion.texto', { nombre: persona.nombre })}
        </Texto>
        <Tramo style={{ gap: espaciado.sm }}>
          <Opciones
            titulo={t('acompanamiento.atencion.cuanto.titulo')}
            opciones={[
              ...(deAntes === null
                ? []
                : [
                    {
                      valor: deAntes,
                      etiqueta: t('acompanamiento.atencion.cuanto.hasta', {
                        dia: fechaBreve(deAntes, i18n.language, deAntes),
                      }),
                    },
                  ]),
              ...aLaMano.map(({ cual, dia }) => ({
                valor: dia,
                etiqueta: t(`acompanamiento.atencion.cuanto.${cual}`),
              })),
            ]}
            valor={hasta}
            alElegir={(dia) => setValores({ ...valores, hasta: dia })}
            deshabilitado={enMarcha}
          />
          <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
            {hasta === null
              ? t('acompanamiento.atencion.cuanto.seQueda')
              : t('acompanamiento.atencion.cuanto.seQuita', { dia: legible(hasta) })}
          </Texto>
        </Tramo>
        <CampoTexto
          etiqueta={t('acompanamiento.atencion.motivo')}
          ayuda={t('acompanamiento.atencion.motivoAyuda')}
          opcional
          value={motivo}
          onChangeText={(escrito) => setValores({ ...valores, motivo: escrito })}
          maxLength={LARGO_DE_UNAS_PALABRAS}
          multiline
          lineas={3}
          autoCapitalize="sentences"
        />
        <CabenPocas texto={motivo} largo={LARGO_DE_UNAS_PALABRAS} />
        <SiEsGrave texto={motivo} alAbrirGuia={guia.abrir} />
        <NotaPrivada
          alineada="inicio"
          texto={t('acompanamiento.atencion.privado', { nombre: persona.nombre })}
        />
        {puesta === null ? null : (
          <Boton
            variante="texto"
            etiqueta={t('acompanamiento.atencion.quitar')}
            deshabilitado={enMarcha}
            onPress={() => guardar({ desde: null, hasta: null, motivo: '' }, 'errores.cambio')}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
