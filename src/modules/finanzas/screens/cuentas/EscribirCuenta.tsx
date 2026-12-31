// Una cuenta nueva, o cambiar una. De una nueva solo se pregunta qué es y cuánto hay.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { FormularioAbierto, type Abierto } from '@modules/borradores/components/FormularioAbierto';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { TIPOS_DE_CUENTA, type TipoDeCuenta } from '@shared/services/contenido/finanzas';
import { useTema } from '@shared/theme/ProveedorTema';

import { ASPECTO_DE_CUENTA } from '../../components/aspecto';
import { CampoDinero } from '../../components/CampoDinero';
import { ElegirMoneda } from '../../components/pagos/ElegirMoneda';
import { useBuscarEnFinanzas, useGuardarCuenta } from '../../hooks/useFinanzas';
import { claveDe, type CualFormulario } from '../../models/clave';
import {
  LARGO_DE_LA_NOTA,
  LARGO_DEL_NOMBRE,
  type ContenidoCuenta,
  type Cuenta,
} from '../../models/finanzas';
import { TIPO_FINANZAS } from '../../repositories/repositorioFinanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  cuentaDe,
  esquemaFormularioCuenta,
  formularioDeCuenta,
  puedeCambiarDeMoneda,
  type FormularioCuenta,
} from '../../use-cases/formularioCuenta';
import { enOtraMoneda } from '../../use-cases/formularioMovimiento';

export interface PropsEscribirCuenta {
  readonly clave: string;
  readonly cual: CualFormulario;
}

export function EscribirCuenta({ clave, cual: { id } }: PropsEscribirCuenta) {
  const { t } = useTranslation();
  const { volver, alTocar } = useEnFinanzas();
  const buscar = useBuscarEnFinanzas<ContenidoCuenta>('cuenta');
  return (
    <FormularioAbierto<FormularioCuenta, Cuenta>
      tipo={TIPO_FINANZAS}
      clave={clave}
      esquema={esquemaFormularioCuenta}
      buscar={async () => (id === null ? null : buscar(id))}
      idDe={() => id ?? clave}
      titulo={t(`finanzas.cuentas.${id === null ? 'nueva' : 'una.cambiar'}`)}
      alVolver={volver}
      alTocar={alTocar}
      siNoEsta={
        id === null ? undefined : (
          <EstadoVacio icono="banco" mensaje={t('notificaciones.apertura.noExiste')} />
        )
      }
    >
      {(abierto) => <Formulario {...abierto} />}
    </FormularioAbierto>
  );
}

/** Como se llaman muchas en Colombia: son billeteras, y no todo el mundo lo sabe. */
const DE_AQUI = ['nequi', 'daviplata'] as const;

function Formulario({ registro, aMedias, marca }: Abierto<FormularioCuenta, Cuenta>) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, hoy, ir, volver } = useEnFinanzas();
  const guardarCuenta = useGuardarCuenta();
  const esNueva = registro === undefined;
  const formulario = useFormulario<FormularioCuenta>({
    partida: formularioDeCuenta(registro, finanzas.ajustes.moneda, hoy),
    esNuevo: esNueva,
    // Tocar un tipo para ver cómo queda, y cerrar, no es dejar algo a medias.
    loQueCuenta: (todo) =>
      esNueva && todo.nombre.trim() === '' && todo.inicial === null && todo.nota === ''
        ? null
        : todo,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { nombre, tipo, moneda, inicial, desde, nota } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);
  const comoSeLlama = (uno: TipoDeCuenta): string => t(`finanzas.tiposDeCuenta.${uno}`);

  const yaEstan = new Set(finanzas.cuentas.map((una) => una.nombre.toLowerCase()));
  const sugeridas =
    esNueva && nombre === '' && moneda === 'COP'
      ? DE_AQUI.map((una) => t(`finanzas.cuentas.sugeridas.${una}`)).filter(
          (una) => !yaEstan.has(una.toLowerCase()),
        )
      : [];

  const guardar = () =>
    intentar(async () => {
      await guardarCuenta.mutateAsync({
        ...(esNueva ? {} : { id: registro.id }),
        contenido: cuentaDe(valores, registro, comoSeLlama),
        marca,
      });
      await descartar();
      volver();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t(`finanzas.cuentas.${esNueva ? 'nueva' : 'una.cambiar'}`)}
      forma="formulario"
      alVolver={volver}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        alPulsar: () => void guardar(),
        cargando: enMarcha,
      }}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <Opciones
          titulo={t('finanzas.cuentas.escribir.tipo')}
          opciones={TIPOS_DE_CUENTA.map((valor) => ({ valor, etiqueta: comoSeLlama(valor) }))}
          valor={tipo}
          alElegir={(elegido) => cambiar({ tipo: elegido })}
        />
        <View style={{ gap: espaciado.sm }}>
          <CampoTexto
            etiqueta={t('finanzas.cuentas.escribir.nombre')}
            placeholder={comoSeLlama(tipo)}
            value={nombre}
            onChangeText={(escrito) => cambiar({ nombre: escrito })}
            maxLength={LARGO_DEL_NOMBRE}
            autoCapitalize="sentences"
          />
          {sugeridas.length === 0 ? null : (
            <Fichas>
              {sugeridas.map((una) => (
                <Ficha
                  key={una}
                  accion
                  icono={ASPECTO_DE_CUENTA.billetera.icono}
                  etiqueta={una}
                  alPulsar={() => cambiar({ nombre: una, tipo: 'billetera' })}
                />
              ))}
            </Fichas>
          )}
        </View>
        <CampoDinero
          grande
          conSigno
          etiqueta={t(`finanzas.cuentas.escribir.${esNueva ? 'cuantoHay' : 'conCuanto'}`)}
          valor={inicial}
          moneda={moneda}
          alCambiar={(valor) => cambiar({ inicial: valor })}
        />
        {esNueva ? (
          <Texto nivel="pie" tono="secundario">
            {t('finanzas.cuentas.escribir.desdeHoy')}
          </Texto>
        ) : (
          <>
            <CampoFecha
              etiqueta={t('finanzas.cuentas.escribir.desde')}
              valor={desde}
              cuando="pasado"
              obligatoria
              alCambiar={(dia) => cambiar({ desde: dia })}
            />
            <Texto nivel="pie" tono="secundario">
              {t('finanzas.cuentas.escribir.loDeAntes')}
            </Texto>
          </>
        )}
        {puedeCambiarDeMoneda(finanzas, registro?.id) ? (
          <ElegirMoneda
            valor={moneda}
            alElegir={(otra) =>
              cambiar({
                moneda: otra,
                inicial: inicial === null ? null : enOtraMoneda(inicial, moneda, otra),
              })
            }
          />
        ) : null}
        <CampoTexto
          etiqueta={t('finanzas.cuentas.una.nota')}
          opcional
          value={nota}
          onChangeText={(escrita) => cambiar({ nota: escrita })}
          maxLength={LARGO_DE_LA_NOTA}
          multiline
          lineas={2}
          autoCapitalize="sentences"
        />
        {esNueva ? (
          <View style={{ gap: espaciado.xs }}>
            <Texto nivel="pie" tono="secundario">
              {t('finanzas.cuentas.escribir.tarjeta')}
            </Texto>
            <BotonDeSalida
              variante="texto"
              etiqueta={t('finanzas.cuentas.escribir.irADeudas')}
              onPress={() => ir({ nombre: 'escribir', clave: claveDe('deuda') })}
            />
          </View>
        ) : null}
        <NotaPrivada texto={t('finanzas.cuentas.escribir.privada')} />
      </Desplazable>
    </PantallaBase>
  );
}
