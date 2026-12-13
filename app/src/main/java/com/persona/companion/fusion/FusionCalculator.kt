package com.persona.companion.fusion

import com.persona.companion.models.FusionChart
import com.persona.companion.models.GemChart
import com.persona.companion.models.Persona

data class FusionRecipe(
    val personas: List<Persona>
)

data class ForwardFusionOption(
    val otherIngredient: Persona,
    val result: Persona,
    val isSpecial: Boolean = false
)

data class FusionTreeNode(
    val persona: Persona,
    val isOwned: Boolean,
    val recipeIndex: Int,
    val totalRecipes: Int,
    val children: List<FusionTreeNode>,
    val summonCost: Int
)

/**
 * Forward rules are the single source of truth: reverse lookups are built by fusing every
 * pair, so a recipe list can never contradict the forward calculator.
 *
 * Two personas:   special recipe, then treasure demon, then same or cross arcana.
 * Three personas: the two lowest use the two-way chart, then that arcana and the highest
 *                 level persona use the three-way chart (lower half of square charts).
 *
 * docs/app.js mirrors this class. Change both together.
 */
class FusionCalculator(
    private val chart: FusionChart,
    private val allPersonas: List<Persona>,
    private val specialFusions: Map<String, List<List<String>>>,
    private val isTriangular: Boolean = false,
    private val gemChart: GemChart? = null
) {
    /** Only square charts carry the three-way half, so only those games have triangle fusion. */
    val supportsTriangle: Boolean = !isTriangular

    private val personaMap: Map<String, Persona> = allPersonas.associateBy { it.name }

    // Treasure demons are listed with no recipe: they can be ingredients but never results.
    private val gemNames: Set<String> = specialFusions.filterValues { it.isEmpty() }.keys

    private val byArcana: Map<String, List<Persona>> = allPersonas
        .filter { it.name !in gemNames }
        .groupBy { it.arcana ?: "" }
        .mapValues { (_, list) -> list.sortedBy { it.level ?: 0 } }

    // Normal fusion never produces special-recipe personas
    private val resultsByArcana: Map<String, List<Persona>> = byArcana
        .mapValues { (_, list) -> list.filter { it.name !in specialFusions } }

    private val raceOrder: Map<String, Int> = chart.races.withIndex().associate { (i, r) -> r to i }

    private val specialByIngredients: Map<Set<String>, String> = buildMap {
        for ((result, recipes) in specialFusions) {
            for (recipe in recipes) put(recipe.toSet(), result)
        }
    }

    private val recipesByResult: Map<String, List<FusionRecipe>> by lazy {
        val found = mutableMapOf<String, MutableList<FusionRecipe>>()
        for (i in allPersonas.indices) {
            for (j in i + 1 until allPersonas.size) {
                val result = fusePair(allPersonas[i], allPersonas[j]) ?: continue
                if (result.name in specialFusions) continue
                found.getOrPut(result.name) { mutableListOf() }
                    .add(FusionRecipe(listOf(allPersonas[i], allPersonas[j])))
            }
        }
        found
    }

    fun isSpecialFusion(name: String): Boolean = specialFusions.containsKey(name)

    /** Returns all 2-persona combos, or the special recipes, that produce [target]. */
    fun calculateFusionsFor(target: Persona): List<FusionRecipe> {
        val special = specialFusions[target.name]
        if (special != null) {
            return special.mapNotNull { names ->
                val personas = names.mapNotNull { personaMap[it] }
                if (personas.size == names.size) FusionRecipe(personas) else null
            }
        }
        return recipesByResult[target.name].orEmpty().sortedBy { recipeCost(it) }
    }

    /** Two-way chart: upper half of square charts, the only half of triangular ones. */
    fun getResultArcana(arcanaA: String, arcanaB: String): String? {
        if (arcanaA == arcanaB) return arcanaA
        val idxA = raceOrder[arcanaA] ?: return null
        val idxB = raceOrder[arcanaB] ?: return null
        val low = minOf(idxA, idxB)
        val high = maxOf(idxA, idxB)
        val cell = if (isTriangular) chart.table.getOrNull(high)?.getOrNull(low)
        else chart.table.getOrNull(low)?.getOrNull(high)
        return cell?.takeIf { it.isNotBlank() && it != "-" }
    }

    /** Three-way chart: lower half of square charts, diagonal included. */
    private fun getTripleArcana(arcanaA: String, arcanaB: String): String? {
        if (isTriangular) return null
        val idxA = raceOrder[arcanaA] ?: return null
        val idxB = raceOrder[arcanaB] ?: return null
        return chart.table.getOrNull(maxOf(idxA, idxB))?.getOrNull(minOf(idxA, idxB))
            ?.takeIf { it.isNotBlank() && it != "-" }
    }

    private fun tripleOrder(): Comparator<Persona> =
        compareByDescending<Persona> { it.level ?: 0 }
            .thenBy { raceOrder[it.arcana] ?: Int.MAX_VALUE }

    fun fuseTriangle(p1: Persona, p2: Persona, p3: Persona): Persona? {
        if (p1.name == p2.name || p2.name == p3.name || p1.name == p3.name) return null
        // Highest level is the third ingredient, ties go to the earlier arcana
        val (third, first, second) = listOf(p1, p2, p3).sortedWith(tripleOrder())
        val middle = getResultArcana(first.arcana ?: return null, second.arcana ?: return null) ?: return null
        val arcana = getTripleArcana(middle, third.arcana ?: return null) ?: return null
        return tripleResult(arcana, p1, p2, p3)
    }

    private fun tripleResult(arcana: String, p1: Persona, p2: Persona, p3: Persona): Persona? {
        val level = ((p1.level ?: 0) + (p2.level ?: 0) + (p3.level ?: 0)) / 3 + 5
        return resultsByArcana[arcana]?.firstOrNull {
            (it.level ?: 0) >= level && it.name != p1.name && it.name != p2.name && it.name != p3.name
        }
    }

    /** [maxLevel] limits ingredients to that level, which also keeps the search small. */
    fun calculateTripleFusionsFor(target: Persona, maxLevel: Int = Int.MAX_VALUE): List<FusionRecipe> {
        if (!supportsTriangle || target.name in specialFusions) return emptyList()
        val targetArcana = target.arcana ?: return emptyList()
        val recipes = mutableListOf<FusionRecipe>()

        // Sorted so the third ingredient always comes first
        val pool = allPersonas
            .filter { it.name !in gemNames && it.name != target.name && (it.level ?: 0) <= maxLevel }
            .sortedWith(tripleOrder())

        for (i in pool.indices) {
            val third = pool[i]
            val thirdArcana = third.arcana ?: continue
            for (j in i + 1 until pool.size) {
                val first = pool[j]
                val firstArcana = first.arcana ?: continue
                for (k in j + 1 until pool.size) {
                    val second = pool[k]
                    val middle = getResultArcana(firstArcana, second.arcana ?: continue) ?: continue
                    if (getTripleArcana(middle, thirdArcana) != targetArcana) continue
                    if (tripleResult(targetArcana, third, first, second)?.name == target.name) {
                        recipes.add(FusionRecipe(listOf(second, first, third)))
                    }
                }
            }
        }
        return recipes.sortedBy { recipeCost(it) }
    }

    fun estimatePersonaCost(level: Int): Int {
        return 27 * level * level + 120 * level + 2000
    }

    private fun recipeCost(recipe: FusionRecipe): Int =
        recipe.personas.sumOf { estimatePersonaCost(it.level ?: 0) }

    fun findSpecialFusion(ingredients: List<Persona>): Persona? {
        val names = ingredients.map { it.name }.toSet()
        if (names.size != ingredients.size) return null
        return specialByIngredients[names]?.let { personaMap[it] }
    }

    fun calculateForwardFusionsFrom(source: Persona): List<ForwardFusionOption> {
        return allPersonas.mapNotNull { other ->
            val result = fusePair(source, other) ?: return@mapNotNull null
            ForwardFusionOption(other, result, isSpecial = isSpecialFusion(result.name))
        }.sortedWith(
            compareBy<ForwardFusionOption> { it.result.arcana ?: "" }
                .thenBy { it.result.level ?: 0 }
                .thenBy { it.otherIngredient.name }
        )
    }

    fun fuse(ingredients: List<Persona>): Persona? = when (ingredients.size) {
        2 -> fusePair(ingredients[0], ingredients[1])
        3 -> findSpecialFusion(ingredients)
            ?: fuseTriangle(ingredients[0], ingredients[1], ingredients[2])
        else -> null
    }

    private fun fusePair(p1: Persona, p2: Persona): Persona? {
        if (p1.name == p2.name) return null
        findSpecialFusion(listOf(p1, p2))?.let { return it }

        val isGem1 = p1.name in gemNames
        val isGem2 = p2.name in gemNames
        if (isGem1 != isGem2) {
            return if (isGem1) fuseWithGem(p1, p2) else fuseWithGem(p2, p1)
        }

        val arcana1 = p1.arcana ?: return null
        val arcana2 = p2.arcana ?: return null
        val level = ((p1.level ?: 0) + (p2.level ?: 0)) / 2 + 1
        val arcana = getResultArcana(arcana1, arcana2) ?: return null
        val pool = resultsByArcana[arcana].orEmpty().filter { it.name != p1.name && it.name != p2.name }

        // Same arcana ranks down from the target level, different arcanas rank up to it
        return if (arcana1 == arcana2) pool.lastOrNull { (it.level ?: 0) <= level }
        else pool.firstOrNull { (it.level ?: 0) >= level }
            // Past the top of an arcana the result is its highest persona, unless that is an ingredient
            ?: resultsByArcana[arcana]?.lastOrNull()?.takeIf { it.name != p1.name && it.name != p2.name }
    }

    /** A treasure demon moves the other persona up or down by ranks within its own arcana. */
    private fun fuseWithGem(gem: Persona, other: Persona): Persona? {
        val table = gemChart ?: return null
        val arcana = other.arcana ?: return null
        val offset = table.table.getOrNull(table.races.indexOf(arcana))
            ?.getOrNull(table.gems.indexOf(gem.name)) ?: return null
        val results = resultsByArcana[arcana].orEmpty()
        // A special-recipe persona is not a result, so slot it into the ladder by level
        val ladder = if (results.any { it.name == other.name }) results
        else (results + other).sortedBy { it.level ?: 0 }
        return ladder.getOrNull(ladder.indexOfFirst { it.name == other.name } + offset)
    }

    /**
     * Builds an owned-aware recursive fusion tree for [target], stopping at any Persona
     * where [ownedChecker] returns true or when [maxDepth] is reached.
     */
    fun buildFusionTree(
        target: Persona,
        ownedChecker: (Persona) -> Boolean,
        recipeOverrides: Map<String, Int> = emptyMap(),
        depth: Int = 0,
        maxDepth: Int = 4,
        visited: Set<String> = emptySet()
    ): FusionTreeNode {
        val isOwned = ownedChecker(target)
        if (isOwned || depth >= maxDepth || target.name in visited) {
            return FusionTreeNode(
                persona = target,
                isOwned = isOwned,
                recipeIndex = 0,
                totalRecipes = 0,
                children = emptyList(),
                summonCost = if (isOwned) 0 else estimatePersonaCost(target.level ?: 0)
            )
        }

        val recipes = calculateFusionsFor(target).sortedBy { recipe ->
            recipe.personas.sumOf { p ->
                if (ownedChecker(p)) 0 else estimatePersonaCost(p.level ?: 0)
            }
        }
        if (recipes.isEmpty()) {
            return FusionTreeNode(
                persona = target,
                isOwned = false,
                recipeIndex = 0,
                totalRecipes = 0,
                children = emptyList(),
                summonCost = estimatePersonaCost(target.level ?: 0)
            )
        }

        val idx = (recipeOverrides[target.name] ?: 0).mod(recipes.size)
        val chosen = recipes[idx]
        val nextVisited = visited + target.name
        val children = chosen.personas.map { ingredient ->
            buildFusionTree(
                target = ingredient,
                ownedChecker = ownedChecker,
                recipeOverrides = recipeOverrides,
                depth = depth + 1,
                maxDepth = maxDepth,
                visited = nextVisited
            )
        }
        return FusionTreeNode(
            persona = target,
            isOwned = false,
            recipeIndex = idx,
            totalRecipes = recipes.size,
            children = children,
            summonCost = children.sumOf { it.summonCost }
        )
    }
}
