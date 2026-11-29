package marra

import kotlinx.serialization.json.*

private data class FieldSpan(val start: Int, val end: Int, val value: String)
private data class PartyMask(val mask: FieldSpan, val nameStart: Int, val nameEnd: Int, val blocked: Boolean, val account: Boolean, val infer: Boolean)
private data class IdentifierOwner(val start: Int, val account: Boolean)
private data class MaskFrame(val mask: FieldSpan, val open: Int, val bare: Boolean, val inside: IdentifierOwner?,
    val labelledPhone: Boolean, val whole: Boolean, val outerPhone: Boolean)
private data class PrintedNumber(val span: FieldSpan, val number: String, val core: String, val marker: String)
private val freeTextSlots = listOf("counterparty", "holderName", "branch", "reference")
private val privateTextSlots = freeTextSlots + listOf("phone", "account", "other")
// ECMA-262 WhiteSpace and LineTerminator, including FEFF and excluding NEL.
private const val patternSpace = """[\u0009-\u000D\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]"""
private const val partyGap = """(?:(?![\r\n\u2028\u2029])$patternSpace)"""
private val trimSpace = Regex("""^$patternSpace+|$patternSpace+\z""")
private fun String.trimPatternSpace(): String = replace(trimSpace, "")

// For fixed public labels, Java's Unicode-insensitive literal i also accepts İ and ı.
// ECMAScript permits only ASCII I/i here. No source characters are transformed.
private fun labelRegex(pattern: String): Regex = Regex(pattern.replace("i", "(?-i:[iI])"), RegexOption.IGNORE_CASE)

private val maskCharacter = Regex("[Xx*•]")
private val phoneCue = labelRegex("""(?:phone|mobile|telephone|téléphone|tél|tel|contact|msisdn)(?:$patternSpace|[.:=#-])*\z""")
private val accountCue = labelRegex("""(?:account|acct|a/c|compte|cpte)(?: (?:ending|no|num|number|n°))?(?:$patternSpace|[.:=#-])*\z""")
private val otherIdCue = labelRegex("""(?:ref|reference|référence|id|card|carte|visa|invoice|facture|order|commande|terminal|otp|pin|code)(?: (?:ending|no|num|number|n°))?(?:$patternSpace|[.:=#-])*\z""")
private const val fieldLabel = "(?:available balance|ledger balance|solde disponible|solde comptable|solde|balance|bal|fee|fees|charge|frais|total|amount|amt|montant|account|acct|compte|date|time|reference|référence|ref|phone|branch|agence|action)"
private val labelEdge = labelRegex("""$fieldLabel$patternSpace*[:=]""")
private val labelBeforeValue = labelRegex("""$fieldLabel[ .:=]*\z""")
private val moneyCue = labelRegex("""(?:amount|amt|balance|bal|fee|fees|charge|frais|solde|montant|total|paid|sent|received|debit|debited|credit|credited|payé|reçu|débité|crédité)[ .:=#-]*\z""")
private val totalBefore = labelRegex("""(?:grand total|total général|total general|total)[ :=]*\z""")
private val subtotalPrefix = labelRegex("""(?:sub|sous)(?:-|$partyGap+)\z""")
private val totalAfter = labelRegex("""^ (?:in total|en tout|au total)""")
private val personalLead = labelRegex("""(?:to|from|at|for|pour|chez|à|merchant|payee|beneficiary|bénéficiaire|holder|branch|agence|reference|référence|ref)[ :=]+""")
private val partyLeadAtEnd = Regex(personalLead.pattern + """\z""", personalLead.options)
private val referenceCue = labelRegex("""(?:ref|reference|référence|id)(?: (?:ending|no|num|number|n°))?(?:$patternSpace|[.:=#-])*\z""")
private val failureWord = labelRegex(DISCRIMINATORS.getValue("failed").sortedByDescending { it.length }.joinToString("|") { word -> word.split('i').joinToString("i") { Regex.escape(it) } })
private const val eventNoun = "(?:transaction|txn|payment|transfer|withdrawal|deposit|purchase|order|debit|credit|operation|paiement|virement|opération|retrait|dépôt|achat|ordre|débit|crédit|malipo|muamala|uhamisho|biyan kuɗi|ma'amala|भुगतान|लेनदेन)"
private const val eventSubject = "(?:(?:your|this|the|votre|cette|ce|le|la) )?(?:(?:bank|card|cash|mobile|direct|standing|payment) )?$eventNoun"
private const val endpoint = """(?: (?:to|from|à|au|vers|de|du|pour|depuis|sur|into) <party>(?: \(<party>\))?)"""
private val failurePredicate = labelRegex("""$eventSubject(?: (?:of |de )?<money>)?$endpoint{0,2}(?: (?:has been|had been|has|was|is|a été|a|est))?""")
private val namedStatus = labelRegex("""(?:^|[.!?;|:\n])$patternSpace*(?:$eventSubject )?(?:status|statut|état|result|résultat)$patternSpace*[:=]$patternSpace*\z""")
private const val statusLabel = "(?:status|statut|state|état|result|résultat|action|operation|opération|transaction|txn|type|ma['’]amala)"
private val statementLabel = labelRegex("""(?:$eventSubject )?$statusLabel""")
private val fieldHeading = labelRegex("""(?:^| )(?:$statusLabel|notice|notification|description|narration|nau['’]i)\z""")
private val statements = Regex("""[;|!?\n]|\.(?=$patternSpace)""")
private val eventHeading = labelRegex("""^$patternSpace+(?:(?:du|de la|de votre|de|the) )?$eventNoun(?=$patternSpace*(?:[.!?;|:,]|\z))""")
private val statusEnd = labelRegex("""^(?:$patternSpace*(?:[.!?;|:,]|\z)|$patternSpace+(?:due to|because|on|at|en raison de|pour|à)$patternSpace+)""")

private fun sourceCue(left: String, label: Regex, personal: List<FieldSpan>): Boolean {
    val match = wordMatches(left, label, "", null).firstOrNull() ?: return false
    return match.value.none { it in "\r\n\u2028\u2029" } || personal.none { p -> p.start < match.range.first && match.range.first < p.end &&
        p.end <= left.length && wholeCopy(left, p) }
}

