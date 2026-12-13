package com.persona.companion.fusion

import com.google.gson.JsonParser
import com.persona.companion.models.Persona

/** What the planner needs to know about a skill. */
data class SkillInfo(val element: String, val rank: Double, val effect: String = "")

/** [learns] and [carries] are bit sets over the planned skills. */
data class SkillRoutePart(val name: String, val learns: Int, val carries: Int)

data class SkillRouteStep(val result: String, val parts: List<SkillRoutePart>, val passes: Int)

data class SkillRoute(
    val key: String,
    val ingredients: List<String>,
    val fusions: Int,
    val cost: Int,
    val level: Int,
    val steps: List<SkillRouteStep> = emptyList()
)

data class RankedSkillRoute(val route: SkillRoute, val missing: List<String>, val needsLevel: Int) {
    /** 0 is ready to fuse, 1 is missing one Persona, 2 is missing more. */
    val group: Int = minOf(missing.size, 2)
}

data class SkillUnlock(val name: String, val count: Int)

data class NaturalSkill(val skill: String, val level: Double)

data class SkillPlan(
    val targetName: String,
    val naturalSkills: List<NaturalSkill>,
    val planned: List<String>,
    val notPlanned: List<String>,
    val blocked: List<String>,
    val unlearned: List<String>,
    val routes: List<RankedSkillRoute>,
    val unlocks: List<SkillUnlock>
)

/**
 * Finds skill routes and ranks them by the Personas the player has registered.
 * docs/skill-planner.js mirrors this object. Change both together.
 */
object SkillRouteRanker {
    const val MAX_PLANNED_SKILLS = 4

    /** Learned by a special event, not by levelling. */
    const val SPECIAL_SKILL_LEVEL = 100.0

    /** Persona 5 data gives skills tied to one Persona rank 99. */
    private const val UNIQUE_SKILL_RANK = 90.0

    private class InheritTable(elements: String, types: String) {
        val elements: List<String> = elements.split(' ')
        val types: Map<String, String> = types.split(' ').associate { it.substringBefore(':') to it.substringAfter(':') }
    }

    /**
     * Which elements each inheritance type accepts, as published with the type codes the Persona
     * data uses (aqiu384/megaten-fusion-tool). P3 and P4 publish odds: 0 means never.
     */
    private val inheritTables: Map<String, InheritTable> = mapOf(
        "p3" to InheritTable(
            "Slash Strike Pierce Fire Ice Elec Wind Light Dark Almighty Ailment Recovery Support",
            "slash:1110000001011 strike:1110000001011 pierce:1110000001011 fire:1111000111111 " +
            "ice:1110100111111 elec:1110010111111 wind:1110001111111 light:0001111101011 " +
            "dark:1111111011100 lidark:0001111111111 ailment:0001111011101 recovery:0001111111111 " +
            "all:1111111111111"
        ),
        "p3r" to InheritTable(
            "Slash Strike Pierce Fire Ice Elec Wind Light Dark Ailment Recovery Support",
            "none:000000000000 strikeA:011111111111 pierceA:101111111111 slashA:110111111111 " +
            "iceA:111011111111 fireA:111101111111 windA:111110111111 elecA:111111011111 " +
            "darkA:111111101101 lightA:111111110011 iceD:111011101101 fireD:111101101101 " +
            "windD:111110101101 elecD:111111001101 iceL:111011110011 fireL:111101110011 " +
            "windL:111110110011 elecL:111111010011 strikeB:111000011111 pierceB:111111100001 " +
            "fireB:111100000011 iceB:111010000011 elecB:111001000011 windB:111000100011 " +
            "lightB:111000010011 darkB:111000001101 slashB:111000000001 lidarkA:000111111111 " +
            "lidarkB:111111111000 ailment:000111101101 recovery:000111110011 almighty:111111111111"
        ),
        "p4" to InheritTable(
            "Phys Fire Ice Elec Wind Light Dark Almighty Ailment Recovery Support",
            "phys:10000111011 fire:11011111111 ice:10111111111 elec:11110111111 " +
            "wind:11101111111 light:01111101011 dark:01111011101 almighty:11111111111 " +
            "ailment:01111011101 recovery:01111101111 support:11111111111"
        ),
        "p5" to InheritTable(
            "Phys Gun Fire Ice Elec Wind Psy Nuclear Bless Curse Ailment Recovery",
            "phys:110000000011 fire:111011111111 ice:110111111111 elec:111110111111 " +
            "wind:111101111111 psy:111111101111 nuke:111111011111 bless:001111111001 " +
            "curse:001111110110 ailment:111111110110 healing:001111111011 support:111111111111 " +
            "almighty:111111111111 none:000000000000"
        )
    )

