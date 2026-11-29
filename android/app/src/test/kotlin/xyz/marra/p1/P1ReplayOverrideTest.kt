package xyz.marra.p1

import java.io.File
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

/**
 * Override-mode tests for the P1 replay harness: a small synthetic fixture and a matching
 * receipt subset (both built from the real 121-case development set and its 25 Nov receipt,
 * placed under src/test/resources so they never ship with the androidTest assets) are replayed
 * through the unchanged frozen scorer with no fixed 121-case assumption.
 */
class P1ReplayOverrideTest {

    private fun resourceFile(name: String): File {
        val url = javaClass.classLoader!!.getResource(name)
            ?: error("missing test resource $name (is src/test/resources on the unit-test classpath?)")
        return File(url.toURI())
    }

    @Test
    fun replayOverrideScoresSyntheticFixture() = runTest {
        val fixturePath = resourceFile("p1-alt-6-cases.json").absolutePath
        val receiptPath = resourceFile("p1-alt-6-receipt.json").absolutePath
        val reportPath = File.createTempFile("p1-alt-replay-report-", ".json").absolutePath

        // Run in strict-prompt mode too: with no recorded prompt hashes this must not spuriously
        // fail, which exercises the strict-prompt path through the override branch.
        val outcome = P1ReplayTest.runReplay(
            receiptPath = receiptPath,
            reportPath = reportPath,
            strictPrompt = true,
            overrideCasesPath = fixturePath,
            classLoader = javaClass.classLoader!!,
        )

        // The report names the override fixture (not the bundled p1-cases.json).
        assertEquals("p1-alt-6-cases.json", outcome.report.getValue("fixture").jsonPrimitive.content)

        // All 6 cases were processed, no fixed-121 assertion alive.
        val reportCases = outcome.report.getValue("cases").jsonArray
        assertEquals(6, reportCases.size)

        // The frozen scorer reproduces the recorded scores for these six lift-stable cases:
        // 3 English full-credit (8/8 each) and 3 French (7/7, 6/7, 7/7).
        assertEquals(24 to 24, outcome.replayed["en"]!!)
        assertEquals(20 to 21, outcome.replayed["fr"]!!)

        // Per-language replayed totals are self-consistent with the per-case detail maps.
        val languages = outcome.report.getValue("languages").jsonObject
        assertEquals("24/24", languages.getValue("en").jsonObject.getValue("replayed").jsonPrimitive.content)
        assertEquals("20/21", languages.getValue("fr").jsonObject.getValue("replayed").jsonPrimitive.content)

        // The historical receipt-equality result still computes (informational only in override
        // mode), and it holds for these stable cases.
        assertTrue("six chosen cases should replay identically to their 25 Nov receipt", outcome.allMatched)

        // No prompt hashes in the 25 Nov receipt subset -> no drift, so strict mode is trivially green.
        assertFalse(outcome.anyPromptDrift)
    }

    @Test
    fun replayOverrideRejectsCountMismatch() = runTest {
        val fixturePath = resourceFile("p1-alt-6-cases.json").absolutePath
        // A receipt subset missing one case must fail the fixture/receipt count-match check.
        val fullReceipt = File(resourceFile("p1-alt-6-receipt.json").toURI()).readText()
        val parsed = Json.parseToJsonElement(fullReceipt).jsonObject
        val fiveCases = parsed.getValue("cases").jsonArray.dropLast(1)
        val rebuilt = buildJsonObject {
            put("cases", JsonArray(fiveCases))
            put("languages", parsed.getValue("languages"))
        }
        val shortFile = File.createTempFile("p1-alt-receipt-short-", ".json")
        shortFile.writeText(rebuilt.toString())

        try {
            P1ReplayTest.runReplay(
                receiptPath = shortFile.absolutePath,
                reportPath = File.createTempFile("p1-alt-replay-short-", ".json").absolutePath,
                strictPrompt = false,
                overrideCasesPath = fixturePath,
                classLoader = javaClass.classLoader!!,
            )
            fail("expected the fixture/receipt count-match assertion to fail")
        } catch (expected: AssertionError) {
            // expected
        }
    }
}
