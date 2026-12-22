package com.persona.companion.ui.viewmodels

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.persona.companion.data.AppPreferences
import com.persona.companion.data.PersonaRepository
import com.persona.companion.data.SeriesData
import com.persona.companion.data.SocialLinkLoader
import com.persona.companion.data.UserPreferences
import com.persona.companion.data.repositories.ItemRepository
import com.persona.companion.data.repositories.SkillRepository
import com.persona.companion.models.SearchCategory
import com.persona.companion.models.SearchResultItem
import com.persona.companion.navigation.Screen
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.SpoilerUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class GlobalSearchState(
    val query: String = "",
    val selectedCategory: SearchCategory? = null,
    val selectedGameId: String? = null, // null means all games
    val isNoSpoilersMode: Boolean = false,
    val isLoading: Boolean = false,
    val results: List<SearchResultItem> = emptyList()
)

class GlobalSearchViewModel(application: Application) : AndroidViewModel(application) {

    private val userPrefs = UserPreferences(application)
    private val appPrefs = AppPreferences(application)
    private val itemRepo = ItemRepository(application)
    private val skillRepo = SkillRepository(application)

    private val _state = MutableStateFlow(
        GlobalSearchState(
            isNoSpoilersMode = userPrefs.isNoSpoilersMode()
        )
    )
    val state: StateFlow<GlobalSearchState> = _state.asStateFlow()

    // Cached index of search items per game
    private val gameItemsCache = java.util.concurrent.ConcurrentHashMap<String, List<SearchResultItem>>()
    @Volatile private var isIndexing = false
    private var searchJob: Job? = null

    init {
        // Preload index in background
        viewModelScope.launch(Dispatchers.IO) {
            indexAllGames()
        }
    }

    fun onQueryChange(newQuery: String) {
        _state.value = _state.value.copy(query = newQuery)
        searchJob?.cancel()
        searchJob = viewModelScope.launch(Dispatchers.Default) {
            delay(120) // Snappy debounce
            executeSearch()
        }
    }

    fun selectCategory(category: SearchCategory?) {
        _state.value = _state.value.copy(selectedCategory = category)
        searchJob?.cancel()
        searchJob = viewModelScope.launch(Dispatchers.Default) {
            executeSearch()
        }
    }

    fun selectGame(gameId: String?) {
        _state.value = _state.value.copy(selectedGameId = gameId)
        searchJob?.cancel()
        searchJob = viewModelScope.launch(Dispatchers.Default) {
            executeSearch()
        }
    }

    fun toggleNoSpoilersMode() {
        val next = !_state.value.isNoSpoilersMode
        userPrefs.setNoSpoilersMode(next)
        _state.value = _state.value.copy(isNoSpoilersMode = next)
        triggerSearch()
    }

