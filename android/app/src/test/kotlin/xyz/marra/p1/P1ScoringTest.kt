package xyz.marra.p1

import java.io.File
import java.security.MessageDigest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.*
import org.junit.Assume
import org.junit.AssumptionViolatedException
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class P1ScoringTest {
    @get:Rule val temporary = TemporaryFolder()
    private val syntheticSources = Json.parseToJsonElement("""[
        {"path":"first.txt","sha256":"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"},
        {"path":"second.txt","sha256":"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"}
    ]""").jsonArray

    private fun asset(name: String): JsonObject = Json.parseToJsonElement(
        javaClass.classLoader!!.getResourceAsStream(name)!!.bufferedReader().use { it.readText() }).jsonObject

    private fun strings(value: JsonObject): Map<String, String?> = value.mapValues { (_, item) ->
        if (item == JsonNull) null else item.jsonPrimitive.content
    }

    @Test fun scorerMatchesFrozenJavascriptOracleForEveryCaseAndNumericEdges() {
        val vectors = asset("p1-score-vectors.json")["vectors"]!!.jsonArray
        assertEquals(1327, vectors.size)
        for (item in vectors) {
            val vector = item.jsonObject
            val label = vector.getValue("id").jsonPrimitive.content
            val expected = vector.getValue("expected").jsonObject
            val extraction = vector.getValue("extraction")
            val score = P1Scoring.scoreSlots(strings(vector.getValue("truth").jsonObject),
                if (extraction == JsonNull) null else strings(extraction.jsonObject))
            assertEquals(label, expected.getValue("correct").jsonPrimitive.content.toInt(), score.correct)
            assertEquals(label, expected.getValue("total").jsonPrimitive.content.toInt(), score.total)
            assertEquals(label, expected.getValue("accuracy").takeUnless { it == JsonNull }?.jsonPrimitive?.content?.toDouble(), score.accuracy)
            assertEquals(label, expected.getValue("extras").jsonArray.associate {
                it.jsonObject.getValue("slot").jsonPrimitive.content to it.jsonObject.getValue("value").jsonPrimitive.content
            }, score.extras)
            for ((slot, result) in expected.getValue("detail").jsonObject) {
                val detail = result.jsonObject
                assertEquals(label, detail.getValue("truth").jsonPrimitive.content, score.detail.getValue(slot).truth)
                assertEquals(label, detail.getValue("got").takeUnless { it == JsonNull }?.jsonPrimitive?.content, score.detail.getValue(slot).got)
                assertEquals(label, detail.getValue("ok").jsonPrimitive.content.toBoolean(), score.detail.getValue(slot).ok)
            }
        }
    }

    @Test fun fixtureKeepsAllCasesAndOriginalLabels() {
        val fixture = asset("p1-cases.json")
        val cases = fixture.getValue("cases").jsonArray.map { it.jsonObject }
        assertEquals(121, cases.size)
        assertEquals(121, cases.map { it.getValue("id") }.distinct().size)
        assertEquals(25, cases.count { it.getValue("dataset").jsonPrimitive.content == "t1" })
        assertEquals(96, cases.count { it.getValue("dataset").jsonPrimitive.content == "heldout" })
        val totals = cases.groupBy { it.getValue("language").jsonPrimitive.content }.mapValues { (_, items) ->
            items.sumOf { P1Scoring.scoreSlots(strings(it.getValue("truth").jsonObject), null).total }
        }
        assertEquals(422, totals.getValue("en"))
        assertEquals(206, totals.getValue("fr"))
    }

    @Test fun privateFixtureSourcesMatchPinnedHashesWhenPresent() {
        val fixture = asset("p1-cases.json")
        checkPrivateFixtureSources(fixture.getValue("sources").jsonArray, File("../../.."))
    }

    @Test fun privateFixtureSourcesSkipWhenNoneExist() {
        assertThrows(AssumptionViolatedException::class.java) {
            checkPrivateFixtureSources(syntheticSources, temporary.root)
        }
    }

    @Test fun privateFixtureSourcesFailWhenOnlySomeExist() {
        for (source in syntheticSources) {
            val root = temporary.newFolder()
            File(root, source.jsonObject.getValue("path").jsonPrimitive.content).writeText("abc")
            assertThrows(AssertionError::class.java) { checkPrivateFixtureSources(syntheticSources, root) }
        }
    }

    @Test fun privateFixtureSourcesPassWhenAllPinnedHashesMatch() {
        for (source in syntheticSources) {
            File(temporary.root, source.jsonObject.getValue("path").jsonPrimitive.content).writeText("abc")
        }
        checkPrivateFixtureSources(syntheticSources, temporary.root)
    }

    @Test fun privateFixtureSourcesFailWhenAnyPinnedHashDiffers() {
        for (changed in syntheticSources) {
            val root = temporary.newFolder()
            for (source in syntheticSources) {
                File(root, source.jsonObject.getValue("path").jsonPrimitive.content)
                    .writeText(if (source == changed) "changed" else "abc")
            }
            assertThrows(AssertionError::class.java) { checkPrivateFixtureSources(syntheticSources, root) }
        }
    }

    private fun checkPrivateFixtureSources(sources: JsonArray, root: File) {
        val present = sources.any {
            File(root, it.jsonObject.getValue("path").jsonPrimitive.content).exists()
        }
        Assume.assumeTrue(
            "all private P1 source fixtures are absent; source-hash check skipped",
            present,
        )
        for (source in sources) {
            val path = source.jsonObject.getValue("path").jsonPrimitive.content
            val file = File(root, path)
            assertTrue(file.absolutePath, file.isFile)
            val actual = MessageDigest.getInstance("SHA-256").digest(file.readBytes()).joinToString("") { "%02x".format(it) }
            assertEquals(path, source.jsonObject.getValue("sha256").jsonPrimitive.content, actual)
        }
    }

    @Test fun copiedSurfacesMapNamesWithoutConvertingMoneyToMinorUnitsOrPoolingOtherValues() {
        val copied = Json.parseToJsonElement("""{"fields":{"amount":"12,500.00","availableBalance":"30.00","holderName":"Ada","other":["1","2"],"phone":null}}""").jsonObject
        val slots = P1Scoring.copiedSlots(copied)
        assertEquals("12,500.00", slots["amount"])
        assertEquals("30.00", slots["available_balance"])
        assertEquals("Ada", slots["holder_name"])
        assertEquals("1,2", slots["other"])
        assertNull(slots["phone"])
        assertEquals(0, P1Scoring.scoreSlots(mapOf("other" to "1"), slots).correct)
    }
}
