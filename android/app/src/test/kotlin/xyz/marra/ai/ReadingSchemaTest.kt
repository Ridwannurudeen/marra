package xyz.marra.ai

import com.google.firebase.ai.InferenceSource
import com.google.firebase.ai.type.JsonSchema
import com.google.firebase.ai.type.PublicPreviewAPI
import kotlinx.coroutines.async
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.job
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonObject
import marra.EngineError
import marra.allowedDecisions
import marra.array
import marra.obj
import org.junit.Assert.*
import org.junit.Test

@OptIn(PublicPreviewAPI::class)
class ReadingSchemaTest {
    private val schemas: List<Pair<ReadingSchema, JsonSchema<*>>> = listOf(
        ReadingSchema.FEE to ReadingFeeDecision.firebaseAISchema(),
        ReadingSchema.DEBIT to ReadingDebitDecision.firebaseAISchema(),
        ReadingSchema.DEBIT_FEE to ReadingDebitFeeDecision.firebaseAISchema(),
        ReadingSchema.CREDIT to ReadingCreditDecision.firebaseAISchema(),
        ReadingSchema.CREDIT_FEE to ReadingCreditFeeDecision.firebaseAISchema(),
        ReadingSchema.NEUTRAL to ReadingNeutralDecision.firebaseAISchema(),
        ReadingSchema.NEUTRAL_AMOUNT to ReadingNeutralAmountDecision.firebaseAISchema(),
        ReadingSchema.NEUTRAL_AMOUNT_FEE to ReadingNeutralAmountFeeDecision.firebaseAISchema(),
    )

    @Test fun feeSlotSchemasLetTheModelChooseOnlyKind() {
        assertEquals(listOf("debit:unknown", "reversal:unknown", "fee:none"), ReadingSchema.DEBIT_FEE.choices)
        assertEquals(listOf("credit:unknown", "reversal:unknown"), ReadingSchema.CREDIT_FEE.choices)
        assertEquals(listOf("failed:none", "reversal:unknown", "loan_due:none", "token:none"),
            ReadingSchema.NEUTRAL_AMOUNT_FEE.choices)
        for ((selection, schema) in schemas) {
            assertEquals(selection.choices, schema.properties!!.getValue("decision").`enum`)
            assertFalse(selection.choices.any { it.endsWith(":additional") || it.endsWith(":included") })
        }
    }

    @Test fun everyDeclaredSchemaHasExactlyItsPairedChoicesAndGeneratedMlKitCompanion() {
        assertEquals(8, schemas.size)
        assertEquals(ReadingSchema.entries.toSet(), schemas.map { it.first }.toSet())
        assertEquals(8, schemas.map { it.second.clazz }.toSet().size)
        for ((selection, schema) in schemas) {
            assertEquals("OBJECT", schema.type)
            assertEquals(setOf("decision"), schema.properties!!.keys)
            assertEquals(listOf("decision"), schema.required)
            assertEquals(false, schema.nullable)
            val field = schema.properties!!.getValue("decision")
            assertEquals("STRING", field.type)
            assertEquals(false, field.nullable)
            assertEquals(selection.choices, field.`enum`)
            assertEquals(selection.choices.size, selection.choices.toSet().size)
            assertNotNull(Class.forName(schema.clazz.java.name + "_MlKitCompanion"))
        }
    }

    @Test fun allNinetySixTypingStatesSelectTheExactDeclaredSetOrRefuseEmptySet() {
        val slots = listOf("amount", "fee", "counterparty", "balance", "availableBalance")
        val seen = mutableSetOf<ReadingSchema>()
        for (direction in listOf("debit", "credit", "none")) for (mask in 0..31) {
            val present = slots.filterIndexed { bit, _ -> mask and (1 shl bit) != 0 }
            val allowed = allowedDecisions(obj("version" to "TYPING-A", "direction" to direction,
                "moneyProfile" to "NGN_DOT", "slots" to present.ifEmpty { listOf("redacted") }))
            if (allowed.isEmpty()) {
                val error = runCatching { ReadingSchema.forDecisions(allowed) }.exceptionOrNull() as EngineError
                assertEquals("reading:undeclared-allowed-set", error.validationCheck)
            } else {
                val selected = ReadingSchema.forDecisions(allowed)
                assertEquals(allowed, selected.decisions)
                seen += selected
            }
        }
        assertEquals(ReadingSchema.entries.toSet(), seen)
    }

