package marra

import kotlinx.serialization.json.*

private const val NUMBER_MAX = 999999999999L

private data class NumberRules(
    val units: List<String>,
    val tens: List<JsonObject>,
    val scales: List<JsonObject>,
    val amount: JsonObject,
    val currencies: JsonObject,
    val contexts: JsonObject,
    val nonterminalEndings: JsonArray,
    val counted: JsonObject?,
) {
    val maximumWordLength: Int by lazy { maximumNumberWordLength(this) }
}

private object NumberData {
    val languages = listOf("en", "fr", "sw", "hi", "ha", "ny", "pcm", "ig", "yo", "zh",
        "ar", "es", "pt", "bn", "id", "am", "so", "ak", "ur", "zu")

    private fun load(name: String): JsonObject =
        Json.parseToJsonElement(
            requireNotNull(javaClass.getResourceAsStream("/marra/numbers/" + name + ".json"))
                .bufferedReader(Charsets.UTF_8).use { it.readText() }
        ).jsonObject

    val profiles by lazy { load("profiles") }
    val rules by lazy {
        languages.associateWith { lang ->
            val data = load(lang)
            NumberRules(
                data.strings("units"),
                data.array("tens").map(JsonElement::jsonObject),
                data.array("scales").map(JsonElement::jsonObject),
                data.obj("amount"),
                data.obj("currencies"),
                data["contexts"] as? JsonObject ?: obj(),
                data["nonterminalEndings"] as? JsonArray ?: JsonArray(emptyList()),
                data["counted"] as? JsonObject,
            )
        }
    }
}

private fun numberRules(lang: String): NumberRules {
    if (lang !in NumberData.languages) reject("number-language")
    return NumberData.rules.getValue(lang)
}

private fun numberEnding(words: String, endings: JsonArray): String {
    for (entry in endings) {
        val (from, to) = entry.jsonArray.map { it.jsonPrimitive.content }
        if (words.endsWith(from)) return words.dropLast(from.length) + to
    }
    return words
}

private fun numberContext(rules: NumberRules, words: String, context: String?): String {
    for ((from, to) in (rules.contexts[context] as? JsonObject).orEmpty()) {
        if (words.startsWith(from)) return to.jsonPrimitive.content + words.substring(from.length)
    }
    return words
}

private fun countedNumber(rules: NumberRules, n: Long, noun: JsonObject): String {
    if (n == 1L) return noun.str("one")
    if (n == 2L) return noun.str("two")
    val counted = rules.counted!!
    val tail = n % counted.long("modulus")
    if (n > counted.long("modulus") && tail in 1L..2L)
        return countedNumber(rules, n - tail, noun) + counted.str("tailJoin") +
            countedNumber(rules, tail, noun)
    val words = numberEnding(numberContext(rules, spellNumber(rules, n, true),
        noun.stringOrNull("context")), counted.array("constructEndings"))
    val label = when {
        tail in counted.long("pluralFrom")..counted.long("pluralTo") -> noun.str("plural")
        tail >= counted.long("accusativeFrom") -> noun.str("accusative")
        else -> noun.str("singular")
    }
    return words + " " + label
}

private fun spellNumber(rules: NumberRules, n: Long, terminal: Boolean, initial: Boolean = true): String {
    val words: String
    if (n < rules.units.size) words = rules.units[n.toInt()]
    else {
        val scale = rules.scales.firstOrNull { it.long("value") <= n }
        if (scale != null) {
            val value = scale.long("value")
            val coefficient = n / value
            val remainder = n % value
            val word =
                if (coefficient == 1L) scale.str("singular")
                else if (remainder == 0L && terminal)
                    scale.stringOrNull("exactPlural") ?: scale.str("plural")
                else scale.str("plural")
            val count = numberContext(rules,
                (scale["coefficientWords"] as? JsonObject)?.stringOrNull(coefficient.toString())
                    ?: spellNumber(rules, coefficient, scale.bool("coefficientTerminal")),
                scale.stringOrNull("coefficientContext"))
            val noun = scale["counted"] as? JsonObject
            val head = if (noun != null) countedNumber(rules, coefficient, noun)
                else (scale["headWords"] as? JsonObject)?.stringOrNull(coefficient.toString())
                    ?: if (coefficient == 1L && (scale.bool("omitOne") || scale.bool("omitOneAtStart") && initial)) word
                    else if (scale.str("order") == "coefficient-first") count + scale.str("join") + word
                    else word + scale.str("join") + count
            if (remainder == 0L) words = head
            else {
                val join = (scale["remainderJoins"] as? JsonArray)?.map(JsonElement::jsonObject)
                    ?.firstOrNull {
                        val below = (it["below"] as? JsonPrimitive)?.longOrNull
                        val divisibleBy = (it["divisibleBy"] as? JsonPrimitive)?.longOrNull
                        (below == null || remainder < below) &&
                            (divisibleBy == null || remainder % divisibleBy == 0L)
                    }?.str("join") ?: scale.str("remainderJoin")
                val tail = numberContext(rules, spellNumber(rules, remainder, terminal, false),
                    scale.stringOrNull("remainderContext"))
                words = if (scale.stringOrNull("remainderOrder") == "remainder-first") tail + join + head
                    else head + join + tail
            }
        } else {
            val tens = rules.tens.first { it.long("value") <= n }
            val remainder = n - tens.long("base")
            words = if (remainder == 0L)
                if (terminal) tens.stringOrNull("exactWords") ?: tens.str("words") else tens.str("words")
            else tens.str("words") +
                ((tens["unitJoins"] as? JsonObject)?.stringOrNull(remainder.toString()) ?: tens.str("join")) +
                spellNumber(rules, remainder, terminal, false)
        }
    }
    return if (terminal) words else numberEnding(words, rules.nonterminalEndings)
}

