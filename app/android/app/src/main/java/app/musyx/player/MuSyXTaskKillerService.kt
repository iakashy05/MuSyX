package app.musyx.player

import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.IBinder

class MuSyXTaskKillerService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    return START_NOT_STICKY
  }

  override fun onTaskRemoved(rootIntent: Intent?) {
    super.onTaskRemoved(rootIntent)

    // 1. Cancel all active notifications (including audio lock screen and playback notification)
    try {
      val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      notificationManager.cancelAll()
    } catch (_: Exception) {}

    // 2. Stop the expo-audio foreground playback service
    try {
      stopService(Intent(this, expo.modules.audio.service.AudioControlsService::class.java))
    } catch (_: Exception) {}

    // 3. Stop this watchdog service
    try {
      stopSelf()
    } catch (_: Exception) {}

    // 4. Force kill the app process so MIUI / Android completely halts background audio activity
    try {
      android.os.Process.killProcess(android.os.Process.myPid())
    } catch (_: Exception) {}
  }
}