    @Test fun unknownReorderedAndPartialSetsNeverChooseAFallback() {
        for (allowed in listOf(array(emptyList<String>()), array(listOf(obj("kind" to "debit", "feeMode" to "none"))),
            array(ReadingSchema.DEBIT.decisions.reversed()), array(listOf(obj("kind" to "fee", "feeMode" to "additional"))))) {
            val error = runCatching { ReadingSchema.forDecisions(allowed) }.exceptionOrNull() as EngineError
            assertEquals("reading:undeclared-allowed-set", error.validationCheck)
        }
    }

    @Test fun decodingExhaustsAllTwentyEightPairsPerSchemaAndRejectsMalformedTokens() {
        for ((selection, _) in schemas) {
            for (kind in listOf("debit", "credit", "failed", "reversal", "fee", "loan_due", "token"))
                for (feeMode in listOf("none", "additional", "included", "unknown")) {
                    val token = "$kind:$feeMode"
                    val raw = obj("decision" to token)
                    if (token in selection.choices) assertEquals(obj("kind" to kind, "feeMode" to feeMode), selection.decode(raw))
                    else assertEquals("reading:allowed-decision", (runCatching { selection.decode(raw) }.exceptionOrNull() as EngineError).validationCheck)
                }
            for (raw in listOf(obj(), obj("decision" to null), obj("decision" to 1),
                obj("decision" to selection.choices.first(), "extra" to true), obj("decision" to " fee:none"),
                obj("decision" to "fee:none:extra"), obj("kind" to "fee", "feeMode" to "none"))) {
                assertTrue(runCatching { selection.decode(raw) }.exceptionOrNull() is EngineError)
            }
        }
    }

    private fun session(selection: ReadingSchema, raw: JsonObject,
        origin: InferenceSource = InferenceSource.ON_DEVICE, metadataFailure: Throwable? = null,
        onReadingDecision: (AiResponse) -> Unit = {}): NanoSession {
        val providerType = Class.forName("com.google.firebase.ai.generativemodel.GenerativeModelProvider")
        val expected = schemas.single { it.first == selection }.second
        val provider = java.lang.reflect.Proxy.newProxyInstance(providerType.classLoader, arrayOf(providerType)) { _, method, arguments ->
            check(method.name == "generateObject")
            val schema = arguments!![0] as JsonSchema<*>
            assertEquals(expected.clazz, schema.clazz)
            assertEquals(selection.choices, schema.properties!!.getValue("decision").`enum`)
            val content = com.google.firebase.ai.type.Content(parts = listOf(com.google.firebase.ai.type.TextPart(raw.toString())))
            val candidate = com.google.firebase.ai.type.Candidate::class.java.declaredConstructors
                .single { it.parameterCount == 7 }.newInstance(content, emptyList<Any>(), null, null, null, null, null)
            val response = com.google.firebase.ai.type.GenerateContentResponse::class.java.declaredConstructors
                .single { it.parameterCount == 5 }.newInstance(listOf(candidate), origin, null, null, "fictional-nano-a")
            com.google.firebase.ai.type.GenerateObjectResponse::class.java.declaredConstructors
                .single { it.parameterCount == 3 }.newInstance(response, schema, null)
        }
        val extension = if (metadataFailure == null) null else {
            val onDeviceType = Class.forName("com.google.firebase.ai.ondevice.interop.GenerativeModel")
            val onDevice = java.lang.reflect.Proxy.newProxyInstance(onDeviceType.classLoader, arrayOf(onDeviceType)) { _, method, _ ->
                check(method.name == "getBaseModelName")
                throw metadataFailure
            }
            com.google.firebase.ai.OnDeviceExtension::class.java.declaredConstructors.single().newInstance(onDevice)
        }
        val model = com.google.firebase.ai.GenerativeModel::class.java.declaredConstructors
            .single { it.parameterCount == 4 }.newInstance(provider, com.google.firebase.ai.type.RequestOptions(), emptyList<Any>(), extension)
        return Class.forName("xyz.marra.ai.FirebaseNanoSession").declaredConstructors.single()
            .apply { isAccessible = true }.newInstance(model, AiMode.ONLY_ON_DEVICE, onReadingDecision) as NanoSession
    }

