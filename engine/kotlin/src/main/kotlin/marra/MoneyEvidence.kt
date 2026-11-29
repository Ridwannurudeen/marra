package marra

import kotlinx.serialization.json.*

private data class MoneySpan(val start: Int, val end: Int, val compact: Boolean = false)
private val moneySlots = listOf("amount", "balance", "fee", "availableBalance")
private val personalSlots = listOf("counterparty", "holderName", "branch", "account", "phone", "reference", "other")
// English currency display names from ICU 78.3, frozen for identical Android and web decisions.
private val currencyCodes = "ADP AED AFA AFN ALK ALL AMD ANG AOA AOK AON AOR ARA ARL ARM ARP ARS ATS AUD AWG AZM AZN BAD BAM BAN BBD BDT BEC BEF BEL BGL BGM BGN BGO BHD BIF BMD BND BOB BOL BOP BOV BRB BRC BRE BRL BRN BRR BRZ BSD BTN BUK BWP BYB BYN BYR BZD CAD CDF CHE CHF CHW CLE CLF CLP CNH CNX CNY COP COU CRC CSD CSK CUC CUP CVE CYP CZK DDM DEM DJF DKK DOP DZD ECS ECV EEK EGP ERN ESA ESB ESP ETB EUR FIM FJD FKP FRF GBP GEK GEL GHC GHS GIP GMD GNF GNS GQE GRD GTQ GWE GWP GYD HKD HNL HRD HRK HTG HUF IDR IEP ILP ILR ILS INR IQD IRR ISJ ISK ITL JMD JOD JPY KES KGS KHR KMF KPW KRH KRO KRW KWD KYD KZT LAK LBP LKR LRD LSL LTL LTT LUC LUF LUL LVL LVR LYD MAD MAF MCF MDC MDL MGA MGF MKD MKN MLF MMK MNT MOP MRO MRU MTL MTP MUR MVP MVR MWK MXN MXP MXV MYR MZE MZM MZN NAD NGN NIC NIO NLG NOK NPR NZD OMR PAB PEI PEN PES PGK PHP PKR PLN PLZ PTE PYG QAR RHD ROL RON RSD RUB RUR RWF SAR SBD SCR SDD SDG SDP SEK SGD SHP SIT SKK SLE SLL SOS SRD SRG SSP STD STN SUR SVC SYP SZL THB TJR TJS TMM TMT TND TOP TPE TRL TRY TTD TWD TZS UAH UAK UGS UGX USD USN USS UYI UYP UYU UYW UZS VEB VED VEF VES VND VNN VUV WST XAF XAG XAU XBA XBB XBC XBD XCD XCG XDR XEU XFO XFU XOF XPD XPF XPT XRE XSU XTS XUA XXX YDD YER YUD YUM YUN YUR ZAL ZAR ZMK ZMW ZRN ZRZ ZWD ZWG ZWL ZWR".split(' ').toSet()
private val supported = buildMap {
    for (profile in MONEY_PROFILES.values) if (profile.currency != null)
        for (marker in listOf(profile.currency) + profile.symbols) put(marker, profile.currency)
}
private val markers = supported.keys.sortedByDescending { it.length }
private val aliases = markers.joinToString("|") { Regex.escape(it) }
private val markerToken = Regex("""(?<![\p{L}\p{M}_])(?:$aliases|Ushs|USh|[A-Z]{3})(?![\p{L}\p{M}_])|\p{Sc}""")
private val pairedMarkers = aliases + "|" + currencyCodes.joinToString("|") + "|\\p{Sc}"
private val precedingMarker = Regex("""(?<![\p{L}\p{M}_])(?:$pairedMarkers)$""")
private val followingMarker = Regex("""^(?:$pairedMarkers)(?![\p{L}\p{M}_])""")
private val copyMarker = "(?:Rp\\.|$aliases)"
private val moneyShape = Regex("""(?:$copyMarker ?)?-?\p{Nd}[\p{Nd} .,٫٬]*(?: ?$copyMarker)?[.,;:!?؛؟]?""")
private val numeral = """-?\p{Nd}+(?:[.,٫٬]\p{Nd}+)*"""
private val beforeMarker = Regex("($numeral) ?$")
private val afterMarker = Regex("^\\.? ?($numeral)")

