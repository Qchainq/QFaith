// Lo que se ha dado, para quien lo dio y para nadie más.
//
// Aquí no hay metas, ni porcentajes, ni «más que el mes pasado». Se puede apuntar, se puede ver
// cuánto en un tiempo, y se puede aprender. Lo demás es entre la persona y Dios.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Segmentos } from '@shared/components/Segmentos';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { fechaBreve } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { ASPECTO_DE_DAR, aspectoDeCategoria } from '../../components/aspecto';
import { Cifra } from '../../components/Cifra';
import { FilaDeMovimiento } from '../../components/FilaDeMovimiento';
import { Ensenanzas } from '../../components/generosidad/Ensenanzas';
import { SelectorDeMes } from '../../components/SelectorDeMes';
import { useDinero } from '../../hooks/useDinero';
import { claveDe } from '../../models/clave';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  loDado,
  moverAno,
  periodoDeDar,
  TIEMPOS_DE_DAR,
  vecesQueSeDio,
  type LoDado,
  type TiempoDeDar,
} from '../../use-cases/generosidad';
import { mesDeClave } from '../../use-cases/periodo';

/** Las últimas. Las demás están en los movimientos. */
const A_LA_VISTA = 5;

export function PantallaGenerosidad() {
  const { t, i18n } = useTranslation();
  const { finanzas, libro, monedas, ilegibles, hoy, ir, volver, sitioDe } = useEnFinanzas();
  const [tiempo, setTiempo] = useState<TiempoDeDar>('mes');
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const periodo = useMemo(() => periodoDeDar(tiempo, mes), [tiempo, mes]);
  const dado = useMemo(
    () => loDado(finanzas, libro, periodo, monedas),
    [finanzas, libro, periodo, monedas],
  );
  const veces = useMemo(() => vecesQueSeDio(finanzas, periodo), [finanzas, periodo]);
  const { mes: escribirMes } = useMemo(
    () => escrituraDelCalendario(i18n.language),
    [i18n.language],
  );
  const cuando =
    tiempo === 'mes'
      ? escribirMes(mesDeClave(mes))
      : tiempo === 'ano'
        ? mes.slice(0, 4)
        : t('finanzas.generosidad.desdeSiempre');

  return (
    <PantallaBase
      titulo={t('finanzas.generosidad.titulo')}
      descripcion={t('finanzas.generosidad.descripcion')}
      conCandado
      alVolver={volver}
    >
      <Desplazable separacion="ml" sitio={sitioDe('generosidad')}>
        <Segmentos
          nombre={t('finanzas.generosidad.tiempo.nombre')}
          opciones={TIEMPOS_DE_DAR.map((uno) => ({
            valor: uno,
            etiqueta: t(`finanzas.generosidad.tiempo.${uno}`),
          }))}
          valor={tiempo}
          alElegir={setTiempo}
        />
        {tiempo === 'mes' ? (
          <SelectorDeMes mes={mes} alCambiar={setMes} hasta={hoy.slice(0, 7)} />
        ) : tiempo === 'ano' ? (
          <SelectorDeAno mes={mes} alCambiar={setMes} hasta={hoy.slice(0, 7)} />
        ) : null}
        {ilegibles === 0 ? null : (
          <Aviso texto={t('finanzas.generosidad.ilegibles', { count: ilegibles })} />
        )}

        {dado.length === 0 ? (
          <Superficie separacion="sm">
            <Texto tono="secundario">{t('finanzas.generosidad.nada')}</Texto>
          </Superficie>
        ) : (
          dado.map((uno) => <EnUnaMoneda key={uno.moneda} dado={uno} cuando={cuando} />)
        )}
        <Boton
          icono="anadir"
          etiqueta={t('finanzas.generosidad.apuntar')}
          onPress={() => ir({ nombre: 'escribir', clave: claveDe('movimiento', { como: 'dar' }) })}
        />

        <Aviso
          tinte="oliva"
          icono="privacidad"
          titulo={t('finanzas.generosidad.privado.titulo')}
          texto={t('finanzas.generosidad.privado.texto')}
        />

        {veces.length === 0 ? null : (
          <Seccion
            titulo={t('finanzas.generosidad.apuntado')}
            {...(veces.length > A_LA_VISTA
              ? {
                  accion: {
                    etiqueta: t('finanzas.generosidad.verTodo'),
                    alPulsar: () =>
                      ir({
                        nombre: 'movimientos',
                        filtro: { categoria: 'generosidad', ...(tiempo === 'mes' ? { mes } : {}) },
                      }),
                  },
                }
              : {})}
          >
            <GrupoFilas>
              {veces.slice(0, A_LA_VISTA).map((uno) => (
                <FilaDeMovimiento
                  key={uno.id}
                  movimiento={uno}
                  dia={fechaBreve(uno.dia, i18n.language, hoy)}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}

        <Seccion
          titulo={t('finanzas.generosidad.ensenanzas.titulo')}
          descripcion={t('finanzas.generosidad.ensenanzas.detalle')}
        >
          <Ensenanzas />
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}

/** Cuánto, y a qué. Sin barras entre unas y otras: no compiten. */
function EnUnaMoneda({ dado, cuando }: { readonly dado: LoDado; readonly cuando: string }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { dinero } = useDinero();
  const { moneda, total, porDestino } = dado;
  return (
    <View style={{ gap: espaciado.md }}>
      <Superficie>
        <View accessible style={{ gap: espaciado.xs }}>
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.generosidad.hasDado', { cuando })}
          </Texto>
          <Cifra valor={total} moneda={moneda} nivel="tituloPrincipal" serif />
        </View>
      </Superficie>
      <GrupoFilas>
        {porDestino.map(({ destino, cuanto }) => (
          <Fila
            key={destino}
            {...(destino === 'sinDecir'
              ? aspectoDeCategoria('generosidad')
              : ASPECTO_DE_DAR[destino])}
            titulo={
              destino === 'sinDecir'
                ? t('finanzas.generosidad.sinDecir')
                : t(`finanzas.destinos.${destino}`)
            }
            valor={dinero(cuanto, moneda)}
          />
        ))}
      </GrupoFilas>
    </View>
  );
}

function SelectorDeAno({
  mes,
  alCambiar,
  hasta,
}: {
  readonly mes: string;
  readonly alCambiar: (mes: string) => void;
  readonly hasta: string;
}) {
  const { t } = useTranslation();
  // Al volver al año de ahora no se pasa del mes de ahora.
  const ir = (cuantos: number): void => {
    const otro = moverAno(mes, cuantos);
    alCambiar(otro > hasta ? hasta : otro);
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <BotonDeIcono icono="volver" etiqueta={t('calendario.anoAnterior')} alPulsar={() => ir(-1)} />
      <Texto
        nivel="subtitulo"
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        style={{ flex: 1, textAlign: 'center' }}
      >
        {mes.slice(0, 4)}
      </Texto>
      <BotonDeIcono
        icono="seguir"
        etiqueta={t('calendario.anoSiguiente')}
        inactivo={mes.slice(0, 4) >= hasta.slice(0, 4)}
        alPulsar={() => ir(1)}
      />
    </View>
  );
}
