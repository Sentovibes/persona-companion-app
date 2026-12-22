package com.persona.companion.utils

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import com.persona.companion.data.Playthroughs
import com.persona.companion.data.SeriesData
import com.persona.companion.fusion.FusionData
import com.persona.companion.models.Persona
import com.persona.companion.models.PlaythroughProgress

data class RecapStats(
    val personas: Int, val personasTotal: Int, val strongest: String?, val arcana: String?,
    val links: Int, val requests: Int, val requestsTotal: Int, val days: Int, val date: String?
)

/** One playthrough as a picture to share. docs/recap.js has the web version. */
object PlaythroughRecap {
    private val OWNED_PREFIX = Regex("^(?:p\\d_)?[a-z0-9]+_")

    /** [requests] are the names of the game's own requests, without Episode Aigis. */
    fun stats(gameId: String, progress: PlaythroughProgress, personas: List<Persona>, requests: List<String>): RecapStats {
        val dlc = FusionData.dlcNames(gameId)
        val owned = progress.ownedPersonas.map { it.replace(OWNED_PREFIX, "") }.filterNot { it.startsWith("aigis:") }.toSet()
        val have = personas.filter { it.name in owned }
        val done = progress.completedRequests.filter { it.isCompleted && !it.episodeAigis }.map { it.name }.toSet()
        return RecapStats(
            personas = have.size,
            // DLC only counts for people who have it, so 100% is possible either way
            personasTotal = personas.count { (it.isDlc != true && it.name !in dlc) || it.name in owned },
            strongest = have.sortedWith(compareByDescending<Persona> { it.level ?: 0 }.thenBy { it.name }).firstOrNull()?.name,
            arcana = have.groupingBy { it.arcana.orEmpty() }.eachCount().entries
                .sortedWith(compareByDescending<Map.Entry<String, Int>> { it.value }.thenBy { it.key }).firstOrNull()?.key,
            links = (progress.maxedSocialLinks + progress.socialLinkRanks.filterValues { it >= 10 }.keys).size,
            requests = requests.count { it in done },
            requestsTotal = requests.size,
            days = progress.completedDayTasks.size,
            date = progress.currentDay
        )
    }

    fun load(context: Context, seriesId: String, gameId: String, progress: PlaythroughProgress): RecapStats {
        val game = SeriesData.findGame(seriesId, gameId)
        val personas = game?.dataPath?.let { JsonLoader.loadPersonas(context, it) }.orEmpty()
        val requests = game?.requestPath?.let { JsonLoader.loadRequests(context, it) }.orEmpty()
            .filter { gameId != "p5" || it.royalOnly != true }.map { it.name }
        return stats(gameId, progress, personas, requests)
    }

    fun draw(context: Context, seriesId: String, gameId: String, gameTitle: String, slotName: String, s: RecapStats): Bitmap {
        val w = 1080; val h = 1350
        val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val accent = when (seriesId) { "p3" -> 0xFF1A6FCC.toInt(); "p4" -> 0xFFF5A800.toInt(); else -> 0xFFCC1A1A.toInt() }
        val ink = if (seriesId == "p4") 0xFF0D0D12.toInt() else 0xFFFFFFFF.toInt()
        val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        val display = Typeface.create("sans-serif-condensed", Typeface.BOLD)
        val body = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        canvas.drawColor(0xFF0D0D12.toInt())
        paint.color = accent
        canvas.drawPath(Path().apply { moveTo(0f, 0f); lineTo(w.toFloat(), 0f); lineTo(w.toFloat(), 560f); lineTo(0f, 700f); close() }, paint)

        fun text(value: String, x: Float, y: Float, size: Float, color: Int, face: Typeface, max: Float) {
            paint.typeface = face
            paint.color = color
            paint.textSize = size
            while (paint.textSize > 18f && paint.measureText(value) > max) paint.textSize -= 2f
            canvas.drawText(value, x, y, paint)
        }

        val portrait = s.strongest?.let { ImageUtils.loadImageFromAssets(context, ImageUtils.getImagePath(it, isEnemy = false, gameId = gameId)) }
        val side = if (portrait != null) 520f else w - 144f
        text(gameTitle.uppercase(), 72f, 150f, 92f, ink, display, side)
        text(slotName, 72f, 214f, 46f, ink, body, side)
        if (s.date != null) text("Reached ${Playthroughs.dateLabel(s.date)}", 72f, 276f, 38f, ink, body, side)
        if (portrait != null) {
            val scale = minOf(460f / portrait.width, 560f / portrait.height)
            val pw = portrait.width * scale; val ph = portrait.height * scale
            val left = w - 290f - pw / 2; val top = 80f + (560f - ph) / 2
            canvas.drawBitmap(portrait, null, RectF(left, top, left + pw, top + ph), paint)
        }
        if (s.strongest != null) {
            text("Strongest Persona", 72f, 416f, 32f, ink, body, side)
            text(s.strongest, 72f, 482f, 70f, ink, display, side)
        }
        fun of(n: Int, total: Int) = if (total > 0) "$n / $total" else "$n"
        listOf(
            of(s.personas, s.personasTotal) to "Personas registered",
            "${s.links}" to if (seriesId == "p5") "Confidants maxed" else "Social Links maxed",
            of(s.requests, s.requestsTotal) to "Requests done",
            "${s.days}" to "Days completed"
        ).forEachIndexed { i, (number, label) ->
            val x = 72f + (i % 2) * 486f; val y = 850f + (i / 2) * 200f
            text(number, x, y, 110f, 0xFFFFFFFF.toInt(), display, 440f)
            text(label, x, y + 52f, 36f, 0xFFA0A0B2.toInt(), body, 440f)
        }
        if (s.arcana != null) text("Most collected arcana: ${s.arcana}", 72f, 1206f, 36f, 0xFFECECF1.toInt(), body, w - 144f)
        paint.color = 0x33B4BEE6
        canvas.drawRect(72f, 1246f, w - 72f, 1248f, paint)
        text("Persona Companion", 72f, 1302f, 40f, 0xFFC9A45C.toInt(), display, w - 144f)
        return bitmap
    }
}