private fun maximumNumberWordLength(rules: NumberRules): Int {
    val memo = mutableMapOf<Long, Int>()
    fun longest(words: List<String?>): Int = words.maxOfOrNull { it?.length ?: 0 } ?: 0
    fun growth(endings: JsonArray): Int = (endings.maxOfOrNull { entry ->
        val (from, to) = entry.jsonArray.map { it.jsonPrimitive.content }
        to.length - from.length
    } ?: 0).coerceAtLeast(0)
    fun contextGrowth(context: String?): Int = ((rules.contexts[context] as? JsonObject).orEmpty()
        .maxOfOrNull { (from, to) -> to.jsonPrimitive.content.length - from.length } ?: 0).coerceAtLeast(0)
    fun bound(limit: Long): Int {
        memo[limit]?.let { return it }
        var length = longest(rules.units.take(minOf(limit + 1, rules.units.size.toLong()).toInt()))
        for ((index, tens) in rules.tens.withIndex()) {
            val upper = minOf(limit, if (index == 0) 99L else rules.tens[index - 1].long("value") - 1)
            if (upper < tens.long("value")) continue
            length = maxOf(length, longest(listOf(tens.str("words"), tens.stringOrNull("exactWords"))))
            if (upper > tens.long("base")) length = maxOf(length, tens.str("words").length +
                longest(listOf(tens.str("join")) + (tens["unitJoins"] as? JsonObject).orEmpty()
                    .values.map { it.jsonPrimitive.content }) + bound(upper - tens.long("base")))
        }
        for ((index, scale) in rules.scales.withIndex()) {
            val upper = minOf(limit, if (index == 0) NUMBER_MAX else rules.scales[index - 1].long("value") - 1)
            if (upper < scale.long("value")) continue
            val coefficient = upper / scale.long("value")
            fun overrides(words: JsonObject?): List<String> = words.orEmpty()
                .filterKeys { it.toLong() <= coefficient }.values.map { it.jsonPrimitive.content }
            val count = maxOf(bound(coefficient), longest(overrides(scale["coefficientWords"] as? JsonObject))) +
                contextGrowth(scale.stringOrNull("coefficientContext"))
            val noun = scale["counted"] as? JsonObject
            // Counted forms can add one final 1/2 clause; all optional joins overestimate the bound.
            val head = if (noun != null) maxOf(noun.str("one").length, noun.str("two").length,
                bound(coefficient) + growth(rules.counted!!.array("constructEndings")) + 1 +
                    longest(listOf(noun.str("singular"), noun.str("plural"), noun.str("accusative"))) +
                    rules.counted.str("tailJoin").length + longest(listOf(noun.str("one"), noun.str("two"))))
                else maxOf(count + scale.str("join").length +
                    longest(listOf(scale.str("singular"), scale.str("plural"), scale.stringOrNull("exactPlural"))),
                    longest(overrides(scale["headWords"] as? JsonObject)))
            length = maxOf(length, head + longest(listOf(scale.str("remainderJoin")) +
                (scale["remainderJoins"] as? JsonArray).orEmpty().map { it.jsonObject.str("join") }) +
                bound(scale.long("value") - 1) + contextGrowth(scale.stringOrNull("remainderContext")))
        }
        length += growth(rules.nonterminalEndings)
        memo[limit] = length
        return length
    }
    return bound(NUMBER_MAX)
}

fun spell(lang: String, n: Long): String {
    val rules = numberRules(lang)
    if (n < 0L || n > NUMBER_MAX) reject("number-range")
    return spellNumber(rules, n, true)
}

