package xyz.marra.android

import android.Manifest
import android.app.Activity
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.net.Uri
import android.speech.tts.TextToSpeech
import android.provider.Settings
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.fromHtml
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import marra.*
import xyz.marra.ai.*
import xyz.marra.android.setup.QrScanner
import xyz.marra.android.setup.VoiceApproval
import xyz.marra.android.ui.*
import xyz.marra.protocol.SetupQr
import xyz.marra.device.ListenerConnection

internal fun consumeSharedText(intent: Intent, restored: Boolean = false): String? {
    if (restored || intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0 || intent.action != Intent.ACTION_SEND || intent.type != "text/plain") return null
    val text = intent.getStringExtra(Intent.EXTRA_TEXT) ?: return null
    intent.removeExtra(Intent.EXTRA_TEXT)
    return text
}

internal fun keepAwakeMaker(manufacturer: String, brand: String): String? {
    val maker = "${manufacturer.lowercase()} ${brand.lowercase()}"
    return when {
        listOf("xiaomi", "redmi", "poco").any { maker.contains(it) } -> "xiaomi"
        listOf("tecno", "infinix", "itel", "oppo", "realme", "oneplus", "vivo", "iqoo", "huawei", "honor")
            .any { maker.contains(it) } -> "other"
        else -> null
    }
}

internal fun Activity.setReaderShowWhenLocked(show: Boolean) {
    if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(show)
    else if (show) window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED)
    else window.clearFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED)
}

internal fun alertPermissions(): List<String> = buildList {
    if (Build.VERSION.SDK_INT >= 33) add(Manifest.permission.POST_NOTIFICATIONS)
    if (BuildConfig.FLAVOR != "production") add(Manifest.permission.RECEIVE_SMS)
}

internal fun Activity.alertPermissionsNeedSettings(): Boolean {
    val requested = getSharedPreferences("alert-permissions", Context.MODE_PRIVATE)
    return alertPermissions().any { permission ->
        checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED &&
            requested.getBoolean(permission, false) && !shouldShowRequestPermissionRationale(permission)
    } || (!getSystemService(android.app.NotificationManager::class.java).areNotificationsEnabled() &&
        (Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED))
}

