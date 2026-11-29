package xyz.marra.device

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject

class ReaderSession(val reader: DeviceReader = DeviceReader()) {
    private val updates = Mutex()

    suspend fun reset(changed: suspend () -> Unit) = updates.withLock {
        reader.reset()
        changed()
    }

    suspend fun deliver(alert: DeviceAlert, current: () -> Boolean = { true }, publish: suspend (ReaderResult) -> Unit) = updates.withLock {
        if (!current()) return@withLock
        val result = withContext(Dispatchers.Default) { reader.read(alert) }
        if (current()) publish(result)
    }

    suspend fun replace(snapshot: JsonObject, pairings: JsonArray, changed: suspend () -> Unit) = updates.withLock {
        reader.installVerified(snapshot)
        if (pairings.isNotEmpty()) reader.installLocalPairings(pairings)
        reader.markCoverageGap()
        changed()
    }
}
