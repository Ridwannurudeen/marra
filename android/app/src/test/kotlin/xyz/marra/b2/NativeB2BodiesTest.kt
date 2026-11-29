package xyz.marra.b2

import kotlinx.serialization.json.*
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.async
import kotlinx.coroutines.test.runTest
import marra.obj
import org.junit.Assert.*
import org.junit.AssumptionViolatedException
import org.junit.Test

class NativeB2BodiesTest {
    private fun resource(name: String) = checkNotNull(javaClass.classLoader!!.getResourceAsStream(name)).bufferedReader().use { it.readText() }
    private val schema = Json.parseToJsonElement(resource("unknown-schema.json")).jsonObject
    private val model = "projects/synthetic-project/models/gemini-3.5-flash-lite"
    private val marker = "{WORD} {CAPS} {NUM} {NUM}"
    private val decision = obj("kind" to "debit", "moneyProfile" to "NONE", "slots" to List(4) { "none" }, "phraseIds" to listOf("private-message"))
    private val body = obj("model" to model, "contents" to listOf(obj("role" to "user", "parts" to listOf(obj("text" to marker, "thought" to false)))),
        "generationConfig" to obj("temperature" to 0.0, "topK" to 1, "maxOutputTokens" to 2048,
            "responseMimeType" to "application/json", "responseJsonSchema" to schema), "tools" to emptyList<String>())
    private val answer = obj("modelVersion" to "gemini-3.5-flash-lite", "candidates" to listOf(obj("finishReason" to "STOP",
        "content" to obj("role" to "model", "parts" to listOf(obj("text" to decision.toString()))))))

    @Test fun allFrozenShapesAndFourCanariesCrossTheNativeShaper() {
        val marks = Json.parseToJsonElement(resource("unknown-markers.json")).jsonObject
        val fixture = Json.parseToJsonElement(resource("p1-cases.json")).jsonObject.getValue("cases").jsonArray
        val cases = fixture.map { it.jsonObject }.filter { it.getValue("dataset").jsonPrimitive.content == "t1" }
        assertEquals(25, cases.size)
        for (row in cases) {
            val id = row.getValue("formatId").jsonPrimitive.content + "-" + (row.getValue("index").jsonPrimitive.int + 1)
            val expected = marks.getValue(id).jsonPrimitive.content
            assertEquals(expected, B2Bodies.plantedShape(row.getValue("text").jsonPrimitive.content, expected))
        }
        assertThrows(IllegalArgumentException::class.java) { B2Bodies.plantedShape("Your code is 123456", marker) }
        assertThrows(IllegalArgumentException::class.java) { B2Bodies.plantedShape("plain data 142 342", "{NUM}") }
    }

    @Test fun exactSerializedEntityRejectsExtraContentDuplicatesAndUnexpectedShape() {
        B2Bodies.request(body.toString().toByteArray(), model, marker, schema)
        for (bad in listOf(body.toString().replace(marker, "PrivateValue"), body.toString().replace("2048", "4096"),
            body.toString().replace("\"model\":", "\"model\":\"extra\",\"model\":"),
            body.toString().replace("\"tools\":[]", "\"tools\":[{}]"),
            body.toString().replace("\"role\":\"user\"", "\"role\":\"user\",\"extra\":\"value\""),
            body.toString().replace("\"required\":", "\"description\":\"extra\",\"required\":"))) {
            assertThrows(IllegalArgumentException::class.java) { B2Bodies.request(bad.toByteArray(), model, marker, schema) }
        }
    }

    @Test fun replyAndSdkDecisionMustBeBoundedClosedAndAgree() {
        val captured = B2Bodies.response(answer.toString().toByteArray(), marker, schema)
        assertEquals(decision, captured.getValue("decision"))
        assertEquals(JsonPrimitive("gemini-3.5-flash-lite"), captured.getValue("modelVersion"))
        for (bad in listOf(answer.toString().replace("STOP", "SAFETY"), answer.toString().replace("gemini-3.5-flash-lite", "private string"),
            answer.toString().replace("debit", "unbounded"), answer.toString().replace("private-message", "unknown phrase"),
            answer.toString().replace("none", "arbitrary"), "{}")) {
            assertThrows(IllegalArgumentException::class.java) { B2Bodies.response(bad.toByteArray(), marker, schema) }
        }
    }

    @Test fun freshAttestationIsRequiredAndAnyPauseInvalidatesThePendingCall() = runTest {
        val refresh = mutableListOf<Boolean>()
        freshB2AppCheck { refresh += it; true }
        assertEquals(listOf(true), refresh)
        assertTrue(runCatching { freshB2AppCheck { false } }.isFailure)
        val foreground = B2Foreground()
        assertFalse(foreground.continuous())
        foreground.resumed(); foreground.arm()
        assertEquals(7, foreground.during { 7 })
        val started = CompletableDeferred<Unit>()
        val blocked = CompletableDeferred<Unit>()
        val pending = async { runCatching { foreground.during { started.complete(Unit); blocked.await() } }.exceptionOrNull() }
        started.await(); foreground.paused(); foreground.resumed()
        assertTrue(pending.await() is B2ForegroundLost)
        assertFalse(foreground.continuous())
    }

    @Test fun defaultDiscoveryAndWrongAcknowledgementsCannotEnterTheCapture() {
        var entered = 0
        for (acknowledgement in listOf(null, "", "true", "run_25_synthetic_release_cases")) {
            assertThrows(AssumptionViolatedException::class.java) { acknowledgedB2Capture(acknowledgement) { entered++ } }
        }
        assertEquals(0, entered)
        acknowledgedB2Capture("RUN_25_SYNTHETIC_RELEASE_CASES") { entered++ }
        assertEquals(1, entered)
    }
}
