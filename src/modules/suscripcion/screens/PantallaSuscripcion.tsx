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
//   · **Se dice lo que no depende de pagar**, y se dice siempre, también estando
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
import { Icono } from '@shared/components/Icono';
import { Ilustracion } from '@shared/components/Ilustracion';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Renglon } from '@shared/components/Renglon';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { situacionDeAcceso } from '@shared/services/suscripcion/estadoDeAcceso';
import type { ProductoTienda } from '@shared/services/suscripcion/puertoPagos';
import type { Suscripcion } from '@shared/services/suscripcion/repositorioSuscripcion';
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
  /** `null` sin tienda conectada: no habría dónde buscarlas. */
  readonly alRestaurar: (() => void) | null;
  readonly alVolver: () => void;
}

/** Lo que nunca depende de haber pagado: `SIEMPRE_DISPONIBLE`, en cuatro palabras. */
const SIEMPRE = ['leer', 'escribir', 'llevar', 'recuperar'] as const;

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
  const { colores, espaciado } = useTema();
  const legible = useFechaLegible();

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('suscripcion.titulo')}
        forma="centrada"
        mensajeCargando={t('comun.cargando')}
        alVolver={alVolver}
      />
    );
  }

  const situacion = situacionDeAcceso(suscripcion);
  const detalle = (): string | null => {
    if (situacion === 'gracia') return t('suscripcion.graciaDetalle');
    if (suscripcion !== null && situacion === 'caducada') {
      // Con el pago pendiente se siguió teniendo acceso hasta que acabó la espera. Una fecha
      // que aún no ha llegado, de una que se devolvió, no es cuándo terminó.
      const fin = [suscripcion.renuevaEn, suscripcion.enGraciaHasta]
        .filter((una) => una !== null)
        .sort()
        .at(-1);
      return fin !== undefined && new Date(fin) <= new Date()
        ? t('suscripcion.terminoEn', { fecha: legible(fin) })
        : null;
    }
    if (suscripcion !== null && suscripcion.renuevaEn !== null) {
      const termina = suscripcion.terminaAlAcabarElPeriodo || suscripcion.estado === 'canceled';
      return t(termina ? 'suscripcion.terminaEn' : 'suscripcion.renuevaEn', {
        fecha: legible(suscripcion.renuevaEn),
      });
    }
    return productos.length === 0 && sinProductos === null ? t('suscripcion.noDisponible') : null;
  };
  const suDetalle = detalle();

  return (
    <PantallaBase
      titulo={t('suscripcion.titulo')}
      forma="centrada"
      alVolver={alVolver}
      fallo={fallo}
    >
      <Desplazable separacion="md">
        {/* Antes del precio y antes de la lista de funciones. */}
        <View style={{ alignItems: 'center', gap: espaciado.sm, marginBottom: espaciado.sm }}>
          <Ilustracion icono="favoritoLleno" tinte="dorado" tamano="pequena" vivo />
          <Texto
            nivel="tituloPrincipal"
            serif
            // Media frase va unida, para que no quede una palabra sola: más grande no cabría.
            maxFontSizeMultiplier={1.15}
            accessibilityRole="header"
            style={{ textAlign: 'center', marginTop: espaciado.sm }}
          >
            {t('suscripcion.lema')}
          </Texto>
          <Texto tono="secundario" style={{ textAlign: 'center' }}>
            {t('suscripcion.invitacion')}
          </Texto>
        </View>

        {/* Siempre, también estando suscrito: es lo que quita el miedo. */}
        <Superficie separacion="sm">
          <Texto nivel="boton">{t('suscripcion.siempre.titulo')}</Texto>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: espaciado.sm }}>
            {SIEMPRE.map((que) => (
              <View
                key={que}
                style={{
                  width: '50%',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: espaciado.sm + 2,
                }}
              >
                <Icono nombre="hecho" color={colores.tintes.oliva.color} tamano={16} />
                <Texto nivel="nota" style={{ flex: 1 }}>
                  {t(`suscripcion.siempre.${que}`)}
                </Texto>
              </View>
            ))}
          </View>
        </Superficie>

        <Superficie relleno="md">
          <View style={{ marginVertical: -espaciado.sm }}>
            <Renglon
              icono="suscripcion"
              tinte="dorado"
              titulo={t(`suscripcion.estado.${situacion}`)}
              {...(suDetalle === null ? {} : { detalle: suDetalle })}
            />
          </View>
        </Superficie>

        {sinProductos === null ? null : <AvisoDeCarga carga={sinProductos} />}
        {productos.map((producto) => (
          <Superficie key={producto.id} separacion="sm">
            {/* El precio lo pone la tienda, ya formateado en su moneda. */}
            <Texto nivel="tituloSecundario">{`${producto.precio} ${t(`suscripcion.periodicidad.${producto.periodicidad}`)}`}</Texto>
            {producto.diasDePrueba > 0 && (
              <Texto nivel="nota" tono="secundario">
                {t('suscripcion.prueba', { dias: producto.diasDePrueba })}
              </Texto>
            )}
            <Boton
              etiqueta={comprando ? t('suscripcion.comprando') : t('suscripcion.comprar')}
              onPress={() => alComprar(producto.id)}
              deshabilitado={comprando}
            />
          </Superficie>
        ))}

        {alRestaurar === null ? null : (
          <Boton
            variante="texto"
            etiqueta={restaurando ? t('suscripcion.restaurando') : t('suscripcion.restaurar')}
            onPress={alRestaurar}
            deshabilitado={restaurando}
          />
        )}
        {nadaQueRestaurar ? <Aviso texto={t('suscripcion.nadaQueRestaurar')} /> : null}
      </Desplazable>
    </PantallaBase>
  );
}
