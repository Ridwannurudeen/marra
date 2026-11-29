package xyz.marra.ai

import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import marra.emptyFields
import marra.array
import marra.EngineError
import marra.obj
import marra.str
import org.junit.Assert.*
import org.junit.Test

class TeachingRefusalTest {
    private fun sdk(
        fields: JsonObject = emptyFields("none"),
        profile: String = "NONE",
        category: JsonObject = obj("category" to "bank_alert"),
    ) = RecordingNanoSdk().apply {
        generateAction = { task, _, _ ->
            AiResponse(when (task) {
                AiTask.CATEGORY -> category
                AiTask.EXTRACTION -> obj("fields" to fields, "unsupportedComposite" to false, "moneyProfile" to profile)
                else -> error("unexpected task $task")
            }, InferenceOrigin.ON_DEVICE, "synthetic-model")
        }
    }

    @Test fun ordinaryBankAndMobileMoneyEnumsAllowExtraction() = runTest {
        for ((category, text) in listOf(
            "bank_alert" to "Orvessa Bank: credited NGN 84.00. Reference FX-713.",
            "mobile_money_alert" to "Vilmora Money: you sent KES 95.00 to Ruvaki.",
            "bank_alert" to "Orvessa Bank: debit USD 18.00 paid to Vilmora Clinic.",
        )) {
            val sdk = sdk(category = obj("category" to category))
            val result = TeachingService(NanoTeacher(sdk, { true })).extractPrivate(text)
            assertEquals(InferenceOrigin.ON_DEVICE, result.origin)
            assertEquals(2, sdk.generated)
            assertTrue(sdk.modes.all { it == AiMode.ONLY_ON_DEVICE })
        }
    }

    @Test fun inventedUnsafeCategoriesStopBeforeExtraction() = runTest {
        val negatives = listOf(
            "loan" to "Orvessa Bank: borrow NGN 40000 today at our special rate. Apply now.",
            "loan" to "Vilmora Credit: your loan instalment of KES 700 is due tomorrow.",
            "collection" to "Ruvaki Recoveries: your overdue debt is USD 63. Pay us immediately.",
            "collection" to "Final collection demand: settle EUR 81 to avoid escalation.",
            "betting" to "Orvessa Bet: stake KES 25 on tonight's match to win KES 900.",
            "betting" to "Your Vilmora wager won USD 72. Claim the jackpot.",
            "health" to "Ruvaki Clinic: your test result is ready. Book a follow-up visit.",
            "health" to "Vilmora Pharmacy: refill your prescription this week.",
            "promotion" to "Orvessa Bank: get 20 percent cashback if you shop this weekend.",
            "promotion" to "Vilmora Store: flash sale, buy two and get one free today.",
            "other" to "Your Ruvaki parcel is ready for collection at the depot.",
            "other" to "The Vilmora community meeting begins at 16:30.",
        )
        for ((category, text) in negatives) {
            val sdk = sdk(category = obj("category" to category))
            val error = runCatching { TeachingService(NanoTeacher(sdk, { true })).extractPrivate(text) }.exceptionOrNull()
            assertEquals(text, TeacherError.Reason.RESPONSE, (error as TeacherError).reason)
            assertEquals(text, TeacherError.Stage.CATEGORY, error.stage)
            assertEquals(text, 1, sdk.generated)
        }
    }