fun spellAmount(lang: String, profile: String, minorUnits: String): String {
    val rules = numberRules(lang)
    val legacy = MONEY_PROFILES[profile]
    val extra = NumberData.profiles[profile] as? JsonObject
    val currency = legacy?.currency ?: extra?.str("currency") ?: reject("number-profile")
    if (currency !in rules.currencies) reject("number-profile")
    val minorDigits = legacy?.minorDigits ?: extra!!.long("minorDigits").toInt()
    if (minorUnits.isEmpty() || minorUnits.length > 14 ||
        (minorUnits.length > 1 && minorUnits[0] == '0') ||
        minorUnits.any { it !in '0'..'9' }) reject("number-range")
    val minor = minorUnits.toLong()
    var divisor = 1L
    repeat(minorDigits) { divisor *= 10L }
    val major = minor / divisor
    if (major > NUMBER_MAX) reject("number-range")
    val labels = rules.currencies.obj(currency)
    val singularValues = rules.amount.array("singularValues").map { it.jsonPrimitive.long }
    fun component(value: Long, key: String, unitLabels: List<String> = labels.strings(key)): String {
        val noun = labels[if (key == "major") "majorCounts" else "minorCounts"] as? JsonObject
        if (noun != null) return countedNumber(rules, value, noun)
        var words = (if (key == "major") (labels["majorWords"] as? JsonObject)?.stringOrNull(value.toString()) else null)
            ?: (rules.amount["componentWords"] as? JsonObject)?.stringOrNull(value.toString())
            ?: spellNumber(rules, value, true)
        words = numberContext(rules, words,
            labels.stringOrNull(if (key == "major") "majorContext" else "minorContext"))
        val endings = if (key == "major")
            labels["endings"] as? JsonArray ?: (labels["ending"] as? JsonArray)?.let { JsonArray(listOf(it)) }
            else labels["minorEndings"] as? JsonArray
        if (endings != null) words = numberEnding(words, endings)
        val label = unitLabels[if (value in singularValues) 0 else 1]
        val ofScale = (rules.amount["ofScale"] as? JsonPrimitive)?.longOrNull
        val unitJoin = rules.amount.stringOrNull("unitJoin") ?: " "
        val join = if (ofScale != null && value != 0L && value % ofScale == 0L)
            rules.amount.str("ofJoin") else unitJoin
        val numberFirstValues = (rules.amount["numberFirstValues"] as? JsonArray).orEmpty()
            .map { it.jsonPrimitive.long }
        val numberFirstFrom = (rules.amount["numberFirstFrom"] as? JsonPrimitive)?.longOrNull
        val numberFirst = rules.amount.str("order") == "number-first" || value in numberFirstValues ||
            numberFirstFrom != null && value >= numberFirstFrom
        return if (numberFirst) words + join + label else label + unitJoin + words
    }
    val majorWords = component(major, "major")
    val remainder = minor % divisor
    if (remainder == 0L) return majorWords
    val minorParts = labels["minorParts"] as? JsonArray
    if (minorParts != null) {
        var remaining = remainder
        val parts = mutableListOf<String>()
        for (part in minorParts.map(JsonElement::jsonObject)) {
            val value = remaining / part.long("value")
            remaining %= part.long("value")
            if (value != 0L) parts.add(component(value, "minor", part.strings("labels")))
        }
        val minorWords = parts.joinToString(rules.amount.str("join"))
        if (labels.bool("omitZeroMajor") && major == 0L) return minorWords
        val join = if (remainder < minorParts.first().jsonObject.long("value"))
            labels.stringOrNull("minorZeroJoin") ?: rules.amount.str("join") else rules.amount.str("join")
        return majorWords + join + minorWords
    }
    return majorWords + rules.amount.str("join") + component(remainder, "minor")
}