class MainActivity : ComponentActivity() {
    private val graph get() = (application as MarraApplication).graph
    private val locked = mutableStateOf(true)
    private var permissionRevision by mutableIntStateOf(0)
    private var voice: VoiceApproval? = null
    private val lockReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) { updateLock() }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setReaderShowWhenLocked(false)
        updateLock()
        val filter = IntentFilter().apply { addAction(Intent.ACTION_SCREEN_OFF); addAction(Intent.ACTION_USER_PRESENT) }
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(lockReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            registerReceiver(lockReceiver, filter)
        }
        consumeSharedText(intent, savedInstanceState != null)?.let(graph::share)
        setContent {
            val state by graph.state.collectAsStateWithLifecycle()
            MarraTheme { key(state.localDataGeneration) { App(state) } }
        }
    }

    override fun onResume() { super.onResume(); updateLock(); permissionRevision++; graph.refreshVoice(); ListenerConnection.requestIfNeeded(this) }
    override fun onPause() {
        voice?.close(); voice = null
        graph.cancelReviews()
        super.onPause()
    }
    override fun onDestroy() { unregisterReceiver(lockReceiver); voice?.close(); super.onDestroy() }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); updateLock(); consumeSharedText(intent)?.let(graph::share) }
    private fun updateLock() { locked.value = getSystemService(KeyguardManager::class.java).isDeviceLocked }

    @Composable
    private fun App(state: AppState) {
        val listenerConnected by ListenerConnection.connected.collectAsStateWithLifecycle()
        var route by rememberSaveable { mutableStateOf("reader") }
        var release by rememberSaveable { mutableStateOf(ModelRelease.STABLE) }
        var policyOpen by rememberSaveable { mutableStateOf(false) }
        val scope = rememberCoroutineScope()
        val permissions = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { permissionRevision++ }
        val needsPermissionSettings = alertPermissionsNeedSettings()
        val isLocked = locked.value
        SideEffect { setReaderShowWhenLocked(route == "reader" && state.restored && !state.preferences.onlyAfterUnlock) }
        LaunchedEffect(isLocked) { if (isLocked) { route = "reader"; policyOpen = false; graph.cancelReviews(); voice?.close(); voice = null } }
        BackHandler(route != "reader" && !isLocked) { route = if (route == "qr") "helper" else "reader" }
        when (if (isLocked) "reader" else route) {
            "helper" -> HelperScreen(state, release, listenerConnected, onRelease = { release = it },
                onPrivacy = { policyOpen = true },
                onBack = { route = "reader" }, onQr = { route = "qr" }, onPermissions = {
                    if (alertPermissionsNeedSettings()) {
                        startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
                    } else {
                        val wanted = alertPermissions().filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
                        getSharedPreferences("alert-permissions", Context.MODE_PRIVATE).edit().apply {
                            for (permission in wanted) putBoolean(permission, true)
                        }.apply()
                        permissions.launch(wanted.toTypedArray())
                    }
                }, onNotificationAccess = { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) },
                onFixListener = {
                    if (ListenerConnection.accessGranted(this)) ListenerConnection.requestIfNeeded(this)
                    else startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                },
                onSignIn = { graph.signInGoogle(this) }, graph = graph, permissionSettingsRequired = needsPermissionSettings, permissionRevision = permissionRevision)
            "qr" -> QrScanner(state.preferences.language, onSelection = {
                if (state.localDataGeneration == graph.state.value.localDataGeneration) { graph.setup(it); route = "reader" }
            },
                onCancel = { route = "helper" }, onError = graph::message)
            "proof" -> ProofScreen(state) { route = "reader" }
            else -> ReaderScreen(if (isLocked && state.preferences.onlyAfterUnlock) null else state.result,
                state.preferences.language, isLocked, state.practice, state.voiceReady,
                onReplay = graph::replay, onHelper = { route = "helper" }, onProof = { route = "proof" })
        }
        val request = state.review
        if (policyOpen && !isLocked) PrivacyPolicy { policyOpen = false }
        else if (request != null && !isLocked) AlertDialog(
            onDismissRequest = { if (request.voice) graph.answerVoice(UnknownConsent(request.payload, false, false)) else graph.answerReview(false) },
            title = { Text(request.title) },
            text = { Column(Modifier.heightIn(max = 400.dp).verticalScroll(rememberScrollState())) {
                Text("${request.bytes} application JSON bytes", style = MaterialTheme.typography.bodyMedium)
                Text(request.payload, fontFamily = FontFamily.Monospace, style = MaterialTheme.typography.bodyMedium)
                if (request.voice) Text("An offline voice will ask permission. Say yes to send these bytes.")
                TextButton(onClick = { voice?.close(); voice = null; policyOpen = true }) { Text("Privacy policy") }
            } },
            confirmButton = {
                TextButton(onClick = {
                    if (request.voice) {
                        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                            graph.answerVoice(UnknownConsent(request.payload, false, false))
                            graph.message("Allow microphone access, then try the unknown alert again.")
                            permissions.launch(arrayOf(Manifest.permission.RECORD_AUDIO))
                        } else scope.launch {
                            voice?.close()
                            val current = VoiceApproval(this@MainActivity, graph.speech, graph::message)
                            voice = current
                            val consent = current.requestConsent(request.payload,
                                "Only the blanks shown will leave this phone. The alert values stay here. Say yes to send this request, or no to keep it private.")
                            if (!locked.value && !policyOpen) graph.answerVoice(consent) else graph.answerVoice(UnknownConsent(request.payload, false, false))
                        }
                    } else graph.answerReview(true)
                }) { Text(if (request.voice) "Hear request" else "Send") }
            },
            dismissButton = { TextButton(onClick = {
                if (request.voice) graph.answerVoice(UnknownConsent(request.payload, false, false)) else graph.answerReview(false)
            }) { Text("Keep private") } },
        )
    }
}