private fun occurrences(text: String, value: String): List<FieldSpan> = buildList {
    if (value.isEmpty()) return@buildList
    var start = text.indexOf(value)
    while (start >= 0) {
        add(FieldSpan(start, start + value.length, value))
        start = text.indexOf(value, start + 1)
    }
}

private fun wordEdge(text: String, index: Int, before: Boolean, extra: String = ""): Boolean {
    if (if (before) index <= 0 else index >= text.length) return false
    val cp = if (before) text.codePointBefore(index) else text.codePointAt(index)
    return cp == '_'.code || category(cp).first() in "LMN" || cp <= Char.MAX_VALUE.code && cp.toChar() in extra
}

private fun digitCharacters(text: String): String =
    "0-9" + fromScalars(scalarValues(text).filter { it > 127 && decimal(it) != null }.distinct())

// Keep source UTF-16 positions while checking both neighbours as pinned Unicode scalars.
private fun wordMatches(text: String, pattern: Regex, left: String?, right: String?): List<MatchResult> = buildList {
    var start = 0
    while (start < text.length) {
        val m = pattern.find(text, start) ?: break
        val end = m.range.last + 1
        if ((left == null || !wordEdge(text, m.range.first, true, left)) && (right == null || !wordEdge(text, end, false, right))) {
            add(m)
            start = end
        } else start = m.range.first + Character.charCount(text.codePointAt(m.range.first))
    }
}

private fun endsWithLabel(text: String, pattern: Regex): Boolean = wordMatches(text, pattern, "", null).isNotEmpty()

private fun wholeCopy(text: String, span: FieldSpan): Boolean =
    !(wordEdge(span.value, 0, false) && wordEdge(text, span.start, true)) &&
    !(wordEdge(span.value, span.value.length, true) && wordEdge(text, span.end, false))

internal fun isMaskedPhone(surface: String): Boolean {
    val masks = maskCharacter.findAll(surface).count()
    val digits = scalarValues(surface).count { decimal(it) != null }
    val parts = surface.removePrefix("+").split(' ', '-')
    return masks + digits in 7..15 && digits >= 2 && Regex("[Xx*•]{2}").containsMatchIn(surface) &&
        parts.all { part -> part.isNotEmpty() && scalarValues(part).all { cp -> decimal(cp) != null || cp <= Char.MAX_VALUE.code && cp.toChar() in "Xx*•" } }
}

private fun joinedIdentifier(text: String, start: Int, end: Int, owningLabel: Regex? = null): Boolean {
    val left = text.substring(0, start)
    return left.lastOrNull()?.let { it in "./#:+-" } == true && wordEdge(text, start - 1, true, "*•") &&
        !endsWithLabel(left, phoneCue) && !endsWithLabel(left, accountCue) && (owningLabel == null || !endsWithLabel(left, owningLabel)) ||
        text.getOrNull(end)?.let { it in "./#:+-" } == true && wordEdge(text, end + 1, false, "*•")
}

private fun groupedMasks(text: String): List<FieldSpan> {
    val part = "[Xx*•${digitCharacters(text)}]+"
    val grouped = Regex("""\+?$part(?:[ -]$part)+""")
    return wordMatches(text, grouped, "*•+-", null).filter { m -> Regex("[Xx*•]{2}").containsMatchIn(m.value) &&
        scalarValues(m.value).any { decimal(it) != null } }.map { FieldSpan(it.range.first, it.range.last + 1, it.value) }
}

private fun partialGroup(groups: List<FieldSpan>, start: Int, end: Int): Boolean =
    groups.any { start < it.end && it.start < end && (start != it.start || end != it.end) }

private fun wholeIdentifier(text: String, s: FieldSpan, groups: List<FieldSpan>, owningLabel: Regex? = null): Boolean =
    !wordEdge(text, s.start, true, "*•+-") && !wordEdge(text, s.end, false, "*•+-") &&
        !joinedIdentifier(text, s.start, s.end, owningLabel) && !partialGroup(groups, s.start, s.end)

fun copiedIdentifierOccurs(text: String, surface: String, at: Int? = null): Boolean {
    scalarValues(text)
    scalarValues(surface)
    if (surface.isEmpty()) return false
    val groups = groupedMasks(text)
    return occurrences(text, surface).any { s -> (at == null || s.start == at) && wholeIdentifier(text, s, groups) }
}

private fun privateCopies(fields: JsonObject): List<String> = privateTextSlots.flatMap { slot ->
    val value = fields[slot]
    if (value is JsonArray) value.mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content }
    else listOfNotNull(fields.stringOrNull(slot))
}

private val trailingPunctuation = Regex("""[.,;:!?؛؟]\z""")
private fun numberCopy(m: PrintedNumber, raw: String?): Boolean {
    val core = raw?.replace(trailingPunctuation, "")
    return listOf(m.number, m.core, m.span.value).any { it == raw || it == core }
}

private fun namedParties(text: String, value: String?): List<FieldSpan> {
    if (value == null || !value.split(' ', '\'', '’', '-').all { part -> part.isNotEmpty() && scalarValues(part).all { category(it).first() in "LM" } }) return emptyList()
    return occurrences(text, value).filter { wholeCopy(text, it) }
}

private fun identifierOwner(text: String): IdentifierOwner? {
    val prefix = text.replace(Regex("""$patternSpace+\z"""), "")
    wordMatches(prefix, accountCue, "", null).firstOrNull()?.let { return IdentifierOwner(it.range.first, true) }
    return wordMatches(prefix, otherIdCue, "", null).firstOrNull()?.let { IdentifierOwner(it.range.first, false) }
}

private fun enclosedOwner(text: String): IdentifierOwner? {
    var end = 0
    while (end < text.length) {
        end += Character.charCount(text.codePointAt(end))
        if (!wordEdge(text, end, true) || wordEdge(text, end, false)) continue
        identifierOwner(text.substring(0, end))?.let { return it }
    }
    return null
}

private fun wholeOwnerStart(text: String, start: Int): Boolean {
    val left = text.substring(0, start)
    return !wordEdge(text, start, true, "*•+-") && (left.lastOrNull()?.let { it in "./#:+-" } != true ||
        !wordEdge(text, start - 1, true, "*•") || identifierOwner(left) != null || endsWithLabel(left, phoneCue) || endsWithLabel(left, partyLeadAtEnd))
}

