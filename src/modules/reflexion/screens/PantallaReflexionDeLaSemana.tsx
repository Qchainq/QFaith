// Parar un momento y mirar los días que se dejan atrás: qué se ha aprendido en ellos.
//
// Una sola pregunta y un solo sitio para escribir. Lo hecho esos días va entre las dos cosas,
// para acordarse: no es un repaso de lo que se cumplió.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useAyudaAntes } from '@modules/acompanamiento/components/AyudaAntes';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useConIdentificador } from '@modules/borradores/hooks/useConIdentificador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import type { EntradaDiario } from '@modules/diario/models/entradaDiario';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { HojaDeReflexion, type PasoDelRecorrido } from '../components/HojaDeReflexion';
import { useGuardarYSalir } from '../hooks/useGuardarYSalir';
import { loEscritoEn, type FormularioDeSemana } from '../models/reflexion';

export interface PropsPantallaReflexionDeLaSemana {
  /** Con el que se guardará. */
  readonly id: string;
  readonly clave: string;
  /** La que ya hay de estos días, si se corrige. */
  readonly entrada: Pick<EntradaDiario, 'id' | 'cuerpo'> | undefined;
  /** «Del 25 dic al 31 dic». */
  readonly fechas: string;
  /** Lo hecho esos días. */
  readonly resumen: ReactNode;
  readonly paso: PasoDelRecorrido | undefined;
  readonly aMedias: AMedias<FormularioDeSemana>;
  /** Devuelve el identificador de la entrada del diario. */
  readonly alGuardar: (valores: FormularioDeSemana) => Promise<string>;
  readonly alTerminar: (entradaId: string | null) => void;
  readonly alVolver: (() => void) | undefined;
}

export function PantallaReflexionDeLaSemana({
  id,
  clave,
  entrada,
  fechas,
  resumen,
  paso,
  aMedias,
  alGuardar,
  alTerminar,
  alVolver,
}: PropsPantallaReflexionDeLaSemana) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const conSuId = useConIdentificador({ registroId: id, clave, aMedias });
  const formulario = useFormulario<FormularioDeSemana>({
    partida: { id, texto: entrada?.cuerpo ?? '' },
    esNuevo: entrada === undefined,
    loQueCuenta: loEscritoEn,
    aMedias: conSuId.aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar, dejarComoEstaba } = formulario;
  const { error, enMarcha, guardar } = useGuardarYSalir(formulario, alGuardar, alTerminar);
  const ayuda = useAyudaAntes(valores.texto, t('comun.guardar'));
  const pregunta = t('reflexion.semana.pregunta');

  return (
    <HojaDeReflexion
      titulo={t('reflexion.semana.pantalla')}
      paso={paso}
      alVolver={alVolver}
      alSeguir={() => {
        dejarComoEstaba();
        alTerminar(entrada?.id ?? null);
      }}
      escribir={{
        hayAlgo: loEscritoEn(valores).length > 0,
        sinGuardar,
        enMarcha,
        fallo: error,
        alDescartar: () => void descartar(),
        alGuardar: guardar,
        seCorrige: entrada !== undefined,
        hoja: ayuda.hoja,
      }}
    >
      <AvisoDeBorrador formulario={formulario} />
      <View style={{ gap: espaciado.xs }}>
        <Texto nivel="nota" tono="secundario">
          {fechas}
        </Texto>
        <Texto nivel="tituloSecundario" serif accessibilityRole="header">
          {pregunta}
        </Texto>
      </View>
      {resumen}
      <Superficie>
        <CampoTexto
          etiqueta={pregunta}
          placeholder={t('reflexion.semana.pista')}
          enLaHoja="detalle"
          value={valores.texto}
          onChangeText={(texto) => cambiar({ texto })}
          multiline
          lineas={6}
          autoCapitalize="sentences"
        />
      </Superficie>
      {ayuda.tarjeta}
    </HojaDeReflexion>
  );
}
