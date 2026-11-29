package xyz.marra.android.data

import android.util.Base64
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.Source
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import xyz.marra.android.BuildConfig
import xyz.marra.android.MarraApplication
import xyz.marra.protocol.googleMember

@RunWith(AndroidJUnit4::class)
class FirebaseProtocolClientIntegrationTest {
    private fun environment(): FirebaseEnvironment {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        check(BuildConfig.DEBUG && BuildConfig.USE_EMULATORS && BuildConfig.FLAVOR == "emulator")
        check(context.packageName == "xyz.marra.android.emulator")
        check(BuildConfig.EMULATOR_HOST == "127.0.0.1")
        return (context.applicationContext as MarraApplication).graph.environment.also {
            check(it.app.name == "marra" && it.app.options.projectId == "demo-marra-android")
            check(it.firestore.firestoreSettings.host == "127.0.0.1:8080")
            check(!it.firestore.firestoreSettings.isSslEnabled)
        }
    }

    private suspend fun google(environment: FirebaseEnvironment, subject: String) {
        fun encoded(value: String) = Base64.encodeToString(value.toByteArray(Charsets.UTF_8), Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
        val token = encoded(obj("alg" to "none", "typ" to "JWT").toString()) + "." +
            encoded(obj("sub" to subject, "email" to "$subject@example.test", "email_verified" to true,
                "aud" to "demo-marra-android", "iss" to "https://accounts.google.com").toString()) + "."
        val user = requireNotNull(environment.auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).await().user)
        val refreshed = user.getIdToken(true).await()
        assertEquals("google.com", refreshed.signInProvider)
        assertEquals(true, refreshed.claims["email_verified"])
        assertEquals(subject, user.providerData.single { it.providerId == "google.com" }.uid)
    }

    private suspend fun server(environment: FirebaseEnvironment, path: String): DocumentSnapshot =
        environment.firestore.document(path).get(Source.SERVER).await().also { assertFalse(it.metadata.isFromCache) }