private fun maskSpans(text: String): List<MoneySpan> =
    Regex("""(?<![\p{L}\p{M}_])[Xx*•\p{Nd}-]+(?![\p{L}\p{M}\p{N}_*•-])""").findAll(text)
        .filter { Regex("[Xx*•]").containsMatchIn(it.value) && Regex("""\p{Nd}""").containsMatchIn(it.value) }
        .map { MoneySpan(it.range.first, it.range.last + 1) }.toList()

private fun structuredEdge(text: String, start: Int, end: Int, masks: List<MoneySpan>): Boolean {
    if (masks.any { start < it.end && it.start < end }) return true
    val left = text.substring(0, start)
    val right = text.substring(end)
    val label = Regex("""(?:^|[^\p{L}\p{M}\p{N}_])(?:amt|amount|bal|balance|fee|charge|total|montant|solde|frais)[.:-][+-]?$""", RegexOption.IGNORE_CASE)
    return (Regex("""[\p{L}\p{M}\p{N}_][./-]$""").containsMatchIn(left) && !label.containsMatchIn(left)) ||
        Regex("""\p{Nd}:$""").containsMatchIn(left) || Regex("""^[-/:][\p{L}\p{M}\p{N}_]|^\.[\p{L}\p{M}_]""").containsMatchIn(right)
}

private fun wholeMoney(text: String, surface: String, spaceGrouped: Boolean, masks: List<MoneySpan>): Boolean {
    if (surface.isEmpty()) return false
    val separators = ".,٫٬" + if (spaceGrouped) " " else ""
    val left = if (markers.any { surface.startsWith(it) }) "" else "(?<!\\p{Nd}[$separators])"
    val right = if (markers.any { surface.endsWith(it) }) "" else "(?![$separators]\\p{Nd})"
    // A copied numeric part may touch a printed currency, never another digit or identifier.
    val literal = Regex.escape(surface)
    val pattern = Regex("""(?<![\p{L}\p{M}\p{N}_])(?:$copyMarker)?$left$literal$right(?:$copyMarker)?(?![\p{L}\p{M}\p{N}_])""")
    return pattern.findAll(text).any { !structuredEdge(text, it.range.first, it.range.last + 1, masks) }
}

fun copiedMoneyOccurs(text: String, surface: String, profile: String): Boolean =
    wholeMoney(text, surface, MONEY_PROFILES.getValue(profile).group == " ", maskSpans(text))

private fun privateSpans(text: String, fields: JsonObject): List<MoneySpan> = buildList {
    for (slot in personalSlots) {
        val value = fields[slot]
        val surfaces = if (value is JsonArray) value.mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content }
            else listOfNotNull(fields.stringOrNull(slot))
        for (surface in surfaces) {
            if (surface.isEmpty()) continue
            val compact = ' ' !in surface && Regex("""\p{Nd}""").containsMatchIn(surface)
            var start = text.indexOf(surface)
            while (start >= 0) {
                add(MoneySpan(start, start + surface.length, compact))
                start = text.indexOf(surface, start + 1)
            }
        }
    }
}

private fun moneyPair(text: String, start: Int, end: Int, masks: List<MoneySpan>): MoneySpan? {
    val right = afterMarker.find(text.substring(end))
    if (right != null) {
        val pairEnd = end + right.value.length
        val tail = text.substring(pairEnd)
        if ((!Regex("""^[\p{L}\p{M}\p{N}_]""").containsMatchIn(tail) || followingMarker.containsMatchIn(tail)) && !structuredEdge(text, start, pairEnd, masks))
            return MoneySpan(start, pairEnd)
    }
    val left = beforeMarker.find(text.substring(0, start))
    if (left != null) {
        val head = text.substring(0, left.range.first)
        if ((!Regex("""[\p{L}\p{M}\p{N}_]$""").containsMatchIn(head) || precedingMarker.containsMatchIn(head)) &&
            !structuredEdge(text, left.range.first, end, masks)) return MoneySpan(left.range.first, end)
    }
    return null
}

