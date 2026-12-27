package com.persona.companion.utils

import android.content.Context
import android.util.Log
import com.google.gson.Gson
import com.google.gson.JsonParser
import com.google.gson.JsonSyntaxException
import com.google.gson.reflect.TypeToken
import com.persona.companion.models.*

private const val TAG = "JsonLoader"

object JsonLoader {
    private val gson = Gson()

    /** P3R's compendium data has no DLC mark. The same names are in docs/app.js. */
    val P3R_DLC = setOf(
        "Arsene", "Captain Kidd", "Zorro", "Carmen", "Goemon", "Johanna", "Milady", "Robin Hood", "Cendrillon", "Satanael",
        "Seiten Taisei A", "Mercurius", "Hecate", "Kamu Susano-o", "Anat", "Astarte", "Loki A", "Vanadis", "Izanagi",
        "Magatsu-Izanagi", "Kaguya"
    )

    fun loadPersonas(context: Context, path: String): List<Persona> {
        return try {
            Log.d(TAG, "Loading personas from stream: $path")
            val jsonElement = context.assets.open(path).bufferedReader().use { reader ->
                JsonParser.parseReader(reader)
            }

            val personas = if (jsonElement.isJsonArray) {
                val type = TypeToken.getParameterized(List::class.java, Persona::class.java).type
                val personaList: List<Persona> = gson.fromJson(jsonElement, type) ?: emptyList()
                personaList.sortedBy { it.level ?: 0 }
            } else if (jsonElement.isJsonObject) {
                val type = TypeToken.getParameterized(Map::class.java, String::class.java, Persona::class.java).type
                val personaMap: Map<String, Persona> = gson.fromJson(jsonElement, type) ?: emptyMap()
                personaMap.map { (name, persona) ->
                    persona.copy(
                        name = name,
                        isP5Data = path.contains("persona5/"),
                        isDlc = if (path.endsWith("reload_personas.json") && name in P3R_DLC) true else persona.isDlc
                    )
                }.sortedBy { it.level ?: 0 }
            } else {
                emptyList()
            }

            if (personas.isEmpty()) {
                throw Exception("Parsed 0 personas from $path")
            }
            personas
        } catch (e: JsonSyntaxException) {
            Log.e(TAG, "JSON syntax error in '$path': ${e.message}", e)
            throw Exception("JSON syntax error: ${e.message}")
        } catch (e: Exception) {
            Log.e(TAG, "General error loading personas from '$path': ${e.message}", e)
            throw e
        }
    }

