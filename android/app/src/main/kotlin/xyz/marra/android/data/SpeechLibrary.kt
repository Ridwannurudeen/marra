package xyz.marra.android.data

import com.google.firebase.firestore.Source
import java.util.Base64
import kotlinx.coroutines.tasks.await
import kotlinx.serialization.json.*
import marra.*
import xyz.marra.device.LocalSpeech
import xyz.marra.device.ReviewedClip
import xyz.marra.protocol.SetupQr
import xyz.marra.protocol.requireHash
import xyz.marra.protocol.requireTimestamp

val PHRASEBOOK_IDS: Set<String> = setOf("money-left", "money-in", "failed", "reversal", "fee-charged", "loan-private", "token-private",
    "party-private", "tariff-note", "balance-private", "available-private", "secret-code", "unknown-sender", "balance-mismatch",
    "other-party", "usual-sender", "private-message")

fun registryBytes(value: JsonElement?, maximum: Int): ByteArray {
    require(exactKeys(value, listOf("\$bytes")))
    val encoded = (value as JsonObject).str("\$bytes")
    require(encoded.length <= 4 * ((maximum + 2) / 3))
    return Base64.getDecoder().decode(encoded).also { require(it.isNotEmpty() && it.size <= maximum) }
}

fun validatePhrasebook(language: String, book: JsonObject): List<String> {
    require(language in SetupQr.languages)
    require(exactKeys(book, listOf("version", "lang", "phraseIds", "numberGrammar", "numberGrammarSha256", "clipIds", "verifiedAt")))
    require(book.str("version") == "PHRASEBOOK-A" && book.str("lang") == language)
    val phrases = book.strings("phraseIds")
    require(phrases.size == PHRASEBOOK_IDS.size && phrases.toSet() == PHRASEBOOK_IDS)
    requireHash(book.str("numberGrammarSha256"))
    require(sha256(registryBytes(book["numberGrammar"], 65536)) == book.str("numberGrammarSha256"))
    requireTimestamp(book["verifiedAt"])
    val clipIds = book.strings("clipIds")
    require(clipIds.size <= 512 && clipIds.toSet().size == clipIds.size && clipIds.all { Regex("[a-z-]{1,64}").matches(it) })
    return clipIds
}

fun validateRegistryClip(language: String, clipId: String, manifest: JsonObject): ReviewedClip {
    require(exactKeys(manifest, listOf("version", "lang", "phrasebookVersion", "clipId", "sampleRateHz", "channels", "bitsPerSample", "pcm", "sha256")))
    require(language in SetupQr.languages && Regex("[a-z-]{1,64}").matches(clipId))
    require(manifest.str("lang") == language && manifest.str("clipId") == clipId)
    return ReviewedClip(language, clipId, registryBytes(manifest["pcm"], 524288), manifest.str("sha256"),
        manifest.str("version"), manifest.str("phrasebookVersion"), manifest.int("sampleRateHz"), manifest.int("channels"), manifest.int("bitsPerSample")).also { it.validate() }
}

class SpeechLibrary(
    private val environment: FirebaseEnvironment,
    private val localSpeech: LocalSpeech,
    private val onOutbound: (OutboundReview) -> Unit = {},
) {
    suspend fun sync(language: String, approve: ApproveOutbound): Set<String> {
        require(language in SetupQr.languages)
        val uid = requireNotNull(environment.auth.currentUser) { "Reader authentication required" }.uid
        val book = read(uid, "phrasebooks/PHRASEBOOK-A/languages/$language", approve)
        val clipIds = validatePhrasebook(language, book)
        val installed = linkedSetOf<String>()
        for (clipId in clipIds) {
            val clip = validateRegistryClip(language, clipId, read(uid, "audio/$language/clips/$clipId", approve))
            check(environment.auth.currentUser?.uid == uid) { "Account changed during audio sync" }
            localSpeech.cacheReviewedClip(clip)
            installed += clipId
        }
        return installed
    }

    private suspend fun read(uid: String, path: String, approve: ApproveOutbound): JsonObject {
        val serialized = obj("phase" to "read", "purpose" to "public-speech-library", "accountId" to uid,
            "requests" to listOf(obj("method" to "GET", "path" to path))).toString()
        val event = OutboundReview("read", "public-speech-library", uid, listOf(path), serialized, utf8(serialized).size)
        check(approve(event)) { "Outbound action declined" }
        check(environment.auth.currentUser?.uid == uid) { "Account changed during audio review" }
        onOutbound(event)
        val snapshot = environment.firestore.document(path).get(Source.SERVER).await()
        check(environment.auth.currentUser?.uid == uid) { "Account changed during audio sync" }
        return FirebaseCodec.decode(requireNotNull(snapshot.data) { "Public speech artifact is unavailable" }).jsonObject
    }
}
