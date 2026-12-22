package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.persona.companion.models.Enemy
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** Every enemy finds its picture, in the same folder the website uses. */
class PicturesTest {
    private val assets = generateSequence(File("").absoluteFile) { it.parentFile }.map { File(it, "app/src/main/assets") }.first { it.exists() }

    @Test
    fun everyEnemyHasAPicture() {
        val missing = games.flatMap { game ->
            val data = JsonParser.parseString(File(assets, "data/enemies/${game}_enemies.json").readText().removePrefix("\uFEFF"))
            val enemies = if (data.isJsonArray) data.asJsonArray.map { it.asJsonObject }
                else data.asJsonObject.entrySet().map { (name, e) -> e.asJsonObject.apply { addProperty("name", name) } }
            enemies.map { Gson().fromJson(it, Enemy::class.java) }
                .filterNot { File(assets, ImageUtils.getImagePath(it.pictureName, isEnemy = true, gameId = game)).exists() }
                .map { "$game ${it.name}" }
        }
        assertEquals(NO_PICTURE_YET, missing.sorted())
    }

    private companion object {
        val games = listOf("p3fes", "p3p", "p3r", "p4", "p4g", "p5", "p5r")
        val NO_PICTURE_YET = listOf(
            "p3fes ???", "p3fes Akihiko Sanada", "p3fes Junpei Iori", "p3fes Ken Amada", "p3fes Mitsuru Kirijo", "p3fes Yukari Takeba",
            "p3p Luck Guardian (Vision Quest)", "p3p Magic Guardians (Vision Quest)", "p3p Power Guardians (Vision Quest)",
            "p3p Resistance Guardians (Vision Quest)", "p3p Speed Guardian (Vision Quest)"
        )
    }
}