@Composable
internal fun HelperScreen(
    state: AppState, release: ModelRelease, listenerConnected: Boolean, onRelease: (ModelRelease) -> Unit, onBack: () -> Unit,
    onPrivacy: () -> Unit, onQr: () -> Unit, onPermissions: () -> Unit, onNotificationAccess: () -> Unit, onFixListener: () -> Unit, onSignIn: () -> Unit, graph: AppGraph,
    permissionSettingsRequired: Boolean = false, permissionRevision: Int = 0,
) {
    val strings = readerResources(state.preferences.language)
    val context = LocalContext.current
    val lifecycleState by androidx.lifecycle.compose.LocalLifecycleOwner.current.lifecycle.currentStateFlow.collectAsStateWithLifecycle()
    val permissionsAllowed = remember(lifecycleState, permissionRevision) {
        context.getSystemService(android.app.NotificationManager::class.java).areNotificationsEnabled() &&
            (BuildConfig.FLAVOR == "production" || context.checkSelfPermission(Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED)
    }
    val notificationAccess = remember(lifecycleState, listenerConnected) { ListenerConnection.accessGranted(context) }
    var alertAccessAttempted by rememberSaveable { mutableStateOf(false) }
    val restrictedSettingsGuidance = if (BuildConfig.FLAVOR == "sideload" && Build.VERSION.SDK_INT >= 33)
        "If Android says Restricted setting: on Marra's app page, tap the three dots, then Allow restricted settings." else null
    var existingHash by remember { mutableStateOf("") }
    var readingHash by remember { mutableStateOf("") }
    var pasted by remember { mutableStateOf("") }
    var institution by remember { mutableStateOf("") }
    var selectedHash by remember { mutableStateOf("") }
    var selectedDigest by remember { mutableStateOf("") }
    var selectedTag by remember(state.readingTarget?.member, state.readingTarget?.hash, state.pendingBlind?.digest) { mutableStateOf("") }
    var teachingOpen by rememberSaveable { mutableStateOf(false) }
    var installedVoicesOpen by rememberSaveable { mutableStateOf(false) }
    val installedReadings = state.library?.array("templates")?.flatMap { value ->
        val template = value as JsonObject
        template.array("readings").map { template.str("hash") to it as JsonObject }
    }.orEmpty()
    val localSource = state.observedSource?.let { identifySource(it).str("status") == "local" } == true
    val newReading = installedReadings.filter { it.first == state.result?.hash }.singleOrNull()
    var senderName by remember(state.observedSource, state.result) { mutableStateOf("") }
    val pairedHere = state.observedSource == state.pairedObservedSource && state.result?.hash == state.pairedResultHash
    Column(Modifier.fillMaxSize().safeDrawingPadding().verticalScroll(rememberScrollState()).padding(Counterfoil.gutter),
        verticalArrangement = Arrangement.spacedBy(12.dp)) {
        TextButton(onClick = onBack, modifier = Modifier.heightIn(min = 48.dp)) { Text("Back to reader") }
        Text("Set up this phone", style = MaterialTheme.typography.headlineLarge)
        if (localSource && !state.practice && state.result?.status == "unknown" && newReading != null && !pairedHere) {
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("New sender", style = MaterialTheme.typography.titleLarge)
                    Text("Banks rarely text from ordinary phone numbers. Pair a number only if you know whose it is.")
                    Text(newReading.second.obj("payload").str("kind").replace('_', ' ').replaceFirstChar(Char::uppercase))
                    Text("Type the bank's name, for example Kopa Bank, so Marra can read this sender's alerts aloud.")
                    OutlinedTextField(senderName, { senderName = it }, label = { Text("Name checked by helper") }, modifier = Modifier.fillMaxWidth())
                    Button(onClick = { graph.bindObserved(newReading.first, newReading.second.str("digest"), senderName) },
                        enabled = !state.busy && senderName.isNotBlank(), modifier = Modifier.heightIn(min = 48.dp)) { Text("Pair on this phone") }
                    Text("Notification titles do not prove an SMS sender. Full phone numbers are paired only on this phone.")
                }
            }
        }
        Text("1. Let Marra speak and show alerts", style = MaterialTheme.typography.titleLarge)
        Text(if (permissionsAllowed) "Allowed" else "Not yet")
        if (permissionSettingsRequired) Text(if (BuildConfig.FLAVOR == "production") "Turn on notifications in app settings." else "Turn on notifications and SMS in app settings.")
        if (permissionSettingsRequired && restrictedSettingsGuidance != null) Text(restrictedSettingsGuidance)
        OutlinedButton(onClick = onPermissions, modifier = Modifier.heightIn(min = 48.dp)) {
            Text(if (permissionSettingsRequired) "Open app settings" else if (BuildConfig.FLAVOR == "production") "Allow alerts and speech" else "Allow alerts, SMS and speech")
        }
        Text("2. Let Marra hear alerts on this phone", style = MaterialTheme.typography.titleLarge)
        Text(if (listenerConnected) "On" else "Off")
        OutlinedButton(onClick = {
            alertAccessAttempted = true
            if (!listenerConnected && notificationAccess) onFixListener() else onNotificationAccess()
        },
            modifier = Modifier.heightIn(min = 48.dp)) { Text("Open alert access") }
        if (alertAccessAttempted && !notificationAccess && restrictedSettingsGuidance != null) Text(restrictedSettingsGuidance)
        if (state.observedPackages.isNotEmpty()) Text("Read alerts from these apps")
        for (packageName in state.observedPackages.sorted()) {
            val label = remember(packageName) {
                try { context.packageManager.getApplicationLabel(context.packageManager.getApplicationInfo(packageName, 0)).toString() }
                catch (_: PackageManager.NameNotFoundException) { packageName }
            }
            Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).toggleable(
                value = packageName in state.enabledPackages, enabled = !state.busy, role = Role.Checkbox,
                onValueChange = { checked ->
                    graph.setPreferences(state.preferences.onlyAfterUnlock, state.preferences.language,
                        if (checked) state.enabledPackages + packageName else state.enabledPackages - packageName)
                },
            )) {
                Checkbox(packageName in state.enabledPackages, enabled = !state.busy, onCheckedChange = null)
                Column(Modifier.weight(1f).padding(top = 12.dp)) {
                    Text(label)
                    if (label != packageName) Text(packageName, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        Text("3. Get the alert library", style = MaterialTheme.typography.titleLarge)
        Text(state.syncTime?.let { "Saved, ${it.substringBefore('T')}" } ?: "Not downloaded")
        Button(onClick = { graph.sync() }, enabled = !state.busy, modifier = Modifier.heightIn(min = 48.dp)) { Text("Get the alert library") }
        TextButton(onClick = onQr, enabled = !state.busy, modifier = Modifier.heightIn(min = 48.dp)) { Text("Scan or paste a helper's code") }
        Text("4. Try a practice alert", style = MaterialTheme.typography.titleLarge)
        OutlinedButton(onClick = { graph.practice(); onBack() }, enabled = !state.busy, modifier = Modifier.heightIn(min = 48.dp)) {
            Text(strings.getString(R.string.setup_try_practice))
        }
        keepAwakeMaker(Build.MANUFACTURER, Build.BRAND)?.let { maker ->
            val appPage = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
            val openAppPage: () -> Unit = {
                try { context.startActivity(appPage) }
                catch (_: ActivityNotFoundException) { graph.message("Open Settings, then Apps, then Marra.") }
                catch (_: SecurityException) { graph.message("Open Settings, then Apps, then Marra.") }
            }
            Text("5. Keep Marra awake", style = MaterialTheme.typography.titleLarge)
            Text(if (maker == "xiaomi") "This phone stops closed apps. Turn on Autostart (or Background autostart) for Marra, then set Battery saver to No restrictions."
                else "Allow Marra to start by itself and remove its battery limits.")
            OutlinedButton(onClick = openAppPage, modifier = Modifier.heightIn(min = 48.dp)) {
                Text("Open Marra's app page")
            }
            if (maker == "xiaomi") TextButton(onClick = {
                try {
                    context.startActivity(Intent().setClassName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"))
                } catch (_: ActivityNotFoundException) { openAppPage() }
                catch (_: SecurityException) { openAppPage() }
            }, modifier = Modifier.heightIn(min = 48.dp)) { Text("Open the autostart list") }
            Text("Check: close Marra, lock this phone, text it from another phone. Marra should speak.")
        }
        Text(state.status, Modifier.semantics { liveRegion = LiveRegionMode.Polite })
        if (state.busy) LinearProgressIndicator(Modifier.fillMaxWidth())
        RestoreReset(state.restoreFailed, state.busy) { graph.resetLocalState(confirmed = true) }
        HorizontalDivider()
        Text("When should Marra speak?", style = MaterialTheme.typography.titleLarge)
        for (afterUnlock in listOf(false, true)) Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).selectable(
            selected = state.preferences.onlyAfterUnlock == afterUnlock, enabled = !state.busy, role = Role.RadioButton,
            onClick = { graph.setPreferences(afterUnlock, state.preferences.language) },
        )) {
            RadioButton(selected = state.preferences.onlyAfterUnlock == afterUnlock, onClick = null, enabled = !state.busy)
            Text(if (afterUnlock) "Only after I unlock" else "As soon as an alert arrives, even when locked", Modifier.weight(1f).padding(top = 12.dp))
        }
        Text("Voice: ${if (state.voiceReady) "Ready" else "Missing"}", style = MaterialTheme.typography.titleLarge)
        if (!state.voiceReady) {
            Text("Marra needs an offline English voice to speak.")
            OutlinedButton(onClick = {
                try { context.startActivity(Intent("com.android.settings.TTS_SETTINGS")) }
                catch (_: ActivityNotFoundException) {
                    try { context.startActivity(Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA)) }
                    catch (_: ActivityNotFoundException) {
                        try { context.startActivity(Intent(Settings.ACTION_SETTINGS)) }
                        catch (_: ActivityNotFoundException) { graph.message("Open Android Settings, then Text-to-speech.") }
                    }
                }
            }, modifier = Modifier.heightIn(min = 48.dp)) { Text("Open voice settings") }
        }
        TextButton(onClick = { installedVoicesOpen = !installedVoicesOpen }, modifier = Modifier.heightIn(min = 48.dp)) {
            Text(if (installedVoicesOpen) "Hide installed voices" else "Show installed voices")
        }
        if (installedVoicesOpen) {
            val voices = graph.speech.voiceInventory()
            if (voices.isEmpty()) Text("No voices reported by Android.", style = MaterialTheme.typography.bodyMedium)
            else Column(verticalArrangement = Arrangement.spacedBy(Counterfoil.space)) {
                for (installed in voices) Text(
                    "${installed.name} · ${installed.locale.language} · ${if (installed.isNetworkConnectionRequired) "Network required" else "Local"}",
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
        }
        Text("Language", style = MaterialTheme.typography.titleLarge)
        Text("English only for now. Other languages need a native speaker's check.")
        for (language in SetupQr.languages) {
            val spoken = language == "en" || graph.speech.hasReviewedClip(language, "private-message")
            Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).selectable(
                selected = state.preferences.language == language, enabled = !state.busy && spoken, role = Role.RadioButton,
                onClick = { graph.setPreferences(state.preferences.onlyAfterUnlock, language) },
            )) {
                RadioButton(selected = state.preferences.language == language, enabled = !state.busy && spoken, onClick = null)
                Text(mapOf("en" to "English", "ha" to "Hausa", "sw" to "Kiswahili", "hi" to "हिन्दी", "fr" to "Français").getValue(language), Modifier.weight(1f).padding(top = 12.dp))
            }
        }
        TextButton(onClick = { graph.previewLanguage(state.preferences.language) }, enabled = !state.busy,
            modifier = Modifier.heightIn(min = 48.dp)) {
            Text("Hear " + mapOf("en" to "English", "ha" to "Hausa", "sw" to "Kiswahili", "hi" to "हिन्दी", "fr" to "Français").getValue(state.preferences.language))
        }
        var voiceOptions by rememberSaveable { mutableStateOf(false) }
        TextButton(onClick = { voiceOptions = !voiceOptions }, modifier = Modifier.heightIn(min = 48.dp)) { Text(if (voiceOptions) "Fewer voice options" else "More voice options") }
        if (voiceOptions) Text("Reviewed voice clips are not available yet. Marra uses the offline English voice installed on this phone.")
        HorizontalDivider()
        TextButton(onClick = { teachingOpen = !teachingOpen }, modifier = Modifier.heightIn(min = 48.dp)) {
            Text("Teach a new alert (needs a phone with Gemini Nano)")
        }
        if (teachingOpen) {
            Row {
                for (option in ModelRelease.entries) TextButton(onClick = { onRelease(option) }, enabled = !state.busy) {
                    Text(if (release == option) "${option.name} selected" else option.name)
                }
            }
            OutlinedButton(onClick = { graph.checkModel(release) }, enabled = !state.busy) { Text("Check model availability") }
            if (state.availability == ModelAvailability.UNAVAILABLE)
                Text("This phone has no usable on-device model. Marra will not send alerts to a cloud model. This phone can still read alerts.")
            if (state.availability in listOf(ModelAvailability.DOWNLOADABLE, ModelAvailability.DOWNLOADING))
                Button(onClick = { graph.downloadModel(release) }, enabled = !state.busy) { Text("Download model") }
            Text("${state.source}${state.model?.let { " · $it" } ?: ""}", style = MaterialTheme.typography.titleMedium)
            if (state.signedIn) Text("Google account connected")
            OutlinedButton(onClick = onSignIn, enabled = !state.busy) { Text(if (state.signedIn) "Switch account" else "Sign in with Google") }
            Text("${state.sampleCount} distinct alerts from this source are in memory. Four are required.")
            if (state.availability == ModelAvailability.AVAILABLE) {
                Button(onClick = { graph.prepareObserved(release) }, enabled = !state.busy && state.sampleCount >= 4) { Text("Prepare observed alerts") }
                OutlinedTextField(existingHash, { existingHash = it }, label = { Text("Existing hash to confirm") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(pasted, { pasted = it }, label = { Text("Four alerts, separated by a blank line") }, minLines = 4, modifier = Modifier.fillMaxWidth())
                OutlinedButton(onClick = { graph.preparePaste(pasted.split(Regex("\\n\\s*\\n")).filter { it.isNotBlank() }, existingHash, release) },
                    enabled = !state.busy && existingHash.isNotBlank()) { Text("Prepare pasted confirmation") }
            }
            state.prepared?.let { prepared ->
                Text("Kept here: ${prepared.copiedValueCount} copied values")
                Text("First contribution hash: ${prepared.commitDisclosure.str("hash")}")
                Text(prepared.prepared.str("canonical").replace(US, " [blank] ").replace(RS, "\n"))
                if (prepared.prepared.stringOrNull("source") != "paste")
                    Button(onClick = { graph.commitPrepared(startNew = true) }, enabled = !state.busy) { Text("Start a new hash commitment") }
                OutlinedButton(onClick = { graph.commitPrepared() }, enabled = !state.busy) { Text("Join a known commitment") }
                OutlinedButton(onClick = graph::votePrepared, enabled = !state.busy) { Text("Review typing vote") }
            }
            HorizontalDivider()
            Text("Readings for a released template", style = MaterialTheme.typography.titleLarge)
            OutlinedTextField(readingHash, { readingHash = it }, label = { Text("Released template hash") }, modifier = Modifier.fillMaxWidth())
            OutlinedButton(onClick = { graph.loadReading(readingHash.trim().uppercase()) }, enabled = !state.busy && readingHash.isNotBlank()) {
                Text("Load released template")
            }
            state.readingTarget?.let { target ->
                Text("Released hash: ${target.hash}", fontFamily = FontFamily.Monospace)
                OutlinedButton(onClick = graph::loadConfirmedReadings, enabled = !state.busy) { Text("Load confirmed readings") }
                if (release == ModelRelease.STABLE) {
                    val available = !state.busy && state.availability == ModelAvailability.AVAILABLE && state.availabilityRelease == ModelRelease.STABLE
                    Button(onClick = graph::proposeReading, enabled = available && !target.hasOwnProposal && !state.readingProposed && target.blind == null && state.pendingBlind == null) {
                        Text("Propose reading")
                    }
                    OutlinedButton(onClick = graph::confirmReadingBlind, enabled = available && !target.hasOwnProposal && !state.readingProposed && state.pendingBlind == null) {
                        Text("Confirm reading blind")
                    }
                    if (state.pendingBlind != null) {
                        OutlinedButton(onClick = { graph.refreshProposalTags() }, enabled = !state.busy) { Text("Refresh proposal tags") }
                        for (tag in state.proposalTags) Row(Modifier.fillMaxWidth().selectable(
                            selected = selectedTag == tag, enabled = !state.busy, role = Role.RadioButton, onClick = { selectedTag = tag },
                        ).padding(vertical = 4.dp)) {
                            RadioButton(selected = selectedTag == tag, onClick = null, enabled = !state.busy)
                            Text(tag, Modifier.weight(1f).padding(top = 12.dp), fontFamily = FontFamily.Monospace)
                        }
                    }
                    OutlinedButton(onClick = { graph.revealReading(selectedTag) },
                        enabled = !state.busy && state.pendingBlind != null && selectedTag in state.proposalTags) { Text("Reveal reading") }
                }
            }
            if (NativeUnknownRelease.permits(release))
                OutlinedButton(onClick = { graph.readUnknown(release) }, enabled = !state.busy && state.original != null && !state.practice) { Text("Read an unknown alert privately") }
            else Text("Unknown-alert reading is switched off in this build.")
            state.unknownReading?.let { reading ->
                Text("Unconfirmed private reading", style = MaterialTheme.typography.titleLarge)
                Text("Alert type: ${reading.kind.replace('_', ' ').replaceFirstChar(Char::uppercase)}")
                val origin = when (reading.origin) {
                    InferenceOrigin.ON_DEVICE -> "On this phone"
                    InferenceOrigin.IN_CLOUD -> "In the cloud"
                    InferenceOrigin.UNKNOWN -> "Unknown"
                }
                Text("Reading made: $origin")
                LocalReadingFields(reading.localFields, state.preferences.language)
                Text("Values filled on this phone. This result cannot be published as trusted.")
            }
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Bind this sender", style = MaterialTheme.typography.titleLarge)
                state.observedSource?.let { source ->
                    when (source.stringOrNull("kind")) {
                        "sms" -> Text("Source: SMS")
                        "app" -> Text("Source: App notification")
                        "paste" -> Text("Source: Pasted alert")
                    }
                    source.stringOrNull("package")?.let { Text("App: $it") }
                    when (source.stringOrNull("originProof")) {
                        "receiver" -> Text("Sender information: Android SMS receiver")
                        "p4" -> Text("Sender information: P4")
                    }
                    (source["osMessagingPackages"] as? JsonArray)?.forEach { item ->
                        (item as? JsonPrimitive)?.takeIf { it.isString }?.let { Text("Messaging app: ${it.content}") }
                    }
                }

                val serverReadings = state.readingTarget?.let { target -> state.confirmedReadings.map { target.hash to it } }.orEmpty()
                for ((hash, record) in (installedReadings + serverReadings).distinctBy { it.first to it.second.str("digest") }) {
                    val digest = record.str("digest")
                    Row {
                        RadioButton(selectedHash == hash && selectedDigest == digest,
                            onClick = { selectedHash = hash; selectedDigest = digest }, enabled = !state.busy)
                        Text("${record.obj("payload").str("kind")} · ${hash.take(10)}", Modifier.padding(top = 12.dp))
                    }
                }
                OutlinedTextField(institution, { institution = it }, label = { Text("Institution verified by helper") }, modifier = Modifier.fillMaxWidth())
                Button(onClick = { graph.bindObserved(selectedHash, selectedDigest, institution) }, enabled = !state.busy && selectedHash.isNotEmpty() && institution.isNotBlank()) {
                    Text("Confirm sender binding")
                }
                Text("Notification titles do not prove an SMS sender. Full phone numbers are paired only on this phone.")
            }
        }
        HorizontalDivider()
        Text(if (BuildConfig.USE_EMULATORS) "Firebase emulators · demo-marra-android" else "Marra ${BuildConfig.VERSION_NAME}", style = MaterialTheme.typography.bodyMedium)
        TextButton(onClick = onPrivacy, modifier = Modifier.heightIn(min = 48.dp)) { Text("Privacy policy") }
        var confirmClear by rememberSaveable { mutableStateOf(false) }
        OutlinedButton(onClick = { confirmClear = true }, enabled = state.restored && !state.clearingLocalData,
            modifier = Modifier.heightIn(min = 48.dp)) { Text(strings.getString(R.string.clear_local_data)) }
        if (confirmClear) AlertDialog(
            onDismissRequest = { confirmClear = false },
            title = { Text(strings.getString(R.string.clear_local_data_question)) },
            text = { Text(strings.getString(R.string.clear_local_data_detail), Modifier.verticalScroll(rememberScrollState())) },
            confirmButton = {
                TextButton(onClick = {
                    confirmClear = false
                    existingHash = ""
                    readingHash = ""
                    pasted = ""
                    institution = ""
                    selectedHash = ""
                    selectedDigest = ""
                    graph.clearLocalData(confirmed = true)
                }, modifier = Modifier.heightIn(min = 48.dp)) { Text(strings.getString(R.string.clear_data_confirm)) }
            },
            dismissButton = { TextButton(onClick = { confirmClear = false }, modifier = Modifier.heightIn(min = 48.dp)) {
                Text(strings.getString(R.string.setup_cancel))
            } },
        )
    }
}

