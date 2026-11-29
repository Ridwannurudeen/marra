package xyz.marra.b2

import android.content.Context
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.util.AtomicFile
import android.util.Base64
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.ai.InferenceMode
import com.google.firebase.ai.InferenceSource
import com.google.firebase.ai.OnDeviceConfig
import com.google.firebase.ai.OnDeviceModelOption
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.PublicPreviewAPI
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.appcheck.FirebaseAppCheck
import java.io.File
import java.security.MessageDigest
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.tasks.await
import kotlinx.serialization.json.*
import marra.obj
import org.junit.Test
import org.junit.runner.RunWith
import xyz.marra.ai.UnknownDecision
import xyz.marra.ai.FirebaseNanoSdk
import xyz.marra.ai.ModelRelease
import xyz.marra.ai.firebaseAISchema
import xyz.marra.android.BuildConfig
import xyz.marra.android.MarraApplication
import xyz.marra.android.MainActivity

@OptIn(PublicPreviewAPI::class)
@RunWith(AndroidJUnit4::class)
class NativeB2CaptureTest {
    @Test fun capture() {
        val args = InstrumentationRegistry.getArguments()
        acknowledgedB2Capture(args.getString("nativeB2Ack")) { runCapture(args) }
    }

    private fun runCapture(args: Bundle) {
        try {
            runBlocking {
                val instrumentation = InstrumentationRegistry.getInstrumentation()
                val target = instrumentation.targetContext
                val test = instrumentation.context
                val variant = BuildConfig.FLAVOR + "Release"
                require(!BuildConfig.DEBUG && !BuildConfig.USE_EMULATORS && BuildConfig.BUILD_TYPE == "release" &&
                    variant in setOf("productionRelease", "sideloadRelease") && args.getString("variant") == variant &&
                    target.packageName == "xyz.marra.android" && test.packageName == "xyz.marra.android.test" &&
                    (target.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) == 0)
                val id = requireNotNull(args.getString("runId"))
                require(Regex("[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}").matches(id))
                val stage = requireNotNull(args.getString("modelRelease"))
                require(stage in setOf("STABLE", "PREVIEW"))
                fun digestArg(name: String) = requireNotNull(args.getString(name)).also { require(Regex("[0-9a-f]{64}").matches(it)) }
                val source = digestArg("sourceSha256")
                val signer = digestArg("signerSha256")
                val targetArtifact = artifact(target, digestArg("targetApkSha256"), signer)
                val testArtifact = artifact(test, digestArg("testApkSha256"), signer)
                val project = BuildConfig.FIREBASE_PROJECT_ID
                require(Regex("[a-z][a-z0-9-]{4,28}[a-z0-9]").matches(project) && project != "marra-placeholder" && !project.startsWith("demo-"))
                val config = b2Hash(JsonArray(listOf(variant, target.packageName, project, BuildConfig.FIREBASE_PROJECT_NUMBER,
                    BuildConfig.FIREBASE_APP_ID, BuildConfig.FIREBASE_API_KEY, "play-integrity").map(::JsonPrimitive)).toString().toByteArray())
                require(config == digestArg("configSha256"))
                fun asset(name: String) = test.assets.open(name).bufferedReader(Charsets.UTF_8).use { Json.parseToJsonElement(it.readText()) }
                val schema = asset("unknown-schema.json").jsonObject
                val markers = asset("unknown-markers.json").jsonObject
                val fixture = asset("frozen-t1.json").jsonObject
                require(fixture.getValue("sources").jsonObject[variant] == JsonPrimitive(source))
                val harness = fixture.getValue("harnessSha256").jsonPrimitive.content
                val cases = fixture.getValue("cases").jsonArray.map { item ->
                    val row = item.jsonObject
                    val caseId = row.getValue("caseId").jsonPrimitive.content
                    val shape = row.getValue("shape").jsonPrimitive.content
                    require(markers[caseId] == JsonPrimitive(shape))
                    caseId to B2Bodies.plantedShape(row.getValue("text").jsonPrimitive.content, shape)
                }
                require(cases.size == 25 && cases.map { it.first } == markers.keys.toList())
                val directory = File(requireNotNull(target.getExternalFilesDir(null)), "native-b2").apply { mkdirs() }
                val destination = File(directory, "$id.json")
                require(destination.createNewFile())
                val report = AtomicFile(destination)
                val rows = mutableListOf<JsonObject>()
                var appCheck = "pending"
                var availability = "unobserved"
                var foregroundState = "pending"
                fun save(complete: Boolean) {
                    val body = obj("format" to "MARRA-NATIVE-CAPTURE-1", "runId" to id, "projectId" to project, "variant" to variant,
                        "sourceSha256" to source, "configSha256" to config, "corpusSha256" to "80bf6f675a3092ffe2a3418cda15edde930c5489b669c954a792f490abbe8371",
                        "provider" to "google-ai", "model" to BuildConfig.NANO_CLOUD_MODEL, "sdkVersion" to "18.2.0", "harnessSha256" to harness,
                        "bridgeVersion" to "16.0.0-beta08", "mlKitVersion" to "1.0.0-beta5",
                        "requestedMode" to "PREFER_ON_DEVICE", "modelRelease" to stage, "appCheck" to appCheck,
                        "target" to targetArtifact, "test" to testArtifact, "foreground" to foregroundState,
                        "structuredModelAvailability" to availability, "complete" to complete, "cases" to rows)
                    val file = report.startWrite()
                    try { file.write(body.toString().toByteArray()); report.finishWrite(file) }
                    catch (failure: Exception) { report.failWrite(file); throw failure }
                }
                save(false)
                val foreground = B2Foreground()
                ActivityScenario.launch(MainActivity::class.java).use { scenario ->
                    scenario.onActivity { activity ->
                        activity.lifecycle.addObserver(object : DefaultLifecycleObserver {
                            override fun onResume(owner: LifecycleOwner) = foreground.resumed()
                            override fun onPause(owner: LifecycleOwner) = foreground.paused()
                        })
                    }
                    foreground.arm()
                    foregroundState = "continuous"
                    save(false)
                    try {
                        val app = (target.applicationContext as MarraApplication).graph.environment.app
                        require(app.options.projectId == project && app.options.applicationId == BuildConfig.FIREBASE_APP_ID)
                        foreground.during { freshB2AppCheck { force -> FirebaseAppCheck.getInstance(app).getAppCheckToken(force).await().token.isNotEmpty() } }
                        appCheck = "play-integrity-refreshed"
                        availability = foreground.during { FirebaseNanoSdk(app, onDeviceOnly = true).availability(ModelRelease.valueOf(stage)).name }
                        save(false)
                        for ((caseId, shape) in cases) {
                            if (!foreground.continuous()) { foregroundState = "lost"; save(false); return@use }
                            val row = observeCase(app, stage, caseId, shape, schema, foreground)
                            rows += row
                            if (!foreground.continuous()) foregroundState = "lost"
                            save(false)
                            if (foregroundState == "lost" || row["attempted"] == JsonPrimitive(0) ||
                                row.getValue("outcome").jsonPrimitive.content in setOf("timeout", "cancelled", "foreground-lost")) return@use
                        }
                        if (!foreground.continuous()) foregroundState = "lost"
                        save(foregroundState == "continuous")
                    } catch (lost: B2ForegroundLost) {
                        foregroundState = "lost"; save(false); throw lost
                    }
                }
            }
        } catch (_: Exception) { throw AssertionError("Native B2 capture stopped. Inspect the value-free run status.") }
    }

