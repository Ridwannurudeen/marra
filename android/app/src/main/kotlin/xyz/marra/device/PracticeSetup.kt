package xyz.marra.device

import kotlinx.serialization.json.JsonObject
import marra.array
import marra.obj
import marra.preparePractice
import marra.scan
import marra.speechEvents
import marra.str
import marra.strings
import xyz.marra.protocol.SetupQr

data class PracticeSetupResult(
    val result: ReaderResult,
    val originalText: String,
    val language: String,
    val sessionId: String,
) {
    val practice: Boolean get() = true
    val observedSource: Boolean get() = false
}

fun readPracticeSetup(selection: JsonObject): PracticeSetupResult {
    val setup = SetupQr.validate(selection)
    require(setup.str("namespace") == "practice")
    val anchors = setup.strings("anchors")
    val bank = anchors.first().removeSuffix(" debit ")
    val practice = preparePractice("debit")
    val values = listOf("84.00", "Example", "100.00")
    val originalText = buildString {
        for ((index, anchor) in anchors.withIndex()) {
            append(anchor)
            if (index < values.size) append(values[index])
        }
    }
    val fields = scan(anchors, originalText, practice.obj("typing")).obj("fields")
    val events = speechEvents(obj(
        "kind" to "debit", "fields" to fields, "verified" to true, "sender" to bank,
        "action" to "arrival", "offlineNameVoice" to false, "reading" to obj("steps" to practice.array("steps")),
    ))
    return PracticeSetupResult(
        ReaderResult("matched", "debit", setup.str("hash"), fields, events = events, sender = bank),
        originalText, setup.str("language"), setup.str("sessionId"),
    )
}