    @Test fun sdkSelectsEveryStaticSchemaAndPreservesAllTwentyOneRawChoices() = runTest {
        for ((selection, _) in schemas) for (token in selection.choices) {
            val raw = obj("decision" to token)
            val session = session(selection, raw)
            try {
                val response = session.generate(AiTask.READING, "Fictional public skeleton", selection)
                assertEquals(raw, response.rawDecision)
                assertEquals(selection.decode(raw), response.value)
                assertEquals(InferenceOrigin.ON_DEVICE, response.origin)
            } finally { session.discard() }
        }
    }

    @Test fun sdkRefusesUnknownTokensAndRetainsRawDecisionForFailureReceipt() = runTest {
        for ((selection, _) in schemas) {
            val raw = obj("decision" to "credit:additional:extra")
            val session = session(selection, raw)
            try {
                val error = runCatching { session.generate(AiTask.READING, "Fictional public skeleton", selection) }
                    .exceptionOrNull() as TeacherError
                assertEquals(TeacherError.Reason.RESPONSE, error.reason)
                assertEquals(raw, error.readingResponse!!.value)
                assertEquals(InferenceOrigin.ON_DEVICE, error.readingResponse!!.origin)
            } finally { session.discard() }
        }
    }

    @Test fun rawDecisionIsObservedBeforeMetadataFailureOrCancellationWithoutAcceptingTheCall() = runTest {
        val raw = obj("decision" to "fee:none")
        for (failure in listOf(IllegalStateException("Fictional model metadata failure"),
            kotlinx.coroutines.CancellationException("Fictional model metadata cancellation"))) {
            val observed = mutableListOf<AiResponse>()
            val session = session(ReadingSchema.FEE, raw, metadataFailure = failure, onReadingDecision = observed::add)
            try {
                assertSame(failure, runCatching { session.generate(AiTask.READING, "Fictional public skeleton", ReadingSchema.FEE) }
                    .exceptionOrNull())
                assertEquals(raw, observed.single().rawDecision)
                assertEquals(InferenceOrigin.ON_DEVICE, observed.single().origin)
                assertNull(observed.single().modelVersion)
            } finally { session.discard() }
        }
    }

    @Test fun rawObservationSurvivesCancellationAfterGenerationBeforeTeacherAcceptsResponse() = runTest {
        val raw = obj("decision" to "fee:none")
        val observed = mutableListOf<AiResponse>()
        val sdk = RecordingNanoSdk()
        val pending = async {
            val job = currentCoroutineContext().job
            val session = session(ReadingSchema.FEE, raw, onReadingDecision = {
                observed += it
                job.cancel()
            })
            sdk.generateAction = { task, prompt, _ -> session.generate(task, prompt, sdk.readingSchemas.last()) }
            try {
                NanoTeacher(sdk, { true }).completeFresh(AiTask.READING, "Fictional public skeleton", ReadingSchema.FEE)
            } finally { session.discard() }
        }
        assertTrue(runCatching { pending.await() }.exceptionOrNull() is kotlinx.coroutines.CancellationException)
        assertEquals(raw, observed.single().rawDecision)
        assertEquals(InferenceOrigin.ON_DEVICE, observed.single().origin)
        assertEquals(1, sdk.generated)
        assertEquals(1, sdk.discarded)
    }

    @Test fun sdkRetainsRejectedSourceDecisionAndRefusesMissingSchema() = runTest {
        val raw = obj("decision" to "fee:none")
        val unknown = InferenceSource::class.java.getDeclaredConstructor(String::class.java)
            .apply { isAccessible = true }.newInstance("Fictional source")
        for (origin in listOf(InferenceSource.IN_CLOUD, unknown)) {
            val session = session(ReadingSchema.FEE, raw, origin)
            try {
                val error = runCatching { session.generate(AiTask.READING, "Fictional public skeleton", ReadingSchema.FEE) }
                    .exceptionOrNull() as TeacherError
                assertEquals(TeacherError.Reason.SOURCE, error.reason)
                assertEquals(raw, error.readingResponse!!.value)
                assertEquals(if (origin == InferenceSource.IN_CLOUD) InferenceOrigin.IN_CLOUD else InferenceOrigin.UNKNOWN,
                    error.readingResponse!!.origin)
            } finally { session.discard() }
        }
        val session = session(ReadingSchema.FEE, raw)
        try {
            val error = runCatching { session.generate(AiTask.READING, "Fictional public skeleton") }
                .exceptionOrNull() as TeacherError
            assertEquals(TeacherError.Reason.RESPONSE, error.reason)
        } finally { session.discard() }
    }
}