    fun loadEnemies(context: Context, path: String): List<Enemy> {
        return try {
            context.assets.open(path).bufferedReader().use { reader ->
                val type = TypeToken.getParameterized(List::class.java, Enemy::class.java).type
                val enemies: List<Enemy> = gson.fromJson(reader, type) ?: emptyList()
                enemies.sortedBy { it.level }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading enemies from '$path': ${e.message}", e)
            emptyList()
        }
    }

    fun loadBosses(context: Context, path: String): BossData {
        return try {
            context.assets.open(path).bufferedReader().use { reader ->
                gson.fromJson(reader, BossData::class.java) ?: BossData(emptyList(), emptyList())
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading bosses from '$path': ${e.message}", e)
            BossData(emptyList(), emptyList())
        }
    }

    fun loadRequests(context: Context, path: String): List<Request> {
        return try {
            context.assets.open(path).bufferedReader().use { reader ->
                val type = TypeToken.getParameterized(List::class.java, Request::class.java).type
                gson.fromJson(reader, type) ?: emptyList()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading requests from '$path': ${e.message}", e)
            emptyList()
        }
    }

    fun loadNewsUpdates(context: Context, path: String): List<NewsUpdate> {
        return try {
            context.assets.open(path).bufferedReader().use { reader ->
                val type = TypeToken.getParameterized(List::class.java, NewsUpdate::class.java).type
                gson.fromJson(reader, type) ?: emptyList()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading news updates from '$path': ${e.message}", e)
            emptyList()
        }
    }

    fun loadQuestGuides(context: Context, path: String): List<QuestGuideGiver> {
        return try {
            context.assets.open(path).bufferedReader().use { reader ->
                val type = TypeToken.getParameterized(List::class.java, QuestGuideGiver::class.java).type
                gson.fromJson(reader, type) ?: emptyList()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading quest guides from '$path': ${e.message}", e)
            emptyList()
        }
    }

    fun loadDungeons(context: Context, gameId: String): List<com.persona.companion.models.Dungeon> = try {
        context.assets.open("data/dungeons/$gameId.json").bufferedReader()
            .use { gson.fromJson(it, Array<com.persona.companion.models.Dungeon>::class.java) }.toList()
    } catch (e: Exception) {
        Log.e(TAG, "Error loading dungeons for '$gameId': ${e.message}", e)
        emptyList()
    }

    fun loadBossGuides(context: Context, path: String): List<BossGuideGame> {
        return try {
            context.assets.open(path).bufferedReader().use { reader ->
                val type = TypeToken.getParameterized(List::class.java, BossGuideGame::class.java).type
                gson.fromJson(reader, type) ?: emptyList()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading boss guides from '$path': ${e.message}", e)
            emptyList()
        }
    }

    fun loadTvQuizzes(context: Context, gameId: String): List<com.persona.companion.models.TvQuiz> {
        if (gameId != "p5" && gameId != "p5r") return emptyList()
        return try {
            context.assets.open("data/classroom/p5_tv_quiz_answers.json").bufferedReader().use { reader ->
                gson.fromJson(reader, com.persona.companion.models.TvQuizFile::class.java)?.quizzes.orEmpty()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading TV quizzes: ${e.message}", e)
            emptyList()
        }
    }

    fun loadCrosswords(context: Context, gameId: String): List<CrosswordPuzzle> {
        // The puzzles are Royal's; the original P5 has a different set
        if (gameId != "p5r") return emptyList()
        return try {
            context.assets.open("data/classroom/p5_crossword_answers.json").bufferedReader().use { reader ->
                val type = TypeToken.getParameterized(List::class.java, CrosswordPuzzle::class.java).type
                gson.fromJson(reader, type) ?: emptyList()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading crosswords: ${e.message}", e)
            emptyList()
        }
    }

    /** The game's endings, from data/guides/endings.json */
    fun loadEndings(context: Context, gameId: String): List<EndingGuide> {
        return try {
            context.assets.open("data/guides/endings.json").bufferedReader().use { reader ->
                val list = TypeToken.getParameterized(List::class.java, EndingGuide::class.java).type
                val type = TypeToken.getParameterized(Map::class.java, String::class.java, list).type
                gson.fromJson<Map<String, List<EndingGuide>>>(reader, type)?.get(gameId).orEmpty()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading endings: ${e.message}", e)
            emptyList()
        }
    }

    fun loadLinkRules(context: Context, gameId: String): LinkRules? {
        return try {
            context.assets.open("data/guides/link_deadlines.json").bufferedReader().use { reader ->
                val type = TypeToken.getParameterized(Map::class.java, String::class.java, LinkRules::class.java).type
                gson.fromJson<Map<String, LinkRules>>(reader, type)?.get(gameId)
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading link deadlines: ${e.message}", e)
            null
        }
    }

    @Volatile
    private var spoilerDates: Map<String, SpoilerDates>? = null

    /** Read once and kept, so lists can ask for it freely. */
    fun loadSpoilerDates(context: Context): Map<String, SpoilerDates> {
        spoilerDates?.let { return it }
        return try {
            context.assets.open("data/guides/spoiler_dates.json").bufferedReader().use { reader ->
                val type = TypeToken.getParameterized(Map::class.java, String::class.java, SpoilerDates::class.java).type
                (gson.fromJson<Map<String, SpoilerDates>>(reader, type) ?: emptyMap()).also { spoilerDates = it }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading spoiler dates: ${e.message}", e)
            emptyMap()
        }
    }

    fun loadDayGuides(context: Context, path: String): List<DayGuideGame> {
        return try {
            context.assets.open(path).bufferedReader().use { reader ->
                val type = TypeToken.getParameterized(List::class.java, DayGuideGame::class.java).type
                gson.fromJson(reader, type) ?: emptyList()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading day guides from '$path': ${e.message}", e)
            emptyList()
        }
    }

    @Volatile private var socialStats: com.persona.companion.models.SocialStatsData? = null

    /** Which stats each link asks for. Read once: the Links list, every link and Today use it. */
    fun loadSocialStats(context: Context, path: String = "data/guides/social_stats.json"): com.persona.companion.models.SocialStatsData =
        socialStats ?: try {
            context.assets.open(path).bufferedReader()
                .use { gson.fromJson(it, com.persona.companion.models.SocialStatsData::class.java) }
                .also { socialStats = it }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading social stats from '$path': ${e.message}", e)
            com.persona.companion.models.SocialStatsData()
        }

    /** The questions and answers on the Help page. */
    fun loadHelp(context: Context, path: String = "data/guides/faq.json"): com.persona.companion.models.HelpPage {
        return try {
            context.assets.open(path).bufferedReader().use { gson.fromJson(it, com.persona.companion.models.HelpPage::class.java) }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading help from '$path': ${e.message}", e)
            com.persona.companion.models.HelpPage()
        }
    }

    /** Party member builds by game id. */
    fun loadTeammates(context: Context, path: String = "data/guides/teammates.json"): Map<String, com.persona.companion.models.TeammateGuide> {
        return try {
            context.assets.open(path).bufferedReader().use { reader ->
                val type = TypeToken.getParameterized(
                    Map::class.java, String::class.java, com.persona.companion.models.TeammateGuide::class.java
                ).type
                gson.fromJson(reader, type) ?: emptyMap()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error loading teammates from '$path': ${e.message}", e)
            emptyMap()
        }
    }
}
