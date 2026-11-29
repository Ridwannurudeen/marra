package xyz.marra.android.setup

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import kotlinx.serialization.json.JsonObject
import xyz.marra.android.R
import xyz.marra.android.ui.Counterfoil
import xyz.marra.android.ui.readerResources
import xyz.marra.protocol.SetupQr
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

@Composable
fun QrScanner(language: String, onSelection: (JsonObject) -> Unit, onCancel: () -> Unit, onError: (String) -> Unit) {
    val context = LocalContext.current
    val lifecycle = LocalLifecycleOwner.current
    val strings = readerResources(language)
    var code by remember { mutableStateOf("") }
    var invalidCode by remember { mutableStateOf(false) }
    var showCamera by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
    }
    var cameraMessage by remember { mutableStateOf<Int?>(null) }
    var completed by remember { mutableStateOf(false) }
    val selected = rememberUpdatedState<(JsonObject) -> Unit> { selection ->
        if (!completed) {
            completed = true
            onSelection(selection)
        }
    }
    val cameraFailed = rememberUpdatedState<(Int) -> Unit> { message ->
        cameraMessage = message
        if (message == R.string.setup_camera_unavailable || message == R.string.setup_camera_permission) showCamera = false
        onError(strings.getString(message))
    }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) { cameraMessage = null; showCamera = true }
        else cameraFailed.value(R.string.setup_camera_permission)
    }
    Column(Modifier.fillMaxSize().safeDrawingPadding().imePadding().verticalScroll(rememberScrollState()).padding(Counterfoil.gutter),
        verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(strings.getString(R.string.setup_scan_or_paste), style = MaterialTheme.typography.headlineLarge)
        OutlinedTextField(code, { code = it; invalidCode = false }, singleLine = true, isError = invalidCode,
            label = { Text(strings.getString(R.string.setup_code_label)) },
            modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp).semantics {
                if (invalidCode) error(strings.getString(R.string.setup_invalid_paste))
            })
        if (invalidCode) Text(strings.getString(R.string.setup_invalid_paste),
            modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite })
        Button(onClick = {
            val selection = try { SetupQr.decode(code.trim()) } catch (_: Exception) { null }
            if (selection == null) invalidCode = true else selected.value(selection)
        }, enabled = code.isNotBlank() && !completed, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
            Text(strings.getString(R.string.setup_use_code))
        }
        if (showCamera) {
            val previewView = remember(context) { PreviewView(context).apply { implementationMode = PreviewView.ImplementationMode.COMPATIBLE } }
            AndroidView(factory = { previewView }, modifier = Modifier.fillMaxWidth().aspectRatio(4f / 3f)
                .semantics { contentDescription = strings.getString(R.string.setup_point_camera) })
            DisposableEffect(context, lifecycle, previewView) {
                var session: CameraQrSession? = null
                try {
                    session = CameraQrSession(context, lifecycle, previewView, { selected.value(it) }, { cameraFailed.value(it) })
                    session.start()
                } catch (_: RuntimeException) {
                    cameraFailed.value(R.string.setup_camera_unavailable)
                }
                onDispose { session?.close() }
            }
        } else OutlinedButton(onClick = { permission.launch(Manifest.permission.CAMERA) }, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
            Text(strings.getString(R.string.setup_scan_camera))
        }
        cameraMessage?.let { Text(strings.getString(it), modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite }) }
        TextButton(onClick = onCancel, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
            Text(strings.getString(R.string.setup_cancel))
        }
    }
}

private class CameraQrSession(
    private val context: android.content.Context,
    private val lifecycle: androidx.lifecycle.LifecycleOwner,
    private val view: PreviewView,
    private val selected: (JsonObject) -> Unit,
    private val failed: (Int) -> Unit,
) {
    private val main = ContextCompat.getMainExecutor(context)
    private val executor = Executors.newSingleThreadExecutor()
    private val closed = AtomicBoolean(false)
    private val completed = AtomicBoolean(false)
    private val reportedInvalid = AtomicBoolean(false)
    private val scanner = BarcodeScanning.getClient(BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build())
    private val preview = Preview.Builder().build()
    private val analysis = ImageAnalysis.Builder().setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build()
    private var provider: ProcessCameraProvider? = null

    @androidx.annotation.OptIn(ExperimentalGetImage::class)
    fun start() {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            failed(R.string.setup_camera_permission)
            return
        }
        analysis.setAnalyzer(executor) { image ->
            if (closed.get() || completed.get()) { image.close(); return@setAnalyzer }
            val mediaImage = image.image
            if (mediaImage == null) { image.close(); return@setAnalyzer }
            val task = try {
                scanner.process(InputImage.fromMediaImage(mediaImage, image.imageInfo.rotationDegrees))
            } catch (_: RuntimeException) {
                image.close()
                main.execute { if (!closed.get()) failed(R.string.setup_camera_failed) }
                return@setAnalyzer
            }
            task
                .addOnSuccessListener(main) { barcodes ->
                    if (!closed.get() && !completed.get()) {
                        for (barcode in barcodes) {
                            val raw = barcode.rawValue ?: continue
                            val selection = try { SetupQr.decode(raw) } catch (_: Exception) {
                                if (reportedInvalid.compareAndSet(false, true)) failed(R.string.setup_invalid_qr)
                                continue
                            }
                            if (completed.compareAndSet(false, true)) {
                                analysis.clearAnalyzer()
                                selected(selection)
                            }
                            break
                        }
                    }
                }
                .addOnFailureListener(main) { if (!closed.get()) failed(R.string.setup_camera_failed) }
                .addOnCompleteListener { image.close() }
        }
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            if (!closed.get()) {
                try {
                    val cameraProvider = future.get()
                    provider = cameraProvider
                    preview.setSurfaceProvider(view.surfaceProvider)
                    cameraProvider.bindToLifecycle(lifecycle, CameraSelector.DEFAULT_BACK_CAMERA, preview, analysis)
                } catch (_: Exception) {
                    if (!closed.get()) failed(R.string.setup_camera_unavailable)
                }
            }
        }, main)
    }

    fun close() {
        if (closed.compareAndSet(false, true)) {
            analysis.clearAnalyzer()
            provider?.unbind(preview, analysis)
            provider = null
            scanner.close()
            executor.shutdown()
        }
    }
}
