package xyz.marra.android

import android.app.Application
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInfo
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.cancelChildren
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonObject
import marra.*
import xyz.marra.android.data.LibraryDownload
import xyz.marra.device.DeviceAlert
import xyz.marra.device.classifyIntake
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import xyz.marra.ai.InferenceOrigin
import xyz.marra.ai.ModelRelease
import xyz.marra.ai.ModelAvailability
import xyz.marra.ai.ReadingResult
import xyz.marra.ai.NativeUnknownRelease
import xyz.marra.ai.TeachingResult
import xyz.marra.ai.UnknownReading
import xyz.marra.android.setup.QrScanner
import xyz.marra.android.ui.MarraTheme
import xyz.marra.android.ui.displayMoney
import xyz.marra.device.DeviceStateStore
import xyz.marra.device.ReaderPreferences
import xyz.marra.device.ReaderResult
import xyz.marra.protocol.SetupQr

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class, qualifiers = "w375dp-h812dp-mdpi")
@GraphicsMode(GraphicsMode.Mode.LEGACY)
class HelperScreenTest {
    @get:Rule val compose = createComposeRule()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private lateinit var graph: AppGraph

    @Before fun setup() {
        val store = object : DeviceStateStore {
            private val values = mutableMapOf<String, String>()
            override fun read(name: String): String? = values[name]
            override fun write(name: String, value: String) { values[name] = value }
            override fun reset() { values.clear() }
        }
        graph = AppGraph(RuntimeEnvironment.getApplication(), store, scope = scope)
    }

    @After fun close() {
        scope.cancel()
        graph.speech.close()
    }

    private fun render(release: ModelRelease) {
        assertFalse(NativeUnknownRelease.permits(release))
        compose.setContent {
            MarraTheme {
                HelperScreen(AppState(original = "Cedar Bank debit NGN1200"), release, false,
                    onRelease = {}, onBack = {}, onPrivacy = {}, onQr = {}, onPermissions = {},
                    onNotificationAccess = {}, onFixListener = {}, onSignIn = {}, graph = graph)
            }
        }
        compose.onNodeWithText("Teach a new alert (needs a phone with Gemini Nano)").performScrollTo().performClick()
        compose.onNodeWithText("Read an unknown alert privately").assertDoesNotExist()
        compose.onNodeWithText("Unknown-alert reading is switched off in this build.")
            .performScrollTo().assertIsDisplayed()
    }

    @Test fun unapprovedStableReleaseShowsSwitchedOffInsteadOfAnAction() { render(ModelRelease.STABLE) }

    @Test fun unapprovedPreviewReleaseShowsSwitchedOffInsteadOfAnAction() { render(ModelRelease.PREVIEW) }

    @Test fun releasedReadingCanBeLoadedBeforeItIsInTheInstalledLibrary() {
        compose.setContent {
            MarraTheme {
                HelperScreen(AppState(), ModelRelease.STABLE, false,
                    onRelease = {}, onBack = {}, onPrivacy = {}, onQr = {}, onPermissions = {},
                    onNotificationAccess = {}, onFixListener = {}, onSignIn = {}, graph = graph)
            }
        }
        compose.onNodeWithText("Teach a new alert (needs a phone with Gemini Nano)").performScrollTo().performClick()
        compose.onNodeWithText("Load released template").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Propose reading").assertDoesNotExist()
        compose.onNodeWithText("Confirm reading blind").assertDoesNotExist()
        compose.onNodeWithText("Reveal reading").assertDoesNotExist()
    }

    private fun renderReading(state: AppState, release: ModelRelease = ModelRelease.STABLE, expandTeaching: Boolean = true) {
        compose.setContent {
            MarraTheme {
                HelperScreen(state, release, false, onRelease = {}, onBack = {}, onPrivacy = {},
                    onQr = {}, onPermissions = {}, onNotificationAccess = {}, onFixListener = {}, onSignIn = {}, graph = graph)
            }
        }
        if (expandTeaching) compose.onNodeWithText("Teach a new alert (needs a phone with Gemini Nano)").performScrollTo().performClick()
    }