    private val families = mapOf(
        "p3fes" to "p3", "p3p" to "p3", "p3r" to "p3r", "p4" to "p4", "p4g" to "p4", "p5" to "p5", "p5r" to "p5"
    )

    /** Skills with no element rule (passives, for example) are not restricted. */
    fun canInherit(gameId: String, inherits: String?, skill: SkillInfo?): Boolean {
        val family = families[gameId] ?: return true
        if (skill == null) return true
        if (family == "p5" && skill.rank >= UNIQUE_SKILL_RANK) return false
        val type = inherits.orEmpty().trim()
        val table = inheritTables.getValue(family)
        val row = table.types[type] ?: return true
        if (type == "none") return false
        val at = table.elements.indexOf(if (skill.element == "Nuke") "Nuclear" else skill.element)
        return at < 0 || row[at] == '1'
    }

    /** The type name and the elements it never accepts, for the Persona page. */
    fun inheritanceText(gameId: String, inherits: String?): Pair<String, String> {
        val type = inherits.orEmpty().trim()
        val base = type.replace(Regex("[A-Z]$"), "")
        val label = when (base) {
            "lidark" -> "Light and Dark"
            "nuke" -> "Nuclear"
            else -> base.replaceFirstChar { it.uppercase() }
        }
        val table = families[gameId]?.let { inheritTables.getValue(it) } ?: return label to ""
        val row = table.types[type] ?: return label to ""
        if (type == "none") return label to "Cannot inherit any skills"
        val blocked = table.elements.filterIndexed { i, _ -> row[i] == '0' }
        val rule = if (blocked.isEmpty()) "Can inherit every skill type" else "Cannot inherit: ${blocked.joinToString(", ")} skills"
        return label to rule
    }

    /** Reads a skills file by skill name. */
    fun parseSkillInfo(json: String): Map<String, SkillInfo> {
        val skills = LinkedHashMap<String, SkillInfo>()
        for ((_, value) in JsonParser.parseString(json.removePrefix("\uFEFF")).asJsonObject.entrySet()) {
            val entry = value.asJsonObject
            val name = entry.get("name")?.asString ?: continue
            val element = entry.get("element")?.asString ?: continue
            if (name !in skills) skills[name] = SkillInfo(
                element, entry.get("rank")?.asDouble ?: 0.0,
                entry.get("effect")?.takeIf { it.isJsonPrimitive }?.asString.orEmpty()
            )
        }
        return skills
    }

    private val bestFirst = compareBy<RankedSkillRoute>(
        { it.needsLevel > 0 }, { it.group }, { it.route.fusions }, { it.route.cost }, { it.route.level }, { it.route.key }
    )

    /** [level] 0 means no limit. */
    fun rank(routes: List<SkillRoute>, owned: Set<String>, level: Int): List<RankedSkillRoute> =
        routes.map { route ->
            RankedSkillRoute(
                route = route,
                missing = route.ingredients.filter { it !in owned },
                needsLevel = if (level > 0 && route.level > level) route.level else 0
            )
        }.sortedWith(bestFirst)

