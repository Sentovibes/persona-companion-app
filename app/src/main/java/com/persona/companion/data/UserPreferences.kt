package com.persona.companion.data

import android.content.Context
import android.content.SharedPreferences
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import com.persona.companion.utils.DayPlanner
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow

class UserPreferences(context: Context) {
    private val prefs: SharedPreferences = context.getSharedPreferences("user_prefs", Context.MODE_PRIVATE)
    private val gson = Gson()
    
    // Dark mode
    fun isDarkMode(): Boolean = prefs.getBoolean("dark_mode", true)
    fun setDarkMode(enabled: Boolean) = prefs.edit().putBoolean("dark_mode", enabled).apply()

    // Reactive dark mode — emits whenever the value changes
    val darkModeFlow: Flow<Boolean> = callbackFlow {
        trySend(isDarkMode())
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "dark_mode") trySend(isDarkMode())
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }
    
    // Compact view
    fun isCompactView(): Boolean = prefs.getBoolean("compact_view", false)
    fun setCompactView(enabled: Boolean) = prefs.edit().putBoolean("compact_view", enabled).apply()
    
    // Favorites - Personas
    fun getFavoritePersonas(): Set<String> = prefs.getStringSet("favorite_personas", emptySet()) ?: emptySet()
    fun addFavoritePersona(personaId: String) {
        val favorites = getFavoritePersonas().toMutableSet()
        favorites.add(personaId)
        prefs.edit().putStringSet("favorite_personas", favorites).apply()
    }
    fun removeFavoritePersona(personaId: String) {
        val favorites = getFavoritePersonas().toMutableSet()
        favorites.remove(personaId)
        prefs.edit().putStringSet("favorite_personas", favorites).apply()
    }
    /** Cloud Sync: takes out hearts by their short names (p5r_Arsene). */
    fun removeFavorites(personas: Set<String>, enemies: Set<String>) {
        if (personas.isEmpty() && enemies.isEmpty()) return
        prefs.edit()
            .putStringSet("favorite_personas", getFavoritePersonas().filter { SyncTicks.shortName(it) !in personas }.toSet())
            .putStringSet("favorite_enemies", getFavoriteEnemies().filter { SyncTicks.shortName(it) !in enemies }.toSet())
            .apply()
    }

    fun isFavoritePersona(personaId: String): Boolean = getFavoritePersonas().contains(personaId)

    // Compendium Ownership (Registered Personas)
    fun getOwnedPersonas(): Set<String> =
        prefs.getStringSet("owned_personas", emptySet())?.toSet() ?: emptySet()

    fun isPersonaOwned(personaId: String): Boolean = getOwnedPersonas().contains(personaId)

    fun addOwnedPersona(personaId: String) {
        val owned = getOwnedPersonas().toMutableSet()
        if (owned.add(personaId)) {
            prefs.edit().putStringSet("owned_personas", owned).apply()
        }
    }

    fun removeOwnedPersona(personaId: String) {
        val owned = getOwnedPersonas().toMutableSet()
        if (owned.remove(personaId)) {
            prefs.edit().putStringSet("owned_personas", owned).apply()
        }
    }

    fun toggleOwnedPersona(personaId: String): Boolean {
        val owned = getOwnedPersonas().toMutableSet()
        val nowOwned = if (owned.contains(personaId)) {
            owned.remove(personaId)
            false
        } else {
            owned.add(personaId)
            true
        }
        prefs.edit().putStringSet("owned_personas", owned).apply()
        return nowOwned
    }

    val ownedPersonasFlow: Flow<Set<String>> = callbackFlow {
        trySend(getOwnedPersonas())
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "owned_personas") trySend(getOwnedPersonas())
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }
    
    // Favorites - Enemies
    fun getFavoriteEnemies(): Set<String> = prefs.getStringSet("favorite_enemies", emptySet()) ?: emptySet()
    fun addFavoriteEnemy(enemyId: String) {
        val favorites = getFavoriteEnemies().toMutableSet()
        favorites.add(enemyId)
        prefs.edit().putStringSet("favorite_enemies", favorites).apply()
    }
    fun removeFavoriteEnemy(enemyId: String) {
        val favorites = getFavoriteEnemies().toMutableSet()
        favorites.remove(enemyId)
        prefs.edit().putStringSet("favorite_enemies", favorites).apply()
    }
    fun isFavoriteEnemy(enemyId: String): Boolean = getFavoriteEnemies().contains(enemyId)
    
    // Recently viewed - Personas
    fun getRecentPersonas(): List<RecentItem> {
        val json = prefs.getString("recent_personas", "[]") ?: "[]"
        val type = TypeToken.getParameterized(List::class.java, RecentItem::class.java).type
        return gson.fromJson(json, type) ?: emptyList()
    }
    fun addRecentPersona(seriesId: String, gameId: String, personaName: String) {
        val recents = getRecentPersonas().toMutableList()
        val item = RecentItem(seriesId, gameId, personaName, System.currentTimeMillis())
        recents.removeAll { it.name == personaName && it.gameId == gameId }
        recents.add(0, item)
        if (recents.size > 50) recents.removeAt(recents.lastIndex)
        prefs.edit().putString("recent_personas", gson.toJson(recents)).apply()
    }
    
    // Recently viewed - Enemies
    fun getRecentEnemies(): List<RecentItem> {
        val json = prefs.getString("recent_enemies", "[]") ?: "[]"
        val type = TypeToken.getParameterized(List::class.java, RecentItem::class.java).type
        val saved: List<RecentItem> = gson.fromJson(json, type) ?: emptyList()
        // Older versions saved "persona" as the series
        return saved.map { it.copy(seriesId = it.gameId.take(2)) }
    }
    fun addRecentEnemy(seriesId: String, gameId: String, enemyName: String) {
        val recents = getRecentEnemies().toMutableList()
        val item = RecentItem(seriesId, gameId, enemyName, System.currentTimeMillis())
        recents.removeAll { it.name == enemyName && it.gameId == gameId }
        recents.add(0, item)
        if (recents.size > 50) recents.removeAt(recents.lastIndex)
        prefs.edit().putString("recent_enemies", gson.toJson(recents)).apply()
    }
    
    // P3P Protagonist selection (Male MC or FeMC)
    enum class P3PProtagonist {
        MALE,
        FEMC
    }
    
    fun getP3PProtagonist(): P3PProtagonist {
        val value = prefs.getString("p3p_protagonist", "MALE") ?: "MALE"
        return try {
            P3PProtagonist.valueOf(value)
        } catch (e: Exception) {
            P3PProtagonist.MALE
        }
    }
    
    fun setP3PProtagonist(protagonist: P3PProtagonist) {
        prefs.edit().putString("p3p_protagonist", protagonist.name).apply()
    }
    
    // Anti-Spoiler / No Spoilers Mode
    fun isNoSpoilersMode(): Boolean = prefs.getBoolean("no_spoilers_mode", false)
    fun setNoSpoilersMode(enabled: Boolean) = prefs.edit().putBoolean("no_spoilers_mode", enabled).apply()

    val noSpoilersModeFlow: Flow<Boolean> = callbackFlow {
        trySend(isNoSpoilersMode())
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "no_spoilers_mode") trySend(isNoSpoilersMode())
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }

    // Spoilers the player chose to reveal stay revealed until reset in Settings.
    fun getRevealedSpoilers(): Set<String> =
        prefs.getStringSet("revealed_spoilers", emptySet())?.toSet() ?: emptySet()

    fun revealSpoiler(key: String) {
        val current = getRevealedSpoilers().toMutableSet()
        if (current.add(key)) prefs.edit().putStringSet("revealed_spoilers", current).apply()
    }

    fun clearRevealedSpoilers() = prefs.edit().remove("revealed_spoilers").apply()

    val revealedSpoilersFlow: Flow<Set<String>> = callbackFlow {
        trySend(getRevealedSpoilers())
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "revealed_spoilers" || key == null) trySend(getRevealedSpoilers())
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }

    // Default Game for Series (P3, P4, P5 or "none" for game selection screen)
    fun getDefaultGame(seriesId: String): String {
        return prefs.getString("default_game_$seriesId", "none") ?: "none"
    }

    fun setDefaultGame(seriesId: String, gameId: String) {
        prefs.edit().putString("default_game_$seriesId", gameId).apply()
    }

    // Skill planner - "My level" per game, 0 for no limit
    fun getSkillPlannerLevels(): Map<String, Int> {
        val type = TypeToken.getParameterized(Map::class.java, String::class.java, Integer::class.java).type
        return try {
            gson.fromJson<Map<String, Int>>(prefs.getString("skill_planner_level", "{}"), type) ?: emptyMap()
        } catch (_: Exception) {
            emptyMap()
        }
    }

    fun getSkillPlannerLevel(gameId: String): Int = getSkillPlannerLevels()[gameId]?.takeIf { it in 1..99 } ?: 0

    fun setSkillPlannerLevel(gameId: String, level: Int) {
        val levels = getSkillPlannerLevels().toMutableMap()
        if (level in 1..99) levels[gameId] = level else levels.remove(gameId)
        prefs.edit().putString("skill_planner_level", gson.toJson(levels)).apply()
    }

    // Route planner - pace, dungeon days and links left out, per game (and route in P3P)
    data class RoutePrefs(val pace: String = "best", val dungeonDays: Int = 2, val skip: List<String> = emptyList())

    private fun getAllRoutePrefs(): Map<String, RoutePrefs> {
        val type = TypeToken.getParameterized(Map::class.java, String::class.java, RoutePrefs::class.java).type
        return try {
            gson.fromJson<Map<String, RoutePrefs>>(prefs.getString("route_prefs", "{}"), type) ?: emptyMap()
        } catch (_: Exception) {
            emptyMap()
        }
    }

    // Fusion shopping lists, one per game and playthrough. They stay on this device.
    private fun getFusionLists(): Map<String, com.persona.companion.models.FusionListSave> {
        val type = TypeToken.getParameterized(Map::class.java, String::class.java, com.persona.companion.models.FusionListSave::class.java).type
        return runCatching { gson.fromJson<Map<String, com.persona.companion.models.FusionListSave>>(prefs.getString("fusion_lists", "{}"), type) }.getOrNull().orEmpty()
    }

    fun getFusionList(key: String): com.persona.companion.models.FusionListSave = getFusionLists()[key] ?: com.persona.companion.models.FusionListSave()

    fun setFusionList(key: String, list: com.persona.companion.models.FusionListSave) {
        val all = getFusionLists().toMutableMap()
        if (list.targets.isNullOrEmpty()) all.remove(key) else all[key] = list
        prefs.edit().putString("fusion_lists", gson.toJson(all)).apply()
    }

    fun getRoutePrefs(gameId: String): RoutePrefs = getAllRoutePrefs()[getSocialLinkKey(gameId, "route")] ?: RoutePrefs()

    fun setRoutePrefs(gameId: String, value: RoutePrefs) {
        val all = getAllRoutePrefs() + (getSocialLinkKey(gameId, "route") to value)
        prefs.edit().putString("route_prefs", gson.toJson(all)).apply()
    }

    // Customize Today - sections, goals and ending, per game (and route in P3P)
    fun getAllTodayPrefs(): Map<String, com.persona.companion.models.TodayPrefs> {
        val type = TypeToken.getParameterized(Map::class.java, String::class.java, com.persona.companion.models.TodayPrefs::class.java).type
        return runCatching { gson.fromJson<Map<String, com.persona.companion.models.TodayPrefs>>(prefs.getString("today_prefs", "{}"), type) }
            .getOrNull().orEmpty().mapValues { (_, value) -> com.persona.companion.utils.TodayPlan.clean(value) }
    }

    fun getTodayPrefs(gameId: String): com.persona.companion.models.TodayPrefs =
        getAllTodayPrefs()[getSocialLinkKey(gameId, "today")] ?: com.persona.companion.models.TodayPrefs()

    fun setTodayPrefs(gameId: String, value: com.persona.companion.models.TodayPrefs) = restoreTodayPrefs(mapOf(getSocialLinkKey(gameId, "today") to value))

    /** Adds settings from a backup. A game's settings that are in it replace the saved ones. */
    fun restoreTodayPrefs(values: Map<String, com.persona.companion.models.TodayPrefs>) {
        if (values.isEmpty()) return
        val all = getAllTodayPrefs() + values.mapValues { (_, value) -> com.persona.companion.utils.TodayPlan.clean(value) }
        prefs.edit().putString("today_prefs", gson.toJson(all)).apply()
    }

    // Persona Build Planner - saved builds by "game/persona": role and chosen skills
    data class SavedBuild(val role: String = "balanced", val skills: List<String>? = null)

    fun getPersonaBuilds(): Map<String, SavedBuild> {
        val type = TypeToken.getParameterized(Map::class.java, String::class.java, SavedBuild::class.java).type
        return try {
            gson.fromJson<Map<String, SavedBuild>>(prefs.getString("persona_builds", "{}"), type) ?: emptyMap()
        } catch (_: Exception) {
            emptyMap()
        }
    }

    fun getPersonaBuild(gameId: String, persona: String): SavedBuild? = getPersonaBuilds()["$gameId/$persona"]

    fun setPersonaBuild(gameId: String, persona: String, build: SavedBuild?) {
        val builds = getPersonaBuilds().toMutableMap()
        if (build == null) builds.remove("$gameId/$persona") else builds["$gameId/$persona"] = build
        prefs.edit().putString("persona_builds", gson.toJson(builds)).apply()
    }

    /** Adds builds from a backup or Cloud Sync. A build saved for the same Persona is replaced. */
    fun restorePersonaBuilds(builds: Map<String, SavedBuild>) {
        if (builds.isNotEmpty()) prefs.edit().putString("persona_builds", gson.toJson(getPersonaBuilds() + builds)).apply()
    }

    // What's New version tracking
    fun getLastSeenVersionCode(): Int = prefs.getInt("last_seen_version_code", 0)
    fun setLastSeenVersionCode(versionCode: Int) = prefs.edit().putInt("last_seen_version_code", versionCode).apply()

    // Social Links / Confidants - Pinned & Maxed tracking
    fun getSocialLinkKey(gameId: String, arcana: String): String {
        return if (gameId == "p3p") {
            "p3p_${getP3PProtagonist().name.lowercase()}_$arcana"
        } else {
            "${gameId}_$arcana"
        }
    }

    fun getPinnedSocialLinks(): Set<String> =
        prefs.getStringSet("pinned_social_links", emptySet())?.toSet() ?: emptySet()

    fun isSocialLinkPinned(key: String): Boolean = getPinnedSocialLinks().contains(key)

    fun togglePinSocialLink(key: String): Boolean {
        val current = getPinnedSocialLinks().toMutableSet()
        val nowPinned = if (current.contains(key)) {
            current.remove(key)
            false
        } else {
            current.add(key)
            true
        }
        prefs.edit().putStringSet("pinned_social_links", current).apply()
        return nowPinned
    }

    fun addPinnedSocialLink(key: String) {
        val current = getPinnedSocialLinks().toMutableSet()
        if (current.add(key)) {
            prefs.edit().putStringSet("pinned_social_links", current).apply()
        }
    }

    val pinnedSocialLinksFlow: Flow<Set<String>> = callbackFlow {
        trySend(getPinnedSocialLinks())
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "pinned_social_links") trySend(getPinnedSocialLinks())
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }

    fun getMaxedSocialLinks(): Set<String> =
        prefs.getStringSet("maxed_social_links", emptySet())?.toSet() ?: emptySet()

    fun isSocialLinkMaxed(key: String): Boolean = getMaxedSocialLinks().contains(key)

    fun toggleMaxedSocialLink(key: String): Boolean {
        val current = getMaxedSocialLinks().toMutableSet()
        val nowMaxed = if (current.contains(key)) {
            current.remove(key)
            false
        } else {
            current.add(key)
            true
        }
        if (nowMaxed) {
            val pinned = getPinnedSocialLinks().toMutableSet()
            if (pinned.remove(key)) {
                prefs.edit().putStringSet("pinned_social_links", pinned).apply()
            }
        }
        prefs.edit().putStringSet("maxed_social_links", current).apply()
        if (!nowMaxed && getSocialLinkRanks()[key] == 10) {
            setSocialLinkRank(key, 9)
        }
        return nowMaxed
    }

    fun addMaxedSocialLink(key: String) {
        val current = getMaxedSocialLinks().toMutableSet()
        if (current.add(key)) {
            prefs.edit().putStringSet("maxed_social_links", current).apply()
        }
    }

    val maxedSocialLinksFlow: Flow<Set<String>> = callbackFlow {
        trySend(getMaxedSocialLinks())
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "maxed_social_links") trySend(getMaxedSocialLinks())
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }

    // Social Links / Confidants - Rank 1..10 tracking
    fun getSocialLinkRanks(): Map<String, Int> = levels("social_link_ranks")

    private fun levels(name: String): Map<String, Int> {
        val json = prefs.getString(name, "{}") ?: "{}"
        val type = TypeToken.getParameterized(Map::class.java, String::class.java, Integer::class.java).type
        return try {
            gson.fromJson<Map<String, Int>>(json, type) ?: emptyMap()
        } catch (_: Exception) {
            emptyMap()
        }
    }

    fun getSocialLinkRank(key: String): Int {
        if (isSocialLinkMaxed(key)) return 10
        return (getSocialLinkRanks()[key] ?: 0).coerceIn(0, 10)
    }

    fun setSocialLinkRank(key: String, rank: Int) {
        val clamped = rank.coerceIn(0, 10)
        val ranks = getSocialLinkRanks().toMutableMap()
        if (clamped == 0) {
            ranks.remove(key)
        } else {
            ranks[key] = clamped
        }
        prefs.edit().putString("social_link_ranks", gson.toJson(ranks)).apply()

        val maxed = getMaxedSocialLinks().toMutableSet()
        if (clamped == 10) {
            if (maxed.add(key)) {
                prefs.edit().putStringSet("maxed_social_links", maxed).apply()
            }
            val pinned = getPinnedSocialLinks().toMutableSet()
            if (pinned.remove(key)) {
                prefs.edit().putStringSet("pinned_social_links", pinned).apply()
            }
        } else if (maxed.remove(key)) {
            prefs.edit().putStringSet("maxed_social_links", maxed).apply()
        }
    }

    /** Restores a backed-up rank without lowering current progress. */
    fun restoreSocialLinkRank(key: String, rank: Int) {
        if (rank > getSocialLinkRank(key)) setSocialLinkRank(key, rank)
    }

    // Social stats, such as "p5r_Charm" to 3. Level 1 is where everyone starts and is not saved.
    fun getSocialStats(): Map<String, Int> = levels("social_stats")

    fun setSocialStat(key: String, level: Int) {
        val stats = getSocialStats().toMutableMap()
        if (level < 2) stats.remove(key) else stats[key] = level
        prefs.edit().putString("social_stats", gson.toJson(stats)).apply()
    }

    /** Restores backed-up stats without lowering current ones. */
    fun restoreSocialStats(stats: Map<String, Int>) {
        val now = getSocialStats()
        stats.forEach { (key, level) -> if (level > (now[key] ?: 1)) setSocialStat(key, level) }
    }

    val socialStatsFlow: Flow<Map<String, Int>> = callbackFlow {
        trySend(getSocialStats())
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "social_stats") trySend(getSocialStats())
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }

    val socialLinkRanksFlow: Flow<Map<String, Int>> = callbackFlow {
        trySend(getSocialLinkRanks())
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "social_link_ranks" || key == "maxed_social_links") {
                trySend(getSocialLinkRanks())
            }
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }

    // Day-by-Day Guide - Completed Tasks tracking
    fun getCompletedDayTasks(): Set<String> =
        prefs.getStringSet("completed_day_tasks", emptySet()).orEmpty()
            .map { DayPlanner.migrateDayKey(it) }
            .toSet()

    fun isDayTaskCompleted(key: String): Boolean = getCompletedDayTasks().contains(key)

    fun toggleDayTask(key: String): Boolean {
        val current = getCompletedDayTasks().toMutableSet()
        val nowCompleted = if (current.contains(key)) {
            current.remove(key)
            false
        } else {
            current.add(key)
            true
        }
        prefs.edit().putStringSet("completed_day_tasks", current).apply()
        return nowCompleted
    }

    fun addCompletedDayTask(key: String) {
        val current = getCompletedDayTasks().toMutableSet()
        if (current.add(DayPlanner.migrateDayKey(key))) {
            prefs.edit().putStringSet("completed_day_tasks", current).apply()
        }
    }

    val completedDayTasksFlow: Flow<Set<String>> = callbackFlow {
        trySend(getCompletedDayTasks())
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "completed_day_tasks") trySend(getCompletedDayTasks())
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }

    // Dungeon guides - finished areas
    fun getDungeonSteps(): Set<String> = prefs.getStringSet("dungeon_steps", emptySet()).orEmpty().toSet()

    fun setDungeonSteps(keys: Collection<String>, done: Boolean) {
        val current = getDungeonSteps()
        val next = if (done) current + keys else current - keys.toSet()
        if (next != current) prefs.edit().putStringSet("dungeon_steps", next).apply()
    }

    val dungeonStepsFlow: Flow<Set<String>> = callbackFlow {
        trySend(getDungeonSteps())
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "dungeon_steps") trySend(getDungeonSteps())
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }

    // Day-by-Day Guide - the in-game date the player is on, per game
    fun getCurrentDays(): Map<String, String> {
        val json = prefs.getString("current_days", "{}") ?: "{}"
        val type = TypeToken.getParameterized(Map::class.java, String::class.java, String::class.java).type
        return try {
            gson.fromJson<Map<String, String>>(json, type) ?: emptyMap()
        } catch (_: Exception) {
            emptyMap()
        }
    }

    fun setCurrentDay(gameId: String, date: String) {
        val normalized = DayPlanner.normalizeDate(date) ?: return
        val days = getCurrentDays().toMutableMap()
        days[gameId] = normalized
        prefs.edit().putString("current_days", gson.toJson(days)).apply()
    }

    /** Restores a backed-up date without moving the player back. */
    fun restoreCurrentDay(gameId: String, date: String) {
        val restored = DayPlanner.ordinal(date) ?: return
        val current = getCurrentDays()[gameId]?.let { DayPlanner.ordinal(it) }
        if (current == null || restored > current) setCurrentDay(gameId, date)
    }

    val currentDaysFlow: Flow<Map<String, String>> = callbackFlow {
        trySend(getCurrentDays())
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == "current_days") trySend(getCurrentDays())
        }
        prefs.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }

    // Playthrough slots - everything that belongs to a save file, for all games
    fun readProgress() = LiveProgress(
        ownedPersonas = getOwnedPersonas(),
        completedQuests = prefs.getStringSet("completed_quests", emptySet())?.toSet() ?: emptySet(),
        pinnedSocialLinks = getPinnedSocialLinks(),
        maxedSocialLinks = getMaxedSocialLinks(),
        socialLinkRanks = getSocialLinkRanks(),
        socialStats = getSocialStats(),
        completedDayTasks = getCompletedDayTasks(),
        dungeonSteps = getDungeonSteps(),
        currentDays = getCurrentDays()
    )

    /** One write to disk, so it happens completely or not at all. Returns false if it failed. */
    fun writeProgress(progress: LiveProgress): Boolean = prefs.edit()
        .putStringSet("owned_personas", progress.ownedPersonas)
        .putStringSet("completed_quests", progress.completedQuests)
        .putStringSet("pinned_social_links", progress.pinnedSocialLinks)
        .putStringSet("maxed_social_links", progress.maxedSocialLinks)
        .putString("social_link_ranks", gson.toJson(progress.socialLinkRanks))
        .putString("social_stats", gson.toJson(progress.socialStats))
        .putStringSet("completed_day_tasks", progress.completedDayTasks)
        .putStringSet("dungeon_steps", progress.dungeonSteps)
        .putString("current_days", gson.toJson(progress.currentDays))
        .commit()

    data class RecentItem(
        val seriesId: String,
        val gameId: String,
        val name: String,
        val timestamp: Long
    )
}