private fun wholeFrameEnd(text: String, end: Int): Boolean {
    val right = text.substring(end)
    if (wordEdge(text, end, false, "*•+-()") || right.firstOrNull()?.let { it in "./#:+-" } == true && wordEdge(text, end + 1, false, "*•")) return false
    val gap = Regex("""^$partyGap+""").find(right) ?: return true
    val start = end + gap.value.length
    var next = start
    while (next < text.length) {
        val cp = text.codePointAt(next)
        if (decimal(cp) == null && !(cp <= Char.MAX_VALUE.code && cp.toChar() in "Xx*•")) break
        next += Character.charCount(cp)
    }
    return next == start || wordEdge(text, next, false)
}

private fun maskFrames(text: String, groups: List<FieldSpan>, personal: List<FieldSpan>): List<MaskFrame> = buildList {
    if (groups.isEmpty()) return@buildList
    val openings = mutableListOf<Int>()
    fun collect(open: Int, close: Int, complete: Boolean) {
        val mask = groups.filter { open < it.start && it.end <= close }.singleOrNull() ?: return
        val before = text.substring(open + 1, mask.start)
        val after = text.substring(mask.end, close)
        if ((before + after).any { it in "()" } || !wholeIdentifier(text, mask, groups, otherIdCue)) return
        val bare = before.trimPatternSpace().isEmpty() && after.trimPatternSpace().isEmpty()
        val inside = enclosedOwner(before) ?: enclosedOwner(after)
        val labelledPhone = endsWithLabel(before.trimPatternSpace(), phoneCue) && after.trimPatternSpace().isEmpty()
        if (!bare && inside == null && !labelledPhone) return
        val prefix = text.substring(0, open).replace(Regex("""$partyGap+\z"""), "")
        val label = if (sourceCue(prefix, phoneCue, personal)) wordMatches(prefix, phoneCue, "", null).firstOrNull() else null
        val whole = complete && wholeFrameEnd(text, close + 1) &&
            (label == null || wholeOwnerStart(text, label.range.first) && identifierOwner(text.substring(0, label.range.first)) == null)
        add(MaskFrame(mask, open, bare, inside, labelledPhone, whole, bare && label != null && whole))
    }
    for (pos in text.indices) {
        if (text[pos] == '(') openings += pos
        else if (text[pos] == ')' && openings.isNotEmpty()) {
            val open = openings.removeAt(openings.lastIndex)
            collect(open, pos, openings.isEmpty())
        }
    }
    for (open in openings) collect(open, text.length, false)
}

private fun partyMasks(text: String, frames: List<MaskFrame>, copies: List<FieldSpan>): List<PartyMask> = buildList {
    val copy = copies.singleOrNull() ?: return@buildList
    for ((mask, open, bare, inside, labelledPhone, whole) in frames) {
        val outside = identifierOwner(text.substring(0, open))
        val gap = Regex(if (outside != null) """(?:$partyGap|[,:;|=-])+\z""" else """$partyGap+\z""")
        val end = text.substring(0, outside?.start ?: open).replace(gap, "").length
        if (copy.start >= end || copy.end < end) continue
        val name = text.substring(copy.start, end)
        val points = scalarValues(name)
        if (points.none { category(it).startsWith("L") } || copy.end != end && Regex("""[.](?:$patternSpace|\z)""").containsMatchIn(name) ||
            !points.all { category(it).first() in "LMN" || it <= Char.MAX_VALUE.code && it.toChar() in " '-’&./()" }) continue
        val owner = inside ?: outside ?: identifierOwner(text.substring(0, copy.start))
        val widths = mask.value.removePrefix("+").split(' ', '-').map { scalarValues(it).size }
        val card = widths.all { it == 4 } || widths.size == 3 && widths[0] == 4 && widths[1] == 6 && widths[2] in 4..5
        val dotted = copy.end == end && name.endsWith(".") && wordEdge(name, name.length - 1, true) &&
            Regex("""$partyGap+""").matches(text.substring(end, open))
        val named = wholeOwnerStart(text, copy.start) && (wordEdge(name, name.length, true) || name.endsWith(")") || dotted)
        if (owner == null && !card && (!named || !isMaskedPhone(mask.value))) continue
        val blocked = owner != null || card || !whole
        val infer = named && bare && !blocked
        if (blocked || infer || labelledPhone) add(PartyMask(mask, copy.start, end, blocked, owner?.account == true, infer))
    }
}

private fun personalPrefix(text: String): Boolean = wordMatches(text, personalLead, "", null).any { m ->
    scalarValues(text.substring(m.range.last + 1)).all { cp -> category(cp).first() in "LMN" ||
        cp <= Char.MAX_VALUE.code && cp.toChar() in "_'’&() /#-" }
}

private fun monetaryOperand(text: String, m: PrintedNumber, personal: List<FieldSpan>): Boolean {
    val left = text.substring(0, m.span.start)
    return !personalPrefix(left) && (endsWithLabel(left, moneyCue) ||
        m.marker.isNotEmpty() && personal.none { it.start <= m.span.start && m.span.end <= it.end })
}

private val outwardParty = labelRegex(""" (?:(?:sent|paid|envoyée?|payée?) )?(?:to|à|au|vers|pour) """)
private val inwardParty = labelRegex(""" (?:(?:received|credited|reçue?|créditée?) )?(?:from|de|du|par|de la part de|en provenance de|depuis) """)
private val fundingAccount = labelRegex(""" (?:(?:sent|paid|envoyée?|payée?) )?(?:from|depuis) """)
private val receivingAccount = labelRegex(""" (?:(?:received|credited|reçue?|créditée?) )?(?:into|to|on|sur|vers) """)
private val partyLabel = labelRegex("""(?:merchant|payee|beneficiary|bénéficiaire)(?:$patternSpace|[.:=#-])*\z""")
private val transferSpaces = Regex(partyGap + "+")
private val transferTrailingGap = Regex("""$partyGap+\z""")
private val transferStatements = Regex("""[;|!?\r\n\u2028\u2029]|\.(?=$patternSpace)""")
private val unconfirmed = labelRegex("""(?:if|si|unless|not|never|pas|non)""")
private val transferLead = labelRegex("""(?:sent|paid|received|credited|envoyée?|payée?|reçue?|créditée?)( (?:to|à|au|vers|pour|from|de|du|par|de la part de|en provenance de|depuis|into|on|sur) )\z""")
private val followingAmount = labelRegex(""" (?:(?:amount|amt|montant)[ :=]+)?""")

