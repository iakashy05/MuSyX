package app.musyx.player.playback

import android.content.ComponentName
import android.content.Intent
import android.media.audiofx.AudioEffect
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.HapticFeedbackConstants
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaController
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import androidx.media3.session.SessionToken
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import java.util.concurrent.Executor

@UnstableApi
class PlaybackModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private val handler = Handler(Looper.getMainLooper())
  private val main = Executor { handler.post(it) }
  private var connection: ListenableFuture<MediaController>? = null
  private var listenerCount = 0
  private var invalidated = false

  override fun getName() = "MuSyXPlayback"

  private val signal = Runnable {
    if (!invalidated && listenerCount > 0 && context.hasActiveReactInstance()) {
      context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("musyxPlaybackChanged", null)
    }
  }

  private fun signalChange() {
    handler.removeCallbacks(signal)
    handler.postDelayed(signal, 40)
  }

  private val playerListener = object : Player.Listener {
    override fun onEvents(player: Player, events: Player.Events) = signalChange()
  }

  private val controllerListener = object : MediaController.Listener {
    override fun onCustomCommand(controller: MediaController, command: SessionCommand, args: Bundle): ListenableFuture<SessionResult> {
      if (command.customAction == PLAYBACK_COMMAND) signalChange()
      return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
    }

    override fun onDisconnected(controller: MediaController) {
      val old = connection ?: return
      if (runCatching { old.get() }.getOrNull() == controller) {
        connection = null
        MediaController.releaseFuture(old)
        signalChange()
      }
    }
  }

  private fun getController(promise: Promise, action: (MediaController) -> Unit) {
    handler.post {
      if (invalidated) {
        promise.reject("PLAYER_CLOSED", "Playback controls are closed.")
        return@post
      }
      val future = connection ?: MediaController.Builder(
        context,
        SessionToken(context, ComponentName(context, PlaybackService::class.java))
      ).setListener(controllerListener).buildAsync().also { created ->
        connection = created
        created.addListener({
          runCatching { created.get().addListener(playerListener) }
        }, main)
      }
      future.addListener({
        try {
          action(future.get())
        } catch (failure: Exception) {
          if (connection == future) connection = null
          promise.reject("PLAYER_CONNECTION", "Unable to connect to Android playback.", failure)
        }
      }, main)
    }
  }

  @ReactMethod
  fun command(payload: String, promise: Promise) = getController(promise) { controller ->
    val args = Bundle().apply { putString("payload", payload) }
    val result = controller.sendCustomCommand(SessionCommand(PLAYBACK_COMMAND, Bundle.EMPTY), args)
    result.addListener({
      try {
        val response = result.get()
        val snapshot = response.extras.getString("snapshot")
        if (response.resultCode == SessionResult.RESULT_SUCCESS && snapshot != null) {
          promise.resolve(snapshot)
        } else {
          promise.reject("PLAYER_COMMAND", response.extras.getString("error") ?: "Playback command failed.")
        }
      } catch (failure: Exception) {
        promise.reject("PLAYER_COMMAND", "Playback command failed.", failure)
      }
    }, main)
  }

  @ReactMethod
  fun disconnect() {
    handler.post {
      val old = connection
      connection = null
      if (old != null) MediaController.releaseFuture(old)
    }
  }

  @ReactMethod
  fun openEqualizer(promise: Promise) = getController(promise) { controller ->
    val args = Bundle().apply { putString("payload", "{\"action\":\"equalizer\"}") }
    val result = controller.sendCustomCommand(SessionCommand(PLAYBACK_COMMAND, Bundle.EMPTY), args)
    result.addListener({
      try {
        val response = result.get()
        if (response.resultCode != SessionResult.RESULT_SUCCESS) {
          promise.reject("EQUALIZER_SESSION", response.extras.getString("error") ?: "Start playback before opening the equalizer.")
        } else {
          val preview = Intent(AudioEffect.ACTION_DISPLAY_AUDIO_EFFECT_CONTROL_PANEL).apply {
            putExtra(AudioEffect.EXTRA_AUDIO_SESSION, response.extras.getInt("audioSessionId"))
            putExtra(AudioEffect.EXTRA_PACKAGE_NAME, context.packageName)
            putExtra(AudioEffect.EXTRA_CONTENT_TYPE, AudioEffect.CONTENT_TYPE_MUSIC)
          }
          val activity = context.currentActivity ?: error("Open MuSyX to use the equalizer.")
          activity.startActivity(preview)
          promise.resolve(null)
        }
      } catch (failure: Exception) {
        promise.reject("EQUALIZER_UNAVAILABLE", "This device could not open an equalizer for MuSyX.", failure)
      }
    }, main)
  }

  @ReactMethod
  fun progress(promise: Promise) = getController(promise) { controller ->
    promise.resolve(Arguments.createMap().apply {
      putString("entryId", controller.currentMediaItem?.mediaId)
      putDouble("position", controller.currentPosition.coerceAtLeast(0) / 1000.0)
      putDouble("duration", controller.duration.coerceAtLeast(0) / 1000.0)
    })
  }

  @ReactMethod
  fun haptic(kind: String) {
    handler.post {
      val effect = when (kind) {
        "hold" -> HapticFeedbackConstants.LONG_PRESS
        "confirm" -> HapticFeedbackConstants.CLOCK_TICK
        else -> HapticFeedbackConstants.VIRTUAL_KEY
      }
      val activity = context.currentActivity ?: return@post
      val target = activity.window.decorView
      target.performHapticFeedback(effect)
    }
  }

  @ReactMethod
  fun addListener(eventName: String) {
    handler.post { listenerCount++ }
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    handler.post { listenerCount = (listenerCount - count).coerceAtLeast(0) }
  }

  override fun invalidate() {
    handler.post {
      invalidated = true
      handler.removeCallbacks(signal)
      connection?.let(MediaController::releaseFuture)
      connection = null
    }
    super.invalidate()
  }
}
