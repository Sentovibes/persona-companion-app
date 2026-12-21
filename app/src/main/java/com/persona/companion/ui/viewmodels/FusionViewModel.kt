package com.persona.companion.ui.viewmodels

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.persona.companion.data.AppPreferences
import com.persona.companion.data.SeriesData
import com.persona.companion.fusion.FusionCalculator
import com.persona.companion.fusion.FusionRecipe
import com.persona.companion.fusion.FusionTreeNode
import com.persona.companion.fusion.SkillInfo
import com.persona.companion.fusion.SkillPlan
import com.persona.companion.fusion.SkillRouteRanker
import com.persona.companion.models.FusionChart
import com.persona.companion.models.GemChart
import com.persona.companion.models.Persona
import com.persona.companion.utils.JsonLoader
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.withContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

enum class FusionType {
    NORMAL, TRIPLE
}

enum class CalculatorMode {
    REVERSE, FORWARD, SKILL_ROUTES, FUSION_TREE
}

enum class ForwardSubTab {
    CALCULATOR, FROM_PERSONA
}

data class DirectLearner(
    val personaName: String,
    val arcana: String,
    val level: Int,
    val skillName: String,
    val skillLevel: Int
)

data class ItemizerEntry(
    val personaName: String,
    val arcana: String,
    val level: Int,
    val skillName: String,
    val itemDescription: String
)

/** Everything a skill plan depends on. [path] tells the main P3R compendium from Episode Aigis. */
private data class SkillPlanKey(
    val path: String?,
    val target: String,
    val skills: List<String>,
    val owned: Set<String>,
    val level: Int
)

enum class RecipeSortOrder(val label: String) {
    CHEAPEST("Cheapest First"),
    MOST_EXPENSIVE("Highest Cost"),
    LOWEST_LEVEL("Lowest Level"),
    HIGHEST_LEVEL("Highest Level")
}

data class FusionState(
    val personas: List<Persona> = emptyList(),
    val selectedPersona: Persona? = null,
    val fusionType: FusionType? = null,
    val fusionRecipes: List<FusionRecipe> = emptyList(),
    val recipeSortOrder: RecipeSortOrder = RecipeSortOrder.CHEAPEST,
    val recipeSearchQuery: String = "",
    val ownedOnlyFilter: Boolean = false,
    val calculatorMode: CalculatorMode = CalculatorMode.REVERSE,
    // Forward Fusion state
    val selectedIngredients: List<Persona?> = listOf(null, null, null),
    val forwardResult: Persona? = null,
    val forwardSubTab: ForwardSubTab = ForwardSubTab.CALCULATOR,
    val forwardSourcePersona: Persona? = null,
    val forwardOptions: List<com.persona.companion.fusion.ForwardFusionOption> = emptyList(),
    val forwardOptionQuery: String = "",
    // Skill Routes state
    val skillRouteTarget: Persona? = null,
    val skillRouteSkills: List<String> = emptyList(),
    val allAvailableSkills: List<String> = emptyList(),
    val skillLearners: List<DirectLearner> = emptyList(),
    val skillItemizers: List<ItemizerEntry> = emptyList(),
    val skillPlan: SkillPlan? = null,
    val skillOwnedOnly: Boolean = false,
    // Recursive Fusion Tree state
    val treeTarget: Persona? = null,
    val treeRecipeOverrides: Map<String, Int> = emptyMap(),
    val fusionTreeRoot: FusionTreeNode? = null,
    val supportsTriangle: Boolean = false,
    val isLoading: Boolean = false,
    val errorMessage: String? = null
)

class FusionViewModel : ViewModel() {

    private val _state = MutableStateFlow(FusionState())
    val state: StateFlow<FusionState> = _state.asStateFlow()

    private var fusionCalculator: FusionCalculator? = null
    private var loadedPath: String? = null
    private var loadedKey: String? = null
    private var loadedGame: String = ""

    // Skill planner inputs, and the plans already worked out for the loaded compendium
    private var skillInfo: Map<String, SkillInfo> = emptyMap()
    private var plannerOwned: Set<String> = emptySet()
    private var plannerLevel: Int = 0
    private val skillPlans = LinkedHashMap<SkillPlanKey, SkillPlan>()

