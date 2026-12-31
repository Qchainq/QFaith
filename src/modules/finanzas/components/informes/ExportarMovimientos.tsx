// Llevarse los movimientos a una hoja de cálculo. Antes de hacerlo se dice que ese archivo ya no va
// cifrado: después no serviría de nada saberlo.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Opciones } from '@shared/components/Opciones';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { selectorDeCarpetaExpo } from '@shared/services/storage/selectorDeCarpetaExpo';

import { useExportarMovimientos } from '../../hooks/useExportarMovimientos';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  movimientosDelTramo,
  TRAMOS_DEL_ARCHIVO,
  type TramoDelArchivo,
} from '../../use-cases/informes';
import { mesDeClave } from '../../use-cases/periodo';

export function ExportarMovimientos({ mes }: { readonly mes: string }) {
  const { t, i18n } = useTranslation();
  const { finanzas } = useEnFinanzas();
  const exportar = useExportarMovimientos(selectorDeCarpetaExpo);
  const [tramo, setTramo] = useState<TramoDelArchivo>('mes');
  const movimientos = useMemo(
    () => movimientosDelTramo(finanzas, tramo, mes),
    [finanzas, tramo, mes],
  );
  const { mes: escribir } = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);
  const cuando: Readonly<Record<TramoDelArchivo, string>> = {
    mes: escribir(mesDeClave(mes)),
    ano: mes.slice(0, 4),
    todo: t('finanzas.informes.exportar.todo'),
  };
  const fallo = falloDeLoUltimo([exportar, 'exportacion.errorGuardar']);

  return (
    <Seccion
      titulo={t('finanzas.informes.exportar.titulo')}
      descripcion={t('finanzas.informes.exportar.detalle')}
    >
      <Opciones
        titulo={t('finanzas.informes.exportar.cuales')}
        opciones={TRAMOS_DEL_ARCHIVO.map((uno) => ({ valor: uno, etiqueta: cuando[uno] }))}
        valor={tramo}
        alElegir={(uno) => {
          // Lo que se dijo del archivo de antes no vale para el que se elige ahora.
          exportar.reset();
          setTramo(uno);
        }}
      />
      <Aviso
        tinte="dorado"
        icono="sinCifrar"
        titulo={t('finanzas.informes.exportar.sinCifrar.titulo')}
        texto={t('finanzas.informes.exportar.sinCifrar.texto')}
      />
      {fallo === null ? null : <Aviso clase="error" texto={t(fallo)} />}
      {exportar.data === 'guardado' ? (
        <Aviso clase="hecho" texto={t('finanzas.informes.exportar.guardado')} />
      ) : null}
      <Boton
        variante="secundario"
        icono="exportar"
        etiqueta={t('finanzas.informes.exportar.guardar', { count: movimientos.length })}
        cargando={exportar.isPending}
        deshabilitado={movimientos.length === 0}
        onPress={() => exportar.mutate({ movimientos, deCuando: cuando[tramo] })}
      />
      {Platform.OS === 'android' ? (
        <Texto nivel="pie" tono="secundario">
          {t('exportacion.sinDescargas')}
        </Texto>
      ) : null}
    </Seccion>
  );
}