    private fun newSenderState(readings: List<JsonObject> = listOf(ReadingLaneFixture.record)) = AppState(
        observedSource = obj("kind" to "sms", "originatingAddress" to "+12025550123", "originProof" to "receiver"),
        result = ReaderResult("unknown", hash = ReadingLaneFixture.hash, warnings = listOf("unknown-sender")),
        library = obj("templates" to listOf(obj("hash" to ReadingLaneFixture.hash, "readings" to readings))),
    )

    @Test fun setupPresentsTheFourStepsThenSenderSpeechVoiceTeachingAndFooterInOrder() {
        renderReading(newSenderState(), expandTeaching = false)
        val headings = listOf("1. Let Marra speak and show alerts", "2. Let Marra hear alerts on this phone",
            "3. Get the alert library", "4. Try a practice alert", "New sender", "When should Marra speak?",
            "Voice: Ready", "Teach a new alert (needs a phone with Gemini Nano)", "Privacy policy", "Clear local data")
        val matcher = headings.map { hasText(it) }.reduce { first, next -> first or next }
        val actual = compose.onAllNodes(matcher).fetchSemanticsNodes().map { it.config[SemanticsProperties.Text].single().text }
        assertEquals(headings, actual)
        for (action in listOf(if (BuildConfig.FLAVOR == "production") "Allow alerts and speech" else "Allow alerts, SMS and speech", "Open alert access", "Get the alert library",
            "Scan or paste a helper's code", "Try a practice alert", "Show installed voices", "Privacy policy", "Clear local data")) {
            compose.onNodeWithText(action).performScrollTo().assertHeightIsAtLeast(48.dp)
        }
        compose.onNodeWithText("Not downloaded").assertExists()
        compose.onNodeWithText("Off").assertExists()
    }

    @Test fun savedLibraryShowsItsDateAndInstalledVoicesStayHiddenUntilRequested() {
        renderReading(AppState(syncTime = "2026-11-29T08:30:00Z", voiceReady = false), expandTeaching = false)
        compose.onNodeWithText("Saved, 2026-11-29").assertExists()
        compose.onNodeWithText("Not downloaded").assertDoesNotExist()
        compose.onNodeWithText("Voice: Missing").assertExists()
        compose.onNodeWithText("No voices reported by Android.").assertDoesNotExist()
        compose.onNodeWithText("Show installed voices").performScrollTo().performClick()
        compose.onNodeWithText("Hide installed voices").performScrollTo().assertIsDisplayed().performClick()
        compose.onNodeWithText("Show installed voices").assertExists()
        compose.onNodeWithText("No voices reported by Android.").assertDoesNotExist()
    }

    @Test fun teachingIsCollapsedInitiallyAndCanBeOpenedAndClosedWithoutLosingInput() {
        renderReading(AppState(signedIn = true), expandTeaching = false)
        for (text in listOf("Google account connected", "Switch account", "Check model availability",
            "Released template hash", "Institution verified by helper", "Unknown-alert reading is switched off in this build.")) {
            compose.onNodeWithText(text).assertDoesNotExist()
        }
        val teaching = compose.onNodeWithText("Teach a new alert (needs a phone with Gemini Nano)")
        teaching.performScrollTo().assertHeightIsAtLeast(48.dp).performClick()
        compose.onNodeWithText("Google account connected").assertExists()
        compose.onNodeWithText("Released template hash").performScrollTo().performTextInput("A".repeat(64))
        teaching.performScrollTo().performClick()
        compose.onNodeWithText("Released template hash").assertDoesNotExist()
        teaching.performScrollTo().performClick()
        compose.onNodeWithText("A".repeat(64)).assertExists()
    }

