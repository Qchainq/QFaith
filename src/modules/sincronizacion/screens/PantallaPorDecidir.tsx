// Lista de lo que la sincronización no puede resolver sola. Pantalla pura.
//
// No es una pantalla de errores: nada se ha perdido y nada corre prisa, y los
// textos lo dicen antes de pedir nada.
import { useTranslation } from 'react-i18next';

import { TarjetaDuda } from '@modules/perfil/components/TarjetaDuda';
import type { DudaDeCuenta } from '@modules/perfil/hooks/usePerfil';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { RotuloContenido } from '@shared/components/RotuloContenido';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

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
  /** Sin decirlo, a la pantalla de antes. */
  readonly alVolver?: () => void;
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

  const dosVersiones = pendientes.filter(
    (pendiente): pendiente is DosVersiones => pendiente.clase === 'dosVersiones',
  );
  const rechazados = pendientes.filter(
    (pendiente): pendiente is Rechazado => pendiente.clase === 'rechazado',
  );

  return (
    <PantallaBase titulo={t('porDecidir.titulo')} {...(alVolver === undefined ? {} : { alVolver })}>
      <Desplazable separacion="lg">
        {cargando && <Texto tono="secundario">{t('porDecidir.cargando')}</Texto>}

        {falloAlCargar && <Aviso texto={t('porDecidir.errorLista')} />}

        {!cargando && !falloAlCargar && pendientes.length + dudas.length === 0 && (
          <EstadoVacio icono="hecho" tinte="oliva" mensaje={t('porDecidir.vacio')} />
        )}

        {falloAlGuardar && <Aviso clase="error" texto={t('porDecidir.error')} />}

        {dosVersiones.length > 0 && (
          <Seccion
            titulo={t('porDecidir.dosVersiones.titulo')}
            descripcion={t('porDecidir.dosVersiones.explicacion')}
          >
            {dosVersiones.map((pendiente) => (
              <Superficie key={pendiente.id} separacion="sm">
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
          </Seccion>
        )}

        {dudas.length > 0 && (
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

        {rechazados.length > 0 && (
          <Seccion
            titulo={t('porDecidir.rechazado.titulo')}
            descripcion={t('porDecidir.rechazado.explicacion')}
          >
            {rechazados.map((pendiente) => (
              <Superficie key={pendiente.id} separacion="sm">
                <RotuloContenido contenido={pendiente.contenido} de={pendiente.de} />
                <Boton
                  variante="secundario"
                  etiqueta={t('porDecidir.rechazado.reintentar')}
                  onPress={() => alReintentar(pendiente)}
                  deshabilitado={guardando}
                />
                <Boton
                  variante="texto"
                  destructivo
                  etiqueta={t('porDecidir.rechazado.borrar')}
                  onPress={() => alBorrar(pendiente)}
                  deshabilitado={guardando}
                />
              </Superficie>
            ))}
          </Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
