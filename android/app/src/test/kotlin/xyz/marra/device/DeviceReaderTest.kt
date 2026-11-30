package xyz.marra.device

import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test

class DeviceReaderTest {
    @Test fun resetClearsTrustPairingsAndBalanceUntilAValidatedLibraryReturns() {
        val cached = snapshot()
        val binding = cached.array("bindings").single().jsonObject
        val origin = "+1 202 555 0100"
        val source = obj("kind" to "sms", "originatingAddress" to origin, "originProof" to "receiver")
        val reader = DeviceReader().apply {
            installVerified(cached)
            installLocalPairings(array(listOf(obj("originatingAddress" to origin, "hash" to binding.str("hash"),
                "plan" to binding.obj("plan"), "currency" to "NGN", "verifiedNames" to listOf("Public Bank"), "tariffId" to "none"))))
        }
        assertEquals("matched", reader.read(alert()).status)
        assertEquals("matched", reader.read(alert(source = source)).status)
        reader.reset()
        assertFalse(reader.hasSenderEvidenceFor("app:com.public.bank"))
        assertFalse(reader.hasBoundSenderFor("app:com.public.bank"))
        assertNull(reader.read(alert()).hash)
        assertNull(reader.read(alert(source = source)).hash)
        val balance = Json.parseToJsonElement(reader.exportBalance(1500)).jsonObject
        assertTrue(balance.array("baselines").isEmpty())
        reader.installVerified(cached)
        assertEquals("matched", reader.read(alert(time = 1500)).status)
        assertEquals("unknown", reader.read(alert(time = 1500, source = source)).status)
    }

    @Test fun unrecognizedBoundTransactionBreaksBalanceContinuity() {
        val reader = DeviceReader().apply { installVerified(snapshot()) }
        assertEquals("matched", reader.read(alert()).status)
        val unknown = reader.read(alert(time = 2000).copy(text = "Public bank debit 20 new format balance 70"))
        assertEquals("unmatched", unknown.status)
        val next = reader.read(alert("5", "65", 3000))
        assertEquals("matched", next.status)
        assertFalse(next.warnings.contains("balance-mismatch"))
    }
    @Test fun receiptCheckpointDoesNotRejectAnAlreadyQueuedBurstAlert() {
        val reader = DeviceReader().apply { installVerified(snapshot()) }
        assertEquals("matched", reader.read(alert(time = 1000)).status)
        reader.exportBalance(1000)
        val queued = reader.read(alert("5", "85", 1005))
        assertEquals("matched", queued.status)
        assertTrue(queued.warnings.isEmpty())
    }