    private suspend fun observeCase(
        app: FirebaseApp, stage: String, caseId: String, shape: String, schema: JsonObject, foreground: B2Foreground,
    ): JsonObject {
        val project = requireNotNull(app.options.projectId)
        fun newModel() = Firebase.ai(app = app, backend = GenerativeBackend.googleAI()).generativeModel(
            modelName = BuildConfig.NANO_CLOUD_MODEL,
            generationConfig = generationConfig { temperature = 0f; topK = 1; maxOutputTokens = 2048 },
            onDeviceConfig = OnDeviceConfig(mode = InferenceMode.PREFER_ON_DEVICE, maxOutputTokens = 2048, temperature = 0f,
                topK = 1, seed = 42, candidateCount = 1, modelOption = if (stage == "STABLE") OnDeviceModelOption.STABLE else OnDeviceModelOption.PREVIEW),
        )
        val observer = NativeB2Transport("projects/$project/models/" + BuildConfig.NANO_CLOUD_MODEL, schema, foreground::continuous)
        val observation = NativeB2Transport.Observation(shape)
        observer.active = observation
        var origin: String? = null
        var sdkVersion: String? = null
        var sdkDecision: JsonObject? = null
        var attempts = 0
        val outcome = try {
            val result = withTimeout(60_000) { foreground.during {
                val model = newModel()
                observer.attach(model)
                attempts++
                model.generateObject(UnknownDecision.firebaseAISchema(), shape)
            } }
            origin = when (result.response.inferenceSource) {
                InferenceSource.IN_CLOUD -> "IN_CLOUD"
                InferenceSource.ON_DEVICE -> "ON_DEVICE"
                else -> "UNKNOWN"
            }
            if (origin == "ON_DEVICE") "on-device"
            else {
                val version = result.response.modelVersion
                require(version != null && B2Bodies.modelVersion.matches(version))
                val answer = Json.encodeToJsonElement(UnknownDecision.serializer(), requireNotNull(result.getObject())).jsonObject
                require(origin == "IN_CLOUD" && observation.sends == 1 && observation.response?.get("decision") == answer &&
                    observation.response?.get("modelVersion") == JsonPrimitive(version))
                sdkVersion = version
                sdkDecision = answer
                "cloud"
            }
        } catch (_: TimeoutCancellationException) { "timeout" }
        catch (_: B2ForegroundLost) { "foreground-lost" }
        catch (_: CancellationException) { "cancelled" }
        catch (_: Exception) { observation.failure ?: "sdk-or-agreement-failed" }
        finally { observer.active = null }
        val recorded = if (!foreground.continuous()) "foreground-lost" else outcome
        return obj("caseId" to caseId, "shapeSha256" to b2Hash(shape.toByteArray()), "attempted" to attempts,
            "sends" to observation.sends, "status" to observation.status, "outcome" to recorded,
            "requestBase64" to observation.request?.let { Base64.encodeToString(it, Base64.NO_WRAP) },
            "responseSha256" to observation.responseDigest, "responseBytes" to observation.responseBytes,
            "networkDecision" to observation.response?.get("decision"), "networkModelVersion" to observation.response?.get("modelVersion"),
            "sdkDecision" to sdkDecision, "sdkModelVersion" to sdkVersion, "inferenceSource" to origin, "canariesVerified" to true)
    }