    fun loadData(
        context: Context,
        seriesId: String,
        gameId: String,
        dataPath: String,
        initialPersonaName: String? = null
    ) {
        // Coming back from a Persona's page keeps what was open
        val settingsKey = AppPreferences(context).getSettings().let { "$dataPath|${it.showDlc}|${it.showEpisodeAigis}" }
        if (loadedKey == settingsKey && _state.value.personas.isNotEmpty() && _state.value.errorMessage == null) return
        loadedKey = settingsKey
        // Choices made with one compendium do not belong to the other
        if (loadedPath != null && loadedPath != dataPath) {
            skillRouteJob?.cancel()
            _state.value = FusionState(calculatorMode = _state.value.calculatorMode)
        }
        loadedPath = dataPath
        viewModelScope.launch {
            _state.value = _state.value.copy(isLoading = true, errorMessage = null)

            try {
                val result = withContext(Dispatchers.IO) {
                    val prefs = AppPreferences(context)
                    val settings = prefs.getSettings()

                    // Load personas
                    val allPersonas = JsonLoader.loadPersonas(context, dataPath)

                    // DLC persona names per game (fallback for JSONs without isDlc field)
                    val dlcNames: Set<String> = when (gameId) {
                        "p3fes", "p3p" -> emptySet()
                        "p3r" -> JsonLoader.P3R_DLC
                        "p4" -> emptySet()
                        "p4g" -> emptySet()
                        "p5" -> setOf(
                            "Izanagi", "Izanagi Picaro", "Orpheus", "Orpheus Picaro",
                            "Ariadne", "Ariadne Picaro", "Asterius", "Asterius Picaro",
                            "Thanatos", "Thanatos Picaro", "Magatsu-Izanagi", "Magatsu-Izanagi Picaro",
                            "Kaguya", "Kaguya Picaro", "Tsukiyomi", "Tsukiyomi Picaro",
                            "Messiah", "Messiah Picaro"
                        )
                        "p5r" -> setOf(
                            "Orpheus F", "Orpheus F Picaro", "Izanagi", "Izanagi Picaro",
                            "Orpheus", "Orpheus Picaro", "Raoul",
                            "Athena", "Athena Picaro", "Ariadne", "Ariadne Picaro",
                            "Asterius", "Asterius Picaro", "Thanatos", "Thanatos Picaro",
                            "Magatsu-Izanagi", "Magatsu-Izanagi Picaro",
                            "Kaguya", "Kaguya Picaro", "Tsukiyomi", "Tsukiyomi Picaro",
                            "Messiah", "Messiah Picaro",
                            "Izanagi-no-Okami", "Izanagi-no-Okami Picaro"
                        )
                        else -> emptySet()
                    }

                    val personas = allPersonas.filter { p ->
                        val isDlc = p.isDlc == true || dlcNames.contains(p.name)
                        (settings.showDlc || !isDlc) &&
                        (settings.showEpisodeAigis || p.episodeAigis != true)
                    }

                    val allSkills = personas.flatMap { p ->
                        p.skills?.keys ?: emptySet()
                    }.toSet().sorted()

                    // Resolve fusion chart path
                    val chartPath = when (gameId) {
                        "p3fes"     -> "data/fusion-charts/p3-fusion-chart.json"
                        "p3p"       -> "data/fusion-charts/p3p-fusion-chart.json"
                        "p3r"       -> "data/fusion-charts/p3r-fusion-chart.json"
                        "p4"        -> "data/fusion-charts/p4-base-fusion-chart.json"
                        "p4g"       -> "data/fusion-charts/p4-fusion-chart.json"
                        "p5"        -> "data/fusion-charts/p5-base-fusion-chart.json"
                        "p5r"       -> "data/fusion-charts/p5-fusion-chart.json"
                        else        -> null
                    }

                    if (chartPath == null) {
                        return@withContext Triple(personas, null as FusionChart?, Pair(emptyMap<String, List<List<String>>>(), allSkills))
                    }

                    // Load fusion chart — fall back to p3 chart if game-specific one is missing
                    val chart = loadChartOrNull(context, chartPath)
                        ?: loadChartOrNull(context, "data/fusion-charts/p3-fusion-chart.json")
                        ?: return@withContext Triple(personas, null as FusionChart?, Pair(emptyMap<String, List<List<String>>>(), allSkills))

                    // Load special fusions
                    val specialPath = when (gameId) {
                        "p3fes", "p3p" -> "data/special-fusions/p3-special.json"
                        "p3r"          -> "data/special-fusions/p3r-special.json"
                        "p4", "p4g"    -> "data/special-fusions/p4-special.json"
                        "p5"           -> "data/special-fusions/p5-special.json"
                        "p5r"          -> "data/special-fusions/p5r-special.json"
                        else           -> null
                    }
                    val specialFusions: Map<String, List<List<String>>> = if (specialPath != null) {
                        loadSpecialOrEmpty(context, specialPath)
                    } else emptyMap()

                    Triple(personas, chart, Pair(specialFusions, allSkills))
                }

                val (personas, chart, specialAndSkills) = result
                val specialFusions = specialAndSkills.first
                val allSkills = specialAndSkills.second

                if (chart == null) {
                    _state.value = _state.value.copy(
                        isLoading = false,
                        errorMessage = "Fusion not available for this game"
                    )
                    return@launch
                }

                // P3R/P5/P5R use a triangular matrix
                val isTriangular = gameId in listOf("p3r", "p5", "p5r")

                val gemChart = if (gameId == "p5" || gameId == "p5r") {
                    withContext(Dispatchers.IO) {
                        loadGemChart(context, "data/fusion-charts/$gameId-gem-chart.json")
                    }
                } else null

                val skills = withContext(Dispatchers.IO) {
                    loadSkillInfo(context, SeriesData.findGame(seriesId, gameId)?.skillPath)
                }
                skillRouteJob?.cancel()
                skillInfo = skills
                loadedGame = gameId
                skillPlans.clear()
                fusionCalculator = FusionCalculator(
                    chart = chart,
                    allPersonas = personas,
                    specialFusions = specialFusions,
                    isTriangular = isTriangular,
                    gemChart = gemChart
                )

                val sortedPersonas = personas.sortedBy { it.name }
                _state.value = _state.value.copy(
                    personas = sortedPersonas,
                    allAvailableSkills = allSkills,
                    supportsTriangle = fusionCalculator?.supportsTriangle == true,
                    isLoading = false
                )
                if (_state.value.skillRouteSkills.isNotEmpty()) calculateSkillRoutes()
                if (!initialPersonaName.isNullOrBlank() && _state.value.selectedPersona == null) {
                    sortedPersonas.find { it.name.equals(initialPersonaName, ignoreCase = true) }?.let {
                        selectPersona(it)
                    }
                }
            } catch (e: Exception) {
                _state.value = _state.value.copy(
                    isLoading = false,
                    errorMessage = "Failed to load data: ${e.message}"
                )
            }
        }
    }

