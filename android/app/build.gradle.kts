import groovy.json.JsonOutput
import groovy.json.JsonSlurper
import com.android.build.api.variant.BuildConfigField
import java.security.MessageDigest

plugins {
    id("com.android.application")
    kotlin("android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
    id("com.google.devtools.ksp")
}

val firebaseFile = rootProject.file("google-services.json")
val firebaseJson = if (firebaseFile.isFile) JsonSlurper().parse(firebaseFile) as Map<*, *> else emptyMap<String, String>()
val firebaseProject = firebaseJson["project_info"] as? Map<*, *>
val firebaseClient = (firebaseJson["client"] as? List<*>)?.map { it as Map<*, *> }?.firstOrNull {
    val info = it["client_info"] as? Map<*, *>
    (info?.get("android_client_info") as? Map<*, *>)?.get("package_name") == "xyz.marra.android"
}
val firebaseClientInfo = firebaseClient?.get("client_info") as? Map<*, *>
val firebaseApiKey = ((firebaseClient?.get("api_key") as? List<*>)?.firstOrNull() as? Map<*, *>)?.get("current_key") as? String
val firebaseOAuth = (firebaseClient?.get("oauth_client") as? List<*>)?.map { it as Map<*, *> }?.firstOrNull { (it["client_type"] as? Number)?.toInt() == 3 }?.get("client_id") as? String
val cloudModel = "gemini-3.5-flash-lite"
val nativeB2Instrumentation = providers.gradleProperty("nativeB2Instrumentation").map { it.toBooleanStrict() }.getOrElse(false)

// The git commit the APK was built from (plus a -dirty suffix when the tree has uncommitted
// changes). Built lazily and never fails the build: any git/failure resolves to "unknown".
val appCommit: String by lazy {
    try {
        val head = providers.exec {
            commandLine("git", "rev-parse", "HEAD")
        }.standardOutput.asText.get().trim()
        val dirty = providers.exec {
            commandLine("git", "status", "--porcelain")
        }.standardOutput.asText.get().isNotBlank()
        if (head.isEmpty()) "unknown" else if (dirty) "$head-dirty" else head
    } catch (_: Exception) {
        "unknown"
    }
}

fun unknownB2Output(command: String, variant: String, packageName: String): Provider<String> {
    val projectId = firebaseProject?.get("project_id") as? String
    val number = firebaseProject?.get("project_number")?.toString()
    val appId = firebaseClientInfo?.get("mobilesdk_app_id") as? String
    require(projectId != null && projectId.matches(Regex("[a-z][a-z0-9-]{4,28}[a-z0-9]")) &&
        !projectId.startsWith("demo-") && projectId != "marra-placeholder" &&
        number != null && number.matches(Regex("[1-9][0-9]*")) &&
        appId != null && appId.matches(Regex("1:$number:android:[0-9a-f]+")) &&
        packageName == "xyz.marra.android" && !firebaseApiKey.isNullOrBlank()) { "A configured native Firebase release target is required for B2" }
    val selected = listOf(variant, packageName, projectId, number, appId, firebaseApiKey, "play-integrity")
    val digest = MessageDigest.getInstance("SHA-256").digest(JsonOutput.toJson(selected).toByteArray(Charsets.UTF_8))
        .joinToString("") { "%02x".format(it) }
    return providers.exec {
        commandLine("node", rootProject.file("scripts/unknown-release.mjs"), command, variant, digest, cloudModel)
    }.standardOutput.asText.map { it.trim() }
}

val syncPrivacyPolicyAsset = tasks.register<Sync>("syncPrivacyPolicyAsset") {
    from(rootProject.file("../web/public/privacy-policy.html"))
    into(layout.buildDirectory.dir("generated/assets/privacy-policy"))
}
tasks.named("preBuild").configure { dependsOn(syncPrivacyPolicyAsset) }

val robolectricSdk26 = configurations.create("robolectricSdk26") {
    isCanBeConsumed = false
    isTransitive = false
}
val robolectricSdk27 = configurations.create("robolectricSdk27") {
    isCanBeConsumed = false
    isTransitive = false
}
val robolectricSdk28 = configurations.create("robolectricSdk28") {
    isCanBeConsumed = false
    isTransitive = false
}
val robolectricSdk34 = configurations.create("robolectricSdk34") {
    isCanBeConsumed = false
    isTransitive = false
}
val prepareRobolectricSdks = tasks.register<Copy>("prepareRobolectricSdks") {
    from(robolectricSdk26, robolectricSdk27, robolectricSdk28, robolectricSdk34)
    into(layout.buildDirectory.dir("robolectric"))
}

android {
    namespace = "xyz.marra.android"
    testBuildType = if (nativeB2Instrumentation) "release" else "debug"
    compileSdk = 36
    buildToolsVersion = "36.0.0"

    defaultConfig {
        applicationId = "xyz.marra.android"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "NANO_CLOUD_MODEL", JsonOutput.toJson(cloudModel))
        buildConfigField("String", "UNKNOWN_B2_RECEIPT", "\"\"")
        buildConfigField("String", "EMULATOR_HOST", "\"${providers.gradleProperty("emulatorHost").getOrElse("10.0.2.2")}\"")
        buildConfigField("String", "FIREBASE_PROJECT_ID", JsonOutput.toJson(firebaseProject?.get("project_id") ?: "marra-placeholder"))
        buildConfigField("String", "FIREBASE_PROJECT_NUMBER", JsonOutput.toJson(firebaseProject?.get("project_number")?.toString() ?: "000000000000"))
        buildConfigField("String", "FIREBASE_APP_ID", JsonOutput.toJson(firebaseClientInfo?.get("mobilesdk_app_id") ?: "1:000000000000:android:0000000000000000"))
        buildConfigField("String", "FIREBASE_API_KEY", JsonOutput.toJson(firebaseApiKey ?: "replace-with-public-firebase-api-key"))
        buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", JsonOutput.toJson(providers.gradleProperty("googleWebClientId").orNull ?: firebaseOAuth ?: "replace-with-web-client-id"))
        buildConfigField("String", "APP_COMMIT", JsonOutput.toJson(appCommit))
    }

    flavorDimensions += "environment"
    productFlavors {
        create("emulator") {
            dimension = "environment"
            applicationIdSuffix = ".emulator"
            buildConfigField("boolean", "USE_EMULATORS", "true")
        }
        create("production") {
            dimension = "environment"
            buildConfigField("boolean", "USE_EMULATORS", "false")
        }
        create("sideload") {
            dimension = "environment"
            buildConfigField("boolean", "USE_EMULATORS", "false")
        }
    }

    buildTypes {
        debug { isDebuggable = true }
        release {
            isMinifyEnabled = false
            signingConfig = null
        }
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
        isCoreLibraryDesugaringEnabled = true
    }
    testOptions {
        unitTests.isIncludeAndroidResources = true
        unitTests.all {
            it.dependsOn(prepareRobolectricSdks)
            it.maxHeapSize = "2g"
            it.systemProperty("robolectric.logging.enabled", "false")
            it.systemProperty("robolectric.offline", "true")
            it.systemProperty("robolectric.usePreinstrumentedJars", "true")
            it.systemProperty("robolectric.dependency.dir", layout.buildDirectory.dir("robolectric").get().asFile.absolutePath)
            // Forward any p1.replay.* system property the user passed to Gradle (-Dp1.replay.*)
            // through to the forked test JVM, so the replay test can see it.
            for ((name, value) in System.getProperties().entries) {
                val key = name as String
                if (key.startsWith("p1.replay.")) it.systemProperty(key, value.toString())
            }
        }
    }
    sourceSets {
        getByName("main").assets.srcDir(layout.buildDirectory.dir("generated/assets/privacy-policy"))
        getByName("test") {
            java.srcDir("src/p1/kotlin")
            java.srcDir("src/nativeB2/kotlin")
            resources.srcDir("src/nativeB2AndroidTest/assets")
            resources.srcDir("src/androidTest/assets")
        }
        maybeCreate("testEmulatorDebug").java.srcDirs("src/nativeB2Observer/kotlin", "src/nativeB2UnitTest/kotlin")
        getByName("androidTest").apply {
            if (nativeB2Instrumentation) {
                setRoot("src/nativeB2AndroidTest")
                java.srcDir("src/nativeB2/kotlin")
                java.srcDir("src/nativeB2Observer/kotlin")
                assets.srcDir(layout.buildDirectory.dir("generated/assets/native-b2"))
            } else java.srcDir("src/p1/kotlin")
        }
    }
    lint {
        abortOnError = true
        checkReleaseBuilds = true
    }
    packaging.resources.excludes += "/META-INF/{AL2.0,LGPL2.1}"
}

