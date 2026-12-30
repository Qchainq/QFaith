// La lista de pendientes de quien la prefiere a las paradas: cada paso se escribe, se marca
// y se le pone un día. Con día, sale en la Agenda.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Calendario } from '@shared/components/Calendario';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { ListaPorMarcar } from '@shared/components/ListaPorMarcar';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { mesDe } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import type { Paso } from '@shared/services/contenido/lider';

import { useDiaDeUnPaso } from '../components/diaDeUnPaso';
import { MarcoQueSeGuarda } from '../components/MarcoQueSeGuarda';
import { useParteDelTaller } from '../hooks/useParteDelTaller';
import type { PasoConDia, Predicacion } from '../models/predicacion';
import { repartirPasos } from '../use-cases/repartirPasos';

export interface PropsPantallaPasos {
  readonly predicacion: Predicacion;
  readonly ahora: Date;
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alVolver: () => void;
}

export function PantallaPasos({ predicacion, ahora, alTocar, alVolver }: PropsPantallaPasos) {
  const { t } = useTranslation();
  const hoy = diaDe(ahora.toISOString());
  const diaDeUnPaso = useDiaDeUnPaso(hoy);
  const parte = useParteDelTaller(predicacion, 'pasos');
  const {
    valores: { pasos },
    cambiar,
    asentar,
  } = parte;
  /** Al que se le está eligiendo el día. */
  const [eligiendo, setEligiendo] = useState<string | null>(null);
  /** Los días que había antes de repartirlos, por si no es lo que se quería. */
  const [deAntes, setDeAntes] = useState<ReadonlyMap<string, string | null> | null>(null);
  const elegido = pasos.find(({ id }) => id === eligiendo);
  const repartidos = repartirPasos(
    pasos.filter(({ texto }) => texto.trim() !== ''),
    { hoy, fecha: predicacion.fecha },
  );

  /** Los que se escriben o se marcan no saben de días: se les deja el suyo. */
  const conSuDia = (cuales: readonly Paso[]): readonly PasoConDia[] => {
    const dias = new Map(pasos.map(({ id, dia }) => [id, dia]));
    return cuales.map((paso) => ({ ...paso, dia: dias.get(paso.id) ?? null }));
  };
  const ponerDia = (id: string, dia: string | null): void => {
    setEligiendo(null);
    setDeAntes(null);
    cambiar(({ pasos: estos }) => ({
      pasos: estos.map((paso) => (paso.id === id ? { ...paso, dia } : paso)),
    }));
    void asentar();
  };

  return (
    <MarcoQueSeGuarda
      titulo={t('predicaciones.pasos.tuyos')}
      deCual={predicacion.titulo}
      guardado={parte}
      alTocar={alTocar}
      alVolver={alVolver}
      encima={
        elegido === undefined
          ? null
          : {
              titulo: elegido.texto,
              comoHoja: true,
              alCerrar: () => setEligiendo(null),
              contenido: (
                <>
                  <Calendario
                    tarjeta="sin"
                    elegidos={elegido.dia === null ? [] : [elegido.dia]}
                    empezarEn={elegido.dia === null || elegido.dia < hoy ? hoy : elegido.dia}
                    hoy={hoy}
                    desde={hoy}
                    hasta={`${mesDe(hoy).ano + 1}-12-31`}
                    alElegir={(dia) => ponerDia(elegido.id, dia)}
                  />
                  {elegido.dia === null ? null : (
                    <Boton
                      variante="texto"
                      etiqueta={t('predicaciones.pasos.quitarDia')}
                      onPress={() => ponerDia(elegido.id, null)}
                    />
                  )}
                </>
              ),
            }
      }
    >
      {() => (
        <Desplazable separacion="ml">
          <Texto tono="secundario">{t('predicaciones.pasos.ayuda')}</Texto>
          <Superficie relleno="md">
            <ListaPorMarcar
              pasos={pasos}
              alCambiar={(cuales) => cambiar({ pasos: conSuDia(cuales) })}
              alTerminar={() => void asentar()}
              campo={t('predicaciones.pasos.uno')}
              anadir={t('predicaciones.pasos.anadir')}
              quitar={(texto) => t('predicaciones.pasos.quitar', { texto })}
              noCabe={t('predicaciones.pasos.noCabe')}
              bajoCada={({ id, texto, hecho }) => {
                const paso = pasos.find((uno) => uno.id === id);
                if (hecho || paso === undefined || texto.trim() === '') return null;
                const suDia = diaDeUnPaso(paso);
                return suDia === null ? (
                  // Sin mancha: así se ve de un vistazo cuáles tienen ya el suyo.
                  <View style={{ alignItems: 'flex-start' }}>
                    <Boton
                      variante="texto"
                      compacto
                      icono="calendario"
                      etiqueta={t('predicaciones.pasos.ponerDia')}
                      accessibilityLabel={t('predicaciones.pasos.ponerDiaA', { paso: texto })}
                      onPress={() => setEligiendo(id)}
                    />
                  </View>
                ) : (
                  <Fichas>
                    <Ficha
                      icono="calendario"
                      accion
                      tinte="azul"
                      etiqueta={suDia}
                      nombre={t('predicaciones.pasos.cambiarDia', { paso: texto, dia: suDia })}
                      alPulsar={() => setEligiendo(id)}
                    />
                  </Fichas>
                );
              }}
            />
          </Superficie>
          {deAntes !== null ? (
            <Aviso clase="hecho" texto={t('predicaciones.pasos.repartidos')}>
              <Boton
                variante="texto"
                compacto
                etiqueta={t('predicaciones.pasos.comoAntes')}
                onPress={() => {
                  cambiar(({ pasos: estos }) => ({
                    pasos: estos.map((paso) => ({ ...paso, dia: deAntes.get(paso.id) ?? null })),
                  }));
                  setDeAntes(null);
                  void asentar();
                }}
              />
            </Aviso>
          ) : repartidos === null ? null : (
            <Boton
              variante="secundario"
              icono="calendario"
              etiqueta={t('predicaciones.pasos.repartir')}
              onPress={() => {
                setDeAntes(new Map(pasos.map(({ id, dia }) => [id, dia])));
                cambiar({ pasos: repartidos });
                void asentar();
              }}
            />
          )}
          {predicacion.fecha === null ? (
            <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
              {t('predicaciones.pasos.sinFecha')}
            </Texto>
          ) : null}
        </Desplazable>
      )}
    </MarcoQueSeGuarda>
  );
}