    @Test fun nativeTransactionsPreserveDisclosureNullDeletionRetirementAndRetrust() = runBlocking {
        withTimeout(120000) {
            val environment = environment()
            val sent = mutableListOf<OutboundReview>()
            val approved = mutableListOf<OutboundReview>()
            val client = FirebaseProtocolClient(environment) { event -> assertTrue(approved.contains(event)); sent += event }
            val approve: ApproveOutbound = { event -> approved += event; true }
            val anchors = listOf("Kite Bank posted debit ", " to ", " balance ", " end")
            val hash = skeletonHash(anchors)
            val parent = "templates/$hash"
            val a = googleMember("native-client-a")
            val b = googleMember("native-client-b")
            val c = googleMember("native-client-c")
            val marker = "retired/$hash"
            google(environment, "native-client-a")
            for (declinedPhase in listOf("read", "write")) {
                approved.clear(); sent.clear()
                val error = runCatching { client.startTemplate(hash, audit = true) { event ->
                    if (event.phase == declinedPhase) false else { approved += event; true }
                } }.exceptionOrNull()
                assertTrue(error is OutboundActionDeclined)
                assertTrue(sent.none { it.phase == "write" })
                assertFalse(server(environment, parent).exists())
                assertFalse(server(environment, "$parent/teachers/$a").exists())
                assertFalse(server(environment, "usage/$a").exists())
            }
            approved.clear(); sent.clear()
            client.startTemplate(hash, audit = true, approve = approve)
            val ownReads = listOf("$parent/teachers/$a", "usage/$a", "settings/security", "settings/contracts")
            assertEquals(listOf("read", "read", "write"), sent.map { it.phase })
            assertEquals(listOf(marker), sent[0].readPaths)
            assertEquals(ownReads, sent[1].readPaths)
            assertEquals(listOf(marker) + ownReads, sent[2].readPaths)
            assertFalse(parent in sent[2].readPaths)
            val committedParent = server(environment, parent).data
            assertEquals(mapOf("revealed" to false, "teacherCount" to 1L, "trusted" to false), committedParent)
            val teacherA = server(environment, "$parent/teachers/$a")
            val usageA = server(environment, "usage/$a")
            assertEquals(1L, usageA.getLong("used"))
            assertNotNull(teacherA.getTimestamp("createdAt"))
            assertEquals(teacherA.getTimestamp("createdAt"), usageA.getTimestamp("updatedAt"))
            assertTrue(Regex("[0-9A-F]{64}").matches(requireNotNull(usageA.getString("tagSalt"))))
            assertTrue(sent.none { it.serialized.contains("tagSalt") })

            google(environment, "native-client-b")
            approved.clear(); sent.clear()
            val denied = runCatching { client.startTemplate(hash, audit = true, approve = approve) }.exceptionOrNull()
            assertTrue(denied is FirebaseFirestoreException)
            assertEquals(FirebaseFirestoreException.Code.PERMISSION_DENIED, (denied as FirebaseFirestoreException).code)
            assertTrue(sent.none { it.phase == "write" })
            assertFalse(server(environment, "$parent/teachers/$b").exists())
            assertFalse(server(environment, "usage/$b").exists())
            assertTrue(committedParent == server(environment, parent).data)
            approved.clear(); sent.clear()
            client.commitTemplate(hash, "listener", anchors, true, approve = approve)
            val revealed = server(environment, parent)
            assertEquals(true, revealed.getBoolean("trusted"))
            assertEquals(2L, revealed.getLong("teacherCount"))
            assertEquals(anchors, revealed.get("anchors"))
            assertEquals(serialize(anchors), revealed.getString("canonical"))
            assertTrue(requireNotNull(revealed.data).containsKey("typing"))
            assertNull(revealed.get("typing"))
            assertEquals(1L, server(environment, "usage/$b").getLong("used"))

            google(environment, "native-client-a")
            assertEquals(1L, server(environment, "usage/$a").getLong("used"))
            assertTrue(usageA.data == server(environment, "usage/$a").data)
            val plan = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT",
                "slots" to listOf("amount", "counterparty", "balance"))
            val digest = typingDigest(plan)
            client.castTypeVote(hash, plan, approve)
            val voted = server(environment, parent)
            assertEquals(mapOf(digest to 1L), voted.get("typeSupport"))
            assertNull(voted.get("typing"))
            assertEquals(2L, server(environment, "usage/$a").getLong("used"))
            approved.clear(); sent.clear()
            val withdrawal = client.withdrawTemplate(hash, approve)
            val withdrawalReview = approved.single { it.phase == "write" }
            assertTrue(withdrawalReview == sent.single { it.phase == "write" })
            val disclosed = Json.parseToJsonElement(withdrawalReview.serialized).jsonObject.array("operations").map { it.jsonObject }
            assertTrue(disclosed.size == 4 && disclosed.map { it.str("path") }.toSet() ==
                setOf(parent, "$parent/teachers/$a", marker, "retirementRequests/$a"))
            val disclosedParent = disclosed.single { it.str("path") == parent }
            assertTrue(disclosedParent.array("fieldUpdates").any { update ->
                val field = update.jsonObject
                field.strings("path") == listOf("typeSupport", digest) && field["delete"] == JsonPrimitive(true) && "value" !in field
            })
            assertTrue(withdrawal.first().fieldUpdates!!.any { it.path == listOf("typeSupport", digest) && it.value == null })
            assertEquals(setOf(parent, "$parent/teachers/$a", marker, "retirementRequests/$a"), withdrawal.map { it.path }.toSet())
            val withdrawn = server(environment, "$parent/teachers/$a")
            val retired = server(environment, marker)
            assertEquals(true, withdrawn.getBoolean("withdrawn"))
            assertNotNull(retired.getTimestamp("retiredAt"))
            assertEquals(retired.getTimestamp("retiredAt"), withdrawn.getTimestamp("withdrawnAt"))
            assertEquals(2L, server(environment, "usage/$a").getLong("used"))
            google(environment, "native-client-b")
            val untrusted = server(environment, parent)
            assertEquals(false, untrusted.getBoolean("trusted"))
            assertEquals(1L, untrusted.getLong("teacherCount"))
            assertEquals(emptyMap<String, Long>(), untrusted.get("typeSupport"))

            google(environment, "native-client-c")
            approved.clear(); sent.clear()
            val restored = client.commitTemplate(hash, "listener", null, true, approve = approve)
            assertEquals(listOf(marker), sent.first().readPaths)
            assertEquals(listOf(parent), sent[1].readPaths)
            assertEquals(listOf(marker, "$parent/teachers/$c", "usage/$c", "settings/security", "settings/contracts"), sent.last().readPaths)
            assertTrue(restored.single { it.path == marker }.delete)
            assertFalse(server(environment, marker).exists())
            val trusted = server(environment, parent)
            assertEquals(true, trusted.getBoolean("trusted"))
            assertEquals(2L, trusted.getLong("teacherCount"))
            assertEquals(anchors, trusted.get("anchors"))
            assertEquals(serialize(anchors), trusted.getString("canonical"))
            assertEquals(false, server(environment, "$parent/teachers/$c").getBoolean("withdrawn"))
            assertEquals(1L, server(environment, "usage/$c").getLong("used"))
        }
    }

    @Test fun changedUsageDuringApprovalRefusesTheStaleOuterTransactionWithoutACharge() = runBlocking {
        withTimeout(120000) {
            val environment = environment()
            google(environment, "native-client-stale")
            val member = googleMember("native-client-stale")
            val outer = sha256("native-client-stale-outer")
            val control = sha256("native-client-stale-control")
            val client = FirebaseProtocolClient(environment)
            var innerCommitted = false
            val error = runCatching { client.startTemplate(outer, audit = true) { event ->
                if (event.phase == "write" && !innerCommitted) {
                    client.startTemplate(control, audit = true) { true }
                    innerCommitted = true
                }
                true
            } }.exceptionOrNull()
            assertTrue(innerCommitted)
            assertTrue(error is ContributionReviewRequired)
            assertFalse(server(environment, "templates/$outer").exists())
            assertFalse(server(environment, "templates/$outer/teachers/$member").exists())
            assertTrue(server(environment, "templates/$control").exists())
            assertTrue(server(environment, "templates/$control/teachers/$member").exists())
            assertEquals(1L, server(environment, "usage/$member").getLong("used"))
        }
    }
}
