package xyz.marra.ai

import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import marra.emptyFields
import marra.obj
import marra.strings
import org.junit.Assert.*
import org.junit.Test

class ExtractionContractTest {
    @Test fun generatedSchemaDefinesDescriptionsIdentifiersAndResidualValues() {
        val properties = CopiedAlertFields.firebaseAISchema().properties!!
        assertTrue(properties.getValue("account").description!!.contains("complete printed account number or mask"))
        assertTrue(properties.getValue("account").description!!.contains("every leading and trailing X x * • -"))
        assertTrue(properties.getValue("account").description!!.contains("Never copy only a suffix or reconstruct missing characters"))
        assertTrue(properties.getValue("counterparty").description!!.contains("other party or complete transaction description"))
        assertTrue(properties.getValue("counterparty").description!!.contains("Preserve internal channel prefixes, slashes, hyphens and narrative words"))
        assertTrue(properties.getValue("reference").description!!.contains("explicitly printed transaction identifier"))
        assertTrue(properties.getValue("reference").description!!.contains("JSON null when absent"))
        assertTrue(properties.getValue("other").description!!.contains("separately printed total"))
        assertTrue(properties.getValue("other").description!!.contains("never calculate"))
        assertTrue(properties.getValue("other").description!!.contains("Never copy a labelled amount, fee, posted balance or available balance into other"))
        assertTrue(properties.getValue("other").description!!.contains("without its label or a separated currency code/symbol"))
        assertTrue(properties.getValue("other").description!!.contains("preserve an attached currency marker"))
        assertTrue(properties.getValue("balance").description!!.contains("posted, ledger or account balance"))
        assertTrue(properties.getValue("balance").description!!.contains("after this event"))
        assertTrue(properties.getValue("balance").description!!.contains("Never substitute a previous or opening balance"))
        assertTrue(properties.getValue("availableBalance").description!!.contains("only when explicitly identified as available or spendable"))
        assertTrue(properties.getValue("availableBalance").description!!.contains("JSON null when absent"))
        assertTrue(properties.getValue("availableBalance").description!!.contains("Separately labelled posted and available balances may have equal values"))
    }

    @Test fun fullAlertExtractionKeepsDescriptionAndNamedParticipantBoundariesIndependent() = runTest {
        for ((label, description) in listOf("Description" to "CARD/VELUN-TOOLS", "Description" to "TRANSFER FROM MORAVI QUEL", "To" to "MORAVI QUEL")) {
            val text = "Dear ZERUVI. Account XX8319 | debit NGN 16.00 | $label: $description | Balance: NGN 88.00 | Reference: LV-731/4"
            val fields = JsonObject(emptyFields("debit") + obj("amount" to "16.00", "currency" to "NGN",
                "holderName" to "ZERUVI", "account" to "XX8319", "counterparty" to description,
                "balance" to "88.00", "reference" to "LV-731/4"))
            val sdk = RecordingNanoSdk().apply {
                generateAction = { task, _, _ -> AiResponse(if (task == AiTask.CATEGORY) obj("category" to "bank_alert")
                    else obj("fields" to fields, "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT"),
                    InferenceOrigin.ON_DEVICE, "synthetic-model") }
            }
            val result = TeachingService(NanoTeacher(sdk, { true })).extractPrivate(text)
            assertEquals(fields, result.copied.obj("fields"))
            val prompt = sdk.prompts.last()
            assertTrue(prompt.contains("complete printed account number or mask"))
            assertTrue(prompt.contains("\"Compte : xX-•*6814\" => account \"xX-•*6814\"."))
            assertTrue(prompt.contains("other party or complete transaction description"))
            assertTrue(prompt.contains("Preserve internal channel prefixes, slashes, hyphens and narrative words"))
            assertTrue(prompt.contains("Exclude field labels and stop before the next independent field"))
            assertTrue(prompt.contains("explicitly printed transaction identifier"))
            assertTrue(prompt.contains("A generic current balance field belongs here, not in availableBalance"))
            assertTrue(prompt.contains("never copy a single generic or posted balance into both balance fields"))
            assertTrue(prompt.contains("\"Beneficiary: Tuvessa Trade Ledger Balance: NGN 6,140.00\" => counterparty \"Tuvessa Trade\", balance \"6,140.00\", availableBalance null, other null."))
            assertTrue(prompt.contains("\"Solde comptable : 74 800 XOF ; Solde disponible : 72 300 XOF\" => balance \"74 800\", availableBalance \"72 300\", other null."))
            assertTrue(prompt.endsWith("Alert: " + JsonPrimitive(text)))
            assertFalse(prompt.contains("Teaching blanks:"))
        }
    }