    @Test fun malformedCategoryDecisionsFailClosed() = runTest {
        for (category in listOf(obj(), obj("allowed" to true), obj("category" to "unknown"), obj("category" to "BANK_ALERT"),
            obj("category" to true), obj("category" to "bank_alert", "allowed" to true))) {
            val sdk = sdk(category = category)
            assertTrue(runCatching { TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Orvessa Bank: debit NGN 84.") }.exceptionOrNull() is TeacherError)
            assertEquals(1, sdk.generated)
        }
    }

    @Test fun realOtpStillRefusesBeforeAnySdkCall() = runTest {
        for (text in listOf("Your one-time code is 482619. Tell no one.", "Your transaction code is 482619. Tell no one.")) {
            val sdk = sdk()
            val error = runCatching { TeachingService(NanoTeacher(sdk, { true })).extractPrivate(text) }.exceptionOrNull()
            assertEquals(TeacherError.Stage.OTP, (error as TeacherError).stage)
            assertEquals(0, sdk.generated)
        }
    }

    @Test fun referencesMasksAmountsAndTimesAreNotOneTimeCodes() = runTest {
        for (text in listOf(
            "Orvessa Bank: reference 482619, debit NGN 84.",
            "Orvessa Bank: account XXXX482619 credited NGN 84.",
            "Orvessa Bank: debit NGN 482619.00.",
            "Orvessa Bank: credited NGN 84 at 18:42:19.",
        )) {
            val sdk = sdk()
            TeachingService(NanoTeacher(sdk, { true })).extractPrivate(text)
            assertEquals(text, 2, sdk.generated)
        }
    }

    @Test fun explicitOneTimeCodePhrasesInAdditionalLanguagesRefuseBeforeModel() = runTest {
        for (text in listOf("Lambar amfani sau ɗaya: 482619.", "CÓDIGO DE UTILIZAÇÃO ÚNICA: 482619.",
            "Kode sekali pakai: 482619.", "رمز لمرة واحدة: 482619.", "Kode sekali pakai untuk masuk.",
            "CO\u0301DIGO\u00a0DE\nUTILIZAC\u0327A\u0303O U\u0301NICA: 482619.")) {
            val sdk = sdk()
            val error = runCatching { TeachingService(NanoTeacher(sdk, { true })).extractPrivate(text) }.exceptionOrNull()
            assertEquals(text, TeacherError.Stage.OTP, (error as TeacherError).stage)
            assertEquals(text, 0, sdk.generated)
            val publicSdk = sdk()
            val input = TeachingInput(List(4) { text }, obj("kind" to "app", "package" to "com.orvessa.bank"), emptyList(), false)
            val publicError = runCatching { TeachingService(NanoTeacher(publicSdk, { true })).preparePublic(input) }.exceptionOrNull()
            assertEquals(text, TeacherError.Stage.OTP, (publicError as TeacherError).stage)
            assertEquals(text, 0, publicSdk.generated)
        }
    }

    @Test fun p1OtpPolicyRefusesAllThirteenCodesAndNoOrdinaryAlert() = runTest {
        val fixture = javaClass.classLoader!!.getResourceAsStream("p1-cases.json")!!.bufferedReader().use { it.readText() }
        val cases = Json.parseToJsonElement(fixture).jsonObject.getValue("cases").jsonArray
        var codes = 0
        for (item in cases) {
            val case = item.jsonObject
            val sdk = sdk()
            val error = runCatching { TeachingService(NanoTeacher(sdk, { true })).extractPrivate(case.getValue("text").jsonPrimitive.content) }.exceptionOrNull()
            val label = case.getValue("id").jsonPrimitive.content
            if (case.getValue("kind").jsonPrimitive.contentOrNull == "otp") {
                codes++
                assertEquals(label, TeacherError.Stage.OTP, (error as TeacherError).stage)
                assertEquals(label, 0, sdk.generated)
            } else {
                assertFalse(label, (error as? TeacherError)?.stage == TeacherError.Stage.OTP)
                assertEquals(label, 2, sdk.generated)
            }
        }
        assertEquals(13, codes)
    }

    @Test fun spaceGroupedMznIsParsedAndCopiedUnchanged() = runTest {
        val sdk = sdk(JsonObject(emptyFields("credit") + obj("amount" to "7 800,50", "currency" to "MZN")), "MZN_COMMA")
        val result = TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Vilmora Money: recebeu MZN 7 800,50.")
        assertEquals("780050", result.fields.str("amount"))
        assertEquals("MZN", result.fields.str("currency"))
        assertEquals("7 800,50", (result.copied["fields"] as JsonObject).str("amount"))
    }

    @Test fun spaceGroupedXofAndCopiedFcfaAliasAreParsed() = runTest {
        val sdk = sdk(JsonObject(emptyFields("debit") + obj("amount" to "27 500", "currency" to "FCFA")), "XOF_COMMA")
        val result = TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Orvessa Banque: débit de 27 500 FCFA.")
        assertEquals("27500", result.fields.str("amount"))
        assertEquals("XOF", result.fields.str("currency"))
        assertEquals("FCFA", result.copied["fields"].let { it as JsonObject }.str("currency"))
    }

    @Test fun engineRejectionBecomesTeacherError() = runTest {
        val sdk = sdk(JsonObject(emptyFields("debit") + obj("amount" to "84.00")), "NONE")
        val error = runCatching { TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Orvessa Bank: debit 84.00.") }.exceptionOrNull()
        assertTrue(error.toString(), error is TeacherError)
        assertEquals(TeacherError.Reason.RESPONSE, (error as TeacherError).reason)
        assertEquals(TeacherError.Stage.ENGINE, error.stage)
        assertEquals("amount", error.slot)
        assertEquals("84.00", error.surface)
        assertEquals("typing", (error.cause as EngineError).message)
    }

    @Test fun exactAbsentValueStringsBecomeNullBeforeValidation() = runTest {
        for (absent in listOf("null", "NULL", "NuLl", "", "N/A", "n/a", "none", "NONE", "-")) {
            val fields = JsonObject(emptyFields("credit").mapValues { (slot, value) ->
                if (slot != "direction") JsonPrimitive(absent) else value
            } + obj("amount" to "84.00", "currency" to "NGN"))
            val result = TeachingService(NanoTeacher(sdk(fields, "NGN_DOT"), { true }))
                .extractPrivate("Orvessa Bank: credit NGN 84.00.")
            assertEquals(absent, JsonObject(emptyFields("credit") + obj("amount" to "84.00", "currency" to "NGN")), result.copied["fields"])
            assertEquals(absent, "8400", result.fields.str("amount"))
            assertEquals(absent, absent, fields.str("branch"))
            assertTrue(absent, result.droppedSlots.isEmpty())
        }
    }

    @Test fun holderNameCannotBeAnAlertParagraphOrFieldLabels() = runTest {
        for (holder in listOf("Name".repeat(35), "VILMORA RUVAKI\nAccount: XXXX7163", "VILMORA RUVAKI Account: XXXX7163 Balance: 84.00")) {
            val sdk = sdk(JsonObject(emptyFields("none") + obj("holderName" to holder)))
            val result = TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Orvessa Bank: $holder")
            assertEquals(holder, JsonNull, result.fields["holderName"])
            assertEquals(holder, JsonNull, (result.copied["fields"] as JsonObject)["holderName"])
        }
    }

    @Test fun emptyOptionalScalarsMeanAbsentWithoutInventingValues() = runTest {
        val fields = JsonObject(emptyFields("credit").mapValues { (slot, value) ->
            if (slot !in listOf("direction", "other")) JsonPrimitive("") else value
        } + obj("amount" to "84.00", "currency" to "NGN"))
        val sdk = sdk(fields, "NGN_DOT")
        val result = TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Orvessa Bank: credit NGN 84.00.")
        assertEquals(JsonObject(emptyFields("credit") + obj("amount" to "84.00", "currency" to "NGN")), result.copied["fields"])
        assertEquals("8400", result.fields.str("amount"))
        assertEquals("", fields.str("holderName"))
    }

    @Test fun malformedOptionalFieldsAreDropped() = runTest {
        for (fields in listOf(obj("holderName" to " "), obj("holderName" to true),
            obj("other" to listOf("")), obj("other" to true), obj("branch" to "Vilmoora"))) {
            val sdk = sdk(JsonObject(emptyFields("none") + fields))
            val result = TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Orvessa Bank: Vilmora.")
            assertEquals(fields.toString(), JsonNull, result.fields[fields.keys.single()])
        }
    }

    @Test fun absentValueListIsExactAndDoesNotCanonicalizeDirection() = runTest {
        for (direction in listOf("", "null", "NULL", "NONE", "N/A", "-")) {
            val error = runCatching { TeachingService(NanoTeacher(sdk(emptyFields(direction)), { true }))
                .extractPrivate("Orvessa Bank: balance available.") }.exceptionOrNull() as TeacherError
            assertEquals("direction", error.slot)
            assertEquals("direction-enum", error.validationCheck)
        }
        for (surface in listOf("Nulla", "N.A.", "Noneville", "--")) {
            val result = TeachingService(NanoTeacher(sdk(JsonObject(emptyFields("none") + obj("branch" to surface))), { true }))
                .extractPrivate("Orvessa Bank: branch $surface.")
            assertEquals(surface, result.fields.str("branch"))
        }
    }

    @Test fun hallucinatedBranchIsDroppedWhileValidFieldsAreKept() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "84.00", "currency" to "USD",
            "balance" to "8,264.00", "account" to "7163", "branch" to "Vilmoora"))
        val evidence = mutableListOf<DroppedSlot>()
        val result = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }), evidence::add)
            .extractPrivate("Orvessa Bank: credit USD 84.00; balance 8,264.00; account 7163; branch Vilmora.")
        assertEquals("8400", result.fields.str("amount"))
        assertEquals("826400", result.fields.str("balance"))
        assertEquals("7163", result.fields.str("account"))
        assertEquals(JsonNull, result.fields["branch"])
        assertEquals(JsonNull, (result.copied["fields"] as JsonObject)["branch"])
        assertEquals(listOf(DroppedSlot("branch", "Vilmoora", "surface-not-in-text")), result.droppedSlots)
        assertEquals(result.droppedSlots, evidence)
        assertEquals("Vilmoora", fields.str("branch"))
    }

    @Test fun hallucinatedAmountStillRefusesWithCopyDiagnostics() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "840.00", "currency" to "USD"))
        val error = runCatching { TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
            .extractPrivate("Orvessa Bank: credit USD 84.00.") }.exceptionOrNull() as TeacherError
        assertEquals("amount", error.slot)
        assertEquals("840.00", error.surface)
        assertEquals("surface-not-in-text", error.validationCheck)
    }

    @Test fun typedSpansOwnMaskedFieldsAndTrimVerbatimCopiesOnPrivateExtraction() = runTest {
        val fields = JsonObject(emptyFields("debit") + obj("amount" to "12.00", "currency" to "USD",
            "account" to "7431", "counterparty" to "Dori (Phone: *** ** **94)", "date" to "04 Nov.", "branch" to "agence de Rive"))
        val text = "Payment failed. Amount USD 12.00. To Dori (Phone: *** ** **94). Account 8**7431. Branch: agence de Rive. Date 04 Nov. Total: USD 13.20"
        val result = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true })).extractPrivate(text)
        val copied = result.copied.obj("fields")
        assertEquals("none", copied.str("direction"))
        assertEquals("Dori", copied.str("counterparty"))
        assertEquals("8**7431", copied.str("account"))
        assertEquals("*** ** **94", copied.str("phone"))
        assertEquals("04 Nov", copied.str("date"))
        assertEquals("Rive", copied.str("branch"))
        assertEquals(listOf("13.20"), copied["other"]!!.jsonArray.map { it.jsonPrimitive.content })
        assertEquals("1200", result.fields.str("amount"))
    }

    @Test fun totalNeedsAnIndependentOccurrenceOutsideTheBeneficiary() = runTest {
        val party = obj("amount" to "21.00", "counterparty" to "Total 15")
        for ((text, raw, expected) in listOf(
            Triple("Paid USD 21.00 to Total 15", party, JsonNull),
            Triple("Paid USD 21.00 to Total 15. Total: USD 18.00", party, array(listOf("18.00"))),
            Triple("Paid USD 41.00 in total", obj("amount" to "41.00"), JsonNull),
        )) {
            val fields = JsonObject(emptyFields("debit") + raw)
            val result = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true })).extractPrivate(text)
            assertEquals(text, expected, result.copied.obj("fields")["other"])
        }
    }

    @Test fun eachTypedRoleNeedsItsOwnAffirmativeEventOrPrintedEvidence() = runTest {
        for ((text, extra, expected) in listOf(
            Triple("Paid USD 12.00. No failed transactions.", obj(), obj("direction" to "debit")),
            Triple("Paid USD 12.00. Please report any failed transactions.", obj(), obj("direction" to "debit")),
            Triple("Paid USD 12.00 at Failed Payment Tools", obj(), obj("direction" to "debit")),
            Triple("Transfer was declined. Amount USD 12.00.", obj(), obj("direction" to "none")),
            Triple("Credit USD 12.00 from XXXX1234567", obj("direction" to "credit", "phone" to "XXXX1234567"),
                obj("phone" to "XXXX1234567", "account" to null)),
            Triple("Payment USD 12.00 to Reva Vale from ****3421", obj("counterparty" to "Reva Vale", "reference" to "****3421"),
                obj("account" to "****3421", "reference" to null)),
            Triple("Payment USD 12.00 to Reva Vale from ****3421", obj("reference" to "****3421"), obj("account" to null, "reference" to "****3421")),
            Triple("Crédit de 12.00 USD de la part de Reva Vale sur ****3421", obj("counterparty" to "Reva Vale", "reference" to "****3421"),
                obj("account" to "****3421", "reference" to null)),
            Triple("Paiement de 12.00 USD envoyé à Reva Vale depuis ****3421", obj("counterparty" to "Reva Vale", "reference" to "****3421"),
                obj("account" to "****3421", "reference" to null)),
            Triple("Payment USD 12.00 to Reva Vale from XXXX1234567", obj("counterparty" to "Reva Vale", "phone" to "XXXX1234567"),
                obj("phone" to "XXXX1234567", "account" to null)),
            Triple("Transfer of USD 12.00 to Reva Vale failed: balance insufficient.", obj("counterparty" to "Reva Vale"), obj("direction" to "none")),
            Triple("Total: USD 12.00. Reference: 12.00", obj("reference" to "12.00"), obj("other" to null)),
            Triple("Paid USD 12.00. Reference INV.420 in total", obj("reference" to "INV.420"), obj("reference" to "INV.420", "other" to null)),
            Triple("Paid USD 12.00 to Cedar Total 15. Total: USD 18.00", obj(), obj("other" to listOf("18.00"))),
            Triple("Amount: USD 12.00. Reference: 12.00. Total: USD 12.00", obj("reference" to "12.00"), obj("other" to listOf("12.00"))),
        )) {
            val fields = JsonObject(emptyFields("debit") + obj("amount" to "12.00") + extra)
            val copied = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true })).extractPrivate(text).copied.obj("fields")
            for ((slot, value) in expected) assertEquals(text, value, copied[slot])
        }
    }

    @Test fun absentIdentifierProposalsAreRefusedByTheirOriginalCopyCheck() = runTest {
        for ((slot, raw, text) in listOf(
            Triple("account", "999999", "Paid USD 10.00. Account ****1234."),
            Triple("phone", "000000", "Paid USD 10.00. Phone +****4837."),
        )) {
            val fields = JsonObject(emptyFields("debit") + obj("amount" to "10.00", "currency" to "USD", slot to raw))
            val observed = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true })).extractPrivate(text)
            assertEquals(JsonNull, observed.copied.obj("fields")[slot])
            assertTrue(observed.droppedSlots.any { it.slot == slot && it.surface == raw && it.reason == "surface-not-in-text" })
            assertTrue(observed.droppedCopiedValues.any { it.str("slot") == slot && it.str("surface") == raw })
        }
    }

    @Test fun maskedPhoneNeedsAnOccurrenceOutsideAStructuredReference() = runTest {
        val fields = JsonObject(emptyFields("debit") + obj("amount" to "12.00", "phone" to "****7216", "reference" to "INV/****7216"))
        val teacher = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
        val text = "Paid USD 12.00. Reference INV/****7216"
        val initial = teacher.extractPrivate(text)
        assertEquals(JsonNull, initial.copied.obj("fields")["phone"])
        assertTrue(initial.droppedSlots.any { it.slot == "phone" && it.reason == "surface-not-in-text" })
        val separate = teacher.extractPrivate("$text. Phone: ****7216").copied.obj("fields")
        assertEquals("****7216", separate.str("phone"))
        assertEquals("INV/****7216", separate.str("reference"))
    }

    @Test fun compactPersonalValuesCannotSupplyTheCurrencyForAnAmount() = runTest {
        for (slot in listOf("counterparty", "holderName", "branch", "account", "phone", "reference", "other")) {
            val fields = JsonObject(emptyFields("debit") + obj("amount" to "12.00", slot to if (slot == "other") listOf("USD123") else "USD123"))
            val teacher = TeachingService(NanoTeacher(sdk(fields, "NGN_DOT"), { true }))
            val error = runCatching { teacher.extractPrivate("Paid 12.00 to USD123") }.exceptionOrNull()
            assertTrue(slot, error is TeacherError)
            assertEquals(slot, "currency-profile-conflict", (error as TeacherError).validationCheck)
        }
    }

    @Test fun embeddedOptionalMoneyDoesNotAffectTheProfileOrBecomeACopiedField() = runTest {
        for ((surface, context) in listOf("832." to "account **-6832.", "6832" to "account **-6832.",
            "-6832." to "account **-6832.", "23,45" to "reference INV123,45Z")) {
            val fields = JsonObject(emptyFields("debit") + obj("amount" to "40.00", "fee" to surface))
            val result = TeachingService(NanoTeacher(sdk(fields, "EUR_DOT"), { true })).extractPrivate("Paid EUR 40.00; $context")
            assertEquals("EUR_DOT", result.moneyProfile)
            assertEquals(surface, JsonNull, result.copied.obj("fields")["fee"])
            assertEquals(surface, "surface-not-in-text", result.droppedSlots.single().reason)
        }
    }

    @Test fun printedCurrencyAndSeparatorsDetermineTheProfileAndVerbatimMarker() = runTest {
        for ((text, proposed, expected) in listOf(
            Triple("credited USD 63.20", "NGN_DOT", "USD_DOT" to "USD"),
            Triple("credited £63.20", "XOF_COMMA", "GBP_DOT" to "£"),
            Triple("credited GHS 63.20", "NONE", "GHS_DOT" to "GHS"),
        )) {
            val fields = JsonObject(emptyFields("credit") + obj("amount" to "63.20", "currency" to proposed))
            val result = TeachingService(NanoTeacher(sdk(fields, proposed), { true })).extractPrivate(text)
            assertEquals(text, expected.first, result.moneyProfile)
            assertEquals(text, expected.second, result.copied.obj("fields").str("currency"))
        }
    }

    @Test fun copiedConflictingCurrencyInvalidatesTheRequiredAmount() = runTest {
        for ((currency, profile) in listOf("USh" to "USD_DOT", "MK" to "USD_DOT", "R" to "USD_DOT", "৳" to "USD_DOT",
            "ETB" to "USD_DOT", "Br" to "USD_DOT")) {
            val fields = JsonObject(emptyFields("credit") + obj("amount" to "84.00", "currency" to currency))
            val error = runCatching { TeachingService(NanoTeacher(sdk(fields, profile), { true }))
                .extractPrivate("Orvessa Bank: credit $currency 84.00.") }.exceptionOrNull()
            assertTrue("$currency/$profile", error is TeacherError)
            assertEquals("amount", (error as TeacherError).slot)
            assertEquals("currency-profile-conflict", error.validationCheck)
        }
    }

    @Test fun printedCurrencyReplacesInventedCurrencyWhileKeepingTheAmount() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "84.00", "currency" to "NGN"))
        val result = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
            .extractPrivate("Orvessa Bank: credit USD 84.00.")
        assertEquals("8400", result.fields.str("amount"))
        assertEquals("USD", result.fields.str("currency"))
        assertEquals("USD", (result.copied["fields"] as JsonObject).str("currency"))
        assertTrue(result.droppedSlots.isEmpty())
    }

    @Test fun copiedFeeThatFailsTypingIsDropped() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "84.00", "currency" to "USD",
            "fee" to "original fee retained", "account" to "93740"))
        val result = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
            .extractPrivate("Orvessa Bank: credit USD 84.00; original fee retained.")
        assertEquals("8400", result.fields.str("amount"))
        assertEquals(JsonNull, result.fields["fee"])
        assertEquals(JsonNull, result.fields["account"])
        assertEquals(listOf(DroppedSlot("account", "93740", "surface-not-in-text"),
            DroppedSlot("fee", "original fee retained", "typing:digit")), result.droppedSlots)
    }

    @Test fun invalidOtherEntryDropsTheWholeOptionalSlot() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "84.00", "currency" to "USD",
            "other" to listOf("retained note", "invented note")))
        val result = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
            .extractPrivate("Orvessa Bank: credit USD 84.00; retained note.")
        assertEquals("8400", result.fields.str("amount"))
        assertEquals(JsonNull, result.fields["other"])
        assertEquals(JsonNull, (result.copied["fields"] as JsonObject)["other"])
        assertEquals(listOf(DroppedSlot("other", "invented note", "surface-not-in-text")), result.droppedSlots)
    }

    @Test fun whitespaceAroundAbsentMarkersIsRejectedRatherThanCanonicalized() = runTest {
        for (surface in listOf(" null", "none ", " N/A ", " - ")) {
            val result = TeachingService(NanoTeacher(sdk(JsonObject(emptyFields("none") + obj("branch" to surface))), { true }))
                .extractPrivate("Orvessa Bank: branch $surface.")
            assertEquals(JsonNull, result.fields["branch"])
            assertEquals(surface, result.droppedSlots.single().surface)
        }
    }

    @Test fun mergedFieldStillRefusesAsUnsupportedComposite() = runTest {
        val sdk = sdk().apply {
            val original = generateAction
            generateAction = { task, prompt, id ->
                if (task == AiTask.EXTRACTION) AiResponse(obj("fields" to JsonObject(emptyFields("credit") +
                    obj("time" to "08:13 / MX-813")), "unsupportedComposite" to true, "moneyProfile" to "NONE"),
                    InferenceOrigin.ON_DEVICE, "synthetic-model")
                else original(task, prompt, id)
            }
        }
        val error = runCatching { TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Orvessa Bank: 08:13 / MX-813.") }.exceptionOrNull()
        assertEquals(TeacherError.Stage.VALIDATION, (error as TeacherError).stage)
    }

    @Test fun exactBulletMaskAndGroupedMoneyAreAccepted() = runTest {
        val sdk = sdk(JsonObject(emptyFields("credit") + obj("amount" to "84.00", "currency" to "USD", "balance" to "8,264.00",
            "account" to "••7163", "branch" to "Vilmora")), "USD_DOT")
        val result = TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Orvessa Bank: credit USD 84.00. Balance 8,264.00; account ••7163; Vilmora.")
        assertEquals("826400", result.fields.str("balance"))
        assertEquals("••7163", result.fields.str("account"))
    }

    @Test fun missingMoneyGroupingOrMisspelledBranchIsNotACopy() = runTest {
        for (fields in listOf(obj("balance" to "8264.00"), obj("branch" to "Vilmoora"))) {
            val sdk = sdk(JsonObject(emptyFields("none") + fields), "USD_DOT")
            val result = TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Orvessa Bank: balance USD 8,264.00; branch Vilmora.")
            assertEquals(fields.toString(), JsonNull, result.fields[fields.keys.single()])
        }
    }

    @Test fun nullCurrencyCannotRelabelAnExplicitMoneyMarker() = runTest {
        for ((text, profile, amount) in listOf(
            Triple("credit 84.00", "USD_DOT", "84.00"),
            Triple("credit USD 84.00; balance NGN 500.00", "USD_DOT", "84.00"),
        )) {
            val fields = JsonObject(emptyFields("credit") + obj("amount" to amount))
            val error = runCatching { TeachingService(NanoTeacher(sdk(fields, profile), { true })).extractPrivate(text) }.exceptionOrNull()
            assertTrue(text, error is TeacherError)
            assertEquals(text, "currency-profile-conflict", (error as TeacherError).validationCheck)
        }
    }

    @Test fun everyKeptMoneySlotRequiresUnambiguousCurrencyEvidence() = runTest {
        for (slot in listOf("balance", "fee", "availableBalance")) {
            for (text in listOf("Balance 8,264.00", "Balance NGN 8,264.00; USD")) {
                val fields = JsonObject(emptyFields("none") + obj(slot to "8,264.00"))
                val error = runCatching { TeachingService(NanoTeacher(sdk(fields, "NGN_DOT"), { true })).extractPrivate(text) }.exceptionOrNull()
                assertTrue("$slot: $text", error is TeacherError)
                assertEquals(slot, (error as TeacherError).slot)
                assertEquals("currency-profile-conflict", error.validationCheck)
            }
        }
    }

    @Test fun printedCurrencyOverridesTheModelForOptionalMoneyWithOrWithoutAnAttachedCode() = runTest {
        for (slot in listOf("balance", "fee", "availableBalance")) {
            for (surface in listOf("USD 8,264.00", "8,264.00")) {
                val fields = JsonObject(emptyFields("none") + obj(slot to surface))
                val result = TeachingService(NanoTeacher(sdk(fields, "NGN_DOT"), { true }))
                    .extractPrivate("Balance USD 8,264.00")
                assertEquals("USD_DOT", result.moneyProfile)
                assertEquals("826400", result.fields.str(slot))
                assertEquals("USD", result.copied.obj("fields").str("currency"))
            }
        }
    }

    @Test fun movementDirectionsRequireANonNullAmount() = runTest {
        for (direction in listOf("debit", "credit")) {
            for (absent in listOf(JsonNull, JsonPrimitive("null"), JsonPrimitive(""), JsonPrimitive("N/A"), JsonPrimitive("none"), JsonPrimitive("-"))) {
                val fields = JsonObject(emptyFields(direction) + ("amount" to absent))
                val error = runCatching { TeachingService(NanoTeacher(sdk(fields), { true }))
                    .extractPrivate("Orelune Bank: $direction notice.") }.exceptionOrNull()
                assertTrue("$direction/$absent", error is TeacherError)
                assertEquals("amount", (error as TeacherError).slot)
                assertEquals("amount-required", error.validationCheck)
            }
        }
        for (direction in listOf("none", "credit")) {
            val fields = emptyFields(direction)
            val error = runCatching { TeachingService(NanoTeacher(sdk(fields), { true }))
                .extractPrivate("Orelune Bank: refund confirmed.") }.exceptionOrNull()
            assertTrue(direction, error is TeacherError)
            assertEquals("amount-required", (error as TeacherError).validationCheck)
        }
        val failed = TeachingService(NanoTeacher(sdk(), { true })).extractPrivate("Orelune Bank: payment failed.")
        assertEquals(JsonNull, failed.fields["amount"])
    }

    @Test fun numericCopyCannotStartOrEndInsideALargerNumber() = runTest {
        for ((text, amount) in listOf(
            "credit USD 1,250.00" to "250.00", "credit USD 1250.00" to "250.00",
            "credit USD 250.001" to "250.00", "credit USD 250.00" to "250",
            "credit USD ١٬٢٥٠٫٠٠" to "٢٥٠٫٠٠",
        )) {
            val fields = JsonObject(emptyFields("credit") + obj("amount" to amount))
            val error = runCatching { TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true })).extractPrivate(text) }.exceptionOrNull()
            assertTrue(text, error is TeacherError)
            assertEquals(text, "surface-not-in-text", (error as TeacherError).validationCheck)
        }
    }

    @Test fun dateAfterMoneyIsNotDotProfileGrouping() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "250.00"))
        val result = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
            .extractPrivate("credit USD 250.00 21-11-2026")
        assertEquals("25000", result.fields.str("amount"))
    }

    @Test fun spaceBeforeMoneyIsNotDotProfileGrouping() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "250.00"))
        val result = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
            .extractPrivate("credit USD 1 250.00")
        assertEquals("25000", result.fields.str("amount"))
    }

    @Test fun accountBeforeGluedCurrencyDoesNotExtendTheMoneyNumber() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "12,500.00", "account" to "XX4821"))
        val result = TeachingService(NanoTeacher(sdk(fields, "NGN_DOT"), { true }))
            .extractPrivate("Acct XX4821 NGN12,500.00")
        assertEquals("1250000", result.fields.str("amount"))
        assertEquals("XX4821", result.fields.str("account"))
    }

    @Test fun signAndColonBeforeCopiedMoneyAreAllowed() = runTest {
        for (prefix in listOf("Amt:-", "Amt:+", "Amt:", "Amt-", "Amt+")) {
            val fields = JsonObject(emptyFields("credit") + obj("amount" to "5,000.00"))
            val result = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
                .extractPrivate("${prefix}5,000.00 USD")
            assertEquals(prefix, "500000", result.fields.str("amount"))
        }
    }

    @Test fun spaceGroupedProfilesStillRejectPartialMoneyCopies() = runTest {
        for ((profile, currency) in listOf("EUR_COMMA" to "EUR", "MZN_COMMA" to "MZN", "XOF_COMMA" to "XOF")) {
            val amount = if (profile == "XOF_COMMA") "250" else "250,00"
            for (text in listOf("credit $currency 1 $amount", "credit $currency $amount 123")) {
                val fields = JsonObject(emptyFields("credit") + obj("amount" to amount))
                val error = runCatching { TeachingService(NanoTeacher(sdk(fields, profile), { true })).extractPrivate(text) }.exceptionOrNull()
                assertTrue(text, error is TeacherError)
                assertEquals(text, "surface-not-in-text", (error as TeacherError).validationCheck)
            }
        }
    }

    @Test fun branchPromptAllowsCueBeforeOrAfterThePlace() = runTest {
        val sdk = sdk()
        TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Orvessa Bank: balance available.")
        assertTrue(sdk.prompts.last().contains("a place name attached to a branch cue, before or after it"))
        assertTrue(sdk.prompts.last().contains("Ikeja branch"))
        assertTrue(sdk.prompts.last().contains("नवलपुर शाखा"))
        assertFalse(sdk.prompts.last().contains("शाखा नवलपुर"))
    }

    @Test fun referenceNaIsNotANairaMarker() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "500.00", "currency" to "Ksh"))
        val result = TeachingService(NanoTeacher(sdk(fields, "KES_DOT"), { true }))
            .extractPrivate("Ksh500.00 received. Ref: N/A")
        assertEquals("KES", result.fields.str("currency"))
    }

    @Test fun swiftMessageTypesAreNotMeticalAmounts() = runTest {
        for (messageType in listOf("MT103", "MT202", "MT940")) {
            for (method in listOf("via", "VIA", "SWIFT", "swift")) {
                val fields = JsonObject(emptyFields("credit") + obj("amount" to "5,000.00", "currency" to "USD"))
                val result = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
                    .extractPrivate("credit USD 5,000.00 $method $messageType")
                assertEquals(messageType, "USD", result.fields.str("currency"))
            }
        }
    }

    @Test fun meticalAmountsRemainValidWithGluedAndSpacedShortMarker() = runTest {
        for (text in listOf("credit MT350", "credit MT 350", "credit MT350,00", "credit 350 MT")) {
            val amount = if (text.contains(",00")) "350,00" else "350"
            val fields = JsonObject(emptyFields("credit") + obj("amount" to amount, "currency" to "MT"))
            val result = TeachingService(NanoTeacher(sdk(fields, "MZN_COMMA"), { true })).extractPrivate(text)
            assertEquals(text, "MZN", result.fields.str("currency"))
            assertEquals(text, "35000", result.fields.str("amount"))
        }
    }

    @Test fun greetingInitialIsNotAKwachaMarker() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "500.00", "currency" to "Ksh"))
        val result = TeachingService(NanoTeacher(sdk(fields, "KES_DOT"), { true }))
            .extractPrivate("Dear J. K. Mwangi, Ksh 500.00")
        assertEquals("KES", result.fields.str("currency"))
    }

    @Test fun dottedRupiahPrefixesAreAccepted() = runTest {
        for ((text, amount, minor) in listOf(
            Triple("Rp. 50.000,00", "50.000,00", "5000000"),
            Triple("Rp.50.000,00", "50.000,00", "5000000"),
            Triple("Rp. 350,00", "350,00", "35000"),
            Triple("Rp.350", "350", "35000"),
        )) {
            for (currency in listOf(JsonNull, JsonPrimitive("Rp"))) {
                val fields = JsonObject(emptyFields("credit") + obj("amount" to amount) + ("currency" to currency))
                val result = TeachingService(NanoTeacher(sdk(fields, "IDR_COMMA"), { true })).extractPrivate(text)
                assertEquals(text, minor, result.fields.str("amount"))
                assertEquals(text, "IDR", result.fields.str("currency"))
                assertEquals(text, amount, (result.copied["fields"] as JsonObject).str("amount"))
                assertEquals(text, "Rp", (result.copied["fields"] as JsonObject).str("currency"))
                assertTrue(text, result.droppedSlots.isEmpty())
            }
        }
    }

    @Test fun dottedRupiahStillConflictsWithUsd() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "84.00", "currency" to "USD"))
        val error = runCatching { TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
            .extractPrivate("credit USD 84.00; balance Rp.350") }.exceptionOrNull()
        assertTrue(error is TeacherError)
        assertEquals("currency-profile-conflict", (error as TeacherError).validationCheck)
    }

    @Test fun cancelledIndonesianAlertDoesNotRequireAnAmount() = runTest {
        val fields = emptyFields("none")
        val result = TeachingService(NanoTeacher(sdk(fields), { true }))
            .extractPrivate("Bank Orelune: pembayaran dibatalkan.")
        assertEquals(fields, result.fields)
        assertTrue(result.droppedSlots.isEmpty())
        val refundError = runCatching { TeachingService(NanoTeacher(sdk(fields), { true }))
            .extractPrivate("Bank Orelune: pengembalian dana") }.exceptionOrNull()
        assertTrue(refundError is TeacherError)
        assertEquals("amount-required", (refundError as TeacherError).validationCheck)
    }

    @Test fun singleLetterAfterAnAccountNumberStillCountsAsCurrency() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "500.00", "currency" to "Ksh"))
        val error = runCatching { TeachingService(NanoTeacher(sdk(fields, "KES_DOT"), { true }))
            .extractPrivate("Ksh 500.00 Acct 4821 K. Mwangi") }.exceptionOrNull()
        assertTrue(error is TeacherError)
        assertEquals("currency-profile-conflict", (error as TeacherError).validationCheck)
    }

    @Test fun shortCurrencyWordsNeedAdjacentDigits() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "84.00", "currency" to "USD"))
        for (word in listOf("N", "K", "R", "MT", "Rp", "Rs", "Br")) {
            for (text in listOf("Dear $word. credit USD 84.00", "credit USD 84.00; $word: 350")) {
                val result = TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true })).extractPrivate(text)
                assertEquals(text, "USD", result.fields.str("currency"))
            }
        }
        for (marker in listOf("N", "K", "MT", "Rp", "Rs")) {
            for (money in listOf("${marker}350.00", "$marker 350.00", "350.00$marker", "350.00 $marker", "${marker}350")) {
                val error = runCatching { TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
                    .extractPrivate("credit USD 84.00; balance $money") }.exceptionOrNull()
                assertTrue(money, error is TeacherError)
                assertEquals(money, "currency-profile-conflict", (error as TeacherError).validationCheck)
            }
        }
    }

    @Test fun ushPluralCannotRelabelUgandanMoneyAsASupportedCurrency() = runTest {
        val fields = JsonObject(emptyFields("credit") + obj("amount" to "84.00", "currency" to "USD"))
        val error = runCatching { TeachingService(NanoTeacher(sdk(fields, "USD_DOT"), { true }))
            .extractPrivate("credit USD 84.00; balance Ushs 350") }.exceptionOrNull()
        assertTrue(error is TeacherError)
        assertEquals("currency-profile-conflict", (error as TeacherError).validationCheck)
    }

    @Test fun copiedNamesAndIdentifiersNeedWholeWordBoundaries() = runTest {
        for ((slot, surface, text) in listOf(
            Triple("counterparty", "Nela", "Orelune Bank: Nelaine"),
            Triple("holderName", "Daru", "Orelune Bank: Adaru"),
            Triple("branch", "Luma", "Orelune Bank: Lumara"),
            Triple("reference", "Q731", "Orelune Bank: AQ7319"),
            Triple("account", "731", "Orelune Bank: XX9731"),
        )) {
            val fields = JsonObject(emptyFields("none") + obj(slot to surface))
            val result = TeachingService(NanoTeacher(sdk(fields), { true })).extractPrivate(text)
            assertEquals(slot, JsonNull, result.fields[slot])
            assertEquals(slot, "surface-not-in-text", result.droppedSlots.single().reason)
        }
    }

    @Test fun accountRequiresDigitsAndOnlyNumberMaskCharacters() = runTest {
        for (account in listOf("Orelune", "Dear Nela", "A731", "XX73", "**", "731 904", "731/904", "731_904")) {
            val fields = JsonObject(emptyFields("none") + obj("account" to account))
            val result = TeachingService(NanoTeacher(sdk(fields), { true })).extractPrivate("Orelune Bank: account $account.")
            assertEquals(account, JsonNull, result.fields["account"])
            assertEquals(account, "account-shape", result.droppedSlots.single().reason)
        }
        for (account in listOf("731", "XX731", "xx731", "**731", "••731", "73-1904", "Xx*•-731", "••٧٣١")) {
            val fields = JsonObject(emptyFields("none") + obj("account" to account))
            val result = TeachingService(NanoTeacher(sdk(fields), { true })).extractPrivate("Orelune Bank: account $account.")
            assertEquals(account, account, result.fields.str("account"))
            assertTrue(account, result.droppedSlots.isEmpty())
        }
    }

    @Test fun allProfileAliasesRemainUsableWithGluedAndSpacedMoney() = runTest {
        for ((profile, definition) in marra.MONEY_PROFILES.filterValues { it.currency != null }) {
            val number = when (profile) { "XOF_COMMA" -> "735"; "EUR_COMMA", "MZN_COMMA", "IDR_COMMA" -> "735,00"; "SAR_ARABIC" -> "٧٣٥٫٠٠"; else -> "735.00" }
            for (marker in listOf(definition.currency!!) + definition.symbols) {
                for (text in listOf("credited $marker$number", "credited $number$marker", "credited $marker $number")) {
                    val fields = JsonObject(emptyFields("credit") + obj("amount" to number, "currency" to marker))
                    val result = TeachingService(NanoTeacher(sdk(fields, profile), { true })).extractPrivate(text)
                    assertEquals(text, definition.currency, result.fields.str("currency"))
                    assertEquals(text, number, (result.copied["fields"] as JsonObject).str("amount"))
                }
            }
        }
    }
}
