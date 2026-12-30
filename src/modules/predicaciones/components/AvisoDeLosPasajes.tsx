// Antes de hablar: si los pasajes se abrirán donde no hay cobertura, y cómo tenerlos.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useBibliasEnElTelefono } from '@modules/biblia/hooks/useBibliaGuardada';
import { usePasajesAMano } from '@modules/biblia/hooks/useTextoDelPasaje';
import { useEnQueSeLee } from '@modules/biblia/hooks/useTraduccionPreferida';
import { Aviso } from '@shared/components/Aviso';
import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Boton } from '@shared/components/Boton';
import type { Referencia } from '@shared/services/contenido/referencia';

export function AvisoDeLosPasajes({ pasajes }: { readonly pasajes: readonly Referencia[] }) {
  const { t } = useTranslation();
  const { mirando, seAbren, sinConexion } = usePasajesAMano(pasajes);
  const { enCual } = useEnQueSeLee();
  const { situacionDe, pedir, pidiendo, motivo, fallo, seguir } = useBibliasEnElTelefono();
  // Lo que se estaba trayendo al llegar, o se ha pedido aquí: al acabar se dice que ya está.
  const [seHaPedido, setSeHaPedido] = useState(false);

  if (pasajes.length === 0 || mirando) return null;
  if (sinConexion) {
    return seHaPedido ? (
      <Aviso clase="hecho" texto={t('predicaciones.pulpito.pasajes.enElTelefono')} />
    ) : null;
  }
  // La que se lee, si se puede tener; si no, la siguiente que sí.
  const cual = (enCual?.enOrden ?? [])
    .map(({ traduccion }) => traduccion)
    .find((traduccion) => situacionDe(traduccion) !== null);
  const situacion = cual === undefined ? null : situacionDe(cual);
  const noHaSalido = fallo ?? motivo;
  return (
    <>
      <Aviso
        icono="nube"
        texto={t(
          seAbren
            ? 'predicaciones.pulpito.pasajes.descarga'
            : 'predicaciones.pulpito.pasajes.noEstan',
        )}
      >
        {cual === undefined || situacion === null ? null : situacion.nombre === 'disponible' ? (
          <Boton
            variante="texto"
            compacto
            icono="exportar"
            estilo={{ alignSelf: 'flex-start' }}
            etiqueta={t('predicaciones.pulpito.pasajes.descargar', { nombre: cual.nombre })}
            cargando={pidiendo === cual.id}
            onPress={() => {
              setSeHaPedido(true);
              pedir(cual);
            }}
          />
        ) : 'parte' in situacion ? (
          situacion.nombre === 'fallida' ? (
            <Boton
              variante="texto"
              compacto
              estilo={{ alignSelf: 'flex-start' }}
              etiqueta={t('biblia.descarga.seguir')}
              onPress={seguir}
            />
          ) : (
            <View style={{ alignSelf: 'stretch' }}>
              <BarraDeProgreso
                etiqueta={t(`biblia.descarga.${situacion.nombre}`)}
                parte={situacion.parte}
              />
            </View>
          )
        ) : null}
      </Aviso>
      {noHaSalido === null ? null : <Aviso clase="error" texto={t(noHaSalido)} />}
    </>
  );
}
