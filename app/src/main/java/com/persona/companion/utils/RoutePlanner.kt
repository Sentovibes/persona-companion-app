package com.persona.companion.utils

import com.persona.companion.models.LinkRules
import com.persona.companion.models.LinkTarget
import com.persona.companion.models.SocialLink
import com.persona.companion.models.SocialLinkRank
import java.time.DayOfWeek

/** One planned visit. [up] says whether the link reaches [rank] on it; [note] is what that rank asks for. */
data class RouteVisit(
    val date: String,
    val evening: Boolean,
    val arcana: String,
    val rank: Int,
    val up: Boolean,
    val loose: Boolean,
    val note: String
)

/** How far a link gets. [finish] is the day it reaches [goal], or null when it doesn't before [by]. */
data class RouteLink(
    val arcana: String,
    val goal: Int,
    val reaches: Int,
    val finish: String?,
    val by: String
)

data class RouteOpenSlot(val date: String, val evening: Boolean)

data class RoutePlan(
    val visits: List<RouteVisit>,
    val links: List<RouteLink>,
    /** Links that follow the story or have no time of day, so they can't be planned. */
    val noTime: List<String>,
    /** Days kept free for dungeons. */
    val dungeon: List<String>,
    val open: List<RouteOpenSlot>
) {
    val openDaytimes: Int get() = open.count { !it.evening }
    val openEvenings: Int get() = open.count { it.evening }
}

/** [visitCost]: progress a rank takes when a visit gives 2. Casual play needs three visits for two ranks. */
enum class RoutePace(val key: String, val visitCost: Int) { BEST("best", 2), CASUAL("casual", 3) }

/**
 * Who to see each day and evening so as many links as possible finish in time. It is recalculated from
 * the saved day and ranks, so missing a day just gives a new plan.
 * docs/route-planner.js mirrors this; tests/route-planner-fixtures.json keeps them in step.
 */
object RoutePlanner {

    val DUNGEON_DAYS = listOf(0, 2, 4)
    private const val MAX_RANK = 10
    private const val VISIT = 2
    private const val NEVER = Int.MAX_VALUE
    private const val ARCANA =
        "Magician|Priestess|Empress|Emperor|Hierophant|Lovers|Chariot|Justice|Hermit|Fortune|Strength|Hanged[- ]Man|" +
            "Death|Temperance|Devil|Tower|Star|Moon|Sun|Judgement|Aeon|Jester|Faith|Councillor"
    private val NEEDS = Regex("""\b($ARCANA)(?:'s Social Link)?(?: \([^)]*\))? Rank (\d+)""", RegexOption.IGNORE_CASE)
    private val RANK_NUMBER = Regex("""^Rank (\d+)""")
    private val OTHER_ROUTE = Regex("""^If you chose""", RegexOption.IGNORE_CASE)
    private val GATE = Regex("""(?:Locked until|Available Starting) (\d{1,2}/\d{1,2})""", RegexOption.IGNORE_CASE)
    private val BARE_DATE = Regex("""^\d{1,2}/\d{1,2}$""")
    private val BRACKETS = Regex("""\([^)]*\)""")

    private fun baseName(arcana: String) = arcana.substringBefore('(').trim()
    private fun plain(arcana: String) = baseName(arcana).lowercase().replace('-', ' ')
    private fun String.has(text: String) = contains(text, ignoreCase = true)
    private fun String.starts(text: String) = startsWith(text, ignoreCase = true)

    private data class Need(val arcana: String, val rank: Int)
    private class RankNotes(val notes: Map<Int, String>, val gates: Map<Int, Int>, val auto: Int?)
    private class RouteDay(val date: String, val at: Int, var daytime: Boolean, var evening: Boolean)
    private class Turn(val day: RouteDay, val evening: Boolean)

    private class Job(
        val arcana: String, val rank: Int, val goal: Int, val target: LinkTarget?, val start: Int?, val time: String,
        val schedule: String, val needs: List<Need>, val wholeDay: Boolean, val wait: Int, val deadline: Int,
        val notes: Map<Int, String>, val gates: Map<Int, Int>, val closed: List<IntRange>, val pinned: Boolean, val loose: Boolean
    ) {
        val continues get() = target?.continues == true
        val usable = HashSet<Int>()
        var before = IntArray(1)
        var endTurn = 0
        var targetTurn = 0
    }

    private class Run(val visits: List<RouteVisit>, val rank: IntArray, val finish: Array<String?>)

    /** "Tue, Fri (Manual) / Thu, Sun (Auto)": both halves give ranks. */
    private fun bothHalves(schedule: String) =
        if (schedule.contains("(Auto)")) schedule.replace(BRACKETS, "").replaceFirst('/', ',') else schedule