private fun transferDirection(clause: String): String? {
    if (wordMatches(clause, unconfirmed, "", "").isNotEmpty()) return null
    val roles = detectDiscriminators(clause).strings("roles")
    if ("negative" in roles || ("debit" in roles) == ("credit" in roles)) return null
    return if ("debit" in roles) "debit" else "credit"
}

private fun transferLeg(gap: String, debit: Boolean): String? {
    var link = gap.replace(transferSpaces, " ")
    val owner = wordMatches(link, accountCue, "", null).firstOrNull()
    if (owner != null) link = link.substring(0, owner.range.first)
    if ((if (debit) outwardParty else inwardParty).matches(link)) return if (owner != null) "account" else "party"
    return if ((if (debit) fundingAccount else receivingAccount).matches(link)) "account" else null
}

private fun namedTransferRole(gap: String, clause: String): String? {
    if (gap.any { it in "\r\n\u2028\u2029" }) return null
    val link = gap.replace(transferSpaces, " ")
    val found = mutableListOf<String>()
    for (debit in listOf(true, false)) {
        val party = if (debit) outwardParty else inwardParty
        val account = if (debit) fundingAccount else receivingAccount
        for ((first, second) in listOf(party to account, account to party)) {
            val before = Regex("^" + first.pattern, first.options).find(link) ?: continue
            val after = Regex(second.pattern + """\z""", second.options).find(link) ?: continue
            if (before.value.length >= after.range.first ||
                transferDirection(clause + " " + before.value) != if (debit) "debit" else "credit") continue
            val name = link.substring(before.value.length, after.range.first)
            if (' ' in name || namedParties(name, name).isEmpty() ||
                !name.split('’', '\'', '-').all { category(it.codePointAt(0)) in listOf("Lu", "Lt") } || enclosedOwner(name) != null ||
                wordMatches(name, labelRegex(fieldLabel), "", "").isNotEmpty() ||
                wordMatches(name, unconfirmed, "", "").isNotEmpty() || wordMatches(name, labelRegex("(?:and|or|et|ou)"), "", "").isNotEmpty() ||
                name.split(' ').any { transferLeg(" $it ", true) != null || transferLeg(" $it ", false) != null }) continue
            found += if (second === party) "party" else "account"
        }
    }
    return found.singleOrNull()
}

private fun transferRoles(text: String, masks: List<FieldSpan>, fields: JsonObject, money: List<PrintedNumber>, personal: List<FieldSpan>): Map<Int, String> {
    val roles = mutableMapOf<Int, String>()
    if (masks.isEmpty()) return roles
    val parties = namedParties(text, fields.stringOrNull("counterparty"))
    val copiedParties = personal.filter {
        if (it.value != fields.stringOrNull("counterparty") || !wholeCopy(text, it) || !scalarValues(it.value).all { cp ->
            category(cp).first() in "LMN" || cp <= Char.MAX_VALUE.code && cp.toChar() in " '-’&./()" }) false
        else {
            val name = it.value.replace(transferTrailingGap, "").replace(Regex("""['’][sS]\z"""), "")
            wordMatches(name, partyLabel, "", null).none { match -> match.range.first == 0 && match.range.last + 1 == name.length }
        }
    }
    for (mask in masks) {
        val left = text.substring(0, mask.start)
        val tail = Regex("""(?:$patternSpace|[:=#-])+\z""").find(left)
        var head = if (tail != null && tail.value.any { it in "\r\n\u2028\u2029" } && left.getOrNull(tail.range.first - 1) != '.' &&
            (endsWithLabel(left, accountCue) || endsWithLabel(left, partyLabel))) left.substring(0, tail.range.first) else left
        val account = wordMatches(left, accountCue, "", null).firstOrNull()
        if (account != null) {
            val before = left.substring(0, account.range.first)
            for (label in listOf(partyLabel, otherIdCue, phoneCue, accountCue)) {
                val owner = wordMatches(before, label, "", null).firstOrNull() ?: continue
                if (owner.value.any { it in "\r\n\u2028\u2029" } && !Regex("""\.$patternSpace""").containsMatchIn(owner.value) && sourceCue(before, label, personal)) {
                    head = left.substring(0, owner.range.first)
                    break
                }
            }
        }
        val clause = head.split(transferStatements).last() + left.substring(head.length)
        val clauseStart = left.length - clause.length
        val localParties = copiedParties.filter { party ->
            if (party.start >= clauseStart) true
            else if (!endsWithLabel(text.substring(0, party.start), partyLeadAtEnd)) false
            else {
                val prefix = text.substring(party.start, clauseStart)
                prefix.endsWith(".") && prefix.dropLast(1).split(Regex("""\.$patternSpace+""")).all { segment ->
                    val word = segment.trimPatternSpace().split(' ', '\'', '’', '-').last()
                    val chunks = word.split('.')
                    chunks.all { chunk ->
                        val points = scalarValues(chunk)
                        val letters = points.count { category(it).startsWith("L") }
                        points.isNotEmpty() && category(points.first()) in listOf("Lu", "Lt") &&
                            letters in 1..(if (chunks.size > 1) 1 else 2) && points.all { category(it).first() in "LM" }
                    }
                }
            }
        }
        val labelled = clause.replace(transferTrailingGap, "")
        for ((label, role) in listOf(accountCue to "account", partyLabel to "party")) {
            val match = wordMatches(labelled, label, "", null).firstOrNull() ?: continue
            if (!sourceCue(left, label, personal) || role == "party" && localParties.any { it.start <= clauseStart + match.range.first && clauseStart + match.range.first < it.end &&
                it.end <= mask.start && Regex("""(?:$patternSpace|[.:=#-])*""").matches(text.substring(it.end, mask.start)) }) continue
            val beforeLabel = labelled.substring(0, match.range.first).replace(transferTrailingGap, "").replace(Regex("""['’][sS]\z"""), "")
            val owner = if (role == "account") wordMatches(beforeLabel, partyLabel, "", null).firstOrNull() else null
            if (owner != null && localParties.none { it.start <= clauseStart + owner.range.first && clauseStart + owner.range.first < it.end &&
                it.end <= clauseStart + match.range.first && Regex("""(?:$patternSpace|[.:=#-])*""").matches(text.substring(it.end, clauseStart + match.range.first)) }) {
                val prefix = beforeLabel.substring(0, owner.range.first)
                if (wholeOwnerStart(text, clauseStart + owner.range.first) && identifierOwner(prefix) == null &&
                    !endsWithLabel(prefix, phoneCue) && wordMatches(clause, unconfirmed, "", "").isEmpty())
                    roles[mask.start] = "party"
                continue
            }
            if (wholeOwnerStart(text, clauseStart + match.range.first) && identifierOwner(beforeLabel) == null &&
                !endsWithLabel(beforeLabel, phoneCue) && wordMatches(clause, unconfirmed, "", "").isEmpty())
                roles[mask.start] = role
        }
        val before = clause.replace(transferSpaces, " ")
        val lead = wordMatches(before, transferLead, "", null).firstOrNull() ?: continue
        if (mask.start in roles) continue
        if (mask.value != fields.stringOrNull("counterparty") && money.none { m -> m.span.start > mask.end &&
            (m.marker.isNotEmpty() || numberCopy(m, fields.stringOrNull("amount"))) &&
            followingAmount.matches(text.substring(mask.end, m.span.start).replace(transferSpaces, " ")) }) continue
        val direction = transferDirection(before) ?: continue
        val role = transferLeg(lead.groupValues[1], direction == "debit")
        if (role != null) roles[mask.start] = role
    }
    val endpoints = (masks + parties).sortedBy { it.start }
    for (m in money) {
        if (m.marker.isEmpty() && !numberCopy(m, fields.stringOrNull("amount")) || !monetaryOperand(text, m, personal)) continue
        val index = endpoints.indexOfFirst { m.span.end < it.start }
        if (index < 0) continue
        val first = endpoints[index]
        val link = text.substring(m.span.end, first.start)
        val clause = text.substring(0, m.span.start).split(transferStatements).last()
        if (transferLeg(link, true) == null && transferLeg(link, false) == null) {
            val role = namedTransferRole(link, clause)
            if (role != null) roles.putIfAbsent(first.start, role)
            continue
        }
        val direction = transferDirection(clause + " " + link) ?: continue
        val debit = direction == "debit"
        val firstRole = transferLeg(link, debit) ?: continue
        roles.putIfAbsent(first.start, firstRole)
        val second = endpoints.getOrNull(index + 1) ?: continue
        if (second.start <= first.end) continue
        val secondRole = transferLeg(text.substring(first.end, second.start), debit)
        if (secondRole != null && secondRole != firstRole) roles.putIfAbsent(second.start, secondRole)
    }
    return roles
}

