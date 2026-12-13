package com.persona.companion.utils

import com.persona.companion.models.Item

data class ShopNeed(val name: String, val count: Int, val from: String = "")
data class ShopEntry(val item: Item, val needs: List<ShopNeed>, val note: String)
data class ShopGroup(val title: String, val entries: List<ShopEntry>)
data class ShopGuide(val shop: String, val title: String, val note: String, val groups: List<ShopGroup>)
data class MaterialUse(val item: String, val count: Int, val shop: String)

/**
 * Weapon shops and trades for each game, read from the item list's acquisition lines.
 * docs/shops.js mirrors this object, and tests/shops-fixtures.json checks both. Change both together.
 */
object Shops {
    private val SHOPS = mapOf(
        "p3fes" to listOf("Police Station", "Be Blue V", "Shinshoudo Antiques"),
        "p3p" to listOf("Police Station", "Shinshoudo Antiques"),
        "p3r" to listOf("Police Station", "Mayoido Antiques"),
        "p4" to listOf("Daidara Metalworks", "Riverbed - Trade"),
        "p4g" to listOf("Daidara Metalworks", "Shiroku Pub"),
        "p5" to listOf("Untouchable"),
        "p5r" to listOf("Untouchable")
    )
    private val TITLES = mapOf("Riverbed - Trade" to "Riverbed fishing trade")
    private val NOTES = mapOf(
        "Daidara Metalworks" to "Sell the listed materials to unlock each item.",
        "Shiroku Pub" to "Trade the listed stones for each item.",
        "Riverbed - Trade" to "Trade the listed fish for each item.",
        "Shinshoudo Antiques" to "Trade the listed gems for each item.",
        "Mayoido Antiques" to "Trade the listed materials for each item."
    )
    private val TRADES = listOf("Daidara Metalworks", "Shiroku Pub", "Riverbed - Trade", "Shinshoudo Antiques", "Mayoido Antiques")

    /** These shops keep the trade in the price field: "Ruby x1, Sapphire x1" or "Opal x2 / ¥5,980" */
    private val PRICE_TRADES = listOf("Shinshoudo Antiques", "Mayoido Antiques")
    private val PALACES = listOf(
        "Kamoshida's Palace", "Madarame's Palace", "Kaneshiro's Palace", "Futaba's Palace",
        "Okumura's Palace", "Niijima's Palace", "Shido's Palace", "Maruki's Palace"
    )
    private val MONTHS = listOf(
        "April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March"
    )
    private val CATEGORIES = listOf("Weapon", "Armor", "Accessory", "Consumable", "Outfit")
    private const val NO_DATE = "No date listed"
    private const val NO_MATERIAL = "No material needed"

    private val needPart = Regex("^(.+?) x(\\d+)$")
    private val inlineA = Regex("^(.+?) x(\\d+) \\((\\w+)\\)$")
    private val inlineB = Regex("^(.+?) \\((\\w+); x(\\d+)\\)$")
    private val dateRe = Regex("^(\\d{1,2})/(\\d{1,2})$")
    private val levelRe = Regex("^(?:Lv|Level) (\\d+)$")
    private val parenRe = Regex("^\\((.*)\\)$")
    private val answerRe = Regex("^\"?The Answer\"?$")

    fun hasGuide(gameId: String): Boolean = gameId in SHOPS

    /** Shown above the Episode Aigis shop guide: only part of its trade list is known. */
    const val AIGIS_NOTE = "Episode Aigis trades confirmed so far. This is a partial list: other armor, accessories and cards may be traded too."

    /**
     * The items for the chosen P3R story. Episode Aigis entries replace main-story items with the
     * same name there and are left out of the main story. docs/shops.js matches this.
     */
    fun forStory(items: List<Item>, aigis: Boolean): List<Item> {
        val episode = items.filter { it.episodeAigis == true }
        if (!aigis) return items.filter { it.episodeAigis != true }
        val names = episode.map { it.name }.toSet()
        return items.filter { it.episodeAigis != true && it.name !in names } + episode
    }

    private fun lines(item: Item?): List<String> =
        item?.location.orEmpty().split('\n').map { it.trim() }.filter { it.isNotEmpty() }

    /** "Requires Black Signature x6" or "Requires Howlite x5, Ryugu Stone x1" */
    fun needs(item: Item): List<ShopNeed> {
        val line = lines(item).firstOrNull { it.startsWith("Requires ") } ?: return emptyList()
        return line.removePrefix("Requires ").split(',').mapNotNull { part ->
            needPart.find(part.trim())?.let { ShopNeed(it.groupValues[1], it.groupValues[2].toInt()) }
        }
    }

    private data class Inline(val name: String, val count: Int, val month: String)

    /** Riverbed lines can carry the trade: "Huge Fish x3 (October)" or "Amber Seema (July; x4)" */
    private fun inlineTrade(rest: String): Inline? {
        inlineA.find(rest)?.let { return Inline(it.groupValues[1], it.groupValues[2].toInt(), it.groupValues[3]) }
        inlineB.find(rest)?.let { return Inline(it.groupValues[1], it.groupValues[3].toInt(), it.groupValues[2]) }
        return null
    }

    private val priceTrade = Regex(" x[0-9]+")

