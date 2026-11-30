package xyz.marra.android

import android.app.KeyguardManager
import android.content.Context
import android.content.res.Configuration
import android.widget.Toast
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.getAndUpdate
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.tasks.await
import kotlinx.serialization.json.*
import marra.*
import xyz.marra.ai.*
import xyz.marra.android.data.*
import xyz.marra.device.*
import xyz.marra.device.ArrivalSpeechQueue.Playback
import xyz.marra.protocol.SetupQr
import xyz.marra.protocol.UsageMigrationRequired
import xyz.marra.protocol.AdminRetirementRequired
import xyz.marra.protocol.RetiredTemplateRequired
import java.util.Locale

data class ReviewRequest(val title: String, val payload: String, val bytes: Int, val voice: Boolean)
private class ReadingWorkflowError(message: String) : IllegalStateException(message)
data class AppState(
    val result: ReaderResult? = null,
    val original: String? = null,
    val practice: Boolean = false,
    val preferences: ReaderPreferences = ReaderPreferences(onlyAfterUnlock = true),
    val voiceReady: Boolean = true,
    val status: String = "On this phone",
    val busy: Boolean = false,
    val signedIn: Boolean = false,
    val availability: ModelAvailability? = null,
    val availabilityRelease: ModelRelease? = null,
    val source: String = "NO MODEL",
    val model: String? = null,
    val modelCalls: Int = 0,
    val outboundBytes: Long = 0,
    val reads: Int = 0,
    val sampleCount: Int = 0,
    val syncTime: String? = null,
    val review: ReviewRequest? = null,
    val prepared: TeachingResult? = null,
    val readingTarget: ReadingTarget? = null,
    val pendingBlind: ReadingResult? = null,
    val readingProposed: Boolean = false,
    val proposalTags: List<String> = emptyList(),
    val confirmedReadings: List<JsonObject> = emptyList(),
    val observedPackages: Set<String> = emptySet(),
    val enabledPackages: Set<String> = emptySet(),
    val observedSource: JsonObject? = null,
    val pairedObservedSource: JsonObject? = null,
    val pairedResultHash: String? = null,
    val library: JsonObject? = null,
    val unknownReading: UnknownReading? = null,
    val restored: Boolean = false,
    val restoreFailed: Boolean = false,
    val clearingLocalData: Boolean = false,
    val localDataGeneration: Long = 0,
)