if (nativeB2Instrumentation) {
    val captureFixture = tasks.register("prepareNativeB2Fixture") {
        inputs.files(rootProject.file("scripts/unknown-capture.mjs"), rootProject.file("scripts/unknown-release.mjs"),
            file("src/androidTest/assets/p1-cases.json"), file("src/nativeB2AndroidTest/assets/unknown-markers.json"),
            rootProject.file("../web/scripts/unknown-b2-cases.json"))
        val output = layout.buildDirectory.file("generated/assets/native-b2/frozen-t1.json")
        outputs.file(output)
        // The fixture records both release source digests, including the composite engine and protocol sources.
        outputs.upToDateWhen { false }
        val fixture = providers.exec { commandLine("node", rootProject.file("scripts/unknown-capture.mjs"), "fixture") }.standardOutput.asText
        doLast { output.get().asFile.apply { parentFile.mkdirs(); writeText(fixture.get()) } }
    }
    tasks.matching { it.name.startsWith("merge") && it.name.endsWith("ReleaseAndroidTestAssets") }.configureEach { dependsOn(captureFixture) }
}

androidComponents.onVariants(androidComponents.selector().withBuildType("release")) { variant ->
    if (variant.name in setOf("productionRelease", "sideloadRelease")) {
        val approvals = rootProject.layout.projectDirectory.file("release/unknown-b2-approvals.json")
        val reviewed = providers.fileContents(approvals).asText.flatMap { pins ->
            if (pins.trim() == "{}") providers.provider { "" }
            else unknownB2Output("verify", variant.name, variant.applicationId.get())
        }
        checkNotNull(variant.buildConfigFields).put("UNKNOWN_B2_RECEIPT", reviewed.map {
            BuildConfigField("String", JsonOutput.toJson(it), null)
        })
        tasks.register("print" + variant.name.replaceFirstChar { it.uppercase() } + "UnknownB2Bindings") {
            val bindings = providers.provider { unknownB2Output("bindings", variant.name, variant.applicationId.get()).get() }
            doLast { println(bindings.get()) }
        }
    }
}

