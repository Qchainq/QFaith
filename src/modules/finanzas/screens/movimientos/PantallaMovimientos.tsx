// Todo lo que ha entrado, salido o cambiado de sitio, por meses y por días.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Rotulo } from '@shared/components/Rotulo';
import { useTema } from '@shared/theme/ProveedorTema';

import { FilaDeMovimiento } from '../../components/FilaDeMovimiento';
import { EncabezadoDeMes } from '../../components/movimientos/EncabezadoDeMes';
import {
  cuantosFiltros,
  FiltrosPuestos,
  PanelDeFiltros,
} from '../../components/movimientos/Filtros';
import { Ilegibles } from '../../components/pagos/Ilegibles';
import { useDiaDicho } from '../../hooks/useDiaDicho';
import { useNombres } from '../../hooks/useNombres';
import { claveDe } from '../../models/clave';
import type { Movimiento } from '../../models/finanzas';
import type { FiltroDeMovimientos } from '../../models/vistas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  loQueSeFiltra,
  losQueSeVen,
  porMesesYDias,
  type TramoDeLaLista,
} from '../../use-cases/verMovimientos';

const LARGO_DE_LA_BUSQUEDA = 80;

export interface PropsPantallaMovimientos {
  readonly filtro?: FiltroDeMovimientos;
}

export function PantallaMovimientos({ filtro: alLlegar = {} }: PropsPantallaMovimientos) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, libro, monedas, ir, cambiarPor, volver, sitioDe } = useEnFinanzas();
  const { queEs, deCuenta, deDeuda, deAhorro } = useNombres();
  const { suelto } = useDiaDicho();
  const [filtro, setFiltro] = useState(alLlegar);
  const [filtrando, setFiltrando] = useState(false);

  const { movimientos } = finanzas;
  // `useNombres` da funciones nuevas cada vez, y dicen lo mismo mientras las finanzas no cambien.
  const vistos = useMemo(
    () =>
      losQueSeVen(movimientos, filtro, (uno) => [
        queEs(uno),
        t(`finanzas.tipos.${uno.tipo}`),
        deCuenta(uno.cuenta),
        deCuenta(uno.cuentaDestino),
        deDeuda(uno.deudaId),
        deAhorro(uno.ahorroId),
      ]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [movimientos, filtro, finanzas, t],
  );
  const tramos = useMemo(() => porMesesYDias(vistos, libro, monedas), [vistos, libro, monedas]);
  const hay = useMemo(() => loQueSeFiltra(movimientos), [movimientos]);

  const palabras = filtro.palabras ?? '';
  const buscando = palabras.trim() !== '' || cuantosFiltros(filtro) > 0;
  const nuevo = (): void => ir({ nombre: 'escribir', clave: claveDe('movimiento') });

  /** Al volver, la lista sigue por donde estaba y con lo que se buscaba. */
  const abrir = ({ id }: Movimiento): void => {
    Keyboard.dismiss();
    if (JSON.stringify(filtro) !== JSON.stringify(alLlegar)) {
      const porDonde = sitioDe('movimientos').current;
      cambiarPor({ nombre: 'movimientos', filtro });
      sitioDe('movimientos').current = porDonde;
    }
    ir({ nombre: 'movimiento', id });
  };

  const tramo = (este: TramoDeLaLista) =>
    este.clase === 'mes' ? (
      <EncabezadoDeMes mes={este.mes} totales={este.totales} />
    ) : (
      <View style={{ gap: espaciado.sm }}>
        <Rotulo texto={suelto(este.dia)} />
        <GrupoFilas>
          {este.movimientos.map((uno) => (
            <FilaDeMovimiento
              key={uno.id}
              movimiento={uno}
              {...(filtro.cuenta === undefined ? {} : { enCuenta: filtro.cuenta })}
              alPulsar={() => abrir(uno)}
            />
          ))}
        </GrupoFilas>
      </View>
    );

  return (
    <PantallaBase
      titulo={t('finanzas.movimientos.titulo')}
      descripcion={t('finanzas.movimientos.lema')}
      alVolver={volver}
      botones={
        movimientos.length === 0
          ? []
          : [{ icono: 'anadir', etiqueta: t('finanzas.movimientos.nuevo'), alPulsar: nuevo }]
      }
      encima={
        filtrando
          ? {
              titulo: t('finanzas.movimientos.lista.filtrar'),
              comoHoja: true,
              alCerrar: () => setFiltrando(false),
              contenido: (
                <PanelDeFiltros
                  filtro={filtro}
                  hay={hay}
                  cuantos={vistos.length}
                  alCambiar={setFiltro}
                  alCerrar={() => setFiltrando(false)}
                />
              ),
            }
          : null
      }
    >
      <Lista
        data={tramos}
        keyExtractor={(este) => (este.clase === 'mes' ? este.mes : este.dia)}
        renderItem={({ item }) => tramo(item)}
        sitio={sitioDe('movimientos')}
        alPrincipio={
          movimientos.length === 0 ? (
            <Ilegibles />
          ) : (
            <View style={{ gap: espaciado.sm + espaciado.xs }}>
              <Ilegibles />
              <CampoTexto
                enPildora="buscar"
                etiqueta={t('finanzas.movimientos.lista.buscar')}
                placeholder={t('finanzas.movimientos.lista.buscar')}
                value={palabras}
                onChangeText={(escritas) => setFiltro({ ...filtro, palabras: escritas })}
                maxLength={LARGO_DE_LA_BUSQUEDA}
                autoCorrect={false}
                returnKeyType="search"
              />
              <FiltrosPuestos
                filtro={filtro}
                alCambiar={setFiltro}
                alAbrir={() => {
                  Keyboard.dismiss();
                  setFiltrando(true);
                }}
              />
            </View>
          )
        }
        ListEmptyComponent={
          buscando && movimientos.length > 0 ? (
            <EstadoVacio
              icono="buscar"
              tinte="oliva"
              mensaje={t('finanzas.movimientos.lista.nadaAsi')}
            >
              <Boton
                variante="secundario"
                etiqueta={t('finanzas.movimientos.lista.quitarTodos')}
                onPress={() => setFiltro({})}
              />
            </EstadoVacio>
          ) : (
            <EstadoVacio
              loTuyo
              icono="finanzas"
              tinte="oliva"
              titulo={t('finanzas.movimientos.vacio.titulo')}
              mensaje={t('finanzas.movimientos.vacio.mensaje')}
            >
              <Boton etiqueta={t('finanzas.movimientos.vacio.crear')} onPress={nuevo} />
            </EstadoVacio>
          )
        }
      />
    </PantallaBase>
  );
}
