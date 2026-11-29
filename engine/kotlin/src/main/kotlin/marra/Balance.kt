package marra

import java.math.BigDecimal
import java.math.BigInteger
import kotlinx.serialization.json.*

const val BALANCE_WARNING = "The balance does not follow from the previous alert."

private fun minor(value: String): BigInteger {
    val body = if (value.startsWith("-")) value.substring(1) else value
    if (
        body.isEmpty() ||
            body.any { it !in '0'..'9' } ||
            (body.length > 1 && body.startsWith("0")) ||
            value == "-0"
    )
        reject("balance")
    return value.toBigInteger()
}

fun checkBalance(input: JsonObject): JsonObject {
    val previous = input.stringOrNull("previous")
    val kind = input.str("kind")
    val effect = input.str("effect")
    val feeMode = input.str("feeMode")
    val balance = input.stringOrNull("balance")
    val feeText = input.stringOrNull("fee")
    val none = obj("comparison" to "none", "expected" to null, "baseline" to previous)
    if (
        !input.bool("knownSource") ||
            input.bool("pending") ||
            kind in listOf("failed", "loan_due", "token", "otp") ||
            balance == null ||
            (kind == "reversal" && effect == "none")
    )
        return none
    val reported = minor(balance)
    var delta: BigInteger
    if (kind == "fee") {
        if (feeMode != "none" || feeText == null || effect != "debit") return none
        val fee = minor(feeText)
        if (fee.signum() < 0) reject("balance")
        delta = -fee
    } else {
        val amountText = input.stringOrNull("amount")
        if (
            amountText == null ||
                effect !in listOf("debit", "credit") ||
                (kind in listOf("debit", "credit") && kind != effect) ||
                (feeText == null && feeMode != "none") ||
                (feeText != null && feeMode == "none")
        )
            return none
        val amount = minor(amountText)
        if (amount.signum() < 0) reject("balance")
        delta = if (effect == "debit") -amount else amount
        if (feeText != null) {
            val fee = minor(feeText)
            if (fee.signum() < 0) reject("balance")
            // Unknown treatment supports no comparison, but the printed balance is still the latest known one.
            if (feeMode == "unknown")
                return obj("comparison" to "none", "expected" to null, "baseline" to reported.toString())
            if (feeMode == "additional") delta -= fee
        }
    }
    if (previous == null)
        return obj("comparison" to "none", "expected" to null, "baseline" to reported.toString())
    val expected = (minor(previous) + delta).toString()
    return if (expected == reported.toString())
        obj("comparison" to "follows", "expected" to expected, "baseline" to reported.toString())
    else
        obj(
            "comparison" to "warning",
            "expected" to expected,
            "baseline" to reported.toString(),
            "warning" to BALANCE_WARNING,
        )
}

class BalanceTracker {
    private data class Baseline(val sender: String, val account: String, val currency: String,
        val value: String, val eventTime: BigDecimal, val profile: String, val receivedAt: BigDecimal)
    private data class Seen(val sender: String, val message: String, val receivedAt: BigDecimal)

    private var baselines = mutableMapOf<String, Baseline>()
    private var seen = mutableMapOf<String, Seen>()
    private var receiptFloor: BigDecimal? = null
    private var latestReceivedAt: BigDecimal? = null