    @Test fun newSenderPreselectsTheOnlyReadingAndRequiresANameWithoutRenderingThePhoneNumber() {
        renderReading(newSenderState(), expandTeaching = false)
        compose.onNodeWithText("New sender").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Debit").assertExists()
        compose.onAllNodes(hasSetTextAction()).assertCountEquals(1)
        compose.onNodeWithText("Pair on this phone").assertIsNotEnabled()
        compose.onNodeWithText("Name checked by helper").performScrollTo().performTextInput("Kopa Bank")
        compose.onNodeWithText("Pair on this phone").performScrollTo().assertIsEnabled().assertHeightIsAtLeast(48.dp)
        compose.onNodeWithText("Notification titles do not prove an SMS sender. Full phone numbers are paired only on this phone.").assertExists()
        compose.onAllNodes(hasText("12025550123", substring = true) or hasContentDescription("12025550123", substring = true),
            useUnmergedTree = true).assertCountEquals(0)
        compose.onNodeWithText("Type the bank's name, for example Kopa Bank, so Marra can read this sender's alerts aloud.").assertExists()
        compose.onNodeWithText("Teach a new alert (needs a phone with Gemini Nano)").performScrollTo().performClick()
        compose.onNodeWithText("Institution verified by helper").assertExists()
        compose.onAllNodes(hasText("12025550123", substring = true) or hasContentDescription("12025550123", substring = true),
            useUnmergedTree = true).assertCountEquals(0)
    }

    @Test fun newSenderIsAbsentUnlessAnUnpairedPhoneAlertHasExactlyOneInstalledReading() {
        val eligible = newSenderState()
        val state = mutableStateOf(eligible)
        compose.setContent {
            MarraTheme {
                HelperScreen(state.value, ModelRelease.STABLE, false, onRelease = {}, onBack = {}, onPrivacy = {},
                    onQr = {}, onPermissions = {}, onNotificationAccess = {}, onFixListener = {}, onSignIn = {}, graph = graph)
            }
        }
        compose.onNodeWithText("New sender").assertExists()
        val ineligible = listOf(
            eligible.copy(observedSource = null),
            eligible.copy(observedSource = ReadingLaneFixture.source),
            eligible.copy(observedSource = obj("kind" to "sms", "originatingAddress" to "+12025550123")),
            eligible.copy(observedSource = obj("kind" to "app", "package" to "xyz.kopa.wallet")),
            eligible.copy(practice = true),
            eligible.copy(result = ReaderResult("matched", hash = ReadingLaneFixture.hash)),
            eligible.copy(result = ReaderResult("unknown")),
            eligible.copy(result = ReaderResult("unknown", hash = "F".repeat(64))),
            eligible.copy(library = null),
            newSenderState(emptyList()),
            newSenderState(listOf(ReadingLaneFixture.record, ReadingLaneFixture.record)),
        )
        for (next in ineligible) {
            compose.runOnIdle { state.value = next }
            compose.onNodeWithText("New sender").assertDoesNotExist()
            compose.onNodeWithText("Pair on this phone").assertDoesNotExist()
        }
        compose.runOnIdle { state.value = eligible }
        compose.onNodeWithText("New sender").assertExists()
    }

    @Test fun busySetupCannotPairANewSender() {
        renderReading(newSenderState().copy(busy = true), expandTeaching = false)
        compose.onNodeWithText("Name checked by helper").performScrollTo().performTextInput("Kopa Bank")
        compose.onNodeWithText("Pair on this phone").performScrollTo().assertIsNotEnabled()
    }

    @Test fun speechChoicesKeepTheArrivalDefaultAndUseTheExistingPreferenceAction() {
        compose.setContent {
            val state by graph.state.collectAsStateWithLifecycle()
            MarraTheme {
                HelperScreen(state, ModelRelease.STABLE, false, onRelease = {}, onBack = {}, onPrivacy = {},
                    onQr = {}, onPermissions = {}, onNotificationAccess = {}, onFixListener = {}, onSignIn = {}, graph = graph)
            }
        }
        compose.waitUntil(5_000) { compose.runOnIdle { graph.state.value.restored && !graph.state.value.busy } }
        compose.runOnIdle { assertEquals(ReaderPreferences(), graph.state.value.preferences) }
        compose.onNodeWithText("As soon as an alert arrives, even when locked").performScrollTo().assertIsSelected()
        compose.onNodeWithText("Only after I unlock").assertIsNotSelected().performScrollTo().performClick()
        compose.waitUntil(5_000) { compose.runOnIdle { !graph.state.value.busy && graph.state.value.preferences.onlyAfterUnlock } }
        compose.runOnIdle { assertEquals(true, graph.state.value.preferences.onlyAfterUnlock) }
        compose.onNodeWithText("Only after I unlock").assertIsSelected()
        compose.onNodeWithText("As soon as an alert arrives, even when locked").assertIsNotSelected()
        compose.onNodeWithText("As soon as an alert arrives, even when locked").performScrollTo().performClick()
        compose.waitUntil(5_000) { compose.runOnIdle { !graph.state.value.busy && !graph.state.value.preferences.onlyAfterUnlock } }
        compose.runOnIdle { assertEquals(false, graph.state.value.preferences.onlyAfterUnlock) }
        compose.onNodeWithText("As soon as an alert arrives, even when locked").assertIsSelected()
        compose.onNodeWithText("Only after I unlock").assertIsNotSelected()
    }

