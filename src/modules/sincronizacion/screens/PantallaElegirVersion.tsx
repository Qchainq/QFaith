// Las dos versiones de lo mismo, para elegir. Pantalla pura.
//
// Elegir una hace desaparecer la otra, y es lo único de la aplicación que no
// pasa por la papelera. Por eso se confirma cuando se perdería algo escrito, y
// por eso «conservar las dos» es el botón principal cuando se puede.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Icono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useMomentoLegible } from '@shared/i18n/useMomentoLegible';
import { claveDeQueEs } from '@shared/services/contenido/describirContenido';
import { useTema } from '@shared/theme/ProveedorTema';

import { VersionDescrita } from '../components/VersionDescrita';
import type { DosVersiones, VersionParaElegir } from '../use-cases/porDecidir';

type Cual = 'local' | 'remota';

export interface PropsPantallaElegirVersion {
  readonly versiones: DosVersiones;
  /** La otra versión ha cambiado desde que se abrió esto. */
  readonly haLlegadoOtra?: boolean;
  readonly guardando: boolean;
  readonly falloAlGuardar: boolean;
  readonly alElegir: (quedarseCon: Cual | 'ambas') => void;
  readonly alVolver: () => void;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

export function PantallaElegirVersion({
  versiones,
  haLlegadoOtra = false,
  guardando,
  falloAlGuardar,
  alElegir,
  alVolver,
  ahora,
}: PropsPantallaElegirVersion) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const legible = useFechaLegible();
  const { suelto } = useMomentoLegible(ahora);
  const [confirmando, setConfirmando] = useState<Cual | null>(null);

  const { local, remota, cambiaLoEscrito, puedenSerDos, otraDeAqui } = versiones;
  // Si las dos son de este teléfono, «en otro dispositivo» no sería verdad.
  const segunDeDonde = (texto: string): string =>
    t(otraDeAqui ? `porDecidir.dosDeAqui.${texto}` : `porDecidir.dosVersiones.${texto}`);
  // Con una borrada no hay nada que perder: lo que se deje va a la papelera, y
  // lo que se conserva es la única que queda.
  const hayUnaBorrada = local.borradaEn !== null || remota.borradaEn !== null;
  const sePuedenComparar = !hayUnaBorrada && local.contenido.legible && remota.contenido.legible;
  const iguales = !cambiaLoEscrito && local.datosDistintos.length === 0;

  const { titulo } = local.contenido;
  const mismoTitulo = titulo !== '' && titulo === remota.contenido.titulo;

  const elegir = (cual: Cual): void => {
    if (cambiaLoEscrito && !hayUnaBorrada) setConfirmando(cual);
    else alElegir(cual);
  };

  const fallo = falloAlGuardar ? <Aviso clase="error" texto={t('porDecidir.error')} /> : null;

  const tarjeta = (cual: Cual, version: VersionParaElegir, otra: VersionParaElegir) => {
    const { cuando, borradaEn } = version;
    return (
      <Superficie relleno="md" separacion="md">
        <View style={{ gap: espaciado.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
            <Icono
              nombre={cual === 'local' || otraDeAqui ? 'dispositivos' : 'tableta'}
              color={colores.acento}
              tamano={18}
            />
            <Texto
              nivel="etiqueta"
              tono="acento"
              accessibilityRole="header"
              style={{ flex: 1, fontWeight: '600' }}
            >
              {segunDeDonde(cual)}
            </Texto>
            {cuando === null || borradaEn !== null ? null : (
              <Texto nivel="pie" tono="secundario">
                {suelto(cuando)}
              </Texto>
            )}
          </View>
          {borradaEn === null ? (
            <VersionDescrita
              version={version}
              otra={otra.borradaEn === null ? otra.contenido : version.contenido}
              sinTitulo={mismoTitulo}
            />
          ) : (
            <Texto tono="secundario">
              {t(
                cual === 'local' || otraDeAqui
                  ? 'porDecidir.dosVersiones.borradaAqui'
                  : 'porDecidir.dosVersiones.borradaAlli',
                { fecha: legible(borradaEn) },
              )}
            </Texto>
          )}
        </View>
        <Boton
          variante="secundario"
          compacto
          etiqueta={t(
            borradaEn !== null
              ? 'porDecidir.dosVersiones.borrar'
              : hayUnaBorrada
                ? 'porDecidir.dosVersiones.conservar'
                : 'porDecidir.dosVersiones.quedarse',
          )}
          {...(hayUnaBorrada
            ? {}
            : {
                accessibilityLabel: segunDeDonde(
                  cual === 'local' ? 'quedarseLocal' : 'quedarseRemota',
                ),
              })}
          onPress={() => elegir(cual)}
          deshabilitado={guardando}
        />
      </Superficie>
    );
  };

  return (
    <PantallaBase
      forma="centrada"
      titulo={mismoTitulo ? titulo : t(claveDeQueEs(versiones.local.contenido))}
      alVolver={alVolver}
      sinPestanas
      pie={
        confirmando !== null ? (
          <HojaInferior
            titulo={t('porDecidir.dosVersiones.confirmar.titulo')}
            alCerrar={() => setConfirmando(null)}
          >
            <Texto>{segunDeDonde(`confirmar.${confirmando}`)}</Texto>
            {fallo}
            <Boton
              etiqueta={t('porDecidir.dosVersiones.confirmar.si')}
              onPress={() => alElegir(confirmando)}
              cargando={guardando}
            />
          </HojaInferior>
        ) : puedenSerDos ? (
          <View style={{ gap: espaciado.sm + espaciado.xs }}>
            <Texto
              nivel="nota"
              tono="secundario"
              style={{ alignSelf: 'center', maxWidth: 240, textAlign: 'center' }}
            >
              {t('porDecidir.dosVersiones.ambasNota')}
            </Texto>
            <Boton
              etiqueta={t('porDecidir.dosVersiones.ambas')}
              onPress={() => alElegir('ambas')}
              deshabilitado={guardando}
            />
          </View>
        ) : undefined
      }
    >
      <Desplazable separacion="md">
        {versiones.de === null ? null : (
          <Texto tono="secundario" style={{ textAlign: 'center' }}>
            {t('contenido.de', { titulo: versiones.de })}
          </Texto>
        )}
        {sePuedenComparar ? (
          <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
            {t(iguales ? 'porDecidir.dosVersiones.iguales' : 'porDecidir.dosVersiones.resaltado')}
          </Texto>
        ) : null}
        {haLlegadoOtra ? (
          <Aviso clase="informacion" texto={t('porDecidir.dosVersiones.haLlegadoOtra')} />
        ) : null}
        {confirmando === null ? fallo : null}
        {tarjeta('local', local, remota)}
        {tarjeta('remota', remota, local)}
      </Desplazable>
    </PantallaBase>
  );
}
