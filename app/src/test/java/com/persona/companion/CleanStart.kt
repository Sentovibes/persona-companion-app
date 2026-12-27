package com.persona.companion

import android.os.Handler
import android.os.Looper
import androidx.compose.runtime.snapshots.ObserverHandle
import androidx.compose.runtime.snapshots.Snapshot
import com.persona.companion.data.database.AppDatabase
import org.junit.rules.ExternalResource
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Robolectric resets Android between tests, but two things live as long as the process and miss it:
 *
 * - [AppDatabase] keeps a connection to a database that has been deleted, so the next test gets a dead one.
 * - Compose announces state changes through the main thread's queue. A message waiting there when the queue is
 *   emptied is lost, Compose never sends another, and later tests wait forever for the screen to settle.
 */
class CleanStart : ExternalResource() {
    private var observer: ObserverHandle? = null

    override fun before() {
        AppDatabase::class.java.getDeclaredField("INSTANCE").apply { isAccessible = true }.set(null, null)
        val main = Handler(Looper.getMainLooper())
        val sent = AtomicBoolean(false)
        observer = Snapshot.registerGlobalWriteObserver {
            if (sent.compareAndSet(false, true)) main.post { sent.set(false); Snapshot.sendApplyNotifications() }
        }
        Snapshot.sendApplyNotifications()
    }

    override fun after() {
        observer?.dispose()
    }
}