    @Test fun setupShowsOnlyEnglishAsSelectableAndKeepsUnpublishedClipsBehindVoiceOptions() {
        renderReading(AppState())
        compose.onNodeWithText("English").performScrollTo().assertIsEnabled()
        for (language in listOf("Hausa", "Kiswahili", "\u0939\u093f\u0928\u094d\u0926\u0940", "Fran\u00e7ais")) {
            compose.onNodeWithText(language).performScrollTo().assertIsNotEnabled()
        }
        compose.onNodeWithText("English only for now. Other languages need a native speaker's check.").assertExists()
        compose.onNodeWithText("English").assertIsSelected()
        compose.onNodeWithText("Hear English").assertExists()
        compose.onAllNodes(isSelectable() and isEnabled()).assertCountEquals(3)
        compose.onNodeWithText("Reviewed voice clips (none published yet)").assertDoesNotExist()
        compose.onNodeWithText("More voice options").performScrollTo().performClick()
        compose.onNodeWithText("Reviewed voice clips are not available yet. Marra uses the offline English voice installed on this phone.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Reviewed voice clips (none published yet)").assertDoesNotExist()
        compose.onNodeWithText("Fewer voice options").performScrollTo().performClick()
        compose.onNodeWithText("Reviewed voice clips (none published yet)").assertDoesNotExist()
    }

    @Test fun stalePairingStatusCannotHideANewSenderAfterLeavingSetup() {
        val first = newSenderState()
        val current = mutableStateOf(first)
        val open = mutableStateOf(true)
        compose.setContent {
            if (open.value) MarraTheme {
                HelperScreen(current.value, ModelRelease.STABLE, false, onRelease = {}, onBack = { open.value = false }, onPrivacy = {},
                    onQr = {}, onPermissions = {}, onNotificationAccess = {}, onFixListener = {}, onSignIn = {}, graph = graph)
            }
        }
        compose.runOnIdle { current.value = first.copy(status = "Sender paired only on this phone",
            result = ReaderResult("matched", hash = ReadingLaneFixture.hash)) }
        compose.onNodeWithText("New sender").assertDoesNotExist()
        compose.onNodeWithText("Back to reader").performScrollTo().performClick()
        compose.runOnIdle {
            current.value = current.value.copy(observedSource = obj("kind" to "sms", "originatingAddress" to "+12025550456", "originProof" to "receiver"), result = first.result)
            open.value = true
        }
        compose.onNodeWithText("New sender").performScrollTo().assertIsDisplayed()
    }