    @Test fun privateExtractionPreservesCompleteMixedAccountMasks() = runTest {
        for (account in listOf("xX-•*6814", "x•-7319*X")) {
            val fields = JsonObject(emptyFields("credit") + obj("amount" to "17.00", "currency" to "NGN", "account" to account))
            val sdk = RecordingNanoSdk().apply {
                generateAction = { task, _, _ -> AiResponse(if (task == AiTask.CATEGORY) obj("category" to "bank_alert")
                    else obj("fields" to fields, "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT"),
                    InferenceOrigin.ON_DEVICE, "synthetic-model") }
            }
            val result = TeachingService(NanoTeacher(sdk, { true })).extractPrivate("Public bank credit NGN 17.00 | Compte : $account")
            assertEquals(fields, result.copied.obj("fields"))
            assertEquals(JsonPrimitive(account), result.fields["account"])
            assertTrue(result.droppedSlots.isEmpty())
        }
    }

    @Test fun descriptionsPrepareAsOneSemanticValueWithoutPublishingThem() = runTest {
        val parties = listOf("VELUN-TOOLS", "MORAVI-GLASS", "QERULI-PAPER", "NALUVI-TEA")
        val samples = parties.mapIndexed { index, name ->
            "Public bank posted debit ${(index + 1) * 10} to CARD/$name balance ${(index + 1) * 100} end NGN"
        }
        val sdk = RecordingNanoSdk().apply {
            generateAction = { task, prompt, _ ->
                val value = if (task == AiTask.CATEGORY) obj("category" to "bank_alert") else {
                    assertEquals(AiTask.EXTRACTION, task)
                    val text = (Json.parseToJsonElement(prompt.substringAfter("Alert: ")) as JsonPrimitive).content
                    val words = text.split(' ')
                    obj("fields" to JsonObject(emptyFields("debit") + obj("amount" to words[4],
                        "counterparty" to words[6], "balance" to words[8])),
                        "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT")
                }
                AiResponse(value, InferenceOrigin.ON_DEVICE, "synthetic-model")
            }
        }
        val result = TeachingService(NanoTeacher(sdk, { true })).preparePublic(TeachingInput(samples,
            obj("kind" to "app", "package" to "com.public.bank"), listOf("Public bank"), false))
        assertEquals(listOf("amount", "counterparty", "balance"), result.prepared.obj("typing").strings("slots"))
        assertEquals(5, sdk.generated)
        for (name in parties) assertFalse(result.prepared.toString().contains(name))
    }

    @Test fun explicitTotalRemainsCopiedOtherAndAbsentReferenceStaysNull() = runTest {
        for ((fee, total) in listOf("2.00" to "19.00", "0.00" to "16.00", "2.00" to "NGN18.00")) {
            val fields = JsonObject(emptyFields("debit") + obj("amount" to "16.00", "currency" to "NGN", "fee" to fee, "other" to listOf(total)))
            val printedTotal = if (total.startsWith("NGN")) total else "NGN $total"
            val text = "Public bank debit NGN 16.00 | fee NGN $fee | total $printedTotal"
            val sdk = RecordingNanoSdk().apply {
                generateAction = { task, _, _ -> AiResponse(if (task == AiTask.CATEGORY) obj("category" to "bank_alert")
                    else obj("fields" to fields, "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT"),
                    InferenceOrigin.ON_DEVICE, "synthetic-model") }
            }
            val result = TeachingService(NanoTeacher(sdk, { true })).extractPrivate(text)
            assertEquals(listOf(total), result.copied.obj("fields").strings("other"))
            assertEquals(JsonNull, result.copied.obj("fields")["reference"])
            assertTrue(sdk.prompts.last().contains("separately printed total"))
            assertTrue(sdk.prompts.last().contains("never calculate"))
        }
    }