    /** Loose links have no fixed days in the data, so they are planned on any day and marked. */
    private fun isLoose(gameId: String, full: String, date: String): Boolean {
        val schedule = LinkAvailability.scheduleOn(gameId, full, date).text
        return schedule.has("irregular") || (!schedule.starts("weekdays") && LinkAvailability.scheduledDays(schedule, date) == null)
    }

    private fun meets(gameId: String, schedule: String, date: String): Boolean {
        LinkAvailability.meetsOn(gameId, schedule, date)?.let { return it }
        val weekday = DayPlanner.weekday(gameId, date)
        if (schedule.starts("weekdays")) return weekday != null && weekday != DayOfWeek.SATURDAY && weekday != DayOfWeek.SUNDAY
        return !schedule.starts("club days") || weekday != DayOfWeek.SUNDAY
    }

    /** What each rank asks for, and the day it opens ("Locked until 8/28"), from the rank list. */
    private fun rankNotes(ranks: List<SocialLinkRank>, rules: LinkRules?, arcana: String): RankNotes {
        val notes = mutableMapOf<Int, String>()
        val gates = mutableMapOf<Int, Int>()
        var auto: Int? = null
        for (r in ranks) {
            val rank = RANK_NUMBER.find(r.rankName)?.groupValues?.get(1)?.toInt() ?: continue
            val text = r.requirements?.takeIf { it.isNotEmpty() && !OTHER_ROUTE.containsMatchIn(it) } ?: continue
            if (rank in notes) continue
            notes[rank] = text
            // "Rank 1: Auto" on a fixed date costs no visit
            if (rank == 1 && r.rankName.contains(": Auto") && BARE_DATE.matches(text)) auto = DayPlanner.ordinal(text)
            GATE.find(text)?.let { DayPlanner.ordinal(it.groupValues[1]) }?.let { gates[rank] = it }
        }
        rules?.gates.orEmpty().filter { it.arcana == arcana }
            .forEach { gate -> DayPlanner.ordinal(gate.from)?.let { gates[gate.rank] = it } }
        return RankNotes(notes, gates, auto)
    }