    @Test fun pairButtonCallsBindingWithTheInstalledReadingAndHidesOnlyThatAlert() {
        val f = ReadingLaneFixture
        val library = runBlocking {
            LibraryDownload(read = { path, _ -> when (path) {
                "settings/contracts" -> f.contracts
                "models/${f.modelKey}" -> f.model
                "templates/${f.hash}" -> f.parent(2)
                "retired/${f.hash}" -> null
                "readings/${f.hash}/confirmed/${f.digest}" -> f.record
                else -> error("Unexpected fixture read: $path")
            } }, page = { emptyList() }).load(listOf(f.hash), listOf("en"), emptySet()).snapshot
        }
        val values = java.util.concurrent.ConcurrentHashMap<String, String>().apply { put("library", library.toString()) }
        scope.coroutineContext.cancelChildren()
        graph.speech.close()
        graph = AppGraph(RuntimeEnvironment.getApplication(), object : DeviceStateStore {
            override fun read(name: String) = values[name]
            override fun write(name: String, value: String) { values[name] = value }
            override fun reset() { values.clear() }
        }, scope = scope)
        val open = mutableStateOf(true)
        compose.setContent {
            val state by graph.state.collectAsStateWithLifecycle()
            if (open.value) MarraTheme {
                HelperScreen(state, ModelRelease.STABLE, false, onRelease = {}, onBack = { open.value = false }, onPrivacy = {},
                    onQr = {}, onPermissions = {}, onNotificationAccess = {}, onFixListener = {}, onSignIn = {}, graph = graph)
            }
        }
        compose.waitUntil(5_000) { compose.runOnIdle { graph.state.value.restored && !graph.state.value.busy } }
        val first = requireNotNull(newSenderState().observedSource)
        compose.runOnIdle { graph.onAlert(DeviceAlert(f.text, "", first, 1800000000000L, classifyIntake(f.text)), graph.notificationPackages.intake) }
        compose.waitUntil(5_000) { compose.runOnIdle { graph.state.value.observedSource == first } }
        compose.onNodeWithText("Name checked by helper").performScrollTo().performTextInput("Kopa Bank")
        compose.onNodeWithText("Pair on this phone").performScrollTo().performClick()
        compose.waitUntil(5_000) { compose.runOnIdle { !graph.state.value.busy && graph.state.value.status == "Sender paired only on this phone" } }
        compose.runOnIdle {
            val pairing = kotlinx.serialization.json.Json.parseToJsonElement(requireNotNull(values["pairings"])) as kotlinx.serialization.json.JsonArray
            val saved = pairing.single() as JsonObject
            assertEquals(f.hash, saved.str("hash"))
            assertEquals(f.digest, saved.obj("plan").str("readingDigest"))
        }
        compose.onNodeWithText("New sender").assertDoesNotExist()
        compose.onNodeWithText("Back to reader").performScrollTo().performClick()
        val next = obj("kind" to "sms", "originatingAddress" to "+12025550456", "originProof" to "receiver")
        compose.runOnIdle { graph.onAlert(DeviceAlert(f.text.replace("1200", "1300"), "", next, 1800000060000L, classifyIntake(f.text)), graph.notificationPackages.intake) }
        compose.waitUntil(5_000) { compose.runOnIdle { graph.state.value.observedSource == next } }
        compose.runOnIdle { open.value = true }
        compose.onNodeWithText("New sender").performScrollTo().assertIsDisplayed()
    }