    @Suppress("DEPRECATION")
    private fun artifact(context: Context, base: String, signer: String): JsonObject {
        val pm = context.packageManager
        val signs = if (Build.VERSION.SDK_INT >= 28) {
            requireNotNull(pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNING_CERTIFICATES).signingInfo).apkContentsSigners
        } else pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES).signatures
        val actualSigner = b2Hash(requireNotNull(signs).single().toByteArray())
        require(actualSigner == signer)
        val info = pm.getPackageInfo(context.packageName, 0)
        val app = requireNotNull(info.applicationInfo)
        fun apk(path: String): String {
            val digest = MessageDigest.getInstance("SHA-256")
            File(path).inputStream().buffered().use { data ->
                val buffer = ByteArray(64 * 1024)
                while (true) {
                    val count = data.read(buffer)
                    if (count < 0) break
                    digest.update(buffer, 0, count)
                }
            }
            return digest.digest().joinToString("") { "%02x".format(it) }
        }
        val names = info.splitNames.orEmpty()
        val files = app.splitSourceDirs.orEmpty()
        require(names.size == files.size && names.toSet().size == names.size)
        val splits = names.zip(files).sortedBy { it.first }.map { (name, path) ->
            require(Regex("[A-Za-z0-9_.-]{1,128}").matches(name))
            obj("name" to name, "sha256" to apk(path))
        }
        val actualBase = apk(app.sourceDir)
        require(actualBase == base)
        return obj("packageName" to context.packageName, "baseSha256" to actualBase, "signerSha256" to actualSigner, "splits" to splits)
    }
}
