// Lista de lo que la sincronización no puede resolver sola. Pantalla pura.
//
// No es una pantalla de errores: nada se ha perdido y nada corre prisa, y los
// textos lo dicen antes de pedir nada.
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { TarjetaDuda } from '@modules/perfil/components/TarjetaDuda';
import type { DudaDeCuenta } from '@modules/perfil/hooks/usePerfil';
import { Boton } from '@shared/components/Boton';
import { PantallaBase } from '@shared/components/PantallaBase';
import { RotuloContenido } from '@shared/components/RotuloContenido';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { DosVersiones, PorDecidir, Rechazado } from '../use-cases/porDecidir';

export interface PropsPantallaPorDecidir {
  readonly pendientes: readonly PorDecidir[];
  /** Datos del perfil y ajustes, que no son contenido y se eligen aquí mismo. */
  readonly dudas: readonly DudaDeCuenta[];
  readonly cargando: boolean;
  readonly falloAlCargar: boolean;
  readonly guardando: boolean;
  readonly falloAlGuardar: boolean;
  readonly alResolver: (duda: DudaDeCuenta, eleccion: 'aqui' | 'alli') => void;
  readonly alVer: (id: string) => void;
  readonly alReintentar: (rechazado: Rechazado) => void;
  readonly alBorrar: (rechazado: Rechazado) => void;
  readonly alVolver: () => void;
}

export function PantallaPorDecidir({
  pendientes,
  dudas,
  cargando,
  falloAlCargar,
  guardando,
  falloAlGuardar,
  alResolver,
  alVer,
  alReintentar,
  alBorrar,
  alVolver,
}: PropsPantallaPorDecidir) {
  const { t } = useTranslation();
  const tema = useTema();

  const dosVersiones = pendientes.filter(
    (pendiente): pendiente is DosVersiones => pendiente.clase === 'dosVersiones',
  );
  const rechazados = pendientes.filter(
    (pendiente): pendiente is Rechazado => pendiente.clase === 'rechazado',
  );

  return (
    <PantallaBase titulo={t('porDecidir.titulo')}>
      <ScrollView contentContainerStyle={{ gap: tema.espaciado.md }}>
        {cargando && <Texto tono="secundario">{t('porDecidir.cargando')}</Texto>}

        {falloAlCargar && (
          <Texto tono="secundario" accessibilityLiveRegion="polite">
            {t('porDecidir.errorLista')}
          </Texto>
        )}

        {!cargando && !falloAlCargar && pendientes.length + dudas.length === 0 && (
          <Texto tono="secundario">{t('porDecidir.vacio')}</Texto>
        )}

        {falloAlGuardar && (
          <Texto tono="error" accessibilityLiveRegion="polite">
            {t('porDecidir.error')}
          </Texto>
        )}

        {dosVersiones.length > 0 && (
          <>
            <Texto nivel="tituloSecundario" accessibilityRole="header">
              {t('porDecidir.dosVersiones.titulo')}
            </Texto>
            <Texto tono="secundario">{t('porDecidir.dosVersiones.explicacion')}</Texto>
            {dosVersiones.map((pendiente) => (
              <Superficie key={pendiente.id} estilo={{ gap: tema.espaciado.sm }}>
                {/* Con el de la versión que sigue existiendo: es la que tiene
                    algo que enseñar. */}
                <RotuloContenido
                  contenido={
                    pendiente.local.contenido.legible
                      ? pendiente.local.contenido
                      : pendiente.remota.contenido
                  }
                  de={pendiente.de}
                />
                <Boton
                  variante="secundario"
                  etiqueta={t('porDecidir.dosVersiones.ver')}
                  onPress={() => alVer(pendiente.id)}
                  deshabilitado={guardando}
                />
              </Superficie>
            ))}
          </>
        )}

        {dudas.length > 0 && (
          <>
            <Texto nivel="tituloSecundario" accessibilityRole="header">
              {t('porDecidir.cuenta.titulo')}
            </Texto>
            <Texto tono="secundario">{t('porDecidir.cuenta.explicacion')}</Texto>
            {dudas.map((duda) => (
              <TarjetaDuda
                key={`${duda.parte}.${duda.columna}`}
                duda={duda}
                guardando={guardando}
                alElegir={(eleccion) => alResolver(duda, eleccion)}
              />
            ))}
          </>
        )}

        {rechazados.length > 0 && (
          <>
            <Texto nivel="tituloSecundario" accessibilityRole="header">
              {t('porDecidir.rechazado.titulo')}
            </Texto>
            <Texto tono="secundario">{t('porDecidir.rechazado.explicacion')}</Texto>
            {rechazados.map((pendiente) => (
              <Superficie key={pendiente.id} estilo={{ gap: tema.espaciado.sm }}>
                <RotuloContenido contenido={pendiente.contenido} de={pendiente.de} />
                <Boton
                  variante="secundario"
                  etiqueta={t('porDecidir.rechazado.reintentar')}
                  onPress={() => alReintentar(pendiente)}
                  deshabilitado={guardando}
                />
                <Boton
                  variante="texto"
                  etiqueta={t('porDecidir.rechazado.borrar')}
                  onPress={() => alBorrar(pendiente)}
                  deshabilitado={guardando}
                />
              </Superficie>
            ))}
          </>
        )}

        <Boton variante="texto" etiqueta={t('comun.volver')} onPress={alVolver} />
      </ScrollView>
    </PantallaBase>
  );
}
