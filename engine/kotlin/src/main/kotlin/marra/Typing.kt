package marra

import java.math.BigInteger
import kotlinx.serialization.json.*

val SLOT_IDS =
    listOf(
        "amount",
        "currency",
        "direction",
        "counterparty",
        "balance",
        "date",
        "reference",
        "account",
        "holderName",
        "time",
        "fee",
        "availableBalance",
        "phone",
        "branch",
        "other",
    )

typealias TypingPlan = JsonObject

typealias Fields = JsonObject

data class MoneyProfile(
    val currency: String?,
    val decimal: String,
    val group: String,
    val indian: Boolean,
    val minorDigits: Int,
    val symbols: List<String>,
)

val MONEY_PROFILES =
    linkedMapOf(
        "NGN_DOT" to MoneyProfile("NGN", ".", ",", false, 2, listOf("₦", "N")),
        "KES_DOT" to MoneyProfile("KES", ".", ",", false, 2, listOf("Kshs", "KSH", "Ksh", "KSh")),
        "TZS_DOT" to MoneyProfile("TZS", ".", ",", false, 2, listOf("Tshs", "TSH", "TSh", "Tsh")),
        "INR_DOT" to MoneyProfile("INR", ".", ",", true, 2, listOf("₹", "Rs.", "Rs")),
        "USD_DOT" to MoneyProfile("USD", ".", ",", false, 2, listOf("US$", "$")),
        "EUR_DOT" to MoneyProfile("EUR", ".", ",", false, 2, listOf("€")),
        "EUR_COMMA" to MoneyProfile("EUR", ",", " ", false, 2, listOf("€")),
        "GBP_DOT" to MoneyProfile("GBP", ".", ",", false, 2, listOf("UK£", "£")),
        "ZMW_DOT" to MoneyProfile("ZMW", ".", ",", false, 2, listOf("K")),
        "XOF_COMMA" to MoneyProfile("XOF", ",", " ", false, 0, listOf("FCFA", "F CFA", "CFA")),
        "MZN_COMMA" to MoneyProfile("MZN", ",", " ", false, 2, listOf("MT")),
        "IDR_COMMA" to MoneyProfile("IDR", ",", ".", false, 2, listOf("Rp")),
        "SAR_ARABIC" to MoneyProfile("SAR", "٫", "٬", false, 2, listOf("ر.س.")),
        "GHS_DOT" to MoneyProfile("GHS", ".", ",", false, 2, listOf("GH₵", "₵", "GH¢")),
        "NONE" to MoneyProfile(null, "", "", false, 0, emptyList()),
    )

fun exactKeys(value: JsonElement?, keys: List<String>): Boolean =
    value is JsonObject && value.size == keys.size && keys.all { it in value }

fun validateTyping(plan: JsonElement?, blankCount: Int? = null) {
    if (!exactKeys(plan, listOf("version", "direction", "moneyProfile", "slots"))) reject("typing", "typing:plan-shape")
    val value = plan as JsonObject
    fun string(key: String): String? =
        (value[key] as? JsonPrimitive)?.takeIf { it.isString }?.content
    val slots = value["slots"] as? JsonArray ?: reject("typing", "typing:plan-shape")
    if (
        string("version") != "TYPING-A" ||
            string("direction") !in listOf("debit", "credit", "none") ||
            string("moneyProfile") !in MONEY_PROFILES
    )
        reject("typing", "typing:plan-shape")
    if (slots.size !in 1..15 || (blankCount != null && slots.size != blankCount))
        reject("typing", "typing:blank-count")
    if (slots.any {
                it !is JsonPrimitive ||
                    !it.isString ||
                    it.content == "direction" ||
                    it.content !in SLOT_IDS && it.content != "redacted"
            }
    )
        reject("typing", "typing:slot")
    if (
        string("moneyProfile") == "NONE" &&
            slots.any {
                it.jsonPrimitive.content in
                    listOf("amount", "fee", "balance", "availableBalance", "currency")
            }
    )
        reject("typing", "typing:money-profile-required")
}

private fun digits(text: String, uniform: Boolean): String {
    val result = StringBuilder()
    var block: Int? = null
    for (cp in scalarValues(text)) {
        val value = decimal(cp) ?: reject("typing", "typing:digit")
        val current = cp - value
        if (uniform && block != null && block != current) reject("typing", "typing:mixed-digits")
        block = current
        result.append(value)
    }
    return result.toString()
}

