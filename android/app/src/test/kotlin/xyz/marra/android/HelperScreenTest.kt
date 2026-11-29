package xyz.marra.android

import android.app.Application
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.serialization.json.JsonObject
import marra.obj
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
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
        compose.onNodeWithText("Load released template").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Propose reading").assertDoesNotExist()
        compose.onNodeWithText("Confirm reading blind").assertDoesNotExist()
        compose.onNodeWithText("Reveal reading").assertDoesNotExist()
    }

    private fun renderReading(state: AppState, release: ModelRelease = ModelRelease.STABLE) {
        compose.setContent {
            MarraTheme {
                HelperScreen(state, release, false, onRelease = {}, onBack = {}, onPrivacy = {},
                    onQr = {}, onPermissions = {}, onNotificationAccess = {}, onFixListener = {}, onSignIn = {}, graph = graph)
            }
        }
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