    companion object {
        private val ttl = 86400000.toBigDecimal()
        private val maxTime = 9007199254740991.toBigDecimal()

        private fun stateTime(value: JsonElement?): BigDecimal {
            val primitive = value as? JsonPrimitive ?: reject("balance-state-time")
            val number = if (primitive.isString) null else primitive.content.toDoubleOrNull()
            if (number == null || !number.isFinite() || number < 0 || number > 9007199254740991.0 ||
                number % 1.0 != 0.0) reject("balance-state-time")
            return number.toBigDecimal()
        }

        private fun stateText(value: JsonElement?, maxBytes: Int? = null, maxScalars: Int? = null): String {
            val text = (value as? JsonPrimitive)?.takeIf { it.isString }?.content ?: reject("balance-state")
            try {
                if (text.isEmpty() || normalize(text) != text ||
                    (maxBytes != null && utf8(text).size > maxBytes) ||
                    (maxScalars != null && scalarValues(text).size > maxScalars)) reject("balance-state")
            } catch (_: EngineError) { reject("balance-state") }
            return text
        }

        private fun accountKey(sender: String, account: String) = "${sender.length}:$sender${account.length}:$account"
        private fun seenKey(sender: String, message: String) = "${sender.length}:$sender$message"

        private fun stateObject(savedAt: BigDecimal, baselines: Collection<Baseline>, seen: Collection<Seen>): JsonObject {
            for (row in baselines) {
                stateText(j(row.sender), maxBytes = 144)
                stateText(j(row.account), maxScalars = 128)
            }
            for (row in seen) stateText(j(row.sender), maxBytes = 144)
            return obj(
            "version" to "BALANCE-A", "savedAt" to savedAt,
            "baselines" to baselines.sortedWith { a, b -> compareUtf8(accountKey(a.sender, a.account) + ":" + a.currency, accountKey(b.sender, b.account) + ":" + b.currency) }.map {
                obj("sender" to it.sender, "account" to it.account, "currency" to it.currency,
                    "value" to it.value, "eventTime" to it.eventTime, "profile" to it.profile,
                    "receivedAt" to it.receivedAt)
            },
            "seen" to seen.sortedWith { a, b -> compareUtf8(seenKey(a.sender, a.message), seenKey(b.sender, b.message)) }.map {
                obj("sender" to it.sender, "message" to it.message, "receivedAt" to it.receivedAt)
            })
        }

        private fun validateRows(state: JsonObject, now: BigDecimal): Pair<List<Baseline>, List<Seen>> {
            val savedAt = stateTime(state["savedAt"])
            if (savedAt > now) reject("balance-state-time")
            val baselineRows = state["baselines"] as? JsonArray ?: reject("balance-state")
            val seenRows = state["seen"] as? JsonArray ?: reject("balance-state")
            if (baselineRows.size > 1024 || seenRows.size > 1024) reject("balance-state-size")
            var previous: String? = null
            val accounts = mutableSetOf<String>()
            val baselines = baselineRows.map { element ->
                if (!exactKeys(element, listOf("sender", "account", "currency", "value", "eventTime", "profile", "receivedAt"))) reject("balance-state")
                val row = element as JsonObject
                val sender = stateText(row["sender"], maxBytes = 144)
                val account = stateText(row["account"], maxScalars = 128)
                val currency = row.stringOrNull("currency") ?: reject("balance-state")
                val profile = row.stringOrNull("profile") ?: reject("balance-state")
                if (MONEY_PROFILES[profile]?.currency == null || MONEY_PROFILES[profile]?.currency != currency) reject("balance-state")
                val value = row.stringOrNull("value") ?: reject("balance-state")
                if (value.length > 1024) reject("balance-state")
                try { minor(value) } catch (_: EngineError) { reject("balance-state") }
                val eventTime = stateTime(row["eventTime"])
                val receivedAt = stateTime(row["receivedAt"])
                if (eventTime > savedAt || receivedAt > savedAt) reject("balance-state-time")
                val accountKey = accountKey(sender, account)
                val key = "$accountKey:$currency"
                if (previous?.let { compareUtf8(it, key) >= 0 } == true || !accounts.add(accountKey)) reject("balance-state")
                previous = key
                Baseline(sender, account, currency, value, eventTime, profile, receivedAt)
            }
            previous = null
            val seen = seenRows.map { element ->
                if (!exactKeys(element, listOf("sender", "message", "receivedAt"))) reject("balance-state")
                val row = element as JsonObject
                val sender = stateText(row["sender"], maxBytes = 144)
                val message = stateText(row["message"])
                val receivedAt = stateTime(row["receivedAt"])
                if (receivedAt > savedAt) reject("balance-state-time")
                val key = seenKey(sender, message)
                if (previous?.let { compareUtf8(it, key) >= 0 } == true) reject("balance-state")
                previous = key
                Seen(sender, message, receivedAt)
            }
            return baselines to seen
        }

        fun restoreState(serialized: String, now: Double, coverageContinuous: Boolean = false): BalanceTracker {
            val clock = stateTime(j(now))
            if (serialized.length > 262144) reject("balance-state-size")
            val size = try { utf8(serialized).size } catch (_: EngineError) { reject("balance-state") }
            if (size > 262144) reject("balance-state-size")
            var depth = 0
            var quoted = false
            var escaped = false
            for (char in serialized) {
                if (quoted) {
                    if (escaped) escaped = false
                    else if (char == '\\') escaped = true
                    else if (char == '"') quoted = false
                } else when (char) {
                    '"' -> quoted = true
                    '[', '{' -> {
                        depth++
                        if (depth > 3) reject("balance-state")
                    }
                    ']', '}' -> depth--
                }
            }
            val state = try { Json.parseToJsonElement(serialized) as? JsonObject ?: reject("balance-state") }
                catch (_: kotlinx.serialization.SerializationException) { reject("balance-state") }
            if (!exactKeys(state, listOf("version", "savedAt", "baselines", "seen"))) reject("balance-state")
            if (state["version"] != j("BALANCE-A")) reject("balance-state-version")
            val (baselines, seen) = validateRows(state, clock)
            if (compactJson(stateObject(stateTime(state["savedAt"]), baselines, seen)) != serialized) reject("balance-state")
            if (size + 16 - stateTime(state["savedAt"]).toBigInteger().toString().length > 262144) reject("balance-state-size")
            return BalanceTracker().apply {
                if (coverageContinuous) for (baseline in baselines) {
                    if (clock - baseline.receivedAt < ttl) this.baselines[accountKey(baseline.sender, baseline.account) + ":" + baseline.currency] = baseline
                }
                for (entry in seen) if (clock - entry.receivedAt < ttl) this.seen[seenKey(entry.sender, entry.message)] = entry
                receiptFloor = clock
                latestReceivedAt = clock
            }
        }
    }