    private suspend fun indexAllGames() {
        if (isIndexing) return
        isIndexing = true

        val settings = appPrefs.getSettings()
        val bossGuides = JsonLoader.loadBossGuides(getApplication(), "data/guides/boss_guides.json")
        val questGuides = JsonLoader.loadQuestGuides(getApplication(), "data/guides/quest_guides.json")
        val femc = userPrefs.getP3PProtagonist() == UserPreferences.P3PProtagonist.FEMC

        for (series in SeriesData.allSeries) {
            for (game in series.games) {
                val items = mutableListOf<SearchResultItem>()
                val gameTitle = game.title

                // 1. Personas
                game.dataPath?.let { path ->
                    try {
                        val personas = JsonLoader.loadPersonas(getApplication(), path)
                        personas.forEach { p ->
                            val isDlc = p.isDlc == true || (p.dlc != null && p.dlc > 0)
                            if (settings.showDlc || !isDlc) {
                                val isSpoiler = SpoilerUtils.isSpoilerPersona(p.name)
                                items.add(
                                    SearchResultItem(
                                        title = p.name,
                                        subtitle = "Lv ${p.level ?: 1} ${p.arcana ?: "Persona"}",
                                        category = SearchCategory.PERSONA,
                                        seriesId = series.id,
                                        gameId = game.id,
                                        gameTitle = gameTitle,
                                        destinationRoute = Screen.PersonaDetail.createRoute(series.id, game.id, p.name),
                                        isSpoiler = isSpoiler,
                                        extraInfo = p.arcana
                                    )
                                )
                            }
                        }
                    } catch (_: Exception) {}
                }

                // 2. Enemies & Bosses
                game.enemyPath?.let { path ->
                    try {
                        val enemies = JsonLoader.loadEnemies(getApplication(), path)
                            .filter { settings.showEpisodeAigis || it.episodeAigis != true }
                        enemies.forEach { e ->
                            val isSpoiler = SpoilerUtils.isSpoilerBoss(e.name)
                            val typeLabel = when {
                                e.isBoss -> "Main Boss"
                                e.isMiniBoss -> "Mini-Boss"
                                else -> "Shadow"
                            }
                            val safeArea = if (e.area.isNotBlank()) e.area else "Unknown"
                            items.add(
                                SearchResultItem(
                                    title = e.name,
                                    subtitle = "Lv ${e.level}, $typeLabel, ${e.area}",
                                    category = SearchCategory.ENEMY,
                                    seriesId = series.id,
                                    gameId = game.id,
                                    gameTitle = gameTitle,
                                    destinationRoute = Screen.EnemyDetail.createRoute(series.id, game.id, e.name, safeArea),
                                    isSpoiler = isSpoiler,
                                    extraInfo = typeLabel
                                )
                            )
                        }
                    } catch (_: Exception) {}
                }

                // 3. Skills
                game.skillPath?.let { path ->
                    try {
                        val skills = skillRepo.getSkills(path)
                        skills.forEach { s ->
                            items.add(
                                SearchResultItem(
                                    title = s.name,
                                    subtitle = "${s.element}, ${s.effect}",
                                    category = SearchCategory.SKILL,
                                    seriesId = series.id,
                                    gameId = game.id,
                                    gameTitle = gameTitle,
                                    destinationRoute = Screen.SkillList.createRoute(series.id, game.id, s.name),
                                    isSpoiler = false,
                                    extraInfo = s.element
                                )
                            )
                        }
                    } catch (_: Exception) {}
                }

                // 4. Items
                game.itemPath?.let { path ->
                    try {
                        val itemList = com.persona.companion.utils.Shops.forStory(
                            itemRepo.getItems(game.id, path, game.aigisItemPath),
                            game.id == "p3r" && com.persona.companion.data.EpisodeMode.isAigis
                        )
                        itemList.forEach { itm ->
                            items.add(
                                SearchResultItem(
                                    title = itm.name,
                                    subtitle = "${itm.category ?: "Item"}, ${itm.effect ?: itm.description ?: ""}",
                                    category = SearchCategory.ITEM,
                                    seriesId = series.id,
                                    gameId = game.id,
                                    gameTitle = gameTitle,
                                    destinationRoute = Screen.ItemList.createRoute(series.id, game.id, itm.name),
                                    isSpoiler = false,
                                    extraInfo = itm.category
                                )
                            )
                        }
                    } catch (_: Exception) {}
                }

                // 5. Social Links
                try {
                    val slData = SocialLinkLoader.loadSocialLinks(getApplication(), game.id)
                    slData?.socialLinks?.forEach { sl ->
                        val charName = sl.characterName ?: ""
                        val title = if (charName.isNotBlank()) "${sl.arcana} ($charName)" else sl.arcana
                        val isSpoiler = SpoilerUtils.isSpoilerSocialLink(sl.arcana) || SpoilerUtils.isSpoilerSocialLink(charName)
                        items.add(
                            SearchResultItem(
                                title = title,
                                subtitle = "Social Link / Confidant, ${sl.ranks.size} ranks",
                                category = SearchCategory.SOCIAL_LINK,
                                seriesId = series.id,
                                gameId = game.id,
                                gameTitle = gameTitle,
                                destinationRoute = Screen.SocialLinkDetail.createRoute(series.id, game.id, sl.arcana),
                                isSpoiler = isSpoiler,
                                extraInfo = sl.arcana
                            )
                        )
                    }
                } catch (_: Exception) {}

                // 6. Requests
                game.requestPath?.let { path ->
                    try {
                        val reqs = JsonLoader.loadRequests(getApplication(), path)
                            .filter { game.id != "p5" || it.royalOnly != true }
                        reqs.forEach { rq ->
                            items.add(
                                SearchResultItem(
                                    title = rq.name,
                                    subtitle = "Request, reward: ${rq.reward}",
                                    category = SearchCategory.QUEST,
                                    seriesId = series.id,
                                    gameId = game.id,
                                    gameTitle = gameTitle,
                                    destinationRoute = Screen.RequestList.createRoute(series.id, game.id, rq.name),
                                    isSpoiler = false
                                )
                            )
                        }
                    } catch (_: Exception) {}
                }

                // 7. Class answers and guides
                fun add(category: SearchCategory, title: String, subtitle: String, route: String, extra: String? = null, dungeon: com.persona.companion.models.Dungeon? = null, spoiler: Boolean = false) {
                    items.add(SearchResultItem(title, subtitle, category, series.id, game.id, gameTitle, route, spoiler, extra, dungeon))
                }
                com.persona.companion.data.ClassroomAnswerLoader.loadClassroomAnswers(getApplication(), game.id)?.questions?.forEach { qa ->
                    val title = qa.question.ifBlank { qa.date }
                    add(SearchCategory.CLASSROOM, title, "${qa.date}, answer: ${qa.answer}", Screen.ClassroomAnswers.createRoute(series.id, game.id, title))
                }
                bossGuides.find { it.gameId == game.id }?.bosses?.forEach { b ->
                    add(SearchCategory.GUIDE, b.name, "Boss guide, ${b.location}", Screen.BossDetail.createRoute(series.id, game.id, b.name),
                        extra = BOSS_GUIDE, spoiler = SpoilerUtils.isSpoilerBoss(b.name))
                }
                JsonLoader.loadDungeons(getApplication(), game.id).forEach { d ->
                    add(SearchCategory.GUIDE, d.name, listOfNotNull("Dungeon guide", d.floors).joinToString(", "),
                        Screen.Dungeons.createRoute(series.id, game.id, d.name), dungeon = d, spoiler = d.spoiler == true)
                }
                com.persona.companion.navigation.GameSections.parts(com.persona.companion.navigation.GameSection.REQUESTS, series.id, game.id, femc).forEach { part ->
                    questGuides.find { it.gameId == game.id && com.persona.companion.navigation.GameSections.questKey(it.giver) == part.key }?.let { g ->
                        g.quests.forEach { quest ->
                            add(SearchCategory.GUIDE, quest.title, "${g.giver}, ${quest.requirement}", Screen.QuestGuide.createRoute(series.id, game.id, g.giver, quest.title))
                        }
                    }
                }

                gameItemsCache[game.id] = items
            }
        }
        isIndexing = false
        triggerSearch()
    }

