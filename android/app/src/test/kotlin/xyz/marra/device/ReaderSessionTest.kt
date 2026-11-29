package xyz.marra.device

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonArray
import marra.obj
import org.junit.Assert.*
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ReaderSessionTest {
    @Test fun resetWaitsForDeliveryAndBlocksNewArrivalsUntilItsChangesFinish() = runTest {
        val session = ReaderSession()
        val publishing = CompletableDeferred<Unit>()
        val releaseDelivery = CompletableDeferred<Unit>()
        val resetting = CompletableDeferred<Unit>()
        val releaseReset = CompletableDeferred<Unit>()
        val events = mutableListOf<String>()
        val delivery = async {
            session.deliver(alert) { publishing.complete(Unit); releaseDelivery.await(); events += "old arrival" }
        }
        publishing.await()
        val reset = async {
            session.reset { resetting.complete(Unit); releaseReset.await(); events += "reset saved" }
        }
        runCurrent()
        assertFalse(reset.isCompleted)
        releaseDelivery.complete(Unit)
        resetting.await()
        val arrival = async { session.deliver(alert) { events += "new arrival" } }
        runCurrent()
        assertFalse(arrival.isCompleted)
        releaseReset.complete(Unit)
        delivery.await(); reset.await(); arrival.await()
        assertEquals(listOf("old arrival", "reset saved", "new arrival"), events)
    }

    private val emptyLibrary = obj("version" to "MARRA-READER-A", "templates" to emptyList<Any>(), "bindings" to emptyList<Any>(), "bindingConflicts" to emptyList<Any>())
    private val alert = DeviceAlert("A synthetic message", "com.synthetic.bank", obj("kind" to "app", "package" to "com.synthetic.bank"), 1000)

    @Test fun deliveryAlreadyWaitingForResetCannotPublishAnErasedSession() = runTest {
        val session = ReaderSession()
        val resetting = CompletableDeferred<Unit>()
        val release = CompletableDeferred<Unit>()
        var current = true
        val reset = async { session.reset { resetting.complete(Unit); release.await() } }
        resetting.await()
        var published = false
        val stale = async { session.deliver(alert, { current }) { published = true } }
        runCurrent()
        current = false
        release.complete(Unit)
        reset.await(); stale.await()
        assertFalse(published)
    }

    @Test fun libraryReplacementCannotBeFollowedByAnOlderCheckpointPublication() = runTest {
        val session = ReaderSession()
        val checkpoint = CompletableDeferred<Unit>()
        val release = CompletableDeferred<Unit>()
        val events = mutableListOf<String>()
        val delivery = async {
            session.deliver(alert) { checkpoint.complete(Unit); release.await(); events += "old notification and audio" }
        }
        checkpoint.await()
        val replacement = async { session.replace(emptyLibrary, JsonArray(emptyList())) { events += "clear old presentation" } }
        runCurrent()
        assertFalse(replacement.isCompleted)
        release.complete(Unit)
        delivery.await(); replacement.await()
        assertEquals(listOf("old notification and audio", "clear old presentation"), events)
    }

    @Test fun newArrivalWaitsUntilReplacementPersistenceFinishes() = runTest {
        val session = ReaderSession()
        val saving = CompletableDeferred<Unit>()
        val release = CompletableDeferred<Unit>()
        val events = mutableListOf<String>()
        val replacement = async {
            session.replace(emptyLibrary, JsonArray(emptyList())) { saving.complete(Unit); release.await(); events += "replacement saved" }
        }
        saving.await()
        val arrival = async { session.deliver(alert) { events += "new arrival" } }
        runCurrent()
        assertFalse(arrival.isCompleted)
        release.complete(Unit)
        replacement.await(); arrival.await()
        assertEquals(listOf("replacement saved", "new arrival"), events)
    }
}