@Composable
private fun LocalReadingFields(fields: JsonObject, language: String) {
    val currency = fields.stringOrNull("currency")
    for ((key, label) in mapOf("amount" to "Amount", "currency" to "Currency", "direction" to "Direction",
        "counterparty" to "Other party", "balance" to "Balance", "date" to "Date", "reference" to "Reference",
        "account" to "Account", "holderName" to "Account holder", "time" to "Time", "fee" to "Fee",
        "availableBalance" to "Available balance", "phone" to "Phone", "branch" to "Branch")) {
        val value = fields.stringOrNull(key) ?: continue
        val shown = when {
            key in listOf("amount", "fee", "balance", "availableBalance") && currency != null -> displayMoney(value, currency, language)
            key == "direction" -> when (value) { "credit" -> "Incoming"; "debit" -> "Outgoing"; else -> "Unspecified" }
            else -> value
        }
        Text("$label: $shown")
    }
    (fields["other"] as? JsonArray)?.forEach { item ->
        (item as? JsonPrimitive)?.takeIf { it.isString }?.let { Text("Other details: ${it.content}") }
    }
}

@Composable
private fun PrivacyPolicy(onDismiss: () -> Unit) {
    val context = LocalContext.current
    val uriHandler = LocalUriHandler.current
    val paragraphs = remember(context, uriHandler, onDismiss) {
        val html = context.assets.open("privacy-policy.html").bufferedReader(Charsets.UTF_8).use { it.readText() }
        val document = AnnotatedString.fromHtml(html.substringAfter("<body>").substringBefore("</body>"),
            linkStyles = TextLinkStyles(style = SpanStyle(textDecoration = TextDecoration.Underline)),
            linkInteractionListener = { link ->
                if (link is LinkAnnotation.Url) {
                    if (link.url == "/privacy") onDismiss()
                    else if (link.url.startsWith("https://")) {
                        try { uriHandler.openUri(link.url) }
                        catch (_: IllegalArgumentException) {
                            Toast.makeText(context, "No browser is available to open this link.", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            })
        buildList {
            var start = 0
            for (line in document.text.lineSequence()) {
                if (line.isNotBlank()) add(document.subSequence(start, start + line.length))
                start += line.length + 1
            }
        }
    }
    AlertDialog(onDismissRequest = onDismiss, modifier = Modifier.padding(horizontal = Counterfoil.gutter),
        properties = DialogProperties(usePlatformDefaultWidth = false),
        text = { Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            for (paragraph in paragraphs) Text(paragraph)
        } },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Close") } })
}

@Composable
internal fun RestoreReset(restoreFailed: Boolean, busy: Boolean, onReset: () -> Unit) {
    if (!restoreFailed) return
    var confirming by rememberSaveable { mutableStateOf(false) }
    OutlinedButton(onClick = { confirming = true }, enabled = !busy) { Text("Reset this phone") }
    if (confirming) AlertDialog(
        onDismissRequest = { confirming = false },
        title = { Text("Reset this phone?") },
        text = { Text("This erases the library, preferences, sender pairings and balance saved on this phone, then syncs the public library again.") },
        confirmButton = {
            TextButton(onClick = { confirming = false; onReset() }, enabled = !busy) { Text("Erase and resync") }
        },
        dismissButton = { TextButton(onClick = { confirming = false }) { Text("Cancel") } },
    )
}

@Composable
private fun ProofScreen(state: AppState, onBack: () -> Unit) {
    Column(Modifier.fillMaxSize().safeDrawingPadding().verticalScroll(rememberScrollState()).padding(Counterfoil.gutter),
        verticalArrangement = Arrangement.spacedBy(16.dp)) {
        TextButton(onClick = onBack) { Text("Back to reader") }
        Text("On this phone", style = MaterialTheme.typography.headlineLarge)
        Text(state.source, style = MaterialTheme.typography.titleLarge)
        state.model?.let { Text(it) }
        Text("Reader model calls per alert: 0")
        Text("Model generation attempts this session: ${state.modelCalls}")
        Text("Alerts read here this session: ${state.reads}")
        Text("Outbound application JSON bytes this session: ${state.outboundBytes}")
        Text("Last sync: ${state.syncTime ?: "No library downloaded"}")
        Text("If a reading is taken back, this phone finds out the next time it is online.")
        Text("Two accounts can confirm a shape. That does not prove an institution sent this message.")
        state.original?.let { Text("Original message", style = MaterialTheme.typography.titleLarge); Text(it) }
        if (state.result?.status == "secret") Text("Code hidden. Tell no one.")
        state.result?.hash?.let { Text(it, fontFamily = FontFamily.Monospace) }
        Text(state.status)
    }
}