fun copiedCurrencyOccurs(text: String, marker: String): Boolean =
    markerToken.findAll(text).any { it.value == marker }

fun resolvePrintedMoney(text: String, fields: JsonObject, suggested: String): JsonObject? {
    val rawClaim = fields["currency"]
    val claimed = fields.stringOrNull("currency")
    if (rawClaim != null && rawClaim != JsonNull &&
        (claimed == null || (claimed !in supported && claimed !in currencyCodes && claimed !in MONEY_PROFILES))) return null
    val masks = maskSpans(text)
    val personal = privateSpans(text, fields)
    val printed = mutableSetOf<String>()
    val ambiguous = mutableSetOf<String>()
    val literal = mutableSetOf<String>()
    for (m in markerToken.findAll(text)) {
        val marker = m.value
        val start = m.range.first
        val end = m.range.last + 1
        literal += marker
        if (marker == "MT" && Regex("""\b(?:via|swift) $""", RegexOption.IGNORE_CASE).containsMatchIn(text.substring(0, start)) &&
            Regex("""^[0-9]{3}(?![\p{N}]|[.,]\p{Nd})""").containsMatchIn(text.substring(end))) continue
        val pair = moneyPair(text, start, end, masks)
        val short = Regex("""[A-Za-z]{1,2}\.?""").matches(marker)
        if (pair == null && (short || Regex("""\p{Nd}$""").containsMatchIn(text.substring(0, start)) ||
            Regex("""^\p{Nd}""").containsMatchIn(text.substring(end)))) continue
        if (pair != null && Regex("""\p{Sc}""").matches(marker) && (Regex("""[\p{L}\p{M}_]$""").containsMatchIn(text.substring(0, start)) ||
            Regex("""^[\p{L}\p{M}_]""").containsMatchIn(text.substring(end)))) return null
        val currency = supported[marker]
        if (currency == null) {
            if ((pair != null && (marker in currencyCodes || Regex("""\p{Sc}""").containsMatchIn(marker))) ||
                marker in listOf("UGX", "USh", "Ushs")) return null
            continue
        }
        if (pair != null && personal.any { it.compact && it.start <= pair.start && it.end >= pair.end }) ambiguous += currency
        else if (pair != null || personal.none { start < it.end && it.start < end }) printed += marker
    }
    val money = moneySlots.mapNotNull { slot ->
        val surface = fields.stringOrNull(slot)
        if (surface != null && moneyShape.matches(surface) && wholeMoney(text, surface, false, masks)) slot to surface else null
    }
    val currencies = printed.map { supported.getValue(it) }.toSet()
    if (currencies.isEmpty() && ambiguous.isEmpty() && money.isEmpty() && claimed.isNullOrEmpty()) return obj("moneyProfile" to "NONE", "marker" to null)
    val currency = currencies.singleOrNull() ?: return null
    if (ambiguous.any { it != currency }) return null
    if (!claimed.isNullOrEmpty() && supported[claimed] != currency && (claimed in literal || (claimed in MONEY_PROFILES && claimed in text))) return null
    val fitting = MONEY_PROFILES.filter { (name, profile) ->
        profile.currency == currency && money.all { (slot, surface) ->
            try {
                parseMoney(surface, name, slot == "balance" || slot == "availableBalance")
                true
            } catch (_: EngineError) {
                false
            }
        }
    }.keys
    val moneyProfile = fitting.singleOrNull() ?: suggested.takeIf { it in fitting } ?: return null
    val marker = if (currency in printed) currency else markers.first { it in printed }
    val result = obj("moneyProfile" to moneyProfile, "marker" to marker)
    return if (claimed != null && claimed != marker && supported[claimed] == currency && claimed in literal)
        JsonObject(result + obj("originalMarker" to claimed)) else result
}