    /** Skill name to element ("Agi" to "Fire") for the loaded game. */
    fun skillElements(): Map<String, String> = skillInfo.mapValues { it.value.element }

    /** The cheapest normal recipe for [target], or null when it can't be fused. */
    /** Cheapest recipe whose ingredients are all at or under [maxLevel], so the player can make it now. */
    fun cheapestRecipe(target: Persona, maxLevel: Int = 99): FusionRecipe? {
        val calculator = fusionCalculator ?: return null
        fun ok(r: FusionRecipe) = r.personas.all { (it.level ?: 0) <= maxLevel }
        return calculator.calculateFusionsFor(target).firstOrNull(::ok)
            ?: calculator.calculateTripleFusionsFor(target, maxLevel).firstOrNull()
    }

    fun recipeCost(recipe: FusionRecipe): Int =
        recipe.personas.sumOf { fusionCalculator?.estimatePersonaCost(it.level ?: 0) ?: 0 }

    fun isSpecialFusion(name: String): Boolean {
        return fusionCalculator?.isSpecialFusion(name) == true
    }

    fun selectPersona(persona: Persona) {
        val calculator = fusionCalculator
        val isSpecial = calculator?.isSpecialFusion(persona.name) == true

        if (isSpecial || calculator?.supportsTriangle == false) {
            _state.value = _state.value.copy(
                selectedPersona = persona,
                fusionType = FusionType.NORMAL,
                fusionRecipes = emptyList(),
                isLoading = true
            )
            viewModelScope.launch {
                val recipes = withContext(Dispatchers.Default) {
                    calculator?.calculateFusionsFor(persona) ?: emptyList()
                }
                if (_state.value.selectedPersona != persona) return@launch // Another Persona was picked meanwhile
                _state.value = _state.value.copy(
                    fusionRecipes = recipes,
                    isLoading = false
                )
            }
        } else {
            _state.value = _state.value.copy(
                selectedPersona = persona,
                fusionType = null,
                fusionRecipes = emptyList()
            )
        }
    }

