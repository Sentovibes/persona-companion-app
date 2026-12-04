package com.persona.companion.utils

import com.persona.companion.models.Item

enum class ItemSort(val label: String) {
    NAME("Name"),
    PRICE_ASC("Price, low to high"),
    PRICE_DESC("Price, high to low"),
    ATTACK("Attack"),
    DEFENSE("Defense")
}

data class ItemFilter(
    val category: String? = null,
    val equip: String? = null,
    val source: String? = null,
    val sort: ItemSort = ItemSort.NAME
) {
    val activeCount: Int get() = listOfNotNull(category, equip, source).size
}

/**
 * Item filters: category, who can equip it, how to get it, and sorting.
 * docs/shops.js (ItemFilters) mirrors this object; tests/item-filters-fixtures.json checks both.
 */
object ItemFilters {
    /** Key, label and the pattern a location line must match. */
    val SOURCES: List<Triple<String, String, Regex>> = listOf(
        Triple("drop", "Drops", Regex("^Dropped by|\\bdrops?\\b", RegexOption.IGNORE_CASE)),
        Triple("chest", "Chests", Regex("chest", RegexOption.IGNORE_CASE)),
        Triple("request", "Requests", Regex("request|quest", RegexOption.IGNORE_CASE)),
        Triple("trade", "Trades", Regex("^Requires |\\btrade\\b|Daidara|Shiroku|Antiques", RegexOption.IGNORE_CASE)),
        Triple("shuffle", "Shuffle Time", Regex("Shuffle Time", RegexOption.IGNORE_CASE)),
        Triple("negotiation", "Negotiation", Regex("^Negotiation", RegexOption.IGNORE_CASE)),
        Triple("fusion", "Fusion", Regex("Electric Chair|itemiz|^Persona:|fusion accident|Sword fusion", RegexOption.IGNORE_CASE)),
        Triple("shop", "Shops", Regex("Police Station|Untouchable|Be Blue V|Commodities|TV Shopping|Vending|Shop|Store|Pharmacy|Mall|Junes|Konbini|Pub|Market|Boutique|Kiosk|Clinic|Café|Cafe", RegexOption.IGNORE_CASE))
    )
    private val forRe = Regex("(?:^|\\.\\s?)For ([A-Z][\\w .'&-]*?)(?:\\.|$)")
    private val oddEquip = Regex("\\b(?:All|except|only|men|women)\\b|&", RegexOption.IGNORE_CASE)
    private val priceRe = Regex("¥([0-9,]+)")
    private val attackRe = Regex("Attack ([0-9]+)")
    private val defenseRe = Regex("Defense ([0-9]+)")

    private fun lines(item: Item) = item.location.orEmpty().split('\n').map { it.trim() }.filter { it.isNotEmpty() }

    /** Kinds of source an item has, in [SOURCES] order. Anything bought for yen counts as a shop. */
    fun sources(item: Item): List<String> {
        val kinds = mutableSetOf<String>()
        for (line in lines(item)) {
            SOURCES.firstOrNull { it.third.containsMatchIn(line) }?.let { kinds += it.first }
        }
        if (item.price.orEmpty().contains('¥')) kinds += "shop"
        return SOURCES.map { it.first }.filter { it in kinds }
    }

    /** "For Ann. Attack 60" gives "Ann". */
    fun equip(item: Item): String =
        (forRe.find(item.effect.orEmpty()) ?: forRe.find(item.description.orEmpty()))?.groupValues?.get(1)?.trim().orEmpty()

    private fun number(text: String?, re: Regex): Int =
        re.find(text.orEmpty())?.groupValues?.get(1)?.replace(",", "")?.toIntOrNull() ?: 0

    fun price(item: Item) = number(item.price, priceRe)
    fun attack(item: Item) = item.attack?.toIntOrNull() ?: number(item.effect, attackRe)
    fun defense(item: Item) = number(item.effect, defenseRe)

    private val collator = java.text.Collator.getInstance(java.util.Locale.ENGLISH)

    fun apply(items: List<Item>, f: ItemFilter): List<Item> {
        val out = items.filter { i ->
            (f.category == null || i.category == f.category) &&
                (f.equip == null || equip(i) == f.equip) &&
                (f.source == null || f.source in sources(i))
        }
        val byName = Comparator<Item> { a, b -> collator.compare(a.name, b.name) }
        val order: Comparator<Item> = when (f.sort) {
            ItemSort.NAME -> byName
            ItemSort.PRICE_ASC -> compareBy<Item> { price(it).takeIf { p -> p > 0 } ?: Int.MAX_VALUE }.then(byName)
            ItemSort.PRICE_DESC -> compareByDescending<Item> { price(it) }.then(byName)
            ItemSort.ATTACK -> compareByDescending<Item> { attack(it) }.then(byName)
            ItemSort.DEFENSE -> compareByDescending<Item> { defense(it) }.then(byName)
        }
        return out.sortedWith(order)
    }

    /** Who can equip, most common first, and the kinds of source present in this game. */
    fun equipChoices(items: List<Item>): List<String> {
        // One-off phrasings such as "All except Morgana & Akechi" stay out of the choices
        val count = items.map { equip(it) }.filter { it.isNotEmpty() && !oddEquip.containsMatchIn(it) }.groupingBy { it }.eachCount()
        return count.keys.sortedWith(compareByDescending<String> { count.getValue(it) }.thenComparator { a, b -> collator.compare(a, b) })
    }

    fun sourceChoices(items: List<Item>): List<Pair<String, String>> {
        val present = items.flatMap { sources(it) }.toSet()
        return SOURCES.filter { it.first in present }.map { it.first to it.second }
    }
}
