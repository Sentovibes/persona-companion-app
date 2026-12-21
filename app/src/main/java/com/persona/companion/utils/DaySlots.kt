package com.persona.companion.utils

import com.persona.companion.models.DayGuideDay

/** Which halves of a day are yours. [known] is false when the guide doesn't say. */
data class DaySlots(val daytime: Boolean, val evening: Boolean, val known: Boolean) {

    val any: Boolean get() = daytime || evening

    /** A link with no fixed time, or one that moves between the two, can use either half. */
    fun suits(time: String?): Boolean {
        val byDay = time.orEmpty().contains("daytime", ignoreCase = true)
        val byNight = time.orEmpty().contains("evening", ignoreCase = true)
        if (byDay == byNight) return any
        return if (byDay) daytime else evening
    }

    val text: String
        get() = when {
            !known -> "The guide doesn't say if you get free time"
            daytime && evening -> "Free in the daytime and evening"
            daytime -> "Free in the daytime, evening is taken"
            evening -> "Free in the evening, daytime is taken"
            else -> "No free time"
        }

    companion object {
        private val BUSY_CATEGORIES = setOf("story", "event", "exam")

        /**
         * The guide marks this per date in `free`. A story, event or exam day without a mark is unknown,
         * so neither half is offered but nothing is claimed about it either.
         * docs/planner.js and platform/core/src/planner.js match this. Change them together.
         */
        fun of(guide: DayGuideDay): DaySlots {
            val free = guide.free
            if (!free.isNullOrEmpty()) {
                return DaySlots(free == "both" || free == "day", free == "both" || free == "evening", true)
            }
            val open = DayPlanner.displayCategory(guide) !in BUSY_CATEGORIES
            return DaySlots(open, open, open)
        }
    }
}
