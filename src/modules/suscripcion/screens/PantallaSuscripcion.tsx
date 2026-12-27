// Suscripción. Pantalla pura.
//
// En pagos la tentación de apretar es mayor que en ningún otro sitio, y el
// invariante 12 vale también aquí. Cuatro decisiones que son eso, no estética:
//
//   · **Se dice primero que la aplicación funciona sin pagar.** Antes del
//     precio, antes de la lista de funciones. Quien llegue aquí sabrá desde la
//     primera línea que no está comprando el derecho a usar su diario.
//
//   · **Un pago rechazado se cuenta como algo que arreglar, no como una
//     amenaza.** «Sigues teniendo acceso mientras lo resuelves» es literal: el
//     periodo de gracia existe en el esquema.
//
//   · **Se dice qué pasa si se acaba**, y se dice siempre, también estando
//     suscrito. Lo que se pierde son funciones nuevas, nunca lo ya escrito.
//
//   · **Restaurar compras está a la vista.** Cambiar de teléfono no puede
//     obligar a pagar dos veces, y esconderlo lo haría en la práctica.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Emblema } from '@shared/components/Emblema';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { mensajeDeAcceso } from '@shared/services/suscripcion/estadoDeAcceso';
import type { ProductoTienda } from '@shared/services/suscripcion/puertoPagos';
import type { Suscripcion } from '@shared/services/suscripcion/repositorioSuscripcion';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import type { CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPantallaSuscripcion {
  readonly suscripcion: Suscripcion | null;
  readonly productos: readonly ProductoTienda[];
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly sinProductos?: CargaFallida | null;
  /** Se buscaron compras anteriores y no había ninguna. */
  readonly nadaQueRestaurar?: boolean;
  readonly cargando?: boolean;
  readonly comprando?: boolean;
  readonly restaurando?: boolean;
  readonly alComprar: (productoId: string) => void;
  readonly alRestaurar: () => void;
  readonly alVolver: () => void;
}

export function PantallaSuscripcion({
  suscripcion,
  productos,
  fallo = null,
  sinProductos = null,
  nadaQueRestaurar = false,
  cargando = false,
  comprando = false,
  restaurando = false,
  alComprar,
  alRestaurar,
  alVolver,
}: PropsPantallaSuscripcion) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('suscripcion.titulo')}
        mensajeCargando={t('comun.cargando')}
        alVolver={alVolver}
      />
    );
  }

  return (
    <PantallaBase titulo={t('suscripcion.titulo')} alVolver={alVolver} fallo={fallo}>
      <Desplazable separacion="ml">
        {/* Antes del precio y antes de la lista de funciones. */}
        <Texto nivel="subtitulo">{t('suscripcion.invitacion')}</Texto>

        <Superficie>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espaciado.md }}>
            <Emblema icono="suscripcion" tinte="dorado" />
            <Texto style={{ flex: 1 }}>{t(mensajeDeAcceso(suscripcion))}</Texto>
          </View>
          {suscripcion?.renuevaEn !== null && suscripcion?.renuevaEn !== undefined && (
            <Texto nivel="pie" tono="secundario">
              {t(
                suscripcion.terminaAlAcabarElPeriodo || suscripcion.estado === 'canceled'
                  ? 'suscripcion.terminaEn'
                  : 'suscripcion.renuevaEn',
                { fecha: legible(suscripcion.renuevaEn) },
              )}
            </Texto>
          )}
        </Superficie>

        {sinProductos !== null ? (
          <AvisoDeCarga carga={sinProductos} />
        ) : productos.length === 0 ? (
          <Texto nivel="pie" tono="secundario">
            {t('suscripcion.noDisponible')}
          </Texto>
        ) : (
          productos.map((producto) => (
            <Superficie key={producto.id} separacion="sm">
              {/* El precio lo pone la tienda, ya formateado en su moneda. */}
              <Texto nivel="tituloSecundario">{`${producto.precio} ${t(`suscripcion.periodicidad.${producto.periodicidad}`)}`}</Texto>
              {producto.diasDePrueba > 0 && (
                <Texto nivel="pie" tono="secundario">
                  {t('suscripcion.prueba', { dias: producto.diasDePrueba })}
                </Texto>
              )}
              <Boton
                etiqueta={comprando ? t('suscripcion.comprando') : t('suscripcion.comprar')}
                onPress={() => alComprar(producto.id)}
                deshabilitado={comprando}
              />
            </Superficie>
          ))
        )}

        <View style={{ gap: tema.espaciado.sm }}>
          <Boton
            variante="texto"
            etiqueta={restaurando ? t('suscripcion.restaurando') : t('suscripcion.restaurar')}
            onPress={alRestaurar}
            deshabilitado={restaurando}
          />
          {nadaQueRestaurar ? <Aviso texto={t('suscripcion.nadaQueRestaurar')} /> : null}
          {/* Siempre, también estando suscrito: es lo que quita el miedo. */}
          <Texto nivel="pie" tono="secundario">
            {t('suscripcion.siempreTuyo')}
          </Texto>
        </View>
      </Desplazable>
    </PantallaBase>
  );
}