    private fun triggerSearch() {
        searchJob?.cancel()
        searchJob = viewModelScope.launch(Dispatchers.Default) {
            executeSearch()
        }
    }

    private suspend fun executeSearch() {
        val query = com.persona.companion.utils.SearchText.Query(_state.value.query)
        val q = query.text
        val cat = _state.value.selectedCategory
        val targetGame = _state.value.selectedGameId

        if (q.isEmpty()) {
            withContext(Dispatchers.Main) {
                _state.value = _state.value.copy(results = emptyList(), isLoading = false)
            }
            return
        }

        val candidatePool = if (targetGame != null) {
            gameItemsCache[targetGame] ?: emptyList()
        } else {
            gameItemsCache.values.flatten()
        }

        val filtered = candidatePool.filter { item ->
            val matchesCategory = cat == null || item.category == cat
            matchesCategory && query.finds(item.title, item.subtitle, item.extraInfo)
        }.map { item ->
            // The exact name first, then names that start with or contain the search, then the rest
            val title = com.persona.companion.utils.SearchText.fold(item.title)
            val rank = when {
                title == q -> 0
                title.startsWith(q) -> 1
                query.finds(item.title) -> 2
                else -> 3
            }
            rank to item
        }.sortedWith(
            compareBy({ it.first }, { it.second.category.ordinal }, { it.second.title })
        ).map { it.second }.take(120) // Limit display count for fast UI rendering

        withContext(Dispatchers.Main) {
            _state.value = _state.value.copy(results = filtered, isLoading = isIndexing)
        }
    }

    companion object {
        /** [SearchResultItem.extraInfo] of a boss guide. */
        const val BOSS_GUIDE = "Boss guide"
    }
}