    @Test fun separatelyPrintedPostedAndAvailableBalancesMayDifferOrBeEqual() = runTest {
        for (offset in listOf(null, 0, 50)) {
            val samples = listOf("VeloriTools", "QeraviGlass", "NaluviPaper", "MoraviTea").mapIndexed { index, name ->
                "Public bank posted debit ${(index + 1) * 10} to $name balance ${(index + 1) * 100}" +
                    (if (offset == null) "" else " available ${(index + 1) * 100 - offset}") + " end NGN"
            }
            val sdk = RecordingNanoSdk().apply {
                generateAction = { task, prompt, _ ->
                    val value = when (task) {
                        AiTask.CATEGORY -> obj("category" to "bank_alert")
                        AiTask.TYPING -> obj("role" to if (prompt.contains("Public anchor tokens before: [\"balance\"]")) "balance" else "availableBalance")
                        AiTask.EXTRACTION -> {
                            val text = (Json.parseToJsonElement(prompt.substringAfter("Alert: ")) as JsonPrimitive).content
                            val words = text.split(' ')
                            obj("fields" to JsonObject(emptyFields("debit") + obj("amount" to words[4],
                                "counterparty" to words[6], "balance" to words[8],
                                "availableBalance" to if (offset == null) null else words[10])),
                                "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT")
                        }
                        AiTask.UNKNOWN, AiTask.READING -> error("unexpected request $task")
                    }
                    AiResponse(value, InferenceOrigin.ON_DEVICE, "synthetic-model")
                }
            }
            val result = TeachingService(NanoTeacher(sdk, { true })).preparePublic(TeachingInput(samples,
                obj("kind" to "app", "package" to "com.public.bank"), listOf("Public bank"), false))
            assertEquals(listOf("amount", "counterparty", "balance") + if (offset == null) emptyList() else listOf("availableBalance"),
                result.prepared.obj("typing").strings("slots"))
        }
    }

    @Test fun singlePostedBalanceReturnedAsAvailableStillFailsUnchangedConsistency() = runTest {
        val samples = listOf("VeloriTools", "QeraviGlass", "NaluviPaper", "MoraviTea").mapIndexed { index, name ->
            "Public bank posted debit ${(index + 1) * 10} to $name balance ${(index + 1) * 100} end NGN"
        }
        val sdk = RecordingNanoSdk().apply {
            generateAction = { task, prompt, _ ->
                val value = if (task == AiTask.CATEGORY) obj("category" to "bank_alert") else {
                    assertEquals(AiTask.EXTRACTION, task)
                    val text = (Json.parseToJsonElement(prompt.substringAfter("Alert: ")) as JsonPrimitive).content
                    val words = text.split(' ')
                    obj("fields" to JsonObject(emptyFields("debit") + obj("amount" to words[4],
                        "counterparty" to words[6], "balance" to words[8],
                        "availableBalance" to if (text == samples[2]) words[8] else null)),
                        "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT")
                }
                AiResponse(value, InferenceOrigin.ON_DEVICE, "synthetic-model")
            }
        }
        val error = runCatching { TeachingService(NanoTeacher(sdk, { true })).preparePublic(TeachingInput(samples,
            obj("kind" to "app", "package" to "com.public.bank"), listOf("Public bank"), false)) }.exceptionOrNull() as TeacherError
        assertEquals(TeacherError.Stage.ENGINE, error.stage)
        assertEquals("typing:extraction-mismatch", error.validationCheck)
    }
}
