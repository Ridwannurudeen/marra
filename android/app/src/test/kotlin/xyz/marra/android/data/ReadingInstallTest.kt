package xyz.marra.android.data

import kotlinx.coroutines.test.runTest
import marra.*
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import xyz.marra.android.ReadingLaneFixture as F
import xyz.marra.device.*

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], application = android.app.Application::class)
class ReadingInstallTest {
    @Test fun confirmedReadingAndTwoListenerSupportersInstallAndPairForOfflineReading() = runTest {
        val requests = mutableListOf<String>()
        val refresh = LibraryDownload(read = { path, _ ->
            requests += path
            when (path) {
                "settings/contracts" -> F.contracts
                "models/${F.modelKey}" -> F.model
                "templates/${F.hash}" -> F.parent(2)
                "retired/${F.hash}" -> null
                "readings/${F.hash}/confirmed/${F.digest}" -> F.record
                else -> error("Unexpected fixture read: $path")
            }
        }, page = { emptyList() }).load(listOf(F.hash), listOf("en"), emptySet())
        assertTrue(refresh.quarantined.isEmpty())
        assertTrue("readings/${F.hash}/confirmed/${F.digest}" in requests)
        assertEquals(1, refresh.snapshot.array("templates").size)
        assertEquals(1, refresh.snapshot.array("bindings").size)
        val reader = DeviceReader().apply { installVerified(refresh.snapshot) }
        val result = reader.read(DeviceAlert(F.text, "", F.source, 1800000000000L, classifyIntake(F.text)))
        assertEquals("matched", result.status)
        assertEquals("debit", result.kind)
        assertEquals("Kopa Bank", result.sender)
        assertEquals(0, result.modelCalls)
    }

    @Test fun missingConfirmedReadingOrFewerThanTwoSupportersQuarantinesTheTemplate() = runTest {
        for ((supporters, hasReading) in listOf(0 to true, 1 to true, 2 to false)) {
            val refresh = LibraryDownload(read = { path, _ -> when (path) {
                "settings/contracts" -> F.contracts
                "models/${F.modelKey}" -> F.model
                "templates/${F.hash}" -> F.parent(supporters)
                "retired/${F.hash}" -> null
                "readings/${F.hash}/confirmed/${F.digest}" -> if (hasReading) F.record else null
                else -> error("Unexpected fixture read: $path")
            } }, page = { emptyList() }).load(listOf(F.hash), listOf("en"), emptySet())
            assertEquals("supporters=$supporters reading=$hasReading", setOf(F.hash), refresh.quarantined)
            assertTrue(refresh.snapshot.array("templates").isEmpty())
            val reader = DeviceReader().apply { installVerified(refresh.snapshot) }
            assertFalse(reader.hasBoundSenderFor("sms-id:KOPA"))
        }
    }
}