    /** Personas that would each complete the most reachable routes on their own. */
    fun suggestUnlocks(ranked: List<RankedSkillRoute>, limit: Int = 3): List<SkillUnlock> =
        ranked.filter { it.needsLevel == 0 && it.missing.size == 1 }
            .groupingBy { it.missing[0] }
            .eachCount()
            .map { (name, count) -> SkillUnlock(name, count) }
            .sortedWith(compareByDescending<SkillUnlock> { it.count }.thenBy { it.name })
            .take(limit)

    /**
     * Every way to fuse [target] in one fusion, or with one extra fusion per ingredient, so that
     * each skill comes from a Persona that learns it and can pass to each result.
     */
    fun build(
        target: String,
        skills: List<String>,
        owned: Set<String>,
        level: Int,
        recipesFor: (String) -> List<List<String>>,
        learns: (String, String) -> Boolean,
        accepts: (String, String) -> Boolean,
        levelOf: (String) -> Int,
        costOf: (String) -> Int
    ): List<SkillRoute> {
        val all = (1 shl skills.size) - 1
        fun mask(test: (String) -> Boolean): Int =
            skills.foldIndexed(0) { i, m, skill -> if (test(skill)) m or (1 shl i) else m }

        val learnedMasks = HashMap<String, Int>()
        fun learned(name: String): Int = learnedMasks.getOrPut(name) { mask { learns(name, it) } }
        val acceptedMasks = HashMap<String, Int>()
        fun accepted(name: String): Int = acceptedMasks.getOrPut(name) { mask { accepts(name, it) } }
        val recipeLists = HashMap<String, List<List<String>>>()
        fun recipes(name: String): List<List<String>> =
            recipeLists.getOrPut(name) { recipesFor(name).map { it.sorted() } }

        if (all == 0 || accepted(target) != all) return emptyList()

        // Ways to get one ingredient carrying the wanted skills: as it is (null), or by fusing it first
        val ways = HashMap<Pair<String, Int>, List<List<String>?>>()
        fun waysToCarry(name: String, want: Int): List<List<String>?> = ways.getOrPut(name to want) {
            val pass = want and learned(name).inv()
            when {
                pass == 0 -> listOf<List<String>?>(null)
                accepted(name) and pass != pass -> emptyList<List<String>?>()
                else -> {
                    val found = recipes(name).filter { recipe ->
                        target !in recipe && recipe.fold(0) { m, n -> m or learned(n) } and pass == pass
                    }
                    // Several skills multiply the combinations, so keep the best two ways per ingredient
                    if (skills.size > 1 && found.size > 2) {
                        rank(
                            found.map { recipe ->
                                SkillRoute(
                                    key = recipe.joinToString(" + "),
                                    ingredients = recipe,
                                    fusions = 1,
                                    cost = recipe.sumOf { costOf(it) },
                                    level = recipe.maxOf { levelOf(it) }
                                )
                            },
                            owned, level
                        ).take(2).map { it.route.ingredients }
                    } else found
                }
            }
        }

        // The first ingredient that learns a skill is the one that passes it on
        fun partsOf(recipe: List<String>, pass: Int): List<SkillRoutePart> {
            var left = pass
            return recipe.map { name ->
                val own = learned(name) and left
                left = left and own.inv()
                SkillRoutePart(name, learns = own, carries = 0)
            }
        }

        val routes = mutableListOf<SkillRoute>()
        val seen = HashSet<String>()
        fun add(recipe: List<String>, want: IntArray, how: Array<List<String>?>) {
            val steps = mutableListOf<SkillRouteStep>()
            val leaves = mutableListOf<String>()
            var top = levelOf(target)
            recipe.forEachIndexed { i, name ->
                top = maxOf(top, levelOf(name))
                val way = how[i]
                if (way == null) {
                    leaves.add(name)
                } else {
                    val pass = want[i] and learned(name).inv()
                    steps.add(SkillRouteStep(name, partsOf(way, pass), pass))
                    way.forEach {
                        leaves.add(it)
                        top = maxOf(top, levelOf(it))
                    }
                }
            }
            steps.add(
                SkillRouteStep(
                    result = target,
                    parts = recipe.mapIndexed { i, name ->
                        SkillRoutePart(name, want[i] and learned(name), want[i] and learned(name).inv())
                    },
                    passes = all
                )
            )
            val key = steps.joinToString("; ") { step -> "${step.parts.joinToString(" + ") { it.name }} = ${step.result}" }
            if (!seen.add(key)) return
            routes.add(
                SkillRoute(
                    key = key,
                    ingredients = leaves.distinct(),
                    fusions = steps.size,
                    cost = leaves.sumOf { costOf(it) },
                    level = top,
                    steps = steps
                )
            )
        }

        for (recipe in recipes(target)) {
            // If an ingredient learns the skill it carries it, otherwise any that accepts it can
            val carriers: List<List<Int>> = skills.indices.map { s ->
                val direct = recipe.indexOfFirst { learned(it) and (1 shl s) != 0 }
                if (direct >= 0) listOf(direct)
                else recipe.indices.filter { accepted(recipe[it]) and (1 shl s) != 0 }
            }
            val want = IntArray(recipe.size)
            val how = arrayOfNulls<List<String>>(recipe.size)
            fun choose(i: Int) {
                if (i == recipe.size) {
                    add(recipe, want, how)
                    return
                }
                for (way in waysToCarry(recipe[i], want[i])) {
                    how[i] = way
                    choose(i + 1)
                }
            }
            fun assign(s: Int) {
                if (s == skills.size) {
                    choose(0)
                    return
                }
                for (i in carriers[s]) {
                    want[i] = want[i] or (1 shl s)
                    assign(s + 1)
                    want[i] = want[i] and (1 shl s).inv()
                }
            }
            assign(0)
        }
        return routes
    }