class AppGraph(
    private val context: Context,
    private val store: DeviceStateStore = EncryptedStateStore(context),
    private val librarySync: LibrarySync? = null,
    private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate),
    private val signOut: (() -> Unit)? = null,
    private val readingProtocol: ReadingProtocol? = null,
    private val generateReading: (suspend (ReadingInput) -> ReadingResult)? = null,
    private val hasSignedInUser: (() -> Boolean)? = null,
    private val getAuth: (FirebaseEnvironment) -> FirebaseAuth = { it.auth },
) : DeviceIntake {
    override val notificationPackages = NotificationPackageCache()
    private val mutable = MutableStateFlow(AppState())
    val state: StateFlow<AppState> = mutable
    val environment = FirebaseEnvironment(context)
    private val readerSession = ReaderSession()
    private val reader = readerSession.reader
    private val restoreTime = System.currentTimeMillis()
    private val arrivalSpeech = ArrivalSpeechQueue(
        { context.getSystemService(KeyguardManager::class.java).isDeviceLocked },
        { mutable.value.preferences }, { result, onComplete -> speak(result, onComplete) },
    )
    val speech = LocalSpeech(context) { ready ->
        mutable.update { it.copy(voiceReady = ready) }
        arrivalSpeech.onInitialized()
    }
    private val notices = ReaderNotices(context)
    private val alerts = ArrayDeque<DeviceAlert>()
    private var displayedAlert: DeviceAlert? = null
    private val incoming = Channel<Pair<NotificationPackageCache.Intake, DeviceAlert>>(64)
    private val restored = CompletableDeferred<Unit>()
    private var activeAction: Job? = null
    private var pairings = JsonArray(emptyList())
    private var pairingsRestored = false
    private var libraryRestored = false
    private var preferencesRestored = false
    private var writeApproval: CompletableDeferred<Boolean>? = null
    private var voiceApproval: CompletableDeferred<UnknownConsent>? = null
    private val foreground: () -> Boolean = {
        androidx.lifecycle.ProcessLifecycleOwner.get().lifecycle.currentState.isAtLeast(androidx.lifecycle.Lifecycle.State.STARTED)
    }
    private val sdk by lazy { FirebaseNanoSdk(environment.app) }
    private val nano by lazy { NanoTeacher(sdk, foreground, ::inference) }
    private val teacher by lazy { TeachingService(nano) }
    private val readingService by lazy { ReadingService(nano) }
    private val unknown by lazy { UnknownAlertService({ sdk }, foreground, ::inference) }
    private val client by lazy { FirebaseProtocolClient(environment) { event ->
        mutable.update { it.copy(outboundBytes = it.outboundBytes + event.bytes) }
    } }
    private val teachingPolicy by lazy { RemoteTeachingPolicy(environment) }
    private val readingClient get() = readingProtocol ?: client
    private val speechLibrary by lazy { SpeechLibrary(environment, speech) { event ->
        mutable.update { it.copy(outboundBytes = it.outboundBytes + event.bytes) }
    } }

    init {
        action("Restoring this phone") {
            val failed = linkedSetOf<String>()
            var dormantPairings = 0
            try {
            withContext(Dispatchers.IO) {
                fun restorePart(name: String, block: () -> Unit) {
                    try { block() }
                    catch (error: CancellationException) { throw error }
                    catch (_: Exception) { failed += name }
                }
                restorePart("pairings") {
                    pairings = store.read("pairings")?.let { Json.parseToJsonElement(it).jsonArray } ?: JsonArray(emptyList())
                    pairingsRestored = true
                }
                restorePart("preferences") {
                val savedPreferences = store.read("preferences")
                if (savedPreferences == null) mutable.update { it.copy(preferences = ReaderPreferences()) }
                else savedPreferences.let { raw ->
                    val settings = Json.parseToJsonElement(raw).jsonObject
                    val language = settings.str("language")
                    require(language in SetupQr.languages)
                    val preferences = ReaderPreferences(settings.bool("onlyAfterUnlock"), spokenLanguage(language))
                    val enabled = settings.strings("packages").toSet()
                    mutable.update { it.copy(preferences = preferences, enabledPackages = enabled) }
                }
                preferencesRestored = true
                }
                restorePart("library") {
                store.read("library")?.let { raw ->
                    val library = Json.parseToJsonElement(raw).jsonObject
                    reader.installVerified(library)
                    mutable.update { it.copy(library = library, syncTime = library.stringOrNull("generatedAt")) }
                }
                libraryRestored = true
                }
                if (pairingsRestored) restorePart("pairings") {
                mutable.value.library?.let { library ->
                    val kept = filterLocalPairings(library, pairings)
                    if (kept.isNotEmpty()) reader.installLocalPairings(kept)
                    val suspended = (library["localSuspended"] as? JsonArray).orEmpty().map { it.jsonPrimitive.content }.toSet()
                    dormantPairings = pairings.count { it !in kept && (it as? JsonObject)?.stringOrNull("hash") !in suspended }
                }
                }
                restorePart("balance") { store.read("balance")?.let { reader.restoreBalance(it, restoreTime) } }
            }
            mutable.update { it.copy(restoreFailed = failed.isNotEmpty(), status = (if (failed.isEmpty()) "Ready on this phone"
                else "Could not restore ${failed.joinToString()}. Stored sender pairings kept.") +
                (if ((it.library?.get("localSuspended") as? JsonArray).isNullOrEmpty()) "" else " ${it.library.strings("localSuspended").size} templates suspended.") +
                (if (dormantPairings == 0) "" else " $dormantPairings sender pairings dormant.")) }
            } finally {
                try {
                    refreshNotificationPackages()
                    ListenerConnection.requestIfNeeded(context)
                } finally {
                    mutable.update { it.copy(restored = true) }
                    restored.complete(Unit)
                }
            }
        }
        scope.launch {
            restored.await()
            if (environment.configured) {
                val signedIn = try {
                    hasSignedInUser?.invoke() ?: (getAuth(environment).currentUser?.isAnonymous == false)
                } catch (error: CancellationException) {
                    throw error
                } catch (_: Throwable) {
                    false
                }
                mutable.update { it.copy(signedIn = signedIn) }
            }
        }
        scope.launch {
            restored.await()
            for ((session, alert) in incoming) {
                if (session !== notificationPackages.intake) continue
                try { processAlert(alert, session) }
                catch (error: CancellationException) { throw error }
                catch (error: Exception) {
                    reader.markCoverageGap()
                    mutable.update { it.copy(status = "Alert stopped: ${error.javaClass.simpleName}. Balance checking reset.") }
                }
            }
        }
    }

    private fun inference(event: InferenceEvidence) {
        mutable.update { it.copy(modelCalls = it.modelCalls + event.sdkCalls,
            source = event.origin?.name ?: event.outcome, model = event.modelVersion) }
    }

    fun action(label: String, queued: Boolean = false, block: suspend () -> Unit) {
        val session = notificationPackages.intake
        scope.launch {
            if (queued) {
                if (session == null) return@launch
                restored.await()
                while (mutable.value.busy) mutable.first { !it.busy }
            }
            val tracked = restored.isCompleted
            if (tracked && (mutable.value.clearingLocalData || session !== notificationPackages.intake)) return@launch
            if (mutable.value.busy) {
                val message = "$label was not started. Finish the current action, then try again."
                mutable.update { it.copy(status = message) }
                Toast.makeText(context, message, Toast.LENGTH_LONG).show()
                return@launch
            }
            if (tracked) activeAction = coroutineContext[Job]
            mutable.update { it.copy(busy = true, status = label) }
            try { block() }
            catch (error: CancellationException) { throw error }
            catch (error: Exception) {
                val reason = when (error) {
                    is TeacherError -> error.reason.name
                    is EngineError -> error.stage
                    is FirebaseFirestoreException -> error.code.name
                    else -> error.javaClass.simpleName
                }
                val message = when (error) {
                    is ReadingError -> requireNotNull(error.message)
                    is ReadingWorkflowError -> requireNotNull(error.message)
                    is ActiveReadingTeacherRequired -> requireNotNull(error.message)
                    is TeacherError -> error.statusMessage(BuildConfig.DEBUG)
                    is RetiredTemplateRequired -> retirementMessage(R.string.retired_template)
                    is AdminRetirementRequired -> retirementMessage(R.string.admin_retirement_warning)
                    is LibrarySyncAborted, is ContributionReviewRequired, is UsageMigrationRequired -> requireNotNull(error.message)
                    else -> "Stopped: $reason. Review setup and try again."
                }
                mutable.update { it.copy(status = message) }
            } finally {
                if (tracked) activeAction = null
                mutable.update { it.copy(busy = it.clearingLocalData) }
            }
        }
    }

    private fun retirementMessage(id: Int, language: String = mutable.value.preferences.language): String {
        val configuration = Configuration(context.resources.configuration).apply { setLocale(Locale.forLanguageTag(language)) }
        return context.createConfigurationContext(configuration).getString(id)
    }

    override fun onAlert(alert: DeviceAlert, intake: NotificationPackageCache.Intake?) {
        if (intake == null || intake !== notificationPackages.intake) return
        if (alert.source.stringOrNull("kind") == "app" && !notificationPackages.accepts(alert.packageName)) return
        if (!incoming.trySend(intake to alert).isSuccess && intake === notificationPackages.intake) {
            reader.markCoverageGap()
            mutable.update { it.copy(status = "Alert intake is full. Balance checking reset.") }
        }
    }

    override fun onPackageObserved(packageName: String, intake: NotificationPackageCache.Intake?) {
        mutable.update {
            if (intake != null && intake === notificationPackages.intake) it.copy(observedPackages = it.observedPackages + packageName) else it
        }
    }

    private fun refreshNotificationPackages() {
        val library = mutable.value.library
        val hashes = listOf("bindings", "bindingConflicts").flatMap { field ->
            library?.array(field)?.map { (it as JsonObject).str("senderHash") }.orEmpty()
        }.toSet()
        notificationPackages.replaceBoundSenders(hashes, mutable.value.enabledPackages)
    }

    private suspend fun processAlert(alert: DeviceAlert, session: NotificationPackageCache.Intake) {
        if (alert.source.stringOrNull("kind") == "sms" && alert.source.stringOrNull("originProof") == null &&
            BuildConfig.FLAVOR != "production" && context.checkSelfPermission(android.Manifest.permission.RECEIVE_SMS) == android.content.pm.PackageManager.PERMISSION_GRANTED) return
        val app = alert.source.stringOrNull("kind") == "app"
        if (app) {
            onPackageObserved(alert.packageName, session)
            val bound = reader.hasSenderEvidenceFor("app:${alert.packageName}")
            if (!bound && alert.packageName !in mutable.value.enabledPackages) return
        }
        readerSession.deliver(alert, { session === notificationPackages.intake }) { result ->
            val retain = !alert.flags.otp && !alert.flags.uncertainCode && !alert.flags.redacted && result.status != "secret"
            if (retain) {
                alerts.addLast(alert)
                while (alerts.size > 16) alerts.removeFirst()
            }
            val count = alerts.filter { it.source == alert.source }.map { normalize(it.text) }.distinct().size
            displayedAlert = alert.takeIf { retain }
            mutable.update { it.copy(result = result, original = if (retain) alert.text else null, practice = false,
                observedSource = alert.source, pairedObservedSource = null, pairedResultHash = null,
                sampleCount = count, reads = it.reads + 1, source = "NO MODEL", model = null) }
            try { withContext(Dispatchers.IO) { store.write("balance", reader.exportBalance(alert.receivedAt)) } }
            catch (_: Exception) {
                reader.markCoverageGap()
                mutable.update { it.copy(status = "Device state could not be saved. Balance checking reset.") }
            }
            notices.show(result, !mutable.value.preferences.onlyAfterUnlock, mutable.value.preferences.language)
            arrivalSpeech.enqueue(result)
        }
    }

    override fun onCoverageGap() { reader.markCoverageGap() }
    fun onUnlock() { if (notificationPackages.intake != null) arrivalSpeech.flush() }

    private fun speak(result: ReaderResult, onComplete: ((Boolean) -> Unit)? = null): Playback {
        if (result.status in listOf("duplicate", "suspended")) return Playback.DROP
        val language = mutable.value.preferences.language
        val parts = reviewedSpeech(result, language) { speech.hasReviewedClip(language, it) }
        if (parts.isNullOrEmpty()) {
            mutable.update { it.copy(voiceReady = false, status = "Reviewed speech is unavailable for this language.") }
            return Playback.DROP
        }
        if (onComplete == null) arrivalSpeech.onInterrupted()
        var starting = true
        var completed = false
        val started = speech.speak(parts, language, onComplete ?: {
            if (starting) completed = true else arrivalSpeech.flush()
        })
        starting = false
        mutable.update { it.copy(voiceReady = started) }
        if (onComplete == null) {
            if (started) arrivalSpeech.remove(result)
            if (!started || completed) arrivalSpeech.flush()
        }
        return if (started) Playback.STARTED else Playback.RETRY
    }

    fun replay() {
        if (notificationPackages.intake == null) return
        if (!mutable.value.preferences.speakOnArrival(context.getSystemService(KeyguardManager::class.java).isDeviceLocked)) {
            mutable.update { it.copy(status = "Unlock to hear this alert") }
            return
        }
        val result = mutable.value.result
        if (result == null) {
            arrivalSpeech.onInterrupted()
            val started = speech.speak(listOf(SpeechPart("Marra is ready. Ask a helper to set up your language and alerts.")), "en")
            mutable.update { it.copy(voiceReady = started) }
        } else if (result.status == "duplicate") {
            speak(result.copy(status = "matched", events = result.replayEvents))
        } else speak(result)
    }

    fun share(text: String) {
        action("Reading on this phone", queued = true) {
            val events = pastedSpeechEvents(obj("source" to obj("kind" to "paste"), "text" to text))
            val secret = events.any { (it as JsonObject).str("phrase") == "secret-code" }
            val result = ReaderResult(if (secret) "secret" else "private", events = events)
            displayedAlert = if (secret) null else DeviceAlert(text, "", obj("kind" to "paste"), System.currentTimeMillis(), classifyIntake(text))
            mutable.update { it.copy(result = result, original = if (secret) null else text, practice = false, source = "NO MODEL") }
            speak(result)
        }
    }

    fun setPreferences(onlyAfterUnlock: Boolean, language: String, packages: Set<String> = mutable.value.enabledPackages) {
        require(language in SetupQr.languages)
        action("Saving on this phone") {
            check(preferencesRestored) { "Stored preferences must be restored before changing them" }
            val preferences = ReaderPreferences(onlyAfterUnlock, spokenLanguage(language))
            withContext(Dispatchers.IO) { store.write("preferences", obj("onlyAfterUnlock" to onlyAfterUnlock,
                "language" to preferences.language, "packages" to packages.sorted()).toString()) }
            mutable.update { it.copy(preferences = preferences, enabledPackages = packages, status = "Saved on this phone") }
            refreshNotificationPackages()
            notices.clear()
            arrivalSpeech.flush()
        }
    }

    private suspend fun approve(event: OutboundReview): Boolean {
        if (event.phase == "read") return true
        val deferred = CompletableDeferred<Boolean>()
        writeApproval = deferred
        mutable.update { it.copy(review = ReviewRequest("What leaves this phone", event.serialized, event.bytes, false)) }
        return try { deferred.await() } finally {
            writeApproval = null
            mutable.update { it.copy(review = null) }
        }
    }
    fun answerReview(yes: Boolean) { writeApproval?.complete(yes) }
    fun answerVoice(consent: UnknownConsent) { voiceApproval?.complete(consent) }
    fun cancelReviews() {
        writeApproval?.complete(false)
        mutable.value.review?.let { voiceApproval?.complete(UnknownConsent(it.payload, false, false)) }
    }
    fun message(value: String) { mutable.update { it.copy(status = value) } }
    fun signInGoogle(activity: androidx.activity.ComponentActivity) = action("Signing in with Google") {
        xyz.marra.android.data.signInGoogle(activity, environment.auth, BuildConfig.GOOGLE_WEB_CLIENT_ID)
        mutable.update { it.copy(signedIn = true, readingTarget = null, pendingBlind = null, readingProposed = false,
            proposalTags = emptyList(), confirmedReadings = emptyList(), status = "Google account signed in. Load the released template for this account.") }
    }
    fun previewLanguage(language: String) {
        require(language in SetupQr.languages)
        if (language != "en" && !speech.hasReviewedClip(language, "private-message")) {
            message("Download reviewed $language audio before choosing this voice.")
            return
        }
        arrivalSpeech.onInterrupted()
        val started = speech.speak(listOf(SpeechPart(ENGLISH_PHRASES.getValue("private-message"), "private-message")), language)
        mutable.update { it.copy(voiceReady = started) }
    }
    private fun spokenLanguage(language: String): String =
        if (language == "en" || ENGLISH_PHRASES.keys.filterNot { it == "other-party" }.all { speech.hasReviewedClip(language, it) }) language else "en"

    fun refreshVoice() {
        speech.refresh()
        val language = mutable.value.preferences.language
        val ready = selectLocalVoice(speech.voiceInventory().toSet(), language) != null || speech.hasReviewedClip(language, "private-message")
        mutable.update { it.copy(voiceReady = ready) }
        if (ready) arrivalSpeech.flush()
    }
    fun syncAudio() = action("Downloading reviewed public audio") {
        if (environment.auth.currentUser == null) environment.auth.signInAnonymously().await()
        val ids = speechLibrary.sync(mutable.value.preferences.language, ::approve)
        mutable.update { it.copy(status = "${ids.size} reviewed public clips saved on this phone") }
        arrivalSpeech.flush()
    }

    fun resetLocalState(confirmed: Boolean) {
        if (!confirmed) return
        action("Resetting this phone") {
            check(mutable.value.restoreFailed) { "Reset is available only after a failed restore" }
            notificationPackages.suspendIntake()
            eraseDeviceData()
            refreshLibrary(null)
        }
    }

    fun clearLocalData(confirmed: Boolean) {
        if (!confirmed || mutable.getAndUpdate { it.copy(clearingLocalData = true) }.clearingLocalData) return
        notificationPackages.suspendIntake()
        scope.launch {
            try {
                restored.await()
                activeAction?.cancelAndJoin()
                mutable.update { it.copy(busy = true, status = "Clearing local data") }
                eraseDeviceData()
                mutable.update { it.copy(localDataGeneration = it.localDataGeneration + 1) }
            } catch (error: CancellationException) {
                throw error
            } catch (_: Exception) {
                mutable.update { it.copy(restoreFailed = true, status = "Could not clear local data. Try again.") }
                return@launch
            } finally {
                mutable.update { it.copy(busy = false, clearingLocalData = false) }
            }
        }
    }

    private suspend fun eraseDeviceData() {
        cancelReviews()
        val auth = if (signOut == null && environment.configured) {
            try { getAuth(environment) }
            catch (error: CancellationException) { throw error }
            catch (_: Throwable) { null }
        } else null
        val signOutFailure = runCatching { if (signOut != null) signOut() else auth?.signOut() }.exceptionOrNull()?.let {
            if (it is Exception) it else IllegalStateException("Sign-out failed", it)
        }
        while (incoming.tryReceive().isSuccess) continue
        readerSession.reset {
            arrivalSpeech.clear()
            speech.stop()
            notices.clear()
            displayedAlert = null
            alerts.clear()
            pairings = JsonArray(emptyList())
            pairingsRestored = false
            libraryRestored = false
            preferencesRestored = false
            val englishVoiceReady = selectLocalVoice(speech.voiceInventory().toSet(), "en") != null
            mutable.update { AppState(preferences = ReaderPreferences(), voiceReady = englishVoiceReady,
                signedIn = signOutFailure != null && it.signedIn, restored = true,
                restoreFailed = true, busy = true, clearingLocalData = it.clearingLocalData,
                localDataGeneration = it.localDataGeneration, status = it.status) }
            refreshNotificationPackages()
            withContext(Dispatchers.IO) { store.reset() }
            signOutFailure?.let { throw it }
            pairingsRestored = true
            libraryRestored = true
            preferencesRestored = true
            mutable.update { it.copy(restoreFailed = false, status = "Ready on this phone") }
            notificationPackages.resumeIntake()
        }
    }

    fun sync(selection: JsonObject? = null) = action("Downloading the public library") { refreshLibrary(selection) }

    private suspend fun refreshLibrary(selection: JsonObject?) {
        if (!libraryRestored) throw LibrarySyncAborted("Library sync stopped: stored library could not be restored; library and quarantine history kept")
        check(environment.configured)
        val hashes = selection?.strings("hashes") ?: emptyList()
        val languages = selection?.strings("languages") ?: listOf("en")
        val cachedHashes = mutable.value.library?.array("templates")?.map { (it as JsonObject).str("hash") }?.toSet().orEmpty()
        val suspendedHashes = (mutable.value.library?.get("localSuspended") as? JsonArray).orEmpty().map { it.jsonPrimitive.content }.toSet()
        val fetched = (librarySync ?: client).syncLibrary(hashes, languages, cachedHashes + suspendedHashes, ::approve)
        val snapshot = mergeLibraryRefresh(mutable.value.library, fetched, fullSync = hashes.isEmpty())
        val suspended = if ("localSuspended" in snapshot) snapshot.strings("localSuspended").toSet() else emptySet()
        val quarantined = (fetched.quarantined intersect cachedHashes) - suspended
        val kept = filterLocalPairings(snapshot, pairings)
        val dormantPairings = pairings.count { it !in kept && (it as? JsonObject)?.stringOrNull("hash") !in suspended }
        readerSession.replace(snapshot, kept) {
            arrivalSpeech.clear()
            speech.stop()
            notices.clear()
            displayedAlert = null
            val preferences = mutable.value.preferences.copy(language = spokenLanguage(selection?.stringOrNull("language") ?: mutable.value.preferences.language))
            mutable.update { it.copy(library = snapshot, result = null, original = null, practice = false, preferences = preferences,
                syncTime = if (fetched.failure == null) snapshot.stringOrNull("generatedAt") else it.syncTime,
                status = (if (fetched.failure != null) retirementMessage(R.string.library_refresh_incomplete, preferences.language)
                    else if (fetched.skipped.isEmpty() && quarantined.isEmpty()) "Library saved for offline reading" else "Library saved.") +
                    (if (quarantined.isEmpty()) "" else " ${quarantined.size} unavailable templates quarantined.") +
                    (if (fetched.skipped.isEmpty()) "" else " ${fetched.skipped.size} templates could not be refreshed.") +
                    (if (fetched.retired.isEmpty()) "" else " ${retirementMessage(R.string.retired_template, preferences.language)}") +
                    (if (suspended.isEmpty()) "" else " ${suspended.size} templates suspended.") +
                    (if (dormantPairings == 0) "" else " $dormantPairings sender pairings dormant.") +
                    (if (pairingsRestored) "" else " Stored sender pairings could not be loaded and were kept unchanged.") +
                    (if (preferencesRestored) "" else " Stored preferences could not be loaded and were kept unchanged.")) }
            refreshNotificationPackages()
            withContext(Dispatchers.IO) {
                store.write("library", snapshot.toString())
                if (pairingsRestored) store.write("pairings", pairings.toString())
                if (preferencesRestored) store.write("preferences", obj("onlyAfterUnlock" to preferences.onlyAfterUnlock,
                    "language" to preferences.language, "packages" to mutable.value.enabledPackages.sorted()).toString())
            }
        }
    }

    fun setup(selection: JsonObject) {
        val checked = SetupQr.validate(selection)
        if (checked.str("namespace") == "production") sync(checked)
        else action("Opening practice") {
            val practice = readPracticeSetup(checked)
            val preferences = mutable.value.preferences.copy(language = spokenLanguage(practice.language))
            displayedAlert = null
            withContext(Dispatchers.IO) { if (preferencesRestored) store.write("preferences", obj("onlyAfterUnlock" to preferences.onlyAfterUnlock,
                "language" to preferences.language, "packages" to mutable.value.enabledPackages.sorted()).toString()) }
            mutable.update { it.copy(result = practice.result, original = practice.originalText, practice = true,
                preferences = preferences, source = "NO MODEL", status = "Practice session ${practice.sessionId}") }
            speak(practice.result)
        }
    }

    fun practice() {
        displayedAlert = null
        val text = "Kite Practice Bank credit NGN8400 from Cedar balance NGN24000 end"
        val read = readPractice("credit", text)
        val result = ReaderResult("matched", "credit", read.str("hash"), read.obj("fields"),
            events = read.array("events"), sender = "Kite Practice Bank")
        mutable.update { it.copy(result = result, original = text, practice = true, source = "NO MODEL") }
        speak(result)
    }

    fun checkModel(release: ModelRelease) = action("Checking ${release.name} model") {
        val status = nano.availability(release)
        mutable.update { it.copy(availability = status, availabilityRelease = release, status = "${release.name}: ${status.name}") }
    }
    fun downloadModel(release: ModelRelease) = action("Downloading ${release.name} model") {
        nano.download(release) { bytes -> mutable.update { it.copy(status = "Model download: $bytes bytes") } }
        mutable.update { it.copy(availability = nano.availability(release), availabilityRelease = release, status = "Model download completed") }
    }

    fun prepareObserved(release: ModelRelease) = action("Teaching on this phone") {
        val source = requireNotNull(mutable.value.observedSource)
        val samples = alerts.filter { it.source == source }.map { it.text }.distinct()
        val allowed = teachingPolicy.requireAllowed(identifySource(source).stringOrNull("key"))
        val result = teacher.preparePublic(TeachingInput(samples, source, verifiedNames(source), remoteBlocked = !allowed), release)
        mutable.update { it.copy(prepared = result, status = "Prepared on this phone. First contribution sends a hash only.") }
    }
    fun preparePaste(texts: List<String>, hash: String, release: ModelRelease) = action("Confirming on this phone") {
        val allowed = teachingPolicy.requireAllowed(null)
        val result = teacher.preparePublic(TeachingInput(texts, obj("kind" to "paste"), emptyList(), remoteBlocked = !allowed, existingHash = hash), release)
        mutable.update { it.copy(prepared = result, status = "Pasted structure prepared; sender cannot be added.") }
    }
    private fun verifiedNames(source: JsonObject): List<String> {
        val key = identifySource(source).stringOrNull("key") ?: return emptyList()
        return mutable.value.library?.array("bindings")?.map { it as JsonObject }?.firstOrNull { it.str("senderHash") == senderDigest(key) }?.strings("verifiedNames") ?: emptyList()
    }
    fun commitPrepared(startNew: Boolean = false) = action("Reviewing contribution") {
        val result = requireNotNull(mutable.value.prepared)
        val source = if (result.prepared.stringOrNull("source") == "paste") "paste" else "listener"
        if (startNew) client.startTemplate(result.prepared.str("hash"), source, true, result.canaries, ::approve)
        else client.commitTemplate(result.prepared.str("hash"), source, result.prepared.strings("anchors"), true, result.canaries, ::approve)
        mutable.update { it.copy(status = "Contribution accepted. Typing is a separate vote.") }
    }
    fun votePrepared() = action("Reviewing typing vote") {
        val result = requireNotNull(mutable.value.prepared)
        client.castTypeVote(result.prepared.str("hash"), result.prepared.obj("typing"), ::approve)
        mutable.update { it.copy(status = "Typing vote accepted") }
    }

    fun loadReading(hash: String) = action("Loading the released template") {
        mutable.update { it.copy(readingTarget = null, pendingBlind = null, readingProposed = false,
            proposalTags = emptyList(), confirmedReadings = emptyList()) }
        val target = readingClient.loadReadingTarget(hash, ::approve)
        validateReadingTarget(target)
        mutable.update { it.copy(readingTarget = target, readingProposed = target.hasOwnProposal,
            status = "Released template and locked typing loaded for this Google account.") }
    }

    private suspend fun currentReadingTarget(): ReadingTarget {
        val target = requireNotNull(mutable.value.readingTarget) { "Load a released template first" }
        if (readingClient.readingMember() != target.member) throw OutboundAccountChanged()
        validateReadingTarget(target)
        return target
    }

    fun proposeReading() = action("Generating two on-device readings") {
        val target = currentReadingTarget()
        if (target.blind != null)
            throw ReadingWorkflowError("This account already committed a blind reading. Confirm it again to recover and reveal it.")
        if (target.hasOwnProposal)
            throw ReadingWorkflowError("This account already proposed a reading. Use a different Google account to confirm it.")
        val input = ReadingInput(target.parent.str("canonical"), validateReadingTarget(target), target.modelManifest)
        val result = generateReading?.invoke(input) ?: readingService.generate(input)
        if (readingClient.readingMember() != target.member) throw OutboundAccountChanged()
        readingClient.proposeReading(target.hash, result.reading, ::approve)
        mutable.update { it.copy(readingTarget = target.copy(hasOwnProposal = true), readingProposed = true,
            status = "Reading proposed. Sign in with a different Google account, then load this template and confirm blind.") }
    }

    fun confirmReadingBlind() = action("Independently generating two on-device readings") {
        val target = currentReadingTarget()
        if (target.hasOwnProposal)
            throw ReadingWorkflowError("Use a different Google account to confirm this proposal.")
        val input = ReadingInput(target.parent.str("canonical"), validateReadingTarget(target), target.modelManifest)
        val result = generateReading?.invoke(input) ?: readingService.generate(input)
        if (readingClient.readingMember() != target.member) throw OutboundAccountChanged()
        val existing = target.blind
        if (existing == null) readingClient.blindReading(target.hash, result.reading, ::approve)
        else if (existing.str("digest") != result.digest)
            throw ReadingWorkflowError("Stopped: this account already committed a different blind digest. It cannot be changed.")
        val refreshed = readingClient.loadReadingTarget(target.hash, ::approve)
        if (refreshed.member != target.member) throw OutboundAccountChanged()
        if (refreshed.blind?.str("digest") != result.digest)
            throw ReadingWorkflowError("Stopped: server confirmation of the blind digest is required.")
        mutable.update { it.copy(readingTarget = refreshed, pendingBlind = result, proposalTags = emptyList(),
            status = "Blind reading committed. Choose a proposal tag to reveal this same reading.") }
        refreshProposalTags(refreshed)
    }

    private suspend fun refreshProposalTags(target: ReadingTarget) {
        val tags = mutableListOf<String>()
        val ownTag = target.blind?.str("accountTag")
        var cursor: String? = null
        do {
            val page = readingClient.listProposalTags(target.hash, cursor, ::approve)
            tags += page.items.map { it.first }.filter { it != ownTag }
            cursor = page.cursor
        } while (cursor != null)
        if (readingClient.readingMember() != target.member) throw OutboundAccountChanged()
        mutable.update { it.copy(proposalTags = tags, status = if (tags.isEmpty())
            "No proposal tags found. Keep this blind reading and refresh after another account proposes."
            else "Blind reading ready. Choose a proposal tag, then review the reveal.") }
    }

    fun refreshProposalTags() = action("Loading proposal tags") {
        refreshProposalTags(currentReadingTarget())
    }

    fun revealReading(tag: String) = action("Reviewing the blind reading reveal") {
        val target = currentReadingTarget()
        if (target.hasOwnProposal || tag == target.blind?.str("accountTag"))
            throw ReadingWorkflowError("Use a different Google account to confirm this proposal.")
        val pending = requireNotNull(mutable.value.pendingBlind) { "Confirm a blind reading first" }
        require(tag in mutable.value.proposalTags)
        val refreshed = readingClient.loadReadingTarget(target.hash, ::approve)
        if (refreshed.member != target.member) throw OutboundAccountChanged()
        if (refreshed.hasOwnProposal || tag == refreshed.blind?.str("accountTag"))
            throw ReadingWorkflowError("Use a different Google account to confirm this proposal.")
        if (refreshed.blind?.str("digest") != pending.digest)
            throw ReadingWorkflowError("Stopped: the server blind commitment differs. It cannot be changed.")
        readingClient.revealReading(target.hash, tag, pending.reading, ::approve)
        val confirmed = readingClient.getConfirmedReading(target.hash, pending.digest, ::approve)
        confirmedSenderPlan(refreshed, confirmed)
        mutable.update { it.copy(readingTarget = refreshed, pendingBlind = null, proposalTags = emptyList(),
            confirmedReadings = listOf(confirmed), status = "Reading confirmed. Two listener accounts must now support its sender plan.") }
    }

    fun loadConfirmedReadings() = action("Loading confirmed readings from the server") {
        val target = currentReadingTarget()
        val records = mutableListOf<JsonObject>()
        var cursor: String? = null
        do {
            val page = readingClient.listConfirmedReadings(target.hash, cursor, ::approve)
            page.items.forEach { (_, record) -> confirmedSenderPlan(target, record); records += record }
            cursor = page.cursor
        } while (cursor != null)
        if (readingClient.readingMember() != target.member) throw OutboundAccountChanged()
        mutable.update { it.copy(confirmedReadings = records, status = if (records.isEmpty()) "No confirmed reading exists for this released template yet."
            else "Confirmed readings loaded. Check observed alerts before casting a sender ballot.") }
    }
    fun readUnknown(release: ModelRelease) = readUnknown(release) {
        if (NativeUnknownRelease.permits(release)) unknown else null
    }

    internal fun readUnknown(release: ModelRelease, reviewedService: () -> UnknownAlertService?) {
        val alert = displayedAlert ?: return message("No alert is on screen")
        val service = reviewedService() ?: return message("Unknown-alert reading is unavailable for this release.")
        action("Preparing a value-free request") {
            val reading = service.read(alert.text, alert.flags.json(), release) { review ->
                val deferred = CompletableDeferred<UnknownConsent>()
                voiceApproval = deferred
                mutable.update { it.copy(review = ReviewRequest("Only these blanks leave", review.payload, review.byteCount, true)) }
                try { deferred.await() } finally { voiceApproval = null; mutable.update { it.copy(review = null) } }
            }
            if (reading != null && displayedAlert === alert) mutable.update { it.copy(unknownReading = reading, source = reading.origin.name, status = "Unconfirmed ${reading.kind}. Values stayed on this phone.") }
        }
    }

    fun bindObserved(hash: String, readingDigest: String, institution: String) {
        val source = mutable.value.observedSource ?: return
        if (identifySource(source).str("status") == "local") pairObserved(hash, readingDigest, institution)
        else action("Reviewing sender ballot") {
            val key = identifySource(source).str("key")
            val target = readingClient.loadReadingTarget(hash, ::approve)
            val record = readingClient.getConfirmedReading(hash, readingDigest, ::approve)
            val plan = confirmedSenderPlan(target, record)
            val samples = alerts.filter { it.source == source }
            require(samples.isNotEmpty())
            samples.forEach { scan(parseCanonical(target.parent.str("canonical")), it.text, validateReadingTarget(target)) }
            if (readingClient.readingMember() != target.member) throw OutboundAccountChanged()
            readingClient.castSenderVote(hash, key, plan, ::approve)
            mutable.update { it.copy(status = "Sender ballot accepted") }
        }
    }

    fun pairObserved(hash: String, readingDigest: String, institution: String) = action("Pairing on this phone") {
        check(pairingsRestored) { "Stored sender pairings must be restored before changing them" }
        val source = requireNotNull(mutable.value.observedSource)
        require(identifySource(source).str("status") == "local")
        validateVerifiedNames(listOf(institution))
        val library = mutable.value.library
            ?: throw ReadingWorkflowError("Install this template before pairing this sender on this phone.")
        val template = library.array("templates").map { it as JsonObject }.singleOrNull { it.str("hash") == hash }
            ?: throw ReadingWorkflowError("Install this template before pairing this sender on this phone.")
        val observed = alerts.lastOrNull { it.source == source } ?: error("Observed alert required")
        scan(parseCanonical(template.str("canonical")), observed.text, template.obj("typing"))
        val reading = template.array("readings").map { it as JsonObject }.singleOrNull { it.str("digest") == readingDigest }?.obj("payload")
            ?: throw ReadingWorkflowError("Install this confirmed reading before pairing this sender on this phone.")
        val plan = obj("readingDigest" to readingDigest, "typingDigest" to reading["typingDigest"],
            "kind" to reading["kind"], "effect" to reading["effect"], "feeMode" to reading["feeMode"])
        val pairing = obj("originatingAddress" to source["originatingAddress"], "hash" to hash, "plan" to plan,
            "currency" to MONEY_PROFILES.getValue(template.obj("typing").str("moneyProfile")).currency,
            "verifiedNames" to listOf(institution), "tariffId" to "none")
        val next = JsonArray(pairings.filterNot { (it as JsonObject)["originatingAddress"] == source["originatingAddress"] && it["hash"] == JsonPrimitive(hash) } + pairing)
        val retired = (library["localQuarantine"] as? JsonArray).orEmpty().map { it.jsonObject }
            .singleOrNull { it.str("hash") == hash && readingDigest in it.strings("readingDigests") }
        val approvals = (library["localPairingApprovals"] as? JsonArray).orEmpty().filterNot {
            it.jsonObject["originatingAddress"] == source["originatingAddress"] && it.jsonObject["hash"] == JsonPrimitive(hash)
        } + if (retired == null) emptyList() else listOf(obj("originatingAddress" to source["originatingAddress"], "hash" to hash,
            "readingDigest" to readingDigest, "checkedAt" to retired["checkedAt"]))
        val approved = JsonObject(library + obj("localPairingApprovals" to approvals))
        val kept = filterLocalPairings(approved, next)
        require(pairing in kept) { "Pairing requires an active, unsuspended sender plan" }
        readerSession.replace(approved, kept) {
            withContext(Dispatchers.IO) {
                store.write("library", approved.toString())
                store.write("pairings", next.toString())
            }
            pairings = next
            mutable.update { it.copy(library = approved, pairedObservedSource = source, pairedResultHash = hash,
                status = "Sender paired only on this phone") }
        }
    }
}
