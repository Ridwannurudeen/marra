package xyz.marra.android.data

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreSettings
import com.google.firebase.firestore.MemoryCacheSettings
import xyz.marra.android.BuildConfig

internal fun firebaseOptions(useEmulators: Boolean): FirebaseOptions =
    if (useEmulators) FirebaseOptions.Builder()
        .setProjectId("demo-marra-android")
        .setApplicationId("1:000000000000:android:0000000000000000")
        .setApiKey("demo-marra-android-placeholder")
        .build() else FirebaseOptions.Builder()
        .setProjectId(BuildConfig.FIREBASE_PROJECT_ID)
        .setGcmSenderId(BuildConfig.FIREBASE_PROJECT_NUMBER)
        .setApplicationId(BuildConfig.FIREBASE_APP_ID)
        .setApiKey(BuildConfig.FIREBASE_API_KEY)
        .build()

class FirebaseEnvironment(context: Context) {
    val configured: Boolean = BuildConfig.USE_EMULATORS || BuildConfig.FIREBASE_PROJECT_ID != "marra-placeholder"

    val app: FirebaseApp by lazy {
        check(configured) { "Configure a Firebase Android app before using production networking" }
        FirebaseApp.getApps(context.applicationContext).firstOrNull { it.name == "marra" }
            ?: FirebaseApp.initializeApp(context.applicationContext, firebaseOptions(BuildConfig.USE_EMULATORS), "marra").also {
                if (!BuildConfig.USE_EMULATORS) AppCheckProvider.install(it)
            }
    }

    val auth: FirebaseAuth by lazy {
        FirebaseAuth.getInstance(app).also {
            if (BuildConfig.USE_EMULATORS) it.useEmulator(BuildConfig.EMULATOR_HOST, 9099)
        }
    }

    val firestore: FirebaseFirestore by lazy {
        FirebaseFirestore.getInstance(app).also {
            it.firestoreSettings = FirebaseFirestoreSettings.Builder()
                .setLocalCacheSettings(MemoryCacheSettings.newBuilder().build())
                .build()
            if (BuildConfig.USE_EMULATORS) it.useEmulator(BuildConfig.EMULATOR_HOST, 8080)
        }
    }
}
