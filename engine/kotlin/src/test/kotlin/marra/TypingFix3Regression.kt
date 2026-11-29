package marra

import java.nio.file.Files
import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.TestFactory

private val typingFix3 = Json.parseToJsonElement(Files.readString(vectorDirectory.resolve("TYPING-FIX3.json"))).jsonObject

class TypingFix3Regression {
    @TestFactory
    fun deviceStyleDefectsPreservePreparationChecks(): List<DynamicTest> =
        typingFix3.array("defects").map { element ->
            val fixture = element.jsonObject
            DynamicTest.dynamicTest(fixture.str("name")) {
                val input = fixture.obj("input")
                val samples = input.array("samples").map(JsonElement::jsonObject)
                val structure = buildStructure(samples.map { it.str("text") })
                val extractions = array(structure.strings("samples").map { text ->
                    obj("fields" to samples.single { normalize(it.str("text")) == text }.obj("extraction")["fields"],
                        "moneyProfile" to input.obj("typing")["moneyProfile"])
                })
                val result = deriveTyping(structure, extractions)
                assertEquals(fixture["expectedSlots"], result["slots"])
                assertEquals(fixture["repairSamples"], j(typingRepairSamples(structure, extractions)))
                if (fixture.containsKey("refusal")) {
                    val error = assertThrows(EngineError::class.java) { prepareTeaching(input) }
                    assertEquals(fixture.str("refusal"), error.validationCheck)
                } else {
                    assertTrue(result.array("unresolved").isEmpty())
                    val prepared = prepareTeaching(patch(input, "typing" to patch(input.obj("typing"), "slots" to result["slots"])))
                    for (sample in samples) for ((slot, value) in sample.obj("extraction").obj("fields")) {
                        if (slot in listOf("direction", "currency") || value == JsonNull) continue
                        val surfaces = if (value is JsonArray) value.map { it.jsonPrimitive.content } else listOf(value.jsonPrimitive.content)
                        for (surface in surfaces) assertFalse(prepared.strings("anchors").any { it.contains(normalize(surface)) })
                    }
                }
            }
        }

    @TestFactory
    fun fallbackRolesAndPublicAnchors(): List<DynamicTest> =
        typingFix3.array("fallbackCases").map { element ->
            val fixture = element.jsonObject
            DynamicTest.dynamicTest(fixture.str("name")) {
                val context = typingFallbackContext(fixture.obj("structure"), fixture.array("slots"),
                    fixture.int("blankIndex"), fixture.str("moneyProfile"))
                assertEquals(fixture["expected"], context)
                for (token in context.strings("before") + context.strings("after")) assertTrue(fold(token) in PUBLIC_WORDS)
            }
        }
}
