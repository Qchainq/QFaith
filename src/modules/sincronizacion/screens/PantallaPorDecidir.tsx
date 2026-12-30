// Lista de lo que la sincronización no puede resolver sola. Pantalla pura.
//
// No es una pantalla de errores: nada se ha perdido y nada corre prisa, y los
// textos lo dicen antes de pedir nada.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { TarjetaDuda } from '@modules/perfil/components/TarjetaDuda';
import type { DudaDeCuenta } from '@modules/perfil/hooks/usePerfil';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { DosHojas } from '@shared/components/dibujos/DosHojas';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Descripcion } from '@shared/services/contenido/describirContenido';
import { presentar } from '@shared/services/contenido/enPalabras';
import { useTema } from '@shared/theme/ProveedorTema';

import type { DosVersiones, PorDecidir, Rechazado } from '../use-cases/porDecidir';

export interface PropsPantallaPorDecidir {
  readonly pendientes: readonly PorDecidir[];
  /** Datos del perfil y ajustes, que no son contenido y se eligen aquí mismo. */
  readonly dudas: readonly DudaDeCuenta[];
  readonly cargando: boolean;
  readonly falloAlCargar: boolean;
  readonly alReintentarCarga?: () => void;
  readonly guardando: boolean;
  readonly falloAlGuardar: boolean;
  readonly alResolver: (duda: DudaDeCuenta, eleccion: 'aqui' | 'alli') => void;
  readonly alVer: (versiones: DosVersiones) => void;
  readonly alReintentar: (rechazado: Rechazado) => void;
  readonly alBorrar: (rechazado: Rechazado) => void;
  /** Sin decirlo, a la pantalla de antes. */
  readonly alVolver?: () => void;
}

export function PantallaPorDecidir({
  pendientes,
  dudas,
  cargando,
  falloAlCargar,
  alReintentarCarga,
  guardando,
  falloAlGuardar,
  alResolver,
  alVer,
  alReintentar,
  alBorrar,
  alVolver,
}: PropsPantallaPorDecidir) {
  const { t } = useTranslation();
  const salida = alVolver === undefined ? {} : { alVolver };

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('porDecidir.titulo')}
        mensajeCargando={t('porDecidir.cargando')}
        {...salida}
      />
    );
  }

  const dosVersiones = pendientes.filter(
    (pendiente): pendiente is DosVersiones => pendiente.clase === 'dosVersiones',
  );
  const rechazados = pendientes.filter(
    (pendiente): pendiente is Rechazado => pendiente.clase === 'rechazado',
  );
  const nada = pendientes.length + dudas.length === 0;

  return (
    <PantallaBase titulo={t('porDecidir.titulo')} {...salida}>
      <Desplazable separacion="lg">
        {falloAlCargar ? (
          <ErrorDePantalla
            mensaje={t('porDecidir.errorLista')}
            {...(alReintentarCarga === undefined ? {} : { alReintentar: alReintentarCarga })}
          />
        ) : nada ? (
          <EstadoVacio
            icono="hecho"
            tinte="oliva"
            titulo={t('porDecidir.vacio.titulo')}
            mensaje={t('porDecidir.vacio.texto')}
          />
        ) : null}

        {falloAlGuardar && <Aviso clase="error" texto={t('porDecidir.error')} />}

        {dosVersiones.length === 0 ? null : (
          <>
            <DosHojas />
            <Texto style={{ alignSelf: 'center', maxWidth: 290, textAlign: 'center' }}>
              {t('porDecidir.dosVersiones.explicacion')}
            </Texto>
            {dosVersiones.map((pendiente) => (
              <Tarjeta
                key={pendiente.id}
                // La versión que sigue existiendo: es la que tiene algo que enseñar.
                contenido={
                  pendiente.local.contenido.legible
                    ? pendiente.local.contenido
                    : pendiente.remota.contenido
                }
                de={pendiente.de}
              >
                {(titulo) => (
                  <Boton
                    // Con varias, ninguna es la principal.
                    variante={dosVersiones.length === 1 ? 'primario' : 'secundario'}
                    etiqueta={t('porDecidir.dosVersiones.ver')}
                    accessibilityHint={titulo}
                    onPress={() => alVer(pendiente)}
                    deshabilitado={guardando}
                  />
                )}
              </Tarjeta>
            ))}
            <Texto
              nivel="nota"
              tono="secundario"
              style={{ alignSelf: 'center', maxWidth: 260, textAlign: 'center' }}
            >
              {t('porDecidir.dosVersiones.despues')}
            </Texto>
          </>
        )}

        {dudas.length === 0 ? null : (
          <Seccion
            titulo={t('porDecidir.cuenta.titulo')}
            descripcion={t('porDecidir.cuenta.explicacion')}
          >
            {dudas.map((duda) => (
              <TarjetaDuda
                key={`${duda.parte}.${duda.columna}`}
                duda={duda}
                guardando={guardando}
                alElegir={(eleccion) => alResolver(duda, eleccion)}
              />
            ))}
          </Seccion>
        )}

        {rechazados.length === 0 ? null : (
          <Seccion
            titulo={t('porDecidir.rechazado.titulo')}
            descripcion={t('porDecidir.rechazado.explicacion')}
          >
            {rechazados.map((pendiente) => (
              <Tarjeta key={pendiente.id} contenido={pendiente.contenido} de={pendiente.de}>
                {(titulo) => (
                  <>
                    <Boton
                      variante="secundario"
                      etiqueta={t('porDecidir.rechazado.reintentar')}
                      accessibilityHint={titulo}
                      onPress={() => alReintentar(pendiente)}
                      deshabilitado={guardando}
                    />
                    <Boton
                      variante="texto"
                      compacto
                      destructivo
                      etiqueta={t('porDecidir.rechazado.borrar')}
                      accessibilityHint={titulo}
                      onPress={() => alBorrar(pendiente)}
                      deshabilitado={guardando}
                    />
                  </>
                )}
              </Tarjeta>
            ))}
          </Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

function Tarjeta({
  contenido,
  de,
  children,
}: {
  readonly contenido: Descripcion;
  readonly de: string | null;
  readonly children: (titulo: string) => ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { titulo, detalle } = presentar(t, i18n.language, contenido, de);
  return (
    <Superficie separacion="sm">
      <View style={{ gap: 2, paddingBottom: espaciado.sm }}>
        <Texto nivel="tituloSecundario" serif accessibilityRole="header">
          {titulo}
        </Texto>
        {detalle === '' ? null : (
          <Texto nivel="nota" tono="secundario">
            {detalle}
          </Texto>
        )}
      </View>
      {children(titulo)}
    </Superficie>
  );
}
