package xyz.marra.protocol

import java.security.SecureRandom
import java.util.Base64
import kotlinx.serialization.json.*
import marra.*

val PRACTICE_BANKS = listOf("Marra Practice Bank", "Kite Practice Bank", "Cedar Practice Bank")
private val closedSpellings: Set<String> by lazy {
    val source = requireNotNull(Operation::class.java.getResourceAsStream("/closed-spellings.json"))
    source.use { Json.parseToJsonElement(it.readBytes().toString(Charsets.UTF_8)).jsonArray.map { word -> word.jsonPrimitive.content }.toSet() }
}
private val punctuation = setOf("|", ":", ";", ",", ".", "(", ")", "[", "]", "{", "}")
fun validateClosedAnchors(anchors: List<String>, names: List<String>) {
    admit(anchors)
    if (names.isNotEmpty()) validateVerifiedNames(names)
    val phrases = names.map { it.split(' ') }
    for (anchor in anchors) {
        val tokens = anchor.trim().split(' ').filter { it.isNotEmpty() }
        var index = 0
        while (index < tokens.size) {
            val name = phrases.firstOrNull { words -> words.indices.all { tokens.getOrNull(index + it) == words[it] } }
            if (name != null) index += name.size
            else {
                require(tokens[index] in closedSpellings || tokens[index] in punctuation) { "Literal is outside the closed public vocabulary" }
                index++
            }
        }
    }
}
fun composePractice(session: String, anchors: List<String>, state: ProtocolState, owner: JsonObject? = null): List<Operation> {
    requireSession(session)
    require(PRACTICE_BANKS.any { anchors.firstOrNull()?.startsWith("$it ") == true })
    validateClosedAnchors(anchors, PRACTICE_BANKS)
    val hash = skeletonHash(anchors)
    val target = "practice/$session/templates/$hash"
    require(owner == null || owner == obj("ownerMember" to state.uid))
    return (if (owner == null) listOf(Operation("practice/$session", obj("ownerMember" to state.uid))) else emptyList()) +
        listOf(Operation(target, obj("canonical" to serialize(anchors), "anchors" to anchors, "practice" to true, "createdAt" to state.now)), usageOperation(state, "practice", target))
}
fun createPracticeSession(): String = Base64.getUrlEncoder().withoutPadding().encodeToString(ByteArray(16).also { SecureRandom().nextBytes(it) })
fun composeEnrol(key: String, state: ProtocolState): List<Operation> {
    validateSender(key)
    val hash = senderDigest(key)
    val target = "senderGroups/$hash/teachers/${state.uid}"
    return listOf(Operation(target, obj("senderKey" to key, "senderHash" to hash, "createdAt" to state.now, "withdrawn" to false)), usageOperation(state, "enrol", target))
}
fun composeWithdrawSender(key: String, enrolment: JsonObject, state: ProtocolState): List<Operation> {
    validateSender(key)
    val hash = senderDigest(key)
    require(enrolment["withdrawn"] == JsonPrimitive(false) && enrolment.str("senderHash") == hash && enrolment.str("senderKey") == key)
    return listOf(Operation("senderGroups/$hash/teachers/${state.uid}", JsonObject(enrolment + ("withdrawn" to JsonPrimitive(true)))))
}
fun composeCandidate(key: String, anchors: List<String>, plan: JsonObject, verifiedNames: List<String>, state: ProtocolState): List<Operation> {
    validateSender(key)
    validateTyping(plan, anchors.size - 1)
    validateClosedAnchors(anchors, verifiedNames)
    val senderHash = senderDigest(key)
    val candidateHash = skeletonHash(anchors)
    val target = "senderGroups/$senderHash/candidates/$candidateHash/typings/${typingDigest(plan)}"
    return listOf(Operation(target, obj("senderHash" to senderHash, "canonical" to serialize(anchors), "anchors" to anchors, "typing" to wireTyping(plan),
        "candidateHash" to candidateHash, "creatorTag" to saltedBehaviourTag(senderHash, candidateHash, state.uid, requireNotNull(state.tagSalt)), "status" to "restricted", "createdAt" to state.now)), usageOperation(state, "candidate", target))
}
fun composeBehaviour(senderHash: String, candidateHash: String, candidate: JsonObject, plan: JsonObject, checkedSamples: Int, state: ProtocolState): List<Operation> {
    requireHash(senderHash); requireHash(candidateHash)
    require(checkedSamples in 4..16)
    val tag = saltedBehaviourTag(senderHash, candidateHash, state.uid, requireNotNull(state.tagSalt))
    val digest = typingDigest(plan)
    require(candidate.str("creatorTag") != tag && candidate.obj("typing").str("digest") == digest)
    require(candidate.str("senderHash") == senderHash && candidate.str("candidateHash") == candidateHash)
    val target = "senderGroups/$senderHash/candidates/$candidateHash/typings/$digest/confirmations/${state.uid}"
    return listOf(Operation(target, obj("candidateHash" to candidateHash, "senderHash" to senderHash, "typingDigest" to digest,
        "accountTag" to tag, "passed" to true, "checkedSamples" to checkedSamples, "createdAt" to state.now)), usageOperation(state, "behaviour", target))
}