    private fun priceNeeds(item: Item): List<ShopNeed> {
        val part = item.price.orEmpty().split(" / ").map { it.trim() }
            .firstOrNull { priceTrade.containsMatchIn(it) && !it.startsWith("¥") } ?: return emptyList()
        return part.split(',').mapNotNull { p -> needPart.find(p.trim())?.let { ShopNeed(it.groupValues[1], it.groupValues[2].toInt()) } }
    }

    /** The materials one shop line asks for. A "Requires" line belongs to the item's first trade. */
    private fun lineNeeds(shop: String, item: Item, rest: String): List<ShopNeed> {
        if (shop in PRICE_TRADES) return priceNeeds(item)
        inlineTrade(rest)?.let { return listOf(ShopNeed(it.name, it.count)) }
        val first = TRADES.firstOrNull { trade -> lines(item).any { it.startsWith(trade) } }
        return if (first == shop) needs(item) else emptyList()
    }

    private data class GroupKey(val title: String, val rank: Int, val order: Int, val note: String = "")

    private fun group(shop: String, rest: String, item: Item, hasNeeds: Boolean): GroupKey {
        inlineTrade(rest)?.let { if (it.month in MONTHS) return GroupKey(it.month, 1, MONTHS.indexOf(it.month)) }
        if (rest.contains("vending machine", ignoreCase = true)) {
            val title = rest.trimStart(',', ' ').substringBefore(" (").substringBefore("(").trim()
            val note = Regex("\\((.*)\\)").find(rest)?.groupValues?.get(1).orEmpty()
            return GroupKey(title, 8, 0, note)
        }
        val inner = parenRe.find(rest.trimStart(',', ' ', '-'))?.groupValues?.get(1)
        if (inner != null) {
            dateRe.find(inner)?.let {
                val month = it.groupValues[1].toInt()
                return GroupKey("From $inner", 1, (month + 8) % 12 * 100 + it.groupValues[2].toInt())
            }
            levelRe.find(inner)?.let { return GroupKey("Level ${it.groupValues[1]}", 2, it.groupValues[1].toInt()) }
            PALACES.indexOf(inner).takeIf { it >= 0 }?.let { return GroupKey(inner, 0, it) }
            MONTHS.indexOf(inner).takeIf { it >= 0 }?.let { return GroupKey(inner, 1, it) }
            if (answerRe.matches(inner)) return GroupKey("The Answer", 7, 0)
        }
        if (shop in TRADES) {
            if (!hasNeeds) return GroupKey(NO_MATERIAL, 6, 0)
            val category = item.category ?: "Other"
            val at = CATEGORIES.indexOf(category)
            return GroupKey(category, 3, if (at < 0) CATEGORIES.size else at)
        }
        return GroupKey(NO_DATE, 9, 0)
    }

    fun guide(gameId: String, items: List<Item>): List<ShopGuide> {
        val byName = items.associateBy { it.name }
        return SHOPS[gameId].orEmpty().mapNotNull { shop ->
            val keys = LinkedHashMap<String, GroupKey>()
            val groups = LinkedHashMap<String, MutableList<ShopEntry>>()
            for (item in items) {
                for (line in lines(item)) {
                    if (!line.startsWith(shop)) continue
                    val rest = line.removePrefix(shop).trim()
                    val own = lineNeeds(shop, item, rest)
                    val key = group(shop, rest, item, own.isNotEmpty())
                    keys.putIfAbsent(key.title, key)
                    val list = groups.getOrPut(key.title) { mutableListOf() }
                    if (list.any { it.item.name == item.name }) continue
                    list += ShopEntry(item, own.map { it.copy(from = lines(byName[it.name]).firstOrNull().orEmpty()) }, key.note)
                }
            }
            if (groups.isEmpty()) return@mapNotNull null
            val sorted = groups.keys.sortedWith(
                compareBy<String>({ keys.getValue(it).rank }, { keys.getValue(it).order }).thenComparator { a, b -> compareJs(a, b) }
            )
            ShopGuide(
                shop = shop,
                title = TITLES[shop] ?: shop,
                note = NOTES[shop].orEmpty(),
                groups = sorted.map { title -> ShopGroup(title, groups.getValue(title).sortedWith { a, b -> compareJs(a.item.name, b.item.name) }) }
            )
        }
    }

    /** Material name to what trading it gets you, for the trades this game has. */
    fun uses(gameId: String, items: List<Item>): Map<String, List<MaterialUse>> {
        val trades = TRADES.filter { it in SHOPS[gameId].orEmpty() }
        val out = LinkedHashMap<String, MutableList<MaterialUse>>()
        for (item in items) {
            for (line in lines(item)) {
                val shop = trades.firstOrNull { line.startsWith(it) } ?: continue
                val title = TITLES[shop] ?: shop
                for (need in lineNeeds(shop, item, line.removePrefix(shop).trim())) {
                    val list = out.getOrPut(need.name) { mutableListOf() }
                    if (list.none { it.item == item.name && it.shop == title }) list += MaterialUse(item.name, need.count, title)
                }
            }
        }
        return out.mapValues { (_, list) -> list.sortedWith { a, b -> compareJs(a.item, b.item) } }
    }

    /** The same order as JavaScript's localeCompare for these names: case-insensitive first. */
    private fun compareJs(a: String, b: String): Int =
        java.text.Collator.getInstance(java.util.Locale.ENGLISH).compare(a, b)
}