fun parseMoney(surface: String, profileName: String, signed: Boolean = false): JsonObject {
    validateCapture(surface)
    val profile = MONEY_PROFILES[profileName]
    if (profile?.currency == null) reject("typing", "typing:money-profile")
    val currency = profile.currency
    var text = surface
    val markers = listOf(currency) + profile.symbols
    val punctuation = text.takeLast(1)
    val body = text.dropLast(1)
    val prefix = markers.firstOrNull { body.startsWith(it) }
    val numberBody = if (prefix == null) body else body.substring(prefix.length)
    // A decimal/group separator needs a currency suffix or an existing fraction to prove it is outside the number.
    if (
        punctuation in ".,;:!?؛؟" && markers.none { text.endsWith(it) } &&
            (punctuation != profile.decimal && punctuation != profile.group ||
                markers.any { body.endsWith(it) } ||
                profile.minorDigits > 0 && numberBody.contains(profile.decimal) &&
                    !numberBody.endsWith(profile.decimal) && !numberBody.endsWith(profile.group))
    ) text = body
    for (marker in markers) {
        if (text.startsWith(marker)) {
            text = text.substring(marker.length)
            if (text.startsWith(' ')) text = text.substring(1)
            break
        }
        if (text.endsWith(marker)) {
            text = text.dropLast(marker.length)
            if (text.endsWith(' ')) text = text.dropLast(1)
            break
        }
    }
    var negative = false
    if (text.startsWith('-')) {
        if (!signed) reject("typing", "typing:money-sign")
        negative = true
        text = text.substring(1)
    }
    val parts = text.split(profile.decimal)
    if (parts.size > 2 || (parts.size == 2 && profile.minorDigits == 0)) reject("typing", "typing:money-decimal")
    val integer = parts[0]
    val fraction = if (parts.size == 2) parts[1] else ""
    val fractionLength = scalarValues(fraction).size
    if (
        integer.isEmpty() ||
            (parts.size == 2 && (fraction.isEmpty() || fractionLength > profile.minorDigits))
    )
        reject("typing", "typing:money-fraction")
    val groups = integer.split(profile.group)
    if (groups.size > 1) {
        val lengths = groups.map { scalarValues(it).size }
        if (profile.indian) {
            if (
                lengths.first() !in 1..2 ||
                    lengths.last() != 3 ||
                    lengths.drop(1).dropLast(1).any { it != 2 }
            )
                reject("typing", "typing:money-indian-grouping")
        } else if (lengths.first() !in 1..3 || lengths.drop(1).any { it != 3 }) reject("typing", "typing:money-grouping")
    }
    val mapped = digits(groups.joinToString("") + fraction, true)
    val minor = BigInteger(mapped + "0".repeat(profile.minorDigits - fractionLength)).toString()
    return obj(
        "minor" to if (negative && minor != "0") "-$minor" else minor,
        "currency" to currency,
    )
}

fun parseTime(surface: String): String {
    validateCapture(surface)
    val twelveHour = Regex(""" ?([aApP])(?:[mM]|\.[mM]\.)$""").find(surface)
    if (twelveHour != null) {
        val parts = surface.substring(0, twelveHour.range.first).split(':')
        if (parts.size != 2 || scalarValues(parts[0]).size !in 1..2 || scalarValues(parts[1]).size != 2) reject("typing", "typing:time12-shape")
        val hour = digits(parts[0], false).toInt()
        val minute = digits(parts[1], false)
        if (hour !in 1..12 || minute.toInt() > 59) reject("typing", "typing:time12-range")
        val mappedHour = hour % 12 + if (twelveHour.groupValues[1].lowercase() == "p") 12 else 0
        return mappedHour.toString().padStart(2, '0') + ":" + minute
    }
    val parts = surface.split(':')
    if (parts.size !in 2..3 || parts.any { scalarValues(it).size != 2 }) reject("typing", "typing:time24-shape")
    val mapped = parts.map { digits(it, false) }
    if (mapped[0].toInt() > 23 || mapped.drop(1).any { it.toInt() > 59 }) reject("typing", "typing:time24-range")
    return mapped.joinToString(":")
}