    fun plan(
        gameId: String,
        from: String,
        timeline: List<PlannedDay>,
        links: List<SocialLink>,
        rankOf: (String) -> Int,
        rules: LinkRules?,
        protagonist: String?,
        isPinned: (String) -> Boolean = { false },
        skip: Set<String> = emptySet(),
        pace: RoutePace = RoutePace.BEST,
        dungeonDays: Int = 2
    ): RoutePlan? {
        val cost = pace.visitCost
        val today = DayPlanner.ordinal(from) ?: return null
        if (timeline.isEmpty()) return null
        val lastDay = rules?.lastDay?.let { DayPlanner.ordinal(it) } ?: NEVER
        val starts = rules?.startsFor(protagonist).orEmpty()
        val days = timeline.mapNotNull { d ->
            val guide = d.guide ?: return@mapNotNull null
            val at = DayPlanner.ordinal(d.date)?.takeIf { it in today..lastDay } ?: return@mapNotNull null
            val slots = DaySlots.of(guide)
            RouteDay(d.date, at, slots.daytime, slots.evening)
        }

        // Who can be planned
        val noTime = mutableListOf<String>()
        val jobs = mutableListOf<Job>()
        val variants = mutableSetOf<String>()
        val trackedBases = links.filter { rankOf(it.arcana) > 0 }.map { baseName(it.arcana) }.toSet()
        for (link in links) {
            val arcana = link.arcana
            val details = link.details ?: continue
            val saved = rankOf(arcana)
            if (saved >= MAX_RANK) continue
            if (saved == 0 && '(' in arcana && (baseName(arcana) in trackedBases || baseName(arcana) in variants)) continue
            val target = rules?.targets?.find { it.arcana == arcana && (it.protagonist == null || it.protagonist == protagonist) }
            val info = rankNotes(link.ranks, rules, arcana)
            val rank = if (saved == 0 && info.auto != null) 1 else saved
            val fixedTarget = target?.takeIf { it.continues != true }
            val deadline = minOf(fixedTarget?.let { DayPlanner.ordinal(it.by) } ?: lastDay, lastDay)
            // Ranks that only open after the last day come from the story
            val firstLate = info.gates.filter { it.value > deadline }.keys.minOrNull()
            val goal = minOf(fixedTarget?.rank ?: MAX_RANK, firstLate?.minus(1) ?: MAX_RANK)
            if (rank >= goal) continue
            val time = details.timeOfDay.orEmpty()
            if (!time.has("daytime") && !time.has("evening")) { noTime += arcana; continue }
            if ('(' in arcana) variants += baseName(arcana)
            if (arcana in skip) continue
            val extra = starts[arcana] ?: starts[baseName(arcana)]
            val schedule = bothHalves(details.schedule.orEmpty())
            jobs += Job(
                arcana = arcana, rank = rank, goal = goal, target = target, time = time, schedule = schedule,
                start = if (saved > 0) null else info.auto ?: LinkAvailability.startOrdinal(details.trigger) ?: extra?.let { DayPlanner.ordinal(it.date) },
                needs = if (saved > 0 || info.auto != null) emptyList()
                else NEEDS.findAll("${details.trigger.orEmpty()} ${extra?.condition.orEmpty()}")
                    .map { Need(plain(it.groupValues[1]), it.groupValues[2].toInt()) }.toList(),
                wholeDay = time.has("entire day"),
                wait = if (details.schedule.orEmpty().has("Won't appear after Rank Up")) 3 else 0,
                deadline = deadline, notes = info.notes, gates = info.gates,
                closed = rules?.closed.orEmpty().filter { it.arcana == arcana }.mapNotNull {
                    val a = DayPlanner.ordinal(it.from); val b = DayPlanner.ordinal(it.to)
                    if (a != null && b != null) a..b else null
                },
                pinned = isPinned(arcana), loose = isLoose(gameId, schedule, from)
            )
        }

        val p3 = gameId.startsWith("p3")
        val schoolClosed = days.associate { it.at to (LinkAvailability.schoolWarning(timeline, it.at) != null) }
        fun couldMeet(job: Job, day: RouteDay, evening: Boolean): Boolean {
            if ((job.start != null && day.at < job.start) || day.at > job.deadline) return false
            if (job.closed.any { day.at in it }) return false
            if (LinkAvailability.exceptOrdinal(job.schedule) == day.at) return false
            if (!meets(gameId, job.schedule, day.date)) return false
            val schoolOnly = (p3 && job.schedule.has("Exams")) || job.schedule.has("School Days")
            if (schoolOnly && schoolClosed.getValue(day.at)) return false
            return if (evening) job.time.has("evening") else job.time.has("daytime")
        }

        // Keep some time for dungeons: the days with the fewest people to see. Tartarus only takes the evening.
        val reserved = mutableListOf<RouteDay>()
        days.filter { it.evening && (p3 || it.daytime) }.groupBy { it.date.substringBefore('/') }.values.forEach { month ->
            month.map { day -> day to jobs.count { (!p3 && couldMeet(it, day, false)) || couldMeet(it, day, true) } }
                .sortedWith(compareBy({ it.second }, { it.first.at }))
                .take(minOf(dungeonDays, month.size / 5))
                .forEach { (day, _) ->
                    day.evening = false
                    if (!p3) day.daytime = false
                    reserved += day
                }
        }
        reserved.sortBy { it.at }

        val turns = days.flatMap { day ->
            listOfNotNull(if (day.daytime) Turn(day, false) else null, if (day.evening) Turn(day, true) else null)
        }
        fun firstTurnAfter(at: Int) = turns.indexOfFirst { it.day.at > at }.let { if (it < 0) turns.size else it }
        for (job in jobs) {
            job.before = IntArray(turns.size + 1)
            turns.forEachIndexed { k, turn ->
                val ok = couldMeet(job, turn.day, turn.evening) && !(job.wholeDay && !(turn.day.daytime && turn.day.evening))
                if (ok) job.usable += k
                job.before[k + 1] = job.before[k] + if (ok) 1 else 0
            }
            job.endTurn = firstTurnAfter(job.deadline)
            job.targetTurn = if (job.continues) firstTurnAfter(DayPlanner.ordinal(job.target!!.by) ?: NEVER) else job.endTurn
        }

        fun visitsFor(ranks: Int, progress: Int) = (maxOf(0, ranks * cost - progress) + VISIT - 1) / VISIT
        val savedRank = links.groupBy { plain(it.arcana) }.mapValues { (_, all) -> all.maxOf { rankOf(it.arcana) } }

        fun run(first: Set<Int>): Run {
            val rank = IntArray(jobs.size) { jobs[it].rank }
            val progress = IntArray(jobs.size)
            val last = arrayOfNulls<Int>(jobs.size)
            val finish = arrayOfNulls<String>(jobs.size)
            fun rankNow(name: String) =
                maxOf(savedRank[name] ?: 0, jobs.indices.filter { plain(jobs[it].arcana) == name }.maxOfOrNull { rank[it] } ?: 0)
            fun early(i: Int) = jobs[i].continues && rank[i] < jobs[i].target!!.rank
            fun spare(i: Int, k: Int): Int {
                val j = jobs[i]
                val end = if (early(i)) j.targetTurn else j.endTurn
                val goal = if (early(i)) j.target!!.rank else j.goal
                return j.before[maxOf(end, k)] - j.before[k] - visitsFor(goal - rank[i], progress[i])
            }

            val visits = mutableListOf<RouteVisit>()
            var bothTaken: RouteDay? = null
            turns.forEachIndexed { k, turn ->
                if (bothTaken === turn.day) return@forEachIndexed
                var best = -1
                var bestKey = intArrayOf()
                for (i in jobs.indices) {
                    val j = jobs[i]
                    if (k !in j.usable || rank[i] >= j.goal || (early(i) && k >= j.targetTurn)) continue
                    if (j.wholeDay && turn.evening) continue
                    val lastAt = last[i]
                    if (j.wait > 0 && lastAt != null && turn.day.at - lastAt < j.wait) continue
                    if (turn.day.at < (j.gates[rank[i] + 1] ?: Int.MIN_VALUE)) continue
                    if (rank[i] == 0 && j.needs.any { rankNow(it.arcana) < it.rank }) continue
                    var room = spare(i, k)
                    // Someone else may be waiting on this link
                    for (o in jobs.indices) {
                        if (rank[o] > 0 || o !in first) continue
                        for (n in jobs[o].needs) {
                            if (n.arcana == plain(j.arcana) && rank[i] < n.rank) {
                                room = minOf(room, spare(o, k) - visitsFor(n.rank - rank[i], progress[i]))
                            }
                        }
                    }
                    val key = intArrayOf(if (i in first) 0 else 1, room, j.endTurn, i)
                    if (best < 0 || compare(key, bestKey) < 0) { best = i; bestKey = key }
                }
                if (best < 0) return@forEachIndexed
                val j = jobs[best]
                progress[best] += VISIT
                var up = false
                while (progress[best] >= cost && rank[best] < j.goal) { progress[best] -= cost; rank[best]++; up = true }
                if (up) last[best] = turn.day.at
                if (rank[best] >= j.goal) finish[best] = turn.day.date
                if (j.wholeDay) bothTaken = turn.day
                visits += RouteVisit(turn.day.date, turn.evening, j.arcana, rank[best], up, j.loose, if (up) j.notes[rank[best]].orEmpty() else "")
            }
            return Run(visits, rank, finish)
        }

        // Plan for everyone, then stop insisting on whoever falls furthest short until the rest fit
        val first = jobs.indices.filter { i -> jobs[i].let { it.before[it.endTurn] >= visitsFor(it.goal - it.rank, 0) } }.toMutableSet()
        var best = run(first)
        var bestDone = -1
        var bestRanks = -1
        while (true) {
            val result = run(first)
            val done = result.finish.count { it != null }
            val ranks = result.rank.sum()
            if (done > bestDone || (done == bestDone && ranks > bestRanks)) { best = result; bestDone = done; bestRanks = ranks }
            var drop = -1
            var dropKey = intArrayOf()
            for (i in first) {
                if (result.finish[i] != null) continue
                val key = intArrayOf(if (jobs[i].pinned) 1 else 0, result.rank[i] - jobs[i].goal, jobs[i].rank, -i)
                if (drop < 0 || compare(key, dropKey) < 0) { drop = i; dropKey = key }
            }
            if (drop < 0) break
            first -= drop
        }

        val used = best.visits.map { RouteOpenSlot(it.date, it.evening) }.toMutableSet()
        val whole = jobs.filter { it.wholeDay }.map { it.arcana }.toSet()
        best.visits.filter { it.arcana in whole }.forEach { used += RouteOpenSlot(it.date, true) }
        val dateAt = timeline.associate { DayPlanner.ordinal(it.date) to it.date }
        return RoutePlan(
            visits = best.visits,
            links = jobs.mapIndexed { i, j ->
                RouteLink(j.arcana, j.goal, best.rank[i], best.finish[i], dateAt[j.deadline] ?: rules?.lastDay.orEmpty())
            },
            noTime = noTime,
            dungeon = reserved.map { it.date },
            open = turns.map { RouteOpenSlot(it.day.date, it.evening) }.filter { it !in used }
        )
    }

    private fun compare(a: IntArray, b: IntArray): Int {
        for (i in a.indices) if (a[i] != b[i]) return a[i].compareTo(b[i])
        return 0
    }
}