private fun routedAccount(text: String, mask: FieldSpan, fields: JsonObject, money: List<PrintedNumber>, parties: List<FieldSpan>, personal: List<FieldSpan>): Boolean {
    if (fields.stringOrNull("reference") != mask.value || listOf("phone", "holderName", "branch", "counterparty").any { fields.stringOrNull(it) == mask.value } ||
        j(mask.value) in (fields["other"] as? JsonArray).orEmpty() || occurrences(text, mask.value).size != 1) return false
    return parties.any { party -> party.end < mask.start && money.any { m ->
        if (!numberCopy(m, fields.stringOrNull("amount")) || m.span.end >= party.start || !monetaryOperand(text, m, personal)) false
        else {
            val first = text.substring(m.span.end, party.start)
            val second = text.substring(party.end, mask.start)
            val clause = text.substring(0, m.span.start).split(statements).last()
            wordMatches(clause, labelRegex("""(?:if|si|unless|not|never|pas|non)"""), "", "").isEmpty() &&
                (outwardParty.matches(first) && fundingAccount.matches(second) || inwardParty.matches(first) && receivingAccount.matches(second))
        }
    } }
}

private fun maskedFields(text: String, fields: JsonObject, money: List<PrintedNumber>, personal: List<FieldSpan>, groups: List<FieldSpan>): Triple<List<FieldSpan>, List<FieldSpan>, List<FieldSpan>> {
    val accounts = mutableListOf<FieldSpan>()
    val phones = mutableListOf<FieldSpan>()
    val identifiers = groups.filter { wholeIdentifier(text, it, groups, partyLabel) }.toMutableList()
    val copies = privateCopies(fields)
    val parties = namedParties(text, fields.stringOrNull("counterparty"))
    for ((start, end, value) in groups) {
        val left = text.substring(0, start)
        if (isMaskedPhone(value) && !wordEdge(text, end, false, "*•+-") &&
            !joinedIdentifier(text, start, end) && !sourceCue(left, otherIdCue, personal) && !sourceCue(left, accountCue, personal) &&
            (value.startsWith("+") || sourceCue(left, phoneCue, personal)) &&
            (value !in copies || fields.stringOrNull("phone") == value || sourceCue(left, phoneCue, personal)))
            phones += FieldSpan(start, end, value)
    }
    val compact = Regex("""\+?[Xx*•${digitCharacters(text)}-]+""")
    for (match in wordMatches(text, compact, "*•+-", "*•+-")) {
        val value = match.value
        val start = match.range.first
        val end = start + value.length
        if (!Regex("[Xx*•]{2}").containsMatchIn(value) || partialGroup(groups, start, end)) continue
        if (groups.none { it.start == start && it.end == end } && scalarValues(value).any { decimal(it) != null } &&
            !joinedIdentifier(text, start, end, partyLabel)) identifiers += FieldSpan(start, end, value)
        if (phones.any { start < it.end && it.start < end }) continue
        val left = text.substring(0, start)
        if (sourceCue(left, otherIdCue, personal) || joinedIdentifier(text, start, end)) continue
        if (sourceCue(left, phoneCue, personal) || value.startsWith("+") && !sourceCue(left, accountCue, personal)) {
            if (isMaskedPhone(value)) phones += FieldSpan(start, end, value)
        } else if (scalarValues(value).count { decimal(it) != null } >= 3 &&
            (value !in copies || fields.stringOrNull("account") == value || sourceCue(left, accountCue, personal) ||
                routedAccount(text, FieldSpan(start, end, value), fields, money, parties, personal))) accounts += FieldSpan(start, end, value)
    }
    return Triple(accounts, phones, identifiers)
}