    @Test fun appLabelsNameCheckboxesAndTheLabelTogglesTheSelection() {
        val app = RuntimeEnvironment.getApplication()
        val packageName = "xyz.kopa.wallet"
        val info = ApplicationInfo().apply { this.packageName = packageName; nonLocalizedLabel = "Kopa Wallet" }
        shadowOf(app.packageManager).installPackage(PackageInfo().apply { this.packageName = packageName; applicationInfo = info })
        val current = mutableStateOf(AppState(observedPackages = setOf(packageName)))
        compose.setContent { MarraTheme {
            HelperScreen(current.value, ModelRelease.STABLE, false, onRelease = {}, onBack = {}, onPrivacy = {},
                onQr = {}, onPermissions = {}, onNotificationAccess = {}, onFixListener = {}, onSignIn = {}, graph = graph)
        } }
        compose.waitUntil(5_000) { compose.runOnIdle { graph.state.value.restored && !graph.state.value.busy } }
        val checkbox = compose.onNode(hasText("Kopa Wallet") and SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Checkbox))
        checkbox.performScrollTo().assertHeightIsAtLeast(48.dp).assertIsOff().performClick()
        compose.waitUntil(5_000) { compose.runOnIdle { packageName in graph.state.value.enabledPackages && !graph.state.value.busy } }
        compose.onNodeWithText(packageName, useUnmergedTree = true).assertExists()
        compose.runOnIdle { current.value = current.value.copy(enabledPackages = graph.state.value.enabledPackages) }
        checkbox.assertIsOn()
    }

    @Test fun englishRowSelectsAndStatusAnnouncesChangesPolitely() {
        renderReading(AppState(preferences = ReaderPreferences(language = "fr"), status = "Library saved for offline reading"), expandTeaching = false)
        compose.waitUntil(5_000) { compose.runOnIdle { graph.state.value.restored && !graph.state.value.busy } }
        compose.onNodeWithText("Library saved for offline reading").assert(SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, LiveRegionMode.Polite))
        compose.onNodeWithText("English").performScrollTo().assertIsNotSelected().performClick()
        compose.waitUntil(5_000) { compose.runOnIdle { graph.state.value.status == "Saved on this phone" && !graph.state.value.busy } }
        compose.runOnIdle { assertEquals("en", graph.state.value.preferences.language) }
    }

    @Test fun signedOutSetupOffersGoogleSignIn() {
        renderReading(AppState())
        compose.onNodeWithText("Sign in with Google").performScrollTo().assertIsEnabled()
        compose.onNodeWithText("Google account connected").assertDoesNotExist()
        compose.onNodeWithText("Switch account").assertDoesNotExist()
    }

    @Test fun connectedSetupOffersAccountSwitchWithoutAnEmail() {
        renderReading(AppState(signedIn = true))
        compose.onNodeWithText("Google account connected").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Switch account").performScrollTo().assertIsEnabled()
        compose.onNodeWithText("Sign in with Google").assertDoesNotExist()
        compose.onAllNodes(hasText("@", substring = true), useUnmergedTree = true).assertCountEquals(0)
    }

    @Test fun releasedLockedReadingEnablesGenerationButNotRevealBeforeTheBlindCommitment() {
        renderReading(AppState(readingTarget = ReadingLaneFixture.target(), availability = ModelAvailability.AVAILABLE, availabilityRelease = ModelRelease.STABLE))
        compose.onNodeWithText("Propose reading").performScrollTo().assertIsEnabled()
        compose.onNodeWithText("Confirm reading blind").performScrollTo().assertIsEnabled()
        compose.onNodeWithText("Reveal reading").performScrollTo().assertIsNotEnabled()
    }

    @Test fun readingActionsStayDisabledWhileBusyOrStableNanoUnavailable() {
        renderReading(AppState(readingTarget = ReadingLaneFixture.target(), busy = true))
        for (button in listOf("Propose reading", "Confirm reading blind", "Reveal reading"))
            compose.onNodeWithText(button).performScrollTo().assertIsNotEnabled()
    }

    @Test fun previewSelectionCannotOfferThePinnedStableReadingActions() {
        renderReading(AppState(readingTarget = ReadingLaneFixture.target(), availability = ModelAvailability.AVAILABLE), ModelRelease.PREVIEW)
        for (button in listOf("Propose reading", "Confirm reading blind", "Reveal reading"))
            compose.onNodeWithText(button).assertDoesNotExist()
    }

    @Test fun proposerCannotBlindConfirmAndRevealRequiresASelectedPublicTag() {
        val fixture = ReadingLaneFixture
        val pending = ReadingResult(fixture.payload, fixture.digest, InferenceOrigin.ON_DEVICE, "nano-fixture-a", "public prompt", "model")
        renderReading(AppState(readingTarget = fixture.target(), availability = ModelAvailability.AVAILABLE, availabilityRelease = ModelRelease.STABLE,
            readingProposed = true, pendingBlind = pending, proposalTags = listOf("A".repeat(64))))
        compose.onNodeWithText("Propose reading").performScrollTo().assertIsNotEnabled()
        compose.onNodeWithText("Confirm reading blind").performScrollTo().assertIsNotEnabled()
        compose.onNodeWithText("Reveal reading").performScrollTo().assertIsNotEnabled()
        compose.onNodeWithText("A".repeat(64)).performScrollTo().performClick()
        compose.onNodeWithText("Reveal reading").performScrollTo().assertIsEnabled()
    }

    @Test fun previewAvailabilityCannotEnableStableReadingGenerationAfterAReleaseSwitch() {
        renderReading(AppState(readingTarget = ReadingLaneFixture.target(), availability = ModelAvailability.AVAILABLE,
            availabilityRelease = ModelRelease.PREVIEW))
        compose.onNodeWithText("Propose reading").performScrollTo().assertIsNotEnabled()
        compose.onNodeWithText("Confirm reading blind").performScrollTo().assertIsNotEnabled()
    }

    @Test fun theServerOwnProposalGuardDisablesBlindConfirmationAfterARestart() {
        renderReading(AppState(readingTarget = ReadingLaneFixture.target(hasOwnProposal = true), availability = ModelAvailability.AVAILABLE,
            availabilityRelease = ModelRelease.STABLE))
        compose.onNodeWithText("Confirm reading blind").performScrollTo().assertIsNotEnabled()
    }

    @Test fun aReloadedBlindCommitmentDisablesProposingButAllowsBlindRecovery() {
        val blind = obj("digest" to ReadingLaneFixture.digest, "accountTag" to "B".repeat(64), "createdAt" to ReadingLaneFixture.timestamp)
        renderReading(AppState(readingTarget = ReadingLaneFixture.target(blind = blind), availability = ModelAvailability.AVAILABLE,
            availabilityRelease = ModelRelease.STABLE))
        compose.onNodeWithText("Propose reading").performScrollTo().assertIsNotEnabled()
        compose.onNodeWithText("Confirm reading blind").performScrollTo().assertIsEnabled()
    }

    @Test fun pastedCodeOpensValidatedOfflinePracticeAndCannotBeSubmittedTwice() {
        val expected = SetupQr.practice("en", "a".repeat(22))
        val selections = mutableListOf<JsonObject>()
        compose.setContent {
            MarraTheme {
                QrScanner("en", onSelection = { selection -> selections += selection; graph.setup(selection) },
                    onCancel = {}, onError = graph::message)
            }
        }
        compose.waitUntil(5_000) { graph.state.value.restored && !graph.state.value.busy }
        compose.onNode(hasSetTextAction()).performTextInput("  ${SetupQr.encode(expected)}  ")
        val submit = compose.onNodeWithText("Use setup code")
        submit.performClick()
        submit.assertIsNotEnabled()
        assertEquals(listOf(expected), selections)
        compose.waitUntil(5_000) { !graph.state.value.busy }
        val state = graph.state.value
        assertEquals(state.status, true, state.practice)
        assertEquals("debit", state.result?.kind)
        assertEquals(0, state.result?.modelCalls)
    }

    @Test fun helperShowsLabelledExistingValuesWithoutSerialisedObjectsOrPrivateExtras() {
        val hash = "a".repeat(64)
        val state = AppState(
            prepared = TeachingResult(obj("canonical" to "Kopa Bank", "source" to "paste"),
                listOf("private teaching sample"), 1, InferenceOrigin.ON_DEVICE, obj("hash" to hash)),
            observedSource = obj("kind" to "app", "package" to "xyz.kopa.wallet",
                "osMessagingPackages" to listOf("xyz.kopa.messages"), "unrecognised" to "private metadata"),
            unknownReading = UnknownReading("credit", obj("amount" to "1250", "currency" to "NGN",
                "counterparty" to "Vezqari", "reference" to null, "other" to listOf("Qelvorie"),
                "unrecognised" to "private metadata"), listOf("private phrases"), InferenceOrigin.IN_CLOUD,
                "private model version", 10, obj("policy" to "private policy")),
        )
        compose.setContent {
            MarraTheme {
                HelperScreen(state, ModelRelease.STABLE, false, onRelease = {}, onBack = {}, onPrivacy = {},
                    onQr = {}, onPermissions = {}, onNotificationAccess = {}, onFixListener = {}, onSignIn = {}, graph = graph)
            }
        }
        compose.onNodeWithText("Teach a new alert (needs a phone with Gemini Nano)").performScrollTo().performClick()
        for (line in listOf("Amount: " + displayMoney("1250", "NGN", "en"), "Other party: Vezqari",
            "Other details: Qelvorie", "App: xyz.kopa.wallet", "Messaging app: xyz.kopa.messages",
            "First contribution hash: $hash")) {
            compose.onNodeWithText(line).performScrollTo().assertIsDisplayed()
        }
        for (dump in listOf("{", "[\"", "null", "unrecognised", "private teaching sample", "private metadata",
            "private phrases", "private model version", "private policy")) {
            compose.onAllNodes(hasText(dump, substring = true), useUnmergedTree = true).assertCountEquals(0)
        }
    }
}