    @Test fun duplicateHasNoAutomaticSpeechButRetainsExplicitReplay() {
        val reader = DeviceReader().apply { installVerified(snapshot()) }
        val first = reader.read(alert())
        val duplicate = reader.read(alert(time = 1005))
        assertEquals("duplicate", duplicate.status)
        assertTrue(duplicate.events.isEmpty())
        assertEquals(first.events, duplicate.replayEvents)
        assertFalse(duplicate.replayEvents.toString().contains("9000"))
    }
    private fun snapshot(tariffSenderKeys: List<String>? = null, customAnchors: List<String>? = null, redacted: Boolean = false): JsonObject {
        val anchors = customAnchors ?: (if (redacted) listOf("", " Public bank posted debit ") else listOf("Public bank posted debit ")) +
            listOf(" to ", " account ", " balance ", " end")
        val typing = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT",
            "slots" to (if (redacted) listOf("redacted") else emptyList()) + listOf("amount", "counterparty", "account", "balance"))
        val hash = skeletonHash(anchors)
        val reading = obj("version" to "READING-A", "hash" to hash, "typingDigest" to typingDigest(typing),
            "promptVersion" to "explain-a", "phrasebookVersion" to "PHRASEBOOK-A", "modelKey" to "fixture-model",
            "modelVersion" to "fixture-v-one", "temperature" to 0, "kind" to "debit", "effect" to "debit", "feeMode" to "none",
            "steps" to listOf(obj("phrase" to "money-left", "slot" to "amount"),
                obj("phrase" to "party-private", "slot" to "counterparty")) +
                (if (tariffSenderKeys != null) listOf(obj("phrase" to "tariff-note", "slot" to "none")) else emptyList()) +
                listOf(obj("phrase" to "balance-private", "slot" to "balance")),
            "tariffId" to if (tariffSenderKeys == null) "none" else "fixture-tariff", "tariffPage" to if (tariffSenderKeys == null) 0 else 1)
        val context = JsonObject(obj("model" to obj("key" to "fixture-model", "modelVersion" to "fixture-v-one", "enabled" to true,
            "temperatureZeroVerified" to true, "requestedTemperature" to 0)) +
            (if (tariffSenderKeys == null) emptyMap() else obj("tariff" to obj("id" to "fixture-tariff", "enabled" to true, "pageCount" to 1, "senderKeys" to tariffSenderKeys))))
        val digest = readingDigest(reading, typing, context)
        val plan = obj("readingDigest" to digest, "typingDigest" to typingDigest(typing), "kind" to "debit", "effect" to "debit", "feeMode" to "none")
        return obj("version" to "MARRA-READER-A", "generatedAt" to "2026-11-22T00:00:00Z", "languages" to listOf("en"),
            "templates" to listOf(obj("hash" to hash, "canonical" to serialize(anchors), "typing" to typing,
                "readings" to listOf(obj("status" to "confirmed", "digest" to digest, "payload" to reading)), "context" to context)),
            "bindings" to listOf(obj("senderHash" to senderDigest("app:com.public.bank"), "verifiedNames" to listOf("Public Bank"), "hash" to hash, "plan" to plan)),
            "bindingConflicts" to emptyList<JsonObject>())
    }

    @Test fun distinctEligibleFramesWithIdenticalEngineResultsAreRefusedAsOverlap() {
        val first = snapshot(customAnchors = listOf("Public bank posted debit ", " to ", " Example account ", " balance ", " end"))
        val second = snapshot(customAnchors = listOf("Public bank posted debit ", " to Example ", " account ", " balance ", " end"))
        val text = "Public bank posted debit 10 to Example Example account XX12 balance 90 end"
        val firstFrame = installFrame(first.array("templates")[0] as JsonObject)
        val secondFrame = installFrame(second.array("templates")[0] as JsonObject)
        val firstMatch = matchLibrary(listOf(LibraryEntry(firstFrame, "debit")), text)
        val secondMatch = matchLibrary(listOf(LibraryEntry(secondFrame, "debit")), text)
        assertNotEquals(firstMatch.frame.hash, secondMatch.frame.hash)
        assertEquals(firstMatch.captures, secondMatch.captures)
        assertEquals(firstMatch.frame.typing, secondMatch.frame.typing)
        val combined = JsonObject(first + obj("templates" to (first.array("templates") + second.array("templates")),
            "bindings" to (first.array("bindings") + second.array("bindings"))))
        val reader = DeviceReader().apply { installVerified(combined) }
        val result = reader.read(alert().copy(text = text))
        assertEquals("overlap", result.status)
        assertEquals(listOf("overlapping-frames"), result.warnings)
        assertNull(result.fields)
        assertNull(lockSlip(result).amount)
        assertEquals(array(listOf(obj("phrase" to "private-message"))), result.events)
        assertTrue(Json.parseToJsonElement(reader.exportBalance(1000)).jsonObject.array("baselines").isEmpty())
        val single = DeviceReader().apply { installVerified(first) }
        assertEquals("matched", single.read(alert().copy(text = text)).status)
    }

    @Test fun senderConflictRequiresBothObservedSenderAndMatchingFrame() {
        val base = snapshot()
        val hash = (base.array("templates")[0] as JsonObject).str("hash")
        val conflict = JsonObject(base + obj("bindings" to emptyList<JsonObject>(), "bindingConflicts" to
            listOf(obj("senderHash" to senderDigest("app:com.public.bank"), "hash" to hash))))
        val reader = DeviceReader().apply { installVerified(conflict) }
        assertTrue(reader.hasSenderEvidenceFor("app:com.public.bank"))
        assertFalse(reader.hasBoundSenderFor("app:com.public.bank"))
        assertFalse(reader.hasSenderEvidenceFor("app:com.other.bank"))
        val result = reader.read(alert())
        assertEquals("conflict", result.status)
        assertEquals(listOf("sender-conflict"), result.warnings)
        assertNull(result.fields)
        assertNull(lockSlip(result).amount)
        assertEquals(array(listOf(obj("phrase" to "private-message"))), result.events)
        assertTrue(Json.parseToJsonElement(reader.exportBalance(1000)).jsonObject.array("baselines").isEmpty())
        assertFalse(reader.read(alert().copy(text = "Unrelated message")).warnings.contains("sender-conflict"))
        assertFalse(reader.read(alert(source = obj("kind" to "app", "package" to "com.other.bank"))).warnings.contains("sender-conflict"))
    }

    @Test fun malformedConflictMetadataIsRejected() {
        val base = snapshot()
        val hash = (base.array("templates")[0] as JsonObject).str("hash")
        for (entry in listOf(obj("senderHash" to "short", "hash" to hash),
            obj("senderHash" to senderDigest("app:com.public.bank"), "hash" to "A".repeat(64)),
            obj("senderHash" to senderDigest("app:com.public.bank"), "hash" to hash, "senderKey" to "app:com.public.bank"))) {
            assertThrows(IllegalArgumentException::class.java) {
                DeviceReader().installVerified(JsonObject(base + obj("bindingConflicts" to listOf(entry))))
            }
        }
    }

    private fun alert(amount: String = "10", balance: String = "90", time: Long = 1000, source: JsonObject = obj("kind" to "app", "package" to "com.public.bank")) =
        DeviceAlert("Public bank posted debit $amount to Example account XX12 balance $balance end", "com.public.bank", source, time)

    @Test fun opaqueSenderBindingMatchesOnlyActualObservedDigestAndCheckpointsWithoutRawPublicKey() {
        val snapshot = snapshot()
        assertFalse(snapshot.toString().contains("app:com.public.bank"))
        val reader = DeviceReader().apply { installVerified(snapshot) }
        assertTrue(reader.hasBoundSenderFor("app:com.public.bank"))
        assertFalse(reader.hasBoundSenderFor("app:com.other.bank"))
        assertFalse(reader.hasBoundSenderFor(senderDigest("app:com.public.bank")))
        assertEquals("matched", reader.read(alert()).status)
        val checkpoint = reader.exportBalance(1000)
        assertTrue(checkpoint.contains(senderDigest("app:com.public.bank")))
        assertFalse(checkpoint.contains("app:com.public.bank"))
    }

    @Test fun suspendedSenderEvidenceAdmitsStatusWithoutGrantingBoundTrust() {
        val cached = snapshot()
        val hash = cached.array("templates").single().jsonObject.str("hash")
        for (conflict in listOf(false, true)) {
            val suspended = JsonObject(cached + obj("localSuspended" to listOf(hash)) + if (conflict) obj("bindings" to emptyList<JsonObject>(),
                "bindingConflicts" to listOf(obj("senderHash" to senderDigest("app:com.public.bank"), "hash" to hash))) else emptyMap())
            val reader = DeviceReader().apply { installVerified(suspended) }
            assertTrue(reader.hasSenderEvidenceFor("app:com.public.bank"))
            assertFalse(reader.hasBoundSenderFor("app:com.public.bank"))
            val result = reader.read(alert())
            assertEquals("suspended", result.status)
            assertNull(result.fields)
            assertTrue(result.events.isEmpty())
            reader.installVerified(cached)
            assertTrue(reader.hasBoundSenderFor("app:com.public.bank"))
            assertEquals("matched", reader.read(alert()).status)
        }
    }

    @Test fun rawLegacySenderKeyAndNoncanonicalHashesCannotBeInstalled() {
        val snapshot = snapshot()
        val binding = snapshot.array("bindings")[0] as JsonObject
        val legacy = JsonObject(binding.filterKeys { it != "senderHash" } + obj("senderKey" to "app:com.public.bank"))
        for (invalid in listOf(legacy, JsonObject(binding + obj("senderHash" to binding.str("senderHash").lowercase())),
            JsonObject(binding + obj("senderHash" to "A".repeat(63))))) {
            assertThrows(IllegalArgumentException::class.java) {
                DeviceReader().installVerified(JsonObject(snapshot + obj("bindings" to listOf(invalid))))
            }
        }
    }

    @Test fun tariffApplicabilityUsesObservedRawPublicKeyInsteadOfOpaqueBindingHash() {
        val enabled = DeviceReader().apply { installVerified(snapshot(listOf("app:com.public.bank"))) }.read(alert())
        assertTrue(enabled.events.any { (it as JsonObject).str("phrase") == "tariff-note" })
        val suppressed = DeviceReader().apply { installVerified(snapshot(listOf("app:com.other.bank"))) }.read(alert())
        assertFalse(suppressed.events.any { (it as JsonObject).str("phrase") == "tariff-note" })
    }

    @Test fun trustedArrivalScansOfflineAndOmitsBalanceSpeech() {
        val reader = DeviceReader().apply { installVerified(snapshot()) }
        val result = reader.read(alert())
        assertEquals("matched", result.status)
        assertEquals("1000", result.fields?.str("amount"))
        assertEquals(0, result.modelCalls)
        assertFalse(result.events.toString().contains("9000"))
        assertEquals("Public Bank", result.sender)
        assertEquals(listOf(SpeechPart("Public Bank"), SpeechPart("Money went out.", "money-left"),
            SpeechPart("ten Nigerian nairas")), renderSpeech(result, ENGLISH_PHRASES, "en"))
    }

    @Test fun redactedConstantMatchesWithoutReturningSpeakingOrPersistingItsValue() {
        val snapshot = snapshot(redacted = true)
        assertFalse(snapshot.toString().contains("FictionalPrivateConstant"))
        for (source in listOf(obj("kind" to "app", "package" to "com.public.bank"),
            obj("kind" to "app", "package" to "com.unusual.source"))) {
            val reader = DeviceReader().apply { installVerified(snapshot) }
            val result = reader.read(alert(source = source).let { it.copy(text = "FictionalPrivateConstant " + it.text) })
            assertEquals(if (source.str("package") == "com.public.bank") "matched" else "unknown", result.status)
            assertEquals("1000", result.fields?.str("amount"))
            assertEquals(JsonNull, result.fields?.get("other"))
            assertFalse(result.toString().contains("FictionalPrivateConstant"))
            assertFalse(renderSpeech(result, ENGLISH_PHRASES, "en").toString().contains("FictionalPrivateConstant"))
            assertFalse(lockSlip(result).toString().contains("FictionalPrivateConstant"))
            if (result.status == "matched") {
                val duplicate = reader.read(alert(time = 1001, source = source).let { it.copy(text = "FictionalPrivateConstant  " + it.text) })
                assertEquals("duplicate", duplicate.status)
                assertTrue(duplicate.events.isEmpty())
                assertEquals("matched", reader.read(alert(time = 1002, source = source).let { it.copy(text = "DifferentPrivateConstant " + it.text) }).status)
            }
            val persisted = reader.exportBalance(1500)
            assertFalse(persisted.contains("FictionalPrivateConstant"))
            assertFalse(persisted.contains("DifferentPrivateConstant"))
        }
    }

    @Test fun unknownSenderCannotAcquireNormalMoneySpeech() {
        val reader = DeviceReader().apply { installVerified(snapshot()) }
        val result = reader.read(alert(source = obj("kind" to "app", "package" to "com.unusual.source")))
        assertEquals(listOf("unknown-sender"), result.warnings)
        assertEquals("1000", result.fields?.str("amount"))
        assertFalse(result.events.toString().contains("money-left"))
        assertNull(lockSlip(result).amount)
    }

    @Test fun balanceMismatchWarnsBeforeOrdinarySpeech() {
        val reader = DeviceReader().apply { installVerified(snapshot()) }
        reader.read(alert())
        val result = reader.read(alert("5", "70", 2000))
        assertEquals(listOf("balance-mismatch"), result.warnings)
        assertEquals("balance-mismatch", (result.events[0] as JsonObject).str("phrase"))
    }

    @Test fun coverageGapSuppressesFalseBalanceWarning() {
        val reader = DeviceReader().apply { installVerified(snapshot()) }
        reader.read(alert())
        reader.markCoverageGap()
        assertTrue(reader.read(alert("5", "70", 2000)).warnings.isEmpty())
    }

    @Test fun checkpointRestartDropsMonetaryContinuityButKeepsDeduplication() {
        val reader = DeviceReader().apply { installVerified(snapshot()) }
        reader.read(alert())
        val restored = DeviceReader().apply { installVerified(snapshot()); restoreBalance(reader.exportBalance(1500), 1500) }
        assertEquals("duplicate", restored.read(alert(time = 1500)).status)
        assertTrue(restored.read(alert("5", "70", 2000)).warnings.isEmpty())
    }

    @Test fun otpAndUncertainCodesNeverReachSpeechValues() {
        for (flags in listOf(IntakeFlags(otp = true), IntakeFlags(uncertainCode = true), IntakeFlags(redacted = true))) {
            val result = DeviceReader().read(alert().copy(text = "canary-741852", flags = flags))
            val speech = renderSpeech(result, ENGLISH_PHRASES, "en")
            val warning = if (flags.redacted) "private-message" else "secret-code"
            assertEquals(listOf(SpeechPart(ENGLISH_PHRASES.getValue(warning), warning)), speech)
            assertNull(result.fields)
            assertNull(lockSlip(result).amount)
        }
    }

    @Test fun visibleOtpTextIsQuarantinedWithoutMetadata() {
        val result = DeviceReader().read(alert().copy(text = "Your code is 741852"))
        assertEquals("secret", result.status)
        assertEquals(listOf(SpeechPart("Secret code. Tell no one.", "secret-code")), renderSpeech(result, ENGLISH_PHRASES, "en"))
    }

    @Test fun lockSlipCannotSerializeBalanceOrRawText() {
        val reader = DeviceReader().apply { installVerified(snapshot()) }
        val slip = lockSlip(reader.read(alert()))
        assertFalse(slip.toString().contains("9000"))
        assertFalse(slip.toString().contains("XX12"))
        assertEquals("1000", slip.amount)
    }

    @Test fun showAndSpeakDefaultAndUnlockPreference() {
        assertTrue(ReaderPreferences().speakOnArrival(true))
        assertFalse(ReaderPreferences(onlyAfterUnlock = true).speakOnArrival(true))
        assertTrue(ReaderPreferences(onlyAfterUnlock = true).speakOnArrival(false))
    }

    @Test fun generalReplayRefusesPrivateSpeechSlots() {
        val result = ReaderResult("matched", events = array(listOf(obj("phrase" to "balance-private", "slot" to "balance", "value" to "9999"))))
        assertThrows(IllegalArgumentException::class.java) { renderSpeech(result, ENGLISH_PHRASES, "en") }
    }

    @Test fun wrongBoundDigestRefusesInstallation() {
        val snapshot = snapshot()
        val binding = snapshot.array("bindings")[0] as JsonObject
        val wrongPlan = JsonObject(binding.obj("plan") + obj("readingDigest" to "A".repeat(64)))
        val wrong = JsonObject(snapshot + obj("bindings" to listOf(JsonObject(binding + obj("plan" to wrongPlan)))))
        assertThrows(EngineError::class.java) { DeviceReader().installVerified(wrong) }
    }

    @Test fun personalNumberPairingStaysLocalAndPinsExactPlan() {
        val snapshot = snapshot()
        val binding = snapshot.array("bindings")[0] as JsonObject
        val origin = "+1 202 555 0100"
        val pairing = obj("originatingAddress" to origin, "hash" to binding.str("hash"), "plan" to binding.obj("plan"),
            "currency" to "NGN", "verifiedNames" to listOf("Public Bank"), "tariffId" to "none")
        val source = obj("kind" to "sms", "originatingAddress" to origin, "originProof" to "receiver")
        val reader = DeviceReader().apply { installVerified(snapshot) }
        assertEquals("unknown", reader.read(alert(source = source)).status)
        reader.installLocalPairings(array(listOf(pairing)))
        assertEquals("matched", reader.read(alert(source = source)).status)
        assertEquals("unknown", reader.read(alert(source = obj("kind" to "sms", "originatingAddress" to origin))).status)
        assertThrows(IllegalArgumentException::class.java) {
            reader.installLocalPairings(array(listOf(JsonObject(pairing + obj("currency" to "USD")))))
        }
        val wrong = JsonObject(pairing + obj("plan" to JsonObject(binding.obj("plan") + obj("readingDigest" to "B".repeat(64)))))
        assertThrows(EngineError::class.java) { reader.installLocalPairings(array(listOf(wrong))) }
        assertFalse(snapshot.toString().contains(origin))
    }

    @Test fun localPairingSpeaksAndShowsTheHonestNumberPhrase() {
        val snapshot = snapshot()
        val binding = snapshot.array("bindings").single().jsonObject
        val origin = "+1 202 555 0100"
        val source = obj("kind" to "sms", "originatingAddress" to origin, "originProof" to "receiver")
        val pairing = obj("originatingAddress" to origin, "hash" to binding.str("hash"), "plan" to binding.obj("plan"),
            "currency" to "NGN", "verifiedNames" to listOf("Kopa Bank"), "tariffId" to "none")
        val reader = DeviceReader().apply {
            installVerified(snapshot)
            installLocalPairings(array(listOf(pairing)))
        }
        val result = reader.read(alert(source = source))
        assertEquals("matched", result.status)
        assertEquals("A number your helper named Kopa Bank", result.sender)
        assertEquals("A number your helper named Kopa Bank", lockSlip(result).sender)
        assertEquals(listOf(SpeechPart("A number your helper named Kopa Bank"), SpeechPart("Money went out.", "money-left"),
            SpeechPart("ten Nigerian nairas")), renderSpeech(result, ENGLISH_PHRASES, "en"))
    }
}
