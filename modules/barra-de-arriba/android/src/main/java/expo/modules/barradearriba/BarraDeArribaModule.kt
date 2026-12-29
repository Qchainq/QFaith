package expo.modules.barradearriba

import androidx.core.view.WindowInsetsControllerCompat
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * El color de la hora y los iconos de arriba, en Android 11.
 *
 * En esa versión React Native lo pide de la forma antigua (`systemUiVisibility`), y Android
 * deja de hacerle caso en cuanto algo usa la nueva (`WindowInsetsController`), que es la que
 * usan los botones de abajo. Aquí se pide de la nueva, y las dos barras se entienden.
 */
class BarraDeArribaModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BarraDeArriba")

    AsyncFunction("ponerOscura") { oscura: Boolean ->
      val ventana = appContext.currentActivity?.window ?: return@AsyncFunction
      WindowInsetsControllerCompat(ventana, ventana.decorView).isAppearanceLightStatusBars = oscura
    }.runOnQueue(Queues.MAIN)
  }
}