    fun selectFusionType(type: FusionType) {
        val persona = _state.value.selectedPersona ?: return
        viewModelScope.launch {
            _state.value = _state.value.copy(isLoading = true)

            val calculator = fusionCalculator
            if (calculator == null) {
                _state.value = _state.value.copy(
                    isLoading = false,
                    errorMessage = "Fusion calculator not initialized"
                )
                return@launch
            }

            val recipes = withContext(Dispatchers.Default) {
                if (type == FusionType.NORMAL) {
                    calculator.calculateFusionsFor(persona)
                } else {
                    calculator.calculateTripleFusionsFor(persona)
                }
            }

            if (_state.value.selectedPersona != persona) {
                if (_state.value.selectedPersona == null) _state.value = _state.value.copy(isLoading = false)
                return@launch
            }
            _state.value = _state.value.copy(
                fusionType = type,
                fusionRecipes = recipes,
                isLoading = false
            )
        }
    }

    fun setCalculatorMode(mode: CalculatorMode) {
        _state.value = _state.value.copy(
            calculatorMode = mode,
            selectedPersona = null,
            fusionType = null,
            fusionRecipes = emptyList(),
            selectedIngredients = listOf(null, null, null),
            forwardResult = null,
            forwardSourcePersona = null,
            forwardOptions = emptyList(),
            forwardOptionQuery = ""
        )
    }

    fun selectTreeTarget(
        persona: Persona,
        ownedPersonaIds: Set<String>,
        seriesId: String,
        gameId: String
    ) {
        _state.value = _state.value.copy(
            calculatorMode = CalculatorMode.FUSION_TREE,
            treeTarget = persona,
            treeRecipeOverrides = emptyMap()
        )
        rebuildFusionTree(ownedPersonaIds, seriesId, gameId)
    }

    fun cycleTreeNodeRecipe(
        personaName: String,
        ownedPersonaIds: Set<String>,
        seriesId: String,
        gameId: String
    ) {
        val currentOverrides = _state.value.treeRecipeOverrides.toMutableMap()
        currentOverrides[personaName] = (currentOverrides[personaName] ?: 0) + 1
        _state.value = _state.value.copy(treeRecipeOverrides = currentOverrides)
        rebuildFusionTree(ownedPersonaIds, seriesId, gameId)
    }

    fun rebuildFusionTree(
        ownedPersonaIds: Set<String>,
        seriesId: String,
        gameId: String
    ) {
        val target = _state.value.treeTarget ?: return
        val calculator = fusionCalculator ?: return
        val overrides = _state.value.treeRecipeOverrides
        viewModelScope.launch {
            val root = withContext(Dispatchers.Default) {
                calculator.buildFusionTree(
                    target = target,
                    ownedChecker = { p -> ownedPersonaIds.contains(com.persona.companion.data.EpisodeMode.ownedId(seriesId, gameId, p.name)) },
                    recipeOverrides = overrides
                )
            }
            if (_state.value.treeTarget == target) _state.value = _state.value.copy(fusionTreeRoot = root)
        }
    }

    fun clearTreeTarget() {
        _state.value = _state.value.copy(
            treeTarget = null,
            treeRecipeOverrides = emptyMap(),
            fusionTreeRoot = null
        )
    }

    fun setForwardSubTab(tab: ForwardSubTab) {
        _state.value = _state.value.copy(forwardSubTab = tab)
    }

    fun setIngredient(index: Int, persona: Persona?) {
        val current = _state.value.selectedIngredients.toMutableList()
        if (index in current.indices) {
            current[index] = persona
            _state.value = _state.value.copy(selectedIngredients = current)
            calculateForwardResult()
        }
    }

    fun clearIngredients() {
        _state.value = _state.value.copy(
            selectedIngredients = listOf(null, null, null),
            forwardResult = null
        )
    }

    fun swapIngredients() {
        val current = _state.value.selectedIngredients
        val swapped = listOf(current.getOrNull(1), current.getOrNull(0), current.getOrNull(2))
        _state.value = _state.value.copy(selectedIngredients = swapped)
        calculateForwardResult()
    }

    fun setForwardSourcePersona(persona: Persona?) {
        if (persona == null) {
            _state.value = _state.value.copy(
                forwardSourcePersona = null,
                forwardOptions = emptyList(),
                forwardOptionQuery = ""
            )
            return
        }

        _state.value = _state.value.copy(
            forwardSourcePersona = persona,
            isLoading = true
        )

        viewModelScope.launch {
            val calculator = fusionCalculator
            val options = withContext(Dispatchers.Default) {
                calculator?.calculateForwardFusionsFrom(persona) ?: emptyList()
            }
            _state.value = _state.value.copy(
                forwardOptions = options,
                isLoading = false
            )
        }
    }