fun parseSlot(surface: String, slot: String, profile: String): String {
    validateCapture(surface)
    val points = scalarValues(surface)
    val length = points.size
    if (slot in listOf("amount", "balance", "fee", "availableBalance"))
        return parseMoney(surface, profile, slot == "balance" || slot == "availableBalance")
            .str("minor")
    if (slot == "currency") {
        val money = MONEY_PROFILES[profile]
        if (money?.currency == null || surface != money.currency && surface !in money.symbols)
            reject("typing", "typing:currency-shape")
        return money.currency
    }
    if (slot == "time") return parseTime(surface)
    if (slot == "date") {
        if (
            length > 64 ||
                points.none { decimal(it) != null } ||
                points.any { cp ->
                    val cat = category(cp)
                    !cat.startsWith("L") &&
                        !cat.startsWith("M") &&
                        cat != "Nd" &&
                        fromScalars(listOf(cp)) !in " /-.,:"
                }
        )
            reject("typing", "typing:date-shape")
    } else if (slot == "reference" || slot == "account") {
        if (length > 128) reject("typing", "typing:identifier-length")
    } else if (slot == "phone") {
        if (isMaskedPhone(surface)) return surface
        val body = if (surface.startsWith('+')) surface.substring(1) else surface
        var count = 0
        for (cp in scalarValues(body)) {
            if (decimal(cp) != null) count++
            else if (fromScalars(listOf(cp)) !in " -()") reject("typing", "typing:phone-shape")
        }
        if (count !in 3..15) reject("typing", "typing:phone-length")
    } else if (length > 256) reject("typing", "typing:text-length")
    return surface
}

fun emptyFields(direction: String): JsonObject =
    obj(*SLOT_IDS.map { it to if (it == "direction") direction else null }.toTypedArray())

fun extract(
    captures: List<String>,
    plan: JsonObject,
    anchors: List<String> = emptyList(),
): JsonObject {
    validateTyping(plan, captures.size)
    val copied = emptyFields(plan.str("direction")).toMutableMap()
    val profile = plan.str("moneyProfile")
    val slots = plan.strings("slots")
    val visible = captures.mapIndexed { i, capture ->
        validateCapture(capture)
        if (detectDiscriminators(capture).strings("roles").isNotEmpty()) reject("discriminator")
        val slot = slots[i]
        if (slot == "redacted") return@mapIndexed " | "
        if (slot == "other") copied[slot] = JsonArray((copied[slot] as? JsonArray).orEmpty() + j(capture))
        else if (copied[slot] == JsonNull) copied[slot] = j(capture)
        capture
    }
    val anchored = anchors.size == captures.size + 1
    val text = if (anchored) anchors.first() + visible.mapIndexed { i, capture -> capture + anchors[i + 1] }.joinToString("")
        else visible.joinToString(" | ")
    val direction = if (anchors.any { "failed" in detectDiscriminators(it).strings("roles") })
        arbitrateTypedSpans(text, JsonObject(copied), profile).str("direction") else plan.str("direction")
    val result = emptyFields(direction).toMutableMap()
    var nextStart = if (anchored) anchors.first().length else 0
    for ((i, capture) in captures.withIndex()) {
        val start = nextStart
        nextStart += visible[i].length + if (anchored) anchors[i + 1].length else " | ".length
        val slot = slots[i]
        if (slot == "redacted") continue
        var core = capture
        if (slot in listOf("counterparty", "holderName", "branch", "reference", "date", "time", "other")) {
            val frame = if (anchored) anchors[i] + capture + anchors[i + 1] else capture
            val local = JsonObject(emptyFields(direction) + (slot to if (slot == "other") array(listOf(capture)) else j(capture)))
            val projection = arbitrateTypedSpans(frame, local, profile)[slot]
            val value = if (projection is JsonArray) projection.singleOrNull()?.jsonPrimitive?.content
                else (projection as? JsonPrimitive)?.contentOrNull
            if (!value.isNullOrEmpty() && value in capture) core = value
        }
        if (slot == "phone" && isMaskedPhone(core) && !copiedIdentifierOccurs(text, core, start)) reject("typing", "typing:phone-shape")
        val value = j(parseSlot(core, slot, profile))
        if (slot == "other") result[slot] = JsonArray((result[slot] as? JsonArray).orEmpty() + value)
        else {
            if (result[slot] != JsonNull && result[slot] != value) reject("typing", "typing:duplicate-slot")
            result[slot] = value
        }
        if (slot in listOf("amount", "balance", "fee", "availableBalance")) result["currency"] = j(MONEY_PROFILES.getValue(profile).currency)
    }
    val currency = MONEY_PROFILES.getValue(profile).currency
    val currencies = MONEY_PROFILES.values.map { it.currency }.toSet()
    for (anchor in anchors) {
        if (anchor.isEmpty()) continue
        for (token in normalize(anchor).split(' ')) {
            if (token !in currencies) continue
            if (
                token != currency ||
                    (result["currency"] != JsonNull && result["currency"] != JsonPrimitive(token))
            )
                reject("currency")
            result["currency"] = JsonPrimitive(token)
        }
    }
    return JsonObject(result)
}