    fun exportState(now: Double): String {
        val clock = stateTime(j(now))
        if (latestReceivedAt?.let { clock < it } == true || receiptFloor?.let { clock < it } == true) reject("balance-state-time")
        val snapshot = try { stateObject(clock, baselines.values, seen.values) }
            catch (_: EngineError) { reject("balance-state") }
        val (validBaselines, validSeen) = validateRows(snapshot, clock)
        val retainedBaselines = validBaselines.filter { clock - it.receivedAt < ttl }
        val retainedSeen = validSeen.filter { clock - it.receivedAt < ttl }
        val serialized = compactJson(stateObject(clock, retainedBaselines, retainedSeen))
        if (utf8(serialized).size > 262144) reject("balance-state-size")
        baselines.entries.removeIf { clock - it.value.receivedAt >= ttl }
        seen.entries.removeIf { clock - it.value.receivedAt >= ttl }
        receiptFloor = clock
        return serialized
    }

    fun ingest(event: JsonObject): JsonObject {
        fun time(key: String): BigDecimal =
            (event[key] as? JsonPrimitive)
                ?.takeUnless { it.isString }
                ?.content
                ?.toDoubleOrNull()
                ?.takeIf { it.isFinite() }
                ?.toBigDecimal() ?: reject("balance")
        val receivedAt = time("receivedAt")
        val eventTime = time("eventTime")
        stateTime(j(receivedAt))
        stateTime(j(eventTime))
        if (eventTime > receivedAt) reject("balance-state-time")
        if (receiptFloor?.let { receivedAt < it } == true) reject("balance-state-time")
        val message = normalize(event.str("message"))
        val sender = stateText(event["sender"], maxBytes = 144)
        val eventKey = "${sender.length}:$sender$message"
        val baselines = this.baselines.toMutableMap()
        val seen = this.seen.toMutableMap()
        seen.entries.removeIf { receivedAt - it.value.receivedAt >= ttl }
        baselines.entries.removeIf { receivedAt - it.value.receivedAt >= ttl }
        val result: JsonObject
        if (seen.containsKey(eventKey)) {
            val account = event.stringOrNull("account")
            if (event.bool("knownSource") && !account.isNullOrEmpty() &&
                (event.bool("coverageGap") || event.bool("outOfOrder"))) {
                val prefix = accountKey(sender, account) + ":"
                baselines.keys.removeIf { it.startsWith(prefix) }
            }
            result = obj(
                "comparison" to "none",
                "expected" to null,
                "baseline" to null,
                "duplicate" to true,
            )
        } else {
            seen[eventKey] = Seen(sender, message, receivedAt)
            if (seen.size > 1024) {
                val oldest = seen.entries.minWith { left, right ->
                    left.value.receivedAt.compareTo(right.value.receivedAt).takeIf { it != 0 }
                        ?: compareUtf8(left.key, right.key)
                }
                seen.remove(oldest.key)
            }
            val account = event.stringOrNull("account")
            if (!event.bool("knownSource") || account.isNullOrEmpty()) {
                result = obj("comparison" to "none", "expected" to null, "baseline" to null)
            } else {
                val accountKey = "${sender.length}:$sender${account.length}:$account"
                val key = "$accountKey:${event.str("currency")}"
                baselines.keys.removeIf {
                    it.startsWith("$accountKey:") && (event.bool("coverageGap") || it != key)
                }
                val prior = baselines[key]
                val reset =
                    event.bool("coverageGap") ||
                        event.bool("outOfOrder") ||
                        (prior != null &&
                            (eventTime < prior.eventTime || event.str("profile") != prior.profile))
                if (reset) baselines.remove(key)
                result = checkBalance(JsonObject(event + ("previous" to j(if (reset) null else prior?.value))))
                val baseline = result.stringOrNull("baseline")
                // Store whatever would start a fresh baseline, so an unknown fee re-anchors without a comparison.
                if (baseline != null && checkBalance(JsonObject(event + ("previous" to JsonNull))).stringOrNull("baseline") != null) {
                    val row = Baseline(sender, account, event.str("currency"), baseline, eventTime, event.str("profile"), receivedAt)
                    validateRows(stateObject(maxTime, listOf(row), emptyList()), maxTime)
                    baselines[key] = row
                    if (baselines.size > 1024) {
                        val oldest = baselines.entries.minWith { left, right ->
                            left.value.receivedAt.compareTo(right.value.receivedAt).takeIf { it != 0 }
                                ?: compareUtf8(left.key, right.key)
                        }
                        baselines.remove(oldest.key)
                    }
                }
            }
        }
        val snapshot = stateObject(maxTime, baselines.values, seen.values)
        if (utf8(compactJson(snapshot)).size > 262144) reject("balance-state-size")
        this.baselines = baselines
        this.seen = seen
        latestReceivedAt = latestReceivedAt?.max(receivedAt) ?: receivedAt
        return result
    }
}