    fun setForwardOptionQuery(query: String) {
        _state.value = _state.value.copy(forwardOptionQuery = query)
    }

    private fun calculateForwardResult() {
        val ingredients = _state.value.selectedIngredients.filterNotNull()
        val calculator = fusionCalculator
        if (calculator == null || ingredients.size < 2) {
            _state.value = _state.value.copy(forwardResult = null)
            return
        }

        val result = calculator.fuse(ingredients)
        _state.value = _state.value.copy(forwardResult = result)
    }

    // --- Skill Routes methods ---

    fun setSkillRouteTarget(persona: Persona?) {
        _state.value = _state.value.copy(skillRouteTarget = persona)
        calculateSkillRoutes()
    }

    fun addSkillRouteSkill(skillName: String) {
        val current = _state.value.skillRouteSkills
        if (!current.contains(skillName)) {
            _state.value = _state.value.copy(skillRouteSkills = current + skillName)
            calculateSkillRoutes()
        }
    }

    fun removeSkillRouteSkill(skillName: String) {
        val current = _state.value.skillRouteSkills
        _state.value = _state.value.copy(skillRouteSkills = current - skillName)
        calculateSkillRoutes()
    }

    fun clearSkillRouteSkills() {
        _state.value = _state.value.copy(skillRouteSkills = emptyList())
        calculateSkillRoutes()
    }

    private var skillRouteJob: Job? = null

    /** [owned] holds the names registered in this game and [level] 0 means no limit. */
    fun setSkillPlannerInputs(owned: Set<String>, level: Int) {
        if (owned == plannerOwned && level == plannerLevel) return
        plannerOwned = owned
        plannerLevel = level
        calculateSkillRoutes()
    }

    fun setSkillOwnedOnly(enabled: Boolean) {
        _state.value = _state.value.copy(skillOwnedOnly = enabled)
    }

    private fun calculateSkillRoutes() {
        skillRouteJob?.cancel()
        val target = _state.value.skillRouteTarget
        val skills = _state.value.skillRouteSkills
        val personas = _state.value.personas
        val calculator = fusionCalculator
        val game = loadedGame
        val info = skillInfo

        if (skills.isEmpty()) {
            _state.value = _state.value.copy(
                skillLearners = emptyList(),
                skillItemizers = emptyList(),
                skillPlan = null
            )
            return
        }

        val key = target?.let { SkillPlanKey(loadedPath, it.name, skills, plannerOwned, plannerLevel) }
        val known = key?.let { skillPlans[it] }
        skillRouteJob = viewModelScope.launch(Dispatchers.Default) {
            val learners = mutableListOf<DirectLearner>()
            val itemizers = mutableListOf<ItemizerEntry>()

            skills.forEach { sk ->
                personas.forEach { p ->
                    val lvl = p.skills?.get(sk)
                    if (lvl != null) {
                        learners.add(
                            DirectLearner(
                                personaName = p.name,
                                arcana = p.arcana ?: "",
                                level = p.level ?: 0,
                                skillName = sk,
                                skillLevel = lvl.toInt()
                            )
                        )
                    }
                    val card = listOf(p.item, p.itemr).firstOrNull { it.equals(sk, ignoreCase = true) }
                    if (card != null) {
                        itemizers.add(
                            ItemizerEntry(
                                personaName = p.name,
                                arcana = p.arcana ?: "",
                                level = p.level ?: 0,
                                skillName = sk,
                                itemDescription = if (p.item.equals(sk, ignoreCase = true)) card else "$card (Fusion Alarm)"
                            )
                        )
                    }
                }
            }

            val plan = known ?: if (target != null && key != null && calculator != null) {
                SkillRouteRanker.plan(game, personas, calculator, info, target, skills, key.owned, key.level)
            } else null

            withContext(Dispatchers.Main) {
                if (key != null && plan != null && known == null) {
                    if (skillPlans.size >= 2) skillPlans.remove(skillPlans.keys.first())
                    skillPlans[key] = plan
                }
                _state.value = _state.value.copy(
                    skillLearners = learners.sortedWith(compareBy({ it.skillName }, { it.level })),
                    skillItemizers = itemizers,
                    skillPlan = plan
                )
            }
        }
    }