private fun printedNumbers(text: String, profile: String): List<PrintedNumber> {
    val kind = MONEY_PROFILES.getValue(profile)
    val currency = kind.currency ?: return emptyList()
    val markers = (listOf(currency) + kind.symbols).sortedByDescending { it.length }.joinToString("|") { Regex.escape(it) }
    val digit = "[${digitCharacters(text)}]"
    val number = """$digit+(?:(?:[.,٫٬]$digit+)|(?: $digit{3}(?!$digit)))*"""
    val pattern = Regex("""(?:($markers)( ?))?($number)(?: ?($markers))?(?![.,٫٬]$digit)""")
    val decimalTail = Regex("""$digit[.,٫٬:]\z""")
    return buildList {
        for (m in wordMatches(text, pattern, "*•/+-", "*•/")) {
            val left = text.substring(0, m.range.first)
            val right = text.substring(m.range.last + 1)
            val tail = if (right.length > 1) right.codePointAt(1) else null
            if (decimalTail.containsMatchIn(left) || left.lastOrNull()?.let { it in "./#:+-" } == true &&
                wordEdge(text, m.range.first - 1, true, "*•") && !endsWithLabel(left, moneyCue) ||
                right.firstOrNull()?.let { it in "-/#:" } == true && wordEdge(right, 1, false, "*•") ||
                right.startsWith(".") && tail != null && (tail == 95 || category(tail).first() in "LM")) continue
            try { parseMoney(m.value, profile) } catch (_: EngineError) { continue }
            val (prefix, space, digits, suffix) = m.destructured
            val span = FieldSpan(m.range.first, m.range.last + 1, m.value)
            add(PrintedNumber(span, digits, if (prefix.isNotEmpty() && space.isEmpty()) prefix + digits else digits, prefix.ifEmpty { suffix }))
        }
    }
}

private fun failedEvent(text: String, personal: List<FieldSpan>, money: List<PrintedNumber>, fields: JsonObject, identifiers: List<FieldSpan>): Boolean {
    val failures = wordMatches(text, failureWord, "", "")
    if (failures.isEmpty()) return false
    val roles = detectDiscriminators(text).strings("roles")
    if ("failed" !in roles || "reversal" in roles) return false
    val digit = "[${digitCharacters(text)}]"
    val fieldBreak = Regex("""[:=](?!$digit)""")
    val sentenceEnd = Regex("""[!?;|\n]|\.(?!$digit)""")
    val postedRetry = labelRegex("""(?:(?:the |a )?(?:retry|second attempt) (?:debited|credited|paid|sent|received)|(?:then )?retried and (?:paid|sent|received|debited|credited))""")
    if (money.any { m ->
        if (!numberCopy(m, fields.stringOrNull("amount")) || !monetaryOperand(text, m, personal)) false
        else {
            val parts = text.substring(0, m.span.start).split(statements).last().trimPatternSpace().split(Regex(""",$patternSpace+"""))
            postedRetry.matches(parts.last()) && (parts.size == 1 || parts.size == 2 &&
                labelRegex("""(?:status|statut|result|résultat)$patternSpace*[:=]$patternSpace*(?:failed|declined|unsuccessful)""").matches(parts.first()))
        }
    }) return false
    if ("fee" in roles && text.split(statements).any { statement ->
        val local = detectDiscriminators(statement).strings("roles")
        "fee" in local && ("debit" in local || "credit" in local) && "failed" !in local && "negative" !in local &&
            money.any { it.span.value in statement }
    }) return false
    val phone = fields.stringOrNull("phone")
    val typedPhones = if (phone != null && isMaskedPhone(phone) && copiedIdentifierOccurs(text, phone)) occurrences(text, phone) else emptyList()
    val operands = (money.filter { numberCopy(it, fields.stringOrNull("amount")) && monetaryOperand(text, it, personal) }.map { it.span to "<money>" } +
        (identifiers + typedPhones + namedParties(text, fields.stringOrNull("counterparty"))).map { it to "<party>" })
        .sortedWith(compareBy<Pair<FieldSpan, String>> { it.first.start }.thenByDescending { it.first.end })
    for (m in failures) {
        if (personal.any { it.start <= m.range.first && m.range.last + 1 <= it.end }) continue
        val prefix = text.substring(0, m.range.first)
        val after = text.substring(m.range.last + 1)
        if (' ' in m.value && "failed" !in detectDiscriminators(prefix.substringAfterLast(' ') + m.value + after.substringBefore(' ')).strings("roles")) continue
        val statement = prefix.split(statements).last()
        val clause = statement.split(fieldBreak).last()
        val start = prefix.length - clause.length
        if (statement != clause) {
            val header = statement.substring(0, statement.length - clause.length - 1).trimPatternSpace()
            val field = fieldHeading.find(header)
            val prior = field?.let { header.substring(0, it.range.first).trimPatternSpace() }.orEmpty()
            val previous = listOf("account" to labelRegex("""(?:account|acct|compte|asusu)$patternSpace*[:=]$patternSpace*"""),
                "phone" to labelRegex("""(?:phone|mobile|telephone|téléphone)$patternSpace*[:=]$patternSpace*"""),
                "reference" to labelRegex("""(?:ref|reference|référence|id)$patternSpace*[:=]$patternSpace*"""))
            val framed = field != null && (prior.isEmpty() || previous.any { (slot, label) ->
                val value = fields.stringOrNull(slot)
                !value.isNullOrEmpty() && prior.endsWith(value) && label.matches(prior.dropLast(value.length))
            })
            if (!statementLabel.matches(header) && !labelRegex("""(?:bank|banque)""").matches(header) && !framed) continue
        }
        val heading = statement.trimPatternSpace().isEmpty()
        if (sentenceEnd.find(after)?.value == "?") continue
        if (clause.trimPatternSpace().equals("an", ignoreCase = true) && labelRegex("(?:gaza|kasa)").matches(m.value) &&
            wordMatches(after, labelRegex("""^ (?:aika|biya|karɓa|tura kuɗi)"""), null, "").isNotEmpty()) return true
        if (heading && eventHeading.containsMatchIn(after)) return true
        if (!statusEnd.containsMatchIn(after)) continue
        if (namedStatus.containsMatchIn(prefix) || prefix.trimPatternSpace().isEmpty()) return true
        if ('<' in clause || '>' in clause) continue
        var cursor = start
        val frame = buildString {
            for ((span, token) in operands) {
                if (span.start < cursor || span.end > m.range.first) continue
                append(text, cursor, span.start).append(token)
                cursor = span.end
            }
            append(text, cursor, m.range.first)
        }
        if (failurePredicate.matches(frame.trimPatternSpace())) return true
    }
    return false
}

