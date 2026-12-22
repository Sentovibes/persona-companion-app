package com.persona.companion.scan

import android.content.Context
import android.net.Uri
import android.os.SystemClock
import androidx.annotation.OptIn
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import com.google.android.gms.common.moduleinstall.InstallStatusListener
import com.google.android.gms.common.moduleinstall.ModuleInstall
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest
import com.google.android.gms.common.moduleinstall.ModuleInstallStatusUpdate.InstallState
import com.google.mlkit.common.MlKit
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.IOException
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Reads text from the camera or a picture, on the phone itself. Google Play services holds the reader and fetches it
 * once, the first time someone scans; nothing of it starts before that (MlKitInitProvider is off in the manifest).
 */
class NameReader(private val context: Context) : ImageAnalysis.Analyzer, AutoCloseable {
    enum class State { GETTING_READY, READY, UNAVAILABLE }

    val executor: ExecutorService = Executors.newSingleThreadExecutor()
    private val recognizer: TextRecognizer
    private var lastFrame = 0L
    @Volatile private var closed = false
    @Volatile var onLines: (List<String>) -> Unit = {}

    init {
        MlKit.initialize(context.applicationContext)
        recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    }

    /** Asks Play services for the reader. [onState] is called on the main thread. */
    fun prepare(onState: (State) -> Unit) {
        onState(State.GETTING_READY)
        val installer = ModuleInstall.getClient(context)
        val listener = object : InstallStatusListener {
            override fun onInstallStatusUpdated(update: com.google.android.gms.common.moduleinstall.ModuleInstallStatusUpdate) {
                val state = when (update.installState) {
                    InstallState.STATE_COMPLETED -> State.READY
                    InstallState.STATE_FAILED, InstallState.STATE_CANCELED -> State.UNAVAILABLE
                    else -> return
                }
                installer.unregisterListener(this)
                if (!closed) onState(state)
            }
        }
        installer.installModules(ModuleInstallRequest.newBuilder().addApi(recognizer).setListener(listener).build())
            .addOnSuccessListener { if (it.areModulesAlreadyInstalled() && !closed) onState(State.READY) }
            .addOnFailureListener { if (!closed) onState(State.UNAVAILABLE) }
    }

    /** A few frames a second are plenty for a name that stands still, and keep the phone cool. */
    @OptIn(ExperimentalGetImage::class)
    override fun analyze(frame: ImageProxy) {
        val picture = frame.image
        val now = SystemClock.elapsedRealtime()
        if (picture == null || closed || now - lastFrame < FRAME_GAP) { frame.close(); return }
        lastFrame = now
        try {
            recognizer.process(InputImage.fromMediaImage(picture, frame.imageInfo.rotationDegrees))
                .addOnSuccessListener { if (!closed) onLines(it.lines()) }
                .addOnCompleteListener { frame.close() }
        } catch (e: Exception) {
            frame.close()
        }
    }

    /** Reads a picture from the gallery. [onRead] gets null when it could not be read. */
    fun read(picture: Uri, onRead: (List<String>?) -> Unit) {
        val image = try {
            InputImage.fromFilePath(context, picture)
        } catch (e: IOException) {
            return onRead(null)
        } catch (e: SecurityException) {
            return onRead(null)
        }
        recognizer.process(image)
            .addOnSuccessListener { if (!closed) onRead(it.lines()) }
            .addOnFailureListener { if (!closed) onRead(null) }
    }

    override fun close() {
        closed = true
        onLines = {}
        recognizer.close()
        executor.shutdown()
    }

    private fun Text.lines(): List<String> = textBlocks.flatMap { block -> block.lines.map { it.text } }

    private companion object {
        const val FRAME_GAP = 250L
    }
}