    /** [owned] holds names and [level] 0 means no limit. */
    fun plan(
        gameId: String,
        personas: List<Persona>,
        calculator: FusionCalculator,
        skillInfo: Map<String, SkillInfo>,
        target: Persona,
        wanted: List<String>,
        owned: Set<String>,
        level: Int
    ): SkillPlan {
        val byName = personas.associateBy { it.name }
        val natural = wanted.mapNotNull { skill -> target.skills?.get(skill)?.let { NaturalSkill(skill, it) } }
        val needed = wanted.filter { target.skills?.containsKey(it) != true }
        val planned = needed.take(MAX_PLANNED_SKILLS)

        fun learns(name: String, skill: String): Boolean {
            val at = byName[name]?.skills?.get(skill) ?: return false
            return at < SPECIAL_SKILL_LEVEL
        }
        fun accepts(name: String, skill: String): Boolean = canInherit(gameId, byName[name]?.inherits, skillInfo[skill])
        fun levelOf(name: String): Int = byName[name]?.level ?: 0

        val routes = rank(
            build(
                target = target.name,
                skills = planned,
                owned = owned,
                level = level,
                recipesFor = { name ->
                    byName[name]?.let { persona ->
                        calculator.calculateFusionsFor(persona).map { recipe -> recipe.personas.map { it.name } }
                    }.orEmpty()
                },
                learns = ::learns,
                accepts = ::accepts,
                levelOf = ::levelOf,
                costOf = { calculator.estimatePersonaCost(levelOf(it)) }
            ),
            owned, level
        )
        return SkillPlan(
            targetName = target.name,
            naturalSkills = natural,
            planned = planned,
            notPlanned = needed.drop(MAX_PLANNED_SKILLS),
            blocked = planned.filter { !accepts(target.name, it) },
            unlearned = planned.filter { skill -> personas.none { learns(it.name, skill) } },
            routes = routes,
            unlocks = suggestUnlocks(routes)
        )
    }
}
