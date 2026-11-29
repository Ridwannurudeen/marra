package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Test

class BoundaryRegression {
    @Test
    fun metadataCannotRoundNonzeroTemperatureIntoValidValues() {
        val reading = Json.parseToJsonElement(
            baseReading.toString().replace("\"temperature\":0", "\"temperature\":1e-400")
        )
        rejects("reading") { validateReading(reading, baseTyping) }
    }

    @Test
    fun explicitCorruptNegativeCorpusCannotAuthorizeShapeProof() {
        val proof =
            obj(
                "activated" to true,
                "released" to true,
                "anchors" to debitAnchors,
                "typing" to debitTyping,
            )
        for (corpus in
            listOf(
                JsonNull,
                JsonPrimitive(false),
                JsonPrimitive("not-a-corpus"),
                array(emptyList<String>()),
            )) {
            rejects("negative-corpus") {
                unknownShape(teachingSamples[0], patch(proof, "negativeCorpus" to corpus))
            }
        }
    }
}