    fun getPersonaCost(persona: Persona): Int {
        val calculator = fusionCalculator ?: return 0
        return calculator.estimatePersonaCost(persona.level ?: 0)
    }

    fun getRecipeCost(recipe: FusionRecipe): Int {
        val calculator = fusionCalculator ?: return 0
        return recipe.personas.sumOf { calculator.estimatePersonaCost(it.level ?: 0) }
    }

    fun setRecipeSortOrder(order: RecipeSortOrder) {
        _state.value = _state.value.copy(recipeSortOrder = order)
    }

    fun setRecipeSearchQuery(query: String) {
        _state.value = _state.value.copy(recipeSearchQuery = query)
    }

    fun toggleOwnedOnlyFilter() {
        _state.value = _state.value.copy(ownedOnlyFilter = !_state.value.ownedOnlyFilter)
    }

    fun getFilteredAndSortedRecipes(
        ownedPersonaIds: Set<String> = emptySet(),
        seriesId: String = "",
        gameId: String = ""
    ): List<FusionRecipe> {
        val raw = _state.value.fusionRecipes
        val query = _state.value.recipeSearchQuery.trim()
        val queryFiltered = if (query.isBlank()) {
            raw
        } else {
            raw.filter { recipe ->
                recipe.personas.any { p ->
                    p.name.contains(query, ignoreCase = true) ||
                    (p.arcana?.contains(query, ignoreCase = true) == true)
                }
            }
        }
        val filtered = if (_state.value.ownedOnlyFilter && seriesId.isNotBlank() && gameId.isNotBlank()) {
            queryFiltered.filter { recipe ->
                recipe.personas.all { p ->
                    ownedPersonaIds.contains(com.persona.companion.data.EpisodeMode.ownedId(seriesId, gameId, p.name))
                }
            }
        } else {
            queryFiltered
        }
        return when (_state.value.recipeSortOrder) {
            RecipeSortOrder.CHEAPEST -> filtered.sortedBy { getRecipeCost(it) }
            RecipeSortOrder.MOST_EXPENSIVE -> filtered.sortedByDescending { getRecipeCost(it) }
            RecipeSortOrder.LOWEST_LEVEL -> filtered.sortedBy { it.personas.sumOf { p -> p.level ?: 0 } }
            RecipeSortOrder.HIGHEST_LEVEL -> filtered.sortedByDescending { it.personas.sumOf { p -> p.level ?: 0 } }
        }
    }

    fun clearSelection() {
        _state.value = _state.value.copy(
            selectedPersona = null,
            fusionType = null,
            fusionRecipes = emptyList(),
            recipeSortOrder = RecipeSortOrder.CHEAPEST,
            recipeSearchQuery = "",
            ownedOnlyFilter = false,
            selectedIngredients = listOf(null, null, null),
            forwardResult = null,
            forwardSourcePersona = null,
            forwardOptions = emptyList(),
            forwardOptionQuery = ""
        )
    }

    // --- helpers ---

    private fun loadChartOrNull(context: Context, path: String): FusionChart? {
        return try {
            val json = context.assets.open(path).bufferedReader().use { it.readText() }
            Gson().fromJson(json, FusionChart::class.java)
        } catch (e: Exception) {
            null
        }
    }

    private fun loadGemChart(context: Context, path: String): GemChart? {
        return try {
            val json = context.assets.open(path).bufferedReader().use { it.readText() }
            Gson().fromJson(json, GemChart::class.java)
        } catch (e: Exception) {
            null
        }
    }

    private fun loadSkillInfo(context: Context, path: String?): Map<String, SkillInfo> {
        if (path == null) return emptyMap()
        return try {
            SkillRouteRanker.parseSkillInfo(context.assets.open(path).bufferedReader().use { it.readText() })
        } catch (e: Exception) {
            emptyMap()
        }
    }

    private fun loadSpecialOrEmpty(context: Context, path: String): Map<String, List<List<String>>> {
        return try {
            val json = context.assets.open(path).bufferedReader().use { it.readText() }
            val innerList = TypeToken.getParameterized(List::class.java, String::class.java).type
            val outerList = TypeToken.getParameterized(List::class.java, innerList).type
            val mapType = TypeToken.getParameterized(Map::class.java, String::class.java, outerList).type
            Gson().fromJson(json, mapType) ?: emptyMap()
        } catch (e: Exception) {
            emptyMap()
        }
    }
}