fun parse(lang: String, words: String): Long {
    val rules = numberRules(lang)
    if (words.isEmpty() || words.length > 4096 || words.length > rules.maximumWordLength) reject("number-words")
    val memo = mutableMapOf<String, MutableSet<Long>>()
    lateinit var read: (String) -> Set<Long>
    fun readEndings(text: String, endings: JsonArray): Set<Long> {
        val result = read(text).toMutableSet()
        for (entry in endings) {
            val (from, to) = entry.jsonArray.map { it.jsonPrimitive.content }
            if (text.endsWith(to)) result.addAll(read(text.dropLast(to.length) + from))
        }
        return result
    }
    fun readContext(text: String, context: String?): Set<Long> {
        val result = readEndings(text, rules.nonterminalEndings).toMutableSet()
        for ((from, to) in (rules.contexts[context] as? JsonObject).orEmpty()) {
            val prefix = to.jsonPrimitive.content
            if (text.startsWith(prefix))
                result.addAll(readEndings(from + text.substring(prefix.length), rules.nonterminalEndings))
        }
        return result
    }
    fun readCounted(text: String, noun: JsonObject): Set<Long> {
        val result = mutableSetOf<Long>()
        if (text == noun.str("one")) result.add(1L)
        if (text == noun.str("two")) result.add(2L)
        for (label in setOf(noun.str("singular"), noun.str("plural"), noun.str("accusative"))) {
            if (text.endsWith(" " + label))
                result.addAll(readEndings(text.dropLast(label.length + 1), rules.counted!!.array("constructEndings")))
        }
        for ((tail, label) in listOf(1L to noun.str("one"), 2L to noun.str("two"))) {
            val marker = rules.counted!!.str("tailJoin") + label
            if (text.endsWith(marker))
                result.addAll(readCounted(text.dropLast(marker.length), noun).map { it + tail })
        }
        return result.filter { it <= NUMBER_MAX && countedNumber(rules, it, noun) == text }.toSet()
    }
    read = fun(text: String): Set<Long> {
        memo[text]?.let { return it }
        val values = mutableSetOf<Long>()
        memo[text] = values
        for ((n, word) in rules.units.withIndex()) if (text == word) values.add(n.toLong())
        for ((index, tens) in rules.tens.withIndex()) {
            val maximum = if (index == 0) 100L else rules.tens[index - 1].long("value")
            if (text == tens.str("words") || text == tens.stringOrNull("exactWords"))
                values.add(tens.long("base"))
            for (remainder in 1 until rules.units.size) {
                val n = tens.long("base") + remainder
                if (n < tens.long("value") || n >= maximum) continue
                val join = (tens["unitJoins"] as? JsonObject)?.stringOrNull(remainder.toString())
                    ?: tens.str("join")
                if (text == tens.str("words") + join + rules.units[remainder]) values.add(n)
            }
        }
        for (scale in rules.scales) {
            fun heads(head: String): Set<Long> {
                val noun = scale["counted"] as? JsonObject
                if (noun != null) return readCounted(head, noun)
                val result = mutableSetOf<Long>()
                for ((n, label) in (scale["headWords"] as? JsonObject).orEmpty())
                    if (head == label.jsonPrimitive.content) result.add(n.toLong())
                for (label in listOfNotNull(scale.str("singular"), scale.str("plural"),
                    scale.stringOrNull("exactPlural")).distinct()) {
                    if ((scale.bool("omitOne") || scale.bool("omitOneAtStart")) && head == label) result.add(1L)
                    val first = scale.str("order") == "coefficient-first"
                    val marker = if (first) scale.str("join") + label else label + scale.str("join")
                    if (!(if (first) head.endsWith(marker) else head.startsWith(marker))) continue
                    val count = if (first) head.dropLast(marker.length) else head.substring(marker.length)
                    result.addAll(readContext(count, scale.stringOrNull("coefficientContext")))
                    for ((n, word) in (scale["coefficientWords"] as? JsonObject).orEmpty())
                        if (count == word.jsonPrimitive.content) result.add(n.toLong())
                }
                return result
            }
            fun combine(counts: Set<Long>, tail: String) {
                if (counts.isEmpty()) return
                val remainders = if (tail.isEmpty()) setOf(0L) else readContext(tail, scale.stringOrNull("remainderContext"))
                val scaleValue = scale.long("value")
                for (count in counts) for (remainder in remainders) {
                    if (count <= 0L || remainder >= scaleValue ||
                        count > (NUMBER_MAX - remainder) / scaleValue) continue
                    val n = count * scaleValue + remainder
                    if (rules.scales.firstOrNull { it.long("value") <= n } == scale) values.add(n)
                }
            }
            combine(heads(text), "")
            val joins = listOf(scale.str("remainderJoin")) +
                (scale["remainderJoins"] as? JsonArray).orEmpty().map { it.jsonObject.str("join") }
            for (join in joins.distinct()) {
                var offset = text.indexOf(join)
                while (offset >= 0 && offset <= text.length) {
                    val left = text.substring(0, offset)
                    val right = text.substring(offset + join.length)
                    if (left.isNotEmpty() && right.isNotEmpty()) {
                        if (scale.stringOrNull("remainderOrder") == "remainder-first") combine(heads(right), left)
                        else combine(heads(left), right)
                    }
                    if (offset == text.length) break
                    offset = text.indexOf(join, offset + 1)
                }
            }
        }
        return values
    }
    val values = read(words).filter { spellNumber(rules, it, true) == words }
    if (values.size != 1) reject("number-words")
    return values.single()
}
