package com.persona.companion.ui.theme

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color

/** How see-through the glass is. The middle one is the look it was designed for. */
enum class GlassStrength(val key: String, val label: String, internal val recipe: GlassRecipe) {
    LIGHT("light", "Light", GlassRecipe(
        card = 0.78f, pageLight = 0.60f, words = 0.88f, icons = 0.72f, edge = 0.92f, blur = 7f, vivid = 1.2f, bend = 0.6f, rim = 0.65f
    )),
    MEDIUM("medium", "Medium", GlassRecipe(
        card = 0.55f, pageLight = 1f, words = 0.76f, icons = 0.54f, edge = 0.84f, blur = 9f, vivid = 1.5f, bend = 1f, rim = 1f
    )),
    STRONG("strong", "Strong", GlassRecipe(
        card = 0.36f, pageLight = 1.25f, words = 0.60f, icons = 0.38f, edge = 0.72f, blur = 12f, vivid = 1.8f, bend = 1.5f, rim = 1.3f
    ))
}

/**
 * [card], [words], [icons] and [edge] are how solid cards, glass with words, glass with icons alone and the strip under the top
 * bar are. [blur] is in dp. The rest are factors: the page's coloured light, colour behind glass, the bend at the rim, the rim's light.
 */
internal data class GlassRecipe(
    val card: Float, val pageLight: Float, val words: Float, val icons: Float, val edge: Float,
    val blur: Float, val vivid: Float, val bend: Float, val rim: Float
)

/**
 * The look chosen in Settings: glass in three strengths, or normal, which is flat and solid. It belongs to the phone, so it is
 * neither synced nor backed up. Everything that draws glass reads it here, and the open page follows a change at once.
 */
object Look {
    var glass by mutableStateOf(true)
        private set
    var strength by mutableStateOf(GlassStrength.MEDIUM)
        private set

    internal val recipe: GlassRecipe get() = strength.recipe

    fun load(context: Context) {
        glass = prefs(context).getBoolean(GLASS, true)
        val saved = prefs(context).getString(STRENGTH, null)
        strength = GlassStrength.values().firstOrNull { it.key == saved } ?: GlassStrength.MEDIUM
    }

    fun setGlass(context: Context, on: Boolean) {
        prefs(context).edit().putBoolean(GLASS, on).apply()
        glass = on
    }

    fun setStrength(context: Context, to: GlassStrength) {
        prefs(context).edit().putString(STRENGTH, to.key).apply()
        strength = to
    }

    private const val GLASS = "glass_look"
    private const val STRENGTH = "glass_strength"
    private fun prefs(context: Context) = context.getSharedPreferences("app_settings", Context.MODE_PRIVATE)
}

/** What cards are made of: frosted, so the page's light shows through, or solid. */
val CardGlass: Color get() = if (Look.glass) Color(0xFF2C2C3A).copy(alpha = Look.recipe.card) else SurfaceCard
