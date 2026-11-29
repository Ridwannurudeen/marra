package xyz.marra.protocol

import marra.RS
import marra.sha256
import marra.senderDigest
import marra.isHash
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.security.SecureRandom

fun googleMember(subject: String): String {
    require(subject.isNotEmpty())
    return sha256("MARRA-MEMBER-A${RS}$subject")
}

fun senderPair(key: String, readingDigest: String): String {
    requireHash(readingDigest)
    return senderDigest(key) + ":" + readingDigest
}

class UsageMigrationRequired : IllegalStateException("Contribution data requires administrative salt migration.")

fun createTagSalt(): String = ByteArray(32).also { SecureRandom().nextBytes(it) }
    .joinToString("") { "%02X".format(it.toInt() and 255) }

fun storedTagSalt(usage: JsonObject): String {
    val salt = usage["tagSalt"]
    if (!isHash(salt)) throw UsageMigrationRequired()
    return salt!!.jsonPrimitive.content
}

fun saltedAccountTag(hash: String, member: String, tagSalt: String): String {
    requireHash(hash); requireHash(member); requireHash(tagSalt)
    return sha256("MARRA-READING-B${RS}$hash${RS}$member${RS}$tagSalt")
}

fun saltedBehaviourTag(senderHash: String, candidateHash: String, member: String, tagSalt: String): String {
    requireHash(senderHash); requireHash(candidateHash); requireHash(member); requireHash(tagSalt)
    return sha256("MARRA-BEHAVIOUR-B${RS}$senderHash${RS}$candidateHash${RS}$member${RS}$tagSalt")
}
