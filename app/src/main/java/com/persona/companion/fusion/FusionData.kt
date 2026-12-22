package com.persona.companion.fusion

import android.content.Context
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import com.persona.companion.models.FusionChart
import com.persona.companion.models.GemChart
import com.persona.companion.utils.JsonLoader

/** Where each game's fusion data lives, and how to read it. */
object FusionData {
    fun chartPath(gameId: String): String? = when (gameId) {
        "p3fes" -> "data/fusion-charts/p3-fusion-chart.json"
        "p3p" -> "data/fusion-charts/p3p-fusion-chart.json"
        "p3r" -> "data/fusion-charts/p3r-fusion-chart.json"
        "p4" -> "data/fusion-charts/p4-base-fusion-chart.json"
        "p4g" -> "data/fusion-charts/p4-fusion-chart.json"
        "p5" -> "data/fusion-charts/p5-base-fusion-chart.json"
        "p5r" -> "data/fusion-charts/p5-fusion-chart.json"
        else -> null
    }

    fun specialPath(gameId: String): String? = when (gameId) {
        "p3fes", "p3p" -> "data/special-fusions/p3-special.json"
        "p3r" -> "data/special-fusions/p3r-special.json"
        "p4", "p4g" -> "data/special-fusions/p4-special.json"
        "p5" -> "data/special-fusions/p5-special.json"
        "p5r" -> "data/special-fusions/p5r-special.json"
        else -> null
    }

    fun gemPath(gameId: String): String? =
        if (gameId == "p5" || gameId == "p5r") "data/fusion-charts/$gameId-gem-chart.json" else null

    /** P3R, P5 and P5R use a triangular chart. */
    fun isTriangular(gameId: String): Boolean = gameId in listOf("p3r", "p5", "p5r")

    /** DLC Personas by name, for data without its own mark. */
    fun dlcNames(gameId: String): Set<String> = when (gameId) {
        "p3r" -> JsonLoader.P3R_DLC
        "p5" -> P5_DLC
        "p5r" -> P5_DLC + setOf(
            "Orpheus F", "Orpheus F Picaro", "Raoul", "Athena", "Athena Picaro",
            "Izanagi-no-Okami", "Izanagi-no-Okami Picaro"
        )
        else -> emptySet()
    }

    private val P5_DLC = setOf("Izanagi", "Orpheus", "Ariadne", "Asterius", "Thanatos", "Magatsu-Izanagi", "Kaguya", "Tsukiyomi", "Messiah")
        .flatMap { listOf(it, "$it Picaro") }.toSet()

    fun parseChart(json: String): FusionChart? = Gson().fromJson(json, FusionChart::class.java)
    fun parseGems(json: String): GemChart? = Gson().fromJson(json, GemChart::class.java)
    fun parseSpecials(json: String): Map<String, List<List<String>>> {
        val innerList = TypeToken.getParameterized(List::class.java, String::class.java).type
        val outerList = TypeToken.getParameterized(List::class.java, innerList).type
        return Gson().fromJson(json, TypeToken.getParameterized(Map::class.java, String::class.java, outerList).type) ?: emptyMap()
    }

    /** Three-way recipes for Personas that few two-way fusions make: game, Persona, recipes. tools/build-three-way.mjs writes it. */
    const val THREE_WAY = "data/fusion-charts/three-way.json"
    fun parseThreeWay(json: String): Map<String, Map<String, List<List<String>>>> {
        val recipes = TypeToken.getParameterized(List::class.java, TypeToken.getParameterized(List::class.java, String::class.java).type).type
        val game = TypeToken.getParameterized(Map::class.java, String::class.java, recipes).type
        return Gson().fromJson(json, TypeToken.getParameterized(Map::class.java, String::class.java, game).type) ?: emptyMap()
    }

    fun loadThreeWay(context: Context): Map<String, Map<String, List<List<String>>>> = read(context, THREE_WAY, ::parseThreeWay).orEmpty()

    private fun <T> read(context: Context, path: String, parse: (String) -> T): T? =
        runCatching { parse(context.assets.open(path).bufferedReader().use { it.readText() }) }.getOrNull()

    fun loadChart(context: Context, path: String): FusionChart? = read(context, path, ::parseChart)
    fun loadGems(context: Context, path: String): GemChart? = read(context, path, ::parseGems)
    fun loadSpecials(context: Context, path: String): Map<String, List<List<String>>> = read(context, path, ::parseSpecials).orEmpty()
}