// Every change is a contiguous source slice. The teacher retains the original copies for its privacy checks.
fun arbitrateTypedSpans(text: String, fields: JsonObject, profile: String): JsonObject {
    scalarValues(text)
    for (field in fields.values) {
        val values = if (field is JsonArray) field else listOf(field)
        for (value in values) if (value is JsonPrimitive && value.isString) scalarValues(value.content)
    }
    val result = fields.toMutableMap()
    val money = printedNumbers(text, profile)
    val personal = privateCopies(fields).distinct().flatMap { occurrences(text, it) }
    val groups = groupedMasks(text)
    val frames = maskFrames(text, groups, personal)
    val qualifiers = partyMasks(text, frames, personal.filter { it.value == fields.stringOrNull("counterparty") && wholeCopy(text, it) })
    val blocked = (frames.filter { !it.whole && (it.bare || it.labelledPhone) }.map { it.mask.start } +
        qualifiers.filter { it.blocked }.map { it.mask.start }).toSet()
    val (detectedAccounts, detectedPhones, identifiers) = maskedFields(text, fields, money, personal, groups)
    val rawAccount = fields.stringOrNull("account")
    val endpointRoles = transferRoles(text, identifiers, fields, money, personal)
    val partyPhones = qualifiers.filter { it.infer }.map { it.mask }
    val partyValues = (identifiers.filter { endpointRoles[it.start] == "party" } + partyPhones).map { it.value }.toSet()
    val eligibleAccounts = detectedAccounts.filter { s -> qualifiers.none { it.mask.start == s.start && !it.account } }
    val accounts = eligibleAccounts.filter { endpointRoles[it.start] != "party" &&
        (it.value !in partyValues || endpointRoles[it.start] == "account") }
    val rejectedAccount = rawAccount != null && rawAccount in partyValues &&
        identifiers.none { it.value == rawAccount && endpointRoles[it.start] == "account" }
    val croppedPartyAccount = !rawAccount.isNullOrEmpty() && partyValues.any { it != rawAccount && rawAccount in it } && !copiedIdentifierOccurs(text, rawAccount)
    if (rejectedAccount) result["account"] = JsonNull
    val needsAccountProof = rejectedAccount || eligibleAccounts.map { it.value }.distinct().size > 1 &&
        accounts.map { it.value }.distinct().size == 1
    val proposedAccounts = if (needsAccountProof) accounts.filter { endpointRoles[it.start] == "account" } else accounts
    val phones = detectedPhones.filter { s -> s.start !in blocked && qualifiers.none { it.mask.start == s.start && it.infer } }.ifEmpty {
        partyPhones.filter { s -> personal.none { it.value == s.value } || fields.stringOrNull("phone") == s.value ||
            rawAccount == s.value && freeTextSlots.none { fields.stringOrNull(it) == s.value } && j(s.value) !in (fields["other"] as? JsonArray).orEmpty() }
    }
    val proposedPhone = fields.stringOrNull("phone")
    val rejectedPhone = proposedPhone != null && groups.any { it.start in blocked && it.value == proposedPhone } &&
        phones.none { it.value == proposedPhone } && copiedIdentifierOccurs(text, proposedPhone) &&
        frames.none { it.outerPhone && it.mask.start !in blocked && it.mask.value == proposedPhone }
    if (rejectedPhone) result["phone"] = JsonNull
    val named = (freeTextSlots + listOf("account", "phone")).mapNotNull(fields::stringOrNull).toSet()
    val privateTotals = mutableListOf<FieldSpan>()
    val totals = money.mapNotNull { m ->
        val before = wordMatches(text.substring(0, m.span.start), totalBefore, "", null).firstOrNull { label ->
            val sub = wordMatches(text.substring(0, label.range.first), subtotalPrefix, "", null).firstOrNull()
            sub == null || personal.any { p -> p.start < sub.range.first && sub.range.first < p.end && p.end <= label.range.first && wholeCopy(text, p) }
        }
        val after = wordMatches(text.substring(m.span.end), totalAfter, null, "").firstOrNull()
        if (before == null && after == null) return@mapNotNull null
        val start = before?.range?.first ?: m.span.start
        val end = m.span.end + (after?.value?.length ?: 0)
        val label = text.substring(start, end)
        if (personalPrefix(text.substring(0, start)) || personal.any { s -> s.start <= start && end <= s.end &&
            (s.value in named || s.value != label && s.value.replace(trailingPunctuation, "") != label) &&
            !Regex("""(?:[;!?|]$patternSpace*|\.$patternSpace+)\z""").containsMatchIn(text.substring(s.start, start)) }) {
            privateTotals += FieldSpan(start, end, label)
            return@mapNotNull null
        }
        m to label
    }
    val boundaries = (eligibleAccounts + phones).map { it.start }.toMutableList()
    for (m in money) {
        val preceding = wordMatches(text.substring(0, m.span.start), labelBeforeValue, "", null).firstOrNull()
        val formatted = Regex("[ .,٫٬]").containsMatchIn(m.number)
        val strongMarker = m.marker.isNotEmpty() && (formatted || scalarValues(m.marker).any { category(it) == "Sc" } ||
            ' ' in m.span.value && m.marker.length >= 3)
        if (preceding != null && (Regex("[:=]").containsMatchIn(preceding.value) || formatted || strongMarker)) boundaries += preceding.range.first
        if (strongMarker) boundaries += m.span.start
    }
    boundaries += wordMatches(text, labelEdge, "", null).map { it.range.first }
    val edges = (boundaries.map { it to it } + groups.filter { wholeIdentifier(text, it, groups, otherIdCue) }.map { it.start to it.end })
        .filter { (start, _) -> privateTotals.none { it.start <= start && start < it.end } }
    for (slot in freeTextSlots) {
        val surface = fields.stringOrNull(slot)?.takeIf { it.isNotEmpty() } ?: continue
        val prints = personal.filter { it.value == surface }
        if (prints.isEmpty()) continue
        val whole = prints.firstOrNull { wholeCopy(text, it) }
        val at = (whole ?: prints.first()).start
        if (slot == "holderName" && (surface.length > 120 || wordMatches(surface, labelEdge, "", null).size > 1) &&
            !endsWithLabel(text.substring(0, at), labelRegex("""(?:dear|hello|welcome|bonjour|cher|chère|holder|titulaire)[ :=]+\z"""))) {
            result["holderName"] = JsonNull
            continue
        }
        val localEdges = if (slot == "counterparty") edges + qualifiers.filter { it.nameStart == at }.map { it.nameEnd to it.mask.end } else edges
        val end = localEdges.filter { (start, end) -> start > at && end <= at + surface.length }.minOfOrNull { it.first - at } ?: surface.length
        val dot = if (end < surface.length) Regex("""\.(?:$patternSpace|[(|;,:\[])*\z""").find(surface.substring(0, end)) else null
        val cut = if (dot != null && surface.getOrNull(dot.range.first - 1) != '.' &&
            Regex(patternSpace).matches(surface[dot.range.first + 1].toString())) dot.range.first else end
        var core = if (end == surface.length) surface else surface.substring(0, cut).trimEnd(' ', '(', '|', ';', ',', ':', '[')
        if (slot == "branch") core = core.replace(labelRegex("""^(?:(?:branch|agence)$patternSpace*[:=]$patternSpace*|branch of |agence de |agence d['’])"""), "")
            .replace(labelRegex(""" (?:branch|agence)\z"""), "")
        if (core.isNotEmpty()) result[slot] = if (core != surface && whole == null) JsonNull else j(core)
    }
    val date = fields.stringOrNull("date")
    if (date != null && date in text && date.lastOrNull()?.let { it in ".,;!?" } == true) {
        val digit = "[${digitCharacters(date)}]"
        val core = date.dropLast(1)
        val wordDate = Regex("""$digit{1,2} ([^ ]{2,})(?: $digit{2,4})?""").matchEntire(core)
        if (Regex("""$digit{1,4}[./-]$digit{1,2}[./-]$digit{1,4}""").matches(core) ||
            wordDate != null && scalarValues(wordDate.groupValues[1]).all { category(it).first() in "LM" })
            result["date"] = if (occurrences(text, date).any { wholeCopy(text, it) }) j(core) else JsonNull
    }
    val time = fields.stringOrNull("time")
    if (time != null && time in text) {
        val digit = "[${digitCharacters(time)}]"
        val match = labelRegex("""($digit{1,2}:$digit{2}(?::$digit{2})?(?: ?[ap](?:\.m\.|m))?)([^\n\r\u2028\u2029]+)""").matchEntire(time)
        val identifier = match?.let { Regex(""" (?:/|\|) ([^\n\r\u2028\u2029]+)""").matchEntire(it.groupValues[2])?.groupValues?.get(1) }
        if (match != null && (Regex("""[.,;!?]""").matches(match.groupValues[2]) ||
            identifier != null && scalarValues(identifier).all { cp -> cp <= Char.MAX_VALUE.code && cp.toChar() in "._/-" ||
                category(cp).first() in "LM" || decimal(cp) != null } ||
            labelRegex(""" $fieldLabel$patternSpace*[:=]$patternSpace*[^:]+""").matches(match.groupValues[2]))) {
            val core = match.groupValues[1]
            val valid = try { parseTime(core); true } catch (_: EngineError) { false }
            if (valid) result["time"] = if (occurrences(text, time).any { wholeCopy(text, it) }) j(core) else JsonNull
        }
    }
    for ((slot, spans) in listOf("account" to proposedAccounts, "phone" to phones)) {
        val distinct = spans.map { it.value }.distinct().singleOrNull() ?: continue
        val rejected = if (slot == "phone") rejectedPhone else rejectedAccount
        val claim = if (rejected) JsonNull else fields[slot]
        val raw = (claim as? JsonPrimitive)?.takeIf { it.isString }?.content
        if (raw == null && claim != JsonNull) continue
        val cue = if (slot == "account") accountCue else phoneCue
        val explicit = spans.any { sourceCue(text.substring(0, it.start), cue, personal) }
        if ((raw == null || raw.isNotEmpty() && !(slot == "account" && croppedPartyAccount) && raw in distinct && !copiedIdentifierOccurs(text, raw)) &&
            (profile != "NONE" || explicit)) result[slot] = j(distinct)
        val differentSlot = if (slot == "account") "phone" else "account"
        fun independentlyLabelled(label: Regex): Boolean = occurrences(text, distinct).any { copy ->
            spans.none { it.start == copy.start } && sourceCue(text.substring(0, copy.start), label, personal) &&
                wholeIdentifier(text, copy, groupedMasks(text), label)
        }
        if (explicit && result[slot] == j(distinct) && fields.stringOrNull(differentSlot) == distinct &&
            !independentlyLabelled(if (differentSlot == "phone") phoneCue else accountCue) &&
            !(differentSlot == "phone" && partyPhones.any { p -> p.value == distinct && spans.none { it.start == p.start } })) result[differentSlot] = JsonNull
        if (slot == "account" && fields.stringOrNull("reference") == distinct && result[slot] == j(distinct) && !independentlyLabelled(referenceCue)) result["reference"] = JsonNull
    }
    val other = fields["other"]
    if (totals.size == 1 && (other == JsonNull || other is JsonArray && other.isNotEmpty() &&
            other.all { it is JsonPrimitive && it.isString && it.content.isNotEmpty() })) {
        val (total, label) = totals.single()
        val assigned = listOf("amount", "fee", "balance", "availableBalance").mapNotNull(fields::stringOrNull).filter { numberCopy(total, it) }
        val separate = money.filter { m -> m.span.start != total.span.start && assigned.any { numberCopy(m, it) } && monetaryOperand(text, m, personal) }
        if (separate.size >= assigned.size && assigned.all { raw ->
            separate.count { numberCopy(it, raw) } >= assigned.count { it == raw } }) {
            val values = (other as? JsonArray).orEmpty().map {
                val value = it.jsonPrimitive.content
                if (value in text && (value == label || value.replace(trailingPunctuation, "") == label || numberCopy(total, value))) total.core else value
            }.toMutableList()
            if (total.core !in values) {
                val next = values.indexOfFirst { text.indexOf(it) > total.span.start }
                values.add(if (next < 0) values.size else next, total.core)
            }
            result["other"] = array(values)
        }
    }
    if (failedEvent(text, personal, money, JsonObject(result), eligibleAccounts + phones)) result["direction"] = j("none")
    return JsonObject(result)
}