kotlin {
    if (nativeB2Instrumentation) sourceSets.named("androidTest") {
        kotlin.setSrcDirs(listOf("src/nativeB2AndroidTest/kotlin", "src/nativeB2/kotlin", "src/nativeB2Observer/kotlin"))
    }
    jvmToolchain(21)
    compilerOptions.jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_21)
}

dependencies {
    add(robolectricSdk26.name, "org.robolectric:android-all-instrumented:8.0.0_r4-robolectric-r1-i7")
    add(robolectricSdk27.name, "org.robolectric:android-all-instrumented:8.1.0-robolectric-4611349-i7")
    add(robolectricSdk28.name, "org.robolectric:android-all-instrumented:9-robolectric-4913185-2-i7")
    add(robolectricSdk34.name, "org.robolectric:android-all-instrumented:14-robolectric-10818077-i7")
    implementation(project(":protocol"))
    implementation("marra:marra-engine:0.1.0")
    implementation(platform("androidx.compose:compose-bom:2025.05.01"))
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.1")
    implementation("androidx.lifecycle:lifecycle-process:2.9.1")
    implementation(platform("com.google.firebase:firebase-bom:35.2.0"))
    implementation("com.google.firebase:firebase-auth")
    implementation("com.google.firebase:firebase-firestore")
    implementation("com.google.firebase:firebase-appcheck-playintegrity")
    implementation("com.google.firebase:firebase-ai")
    implementation("com.google.firebase:firebase-config")
    implementation("androidx.credentials:credentials:1.3.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.3.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
    implementation("com.google.firebase:firebase-ai-ondevice:16.0.0-beta08")
    implementation("com.google.mlkit:genai-prompt:1.0.0-beta5")
    implementation("com.google.mlkit:genai-schema:1.0.0-alpha2")
    ksp("com.google.firebase:firebase-ai-ksp-processor:17.0.0")
    implementation("androidx.camera:camera-camera2:1.5.1")
    implementation("androidx.camera:camera-lifecycle:1.5.1")
    implementation("androidx.camera:camera-view:1.5.1")
    implementation("com.google.mlkit:barcode-scanning:17.3.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.11.0")
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5")
    debugImplementation("com.google.firebase:firebase-appcheck-debug")
    debugImplementation("androidx.compose.ui:ui-tooling")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
    testImplementation("androidx.compose.ui:ui-test-junit4")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.15.1")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.11.0")
    androidTestImplementation("androidx.test:core:1.7.0")
    androidTestImplementation("androidx.test:runner:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    add("testEmulatorDebugCompileOnly", "io.ktor:ktor-client-core:3.2.4")
    if (nativeB2Instrumentation) add("androidTestCompileOnly", "io.ktor:ktor-client-core:3.2.4")
}
