package app.musyx.player.playback

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.media.audiofx.AudioEffect
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.ShuffleOrder.DefaultShuffleOrder
import androidx.media3.session.CommandButton
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import app.musyx.player.MainActivity
import app.musyx.player.R
import app.musyx.player.artwork.ArtworkCache
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import kotlin.random.Random

internal const val PLAYBACK_COMMAND = "app.musyx.player.PLAYBACK"
private const val CLEAR_CONTROLS_COMMAND = "app.musyx.player.CLEAR_CONTROLS"

@UnstableApi
class PlaybackService : MediaSessionService() {
  private lateinit var player: ExoPlayer
  private lateinit var session: MediaSession
  private val prefs by lazy { getSharedPreferences("musyx_playback_v2", MODE_PRIVATE) }
  private val handler = Handler(Looper.getMainLooper())
  private val entries = linkedMapOf<String, JSONObject>()
  private var shuffledIds = emptyList<String>()
  private var lastTransitionId: String? = null
  private var clearActionVisible = false
  private var queueVersion = UUID.randomUUID().toString()
  private var sleepUntil = 0L
  private var error: String? = null
  private var navigation = false
  private var pendingRecovery = false
  private var effectsSession = C.AUDIO_SESSION_ID_UNSET
  private val failedIds = mutableSetOf<String>()
  private var artworkRequest = 0
  private var lastHistoryId: String? = null
  private val history = mutableListOf<JSONObject>()

  private val stopForSleep = Runnable {
    sleepUntil = 0
    player.pause()
    checkpoint()
    notifyApp()
  }

  private val checkpointTick = object : Runnable {
    override fun run() {
      if (player.isPlaying) checkpoint()
      if (player.isPlaying) handler.postDelayed(this, 10_000)
    }
  }

  override fun onCreate() {
    super.onCreate()
    setForegroundServiceTimeoutMs(0)
    setShowNotificationForIdlePlayer(SHOW_NOTIFICATION_FOR_IDLE_PLAYER_NEVER)
    setMediaNotificationProvider(DefaultMediaNotificationProvider.Builder(this).build().apply {
      setSmallIcon(R.drawable.ic_musyx_notification)
    })
    player = ExoPlayer.Builder(this)
      .setAudioAttributes(AudioAttributes.DEFAULT, true)
      .setHandleAudioBecomingNoisy(true)
      .setWakeMode(C.WAKE_MODE_LOCAL)
      .build()
    player.setMaxSeekToPreviousPositionMs(3_000)
    player.repeatMode = Player.REPEAT_MODE_ALL
    updateEffectsSession(player.audioSessionId)
    restore()
    val activity = Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
    session = MediaSession.Builder(this, player)
      .setSessionActivity(PendingIntent.getActivity(this, 0, activity, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
      .setCallback(Callbacks())
      .build()
    player.addListener(object : Player.Listener {
      override fun onEvents(player: Player, events: Player.Events) {
        if (!navigation && (events.contains(Player.EVENT_POSITION_DISCONTINUITY) ||
            events.contains(Player.EVENT_PLAY_WHEN_READY_CHANGED) ||
            events.contains(Player.EVENT_MEDIA_ITEM_TRANSITION) ||
            events.contains(Player.EVENT_PLAYBACK_STATE_CHANGED))) {
          checkpoint()
        }
        if (events.contains(Player.EVENT_IS_PLAYING_CHANGED)) {
          handler.removeCallbacks(checkpointTick)
          if (player.isPlaying) handler.postDelayed(checkpointTick, 10_000)
        }
        updateMediaButtons()
        if (player.isPlaying) {
          currentId()?.let { id ->
            if (id != lastHistoryId) {
              entries[id]?.optJSONObject("track")?.let(::recordHistory)
              lastHistoryId = id
              notifyApp()
            }
          }
          failedIds.clear()
        }
        if (events.contains(Player.EVENT_MEDIA_ITEM_TRANSITION)) {
          lastHistoryId = if (player.isPlaying) currentId() else null
          loadCurrentArtwork()
        }
      }

      override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
        val previous = lastTransitionId
        val current = mediaItem?.mediaId
        lastTransitionId = current
        if (reason != Player.MEDIA_ITEM_TRANSITION_REASON_AUTO || !player.shuffleModeEnabled ||
          shuffledIds.size < 3 || previous != shuffledIds.last() || current != shuffledIds.first()) return
        val oldOrder = shuffledIds
        handler.post {
          if (player.shuffleModeEnabled && currentId() == current && shuffledIds === oldOrder) {
            syncShuffle(shuffleOrderFor(entries.keys, current))
            saveQueue()
            notifyApp()
          }
        }
      }

      override fun onAudioSessionIdChanged(audioSessionId: Int) = updateEffectsSession(audioSessionId)

      override fun onPlayerError(exception: PlaybackException) {
        val failed = currentId()
        if (failed != null) failedIds.add(failed)
        val title = failed?.let(entries::get)?.optJSONObject("track")?.optString("title").orEmpty()
        error = if (title.isEmpty()) "Unable to play this audio file." else "Unable to play \"$title\"."
        notifyApp()
        if (pendingRecovery) return
        pendingRecovery = true
        val resume = player.playWhenReady
        handler.post {
          pendingRecovery = false
          if (currentId() != failed || player.playerError == null) return@post
          val order = playbackOrder()
          val after = (failed?.let(order::indexOf) ?: -1) + 1
          val remaining = order.drop(after) +
            if (player.repeatMode == Player.REPEAT_MODE_ALL) order.take(after) else emptyList()
          val next = remaining.firstOrNull { it !in failedIds }
          if (resume && player.playWhenReady && next != null) {
            player.seekTo(indexOf(next), 0)
            player.prepare()
            player.play()
          } else {
            player.pause()
          }
        }
      }
    })
    loadCurrentArtwork()
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? =
    session.takeIf { controllerInfo.packageName == packageName || controllerInfo.isTrusted }

  override fun onTaskRemoved(rootIntent: Intent?) {
    checkpoint()
    if (!playbackRequested()) super.onTaskRemoved(rootIntent)
  }

  override fun onDestroy() {
    checkpoint()
    artworkRequest++
    updateEffectsSession(C.AUDIO_SESSION_ID_UNSET)
    handler.removeCallbacksAndMessages(null)
    session.release()
    player.release()
    super.onDestroy()
  }

  private inner class Callbacks : MediaSession.Callback {
    override fun onConnect(session: MediaSession, controller: MediaSession.ControllerInfo): MediaSession.ConnectionResult {
      val sameApp = controller.packageName == packageName
      val commands = MediaSession.ConnectionResult.DEFAULT_SESSION_COMMANDS.buildUpon()
      if (sameApp) commands.add(SessionCommand(PLAYBACK_COMMAND, Bundle.EMPTY))
      if (canClearControls(session, controller)) commands.add(SessionCommand(CLEAR_CONTROLS_COMMAND, Bundle.EMPTY))
      val playerCommands = MediaSession.ConnectionResult.DEFAULT_PLAYER_COMMANDS.buildUpon()
        .remove(Player.COMMAND_CHANGE_MEDIA_ITEMS)
        .remove(Player.COMMAND_SET_REPEAT_MODE)
        .remove(Player.COMMAND_SET_SHUFFLE_MODE)
        .build()
      return MediaSession.ConnectionResult.AcceptedResultBuilder(session)
        .setAvailableSessionCommands(commands.build())
        .setAvailablePlayerCommands(playerCommands)
        .build()
    }

    override fun onCustomCommand(
      session: MediaSession,
      controller: MediaSession.ControllerInfo,
      command: SessionCommand,
      args: Bundle,
    ): ListenableFuture<SessionResult> {
      if (command.customAction == CLEAR_CONTROLS_COMMAND && canClearControls(session, controller)) {
        if (playbackRequested()) return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_INVALID_STATE))
        checkpoint()
        player.pause()
        player.stop()
        updateMediaButtons()
        triggerNotificationUpdate()
        stopSelf()
        return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
      }
      if (controller.packageName != packageName || command.customAction != PLAYBACK_COMMAND) {
        return Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_PERMISSION_DENIED))
      }
      return try {
        val payload = JSONObject(args.getString("payload") ?: "{}")
        val action = payload.optString("action")
        if (action == "equalizer") {
          check(effectsSession != C.AUDIO_SESSION_ID_UNSET) { "Play a song before opening the equalizer." }
          return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS, Bundle().apply { putInt("audioSessionId", effectsSession) }))
        }
        if (action != "snapshot") {
          navigation = true
          try { dispatch(action, payload) } finally { navigation = false }
          checkpoint()
          notifyApp()
        }
        Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS, Bundle().apply {
          putString("snapshot", snapshot(payload.optString("queueVersion")).toString())
        }))
      } catch (failure: Exception) {
        Futures.immediateFuture(SessionResult(SessionResult.RESULT_ERROR_BAD_VALUE, Bundle().apply {
          putString("error", failure.message ?: "Playback command failed.")
        }))
      }
    }

    override fun onPlaybackResumption(
      mediaSession: MediaSession,
      controller: MediaSession.ControllerInfo,
      isForPlayback: Boolean,
    ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> {
      val current = player.currentMediaItemIndex.coerceAtLeast(0)
      val items = (0 until player.mediaItemCount).map(player::getMediaItemAt)
      return if (items.isEmpty()) Futures.immediateFailedFuture(IllegalStateException("No saved music queue"))
      else Futures.immediateFuture(MediaSession.MediaItemsWithStartPosition(items, current, player.currentPosition))
    }
  }

  private fun canClearControls(session: MediaSession, controller: MediaSession.ControllerInfo): Boolean =
    session.isMediaNotificationController(controller) || controller.isTrusted || controller.packageName == packageName

  private fun playbackRequested(): Boolean = player.playWhenReady &&
    player.playbackState != Player.STATE_IDLE && player.playbackState != Player.STATE_ENDED

  private fun updateMediaButtons() {
    val showClear = player.mediaItemCount > 0 && player.playbackState != Player.STATE_IDLE && !playbackRequested()
    if (!::session.isInitialized || showClear == clearActionVisible) return
    clearActionVisible = showClear
    val buttons = if (showClear) listOf(
      CommandButton.Builder(CommandButton.ICON_UNDEFINED)
        .setCustomIconResId(R.drawable.ic_clear_media_controls)
        .setDisplayName("Clear")
        .setSessionCommand(SessionCommand(CLEAR_CONTROLS_COMMAND, Bundle.EMPTY))
        .setSlots(CommandButton.SLOT_FORWARD_SECONDARY, CommandButton.SLOT_OVERFLOW)
        .build(),
    ) else emptyList()
    session.setMediaButtonPreferences(buttons)
  }

  private fun shuffleOrderFor(ids: Collection<String>, current: String?): List<String> {
    val keys = ids.associateWith { id ->
      val track = entries.getValue(id).getJSONObject("track")
      QueueOrder.TrackKey(track.optString("id", id), track.optString("artist").substringBefore(",").trim().lowercase())
    }
    return QueueOrder.shuffled(ids, current, trackKey = keys::getValue)
  }

  private fun cycleMode() {
    when {
      player.shuffleModeEnabled -> {
        player.shuffleModeEnabled = false
        player.repeatMode = Player.REPEAT_MODE_ALL
      }
      player.repeatMode == Player.REPEAT_MODE_ONE -> {
        val current = currentId()
        val alreadyPlayed = entries.keys.take(indexOf(current).coerceAtLeast(0))
        val upcoming = entries.keys.drop(alreadyPlayed.size)
        syncShuffle(alreadyPlayed + shuffleOrderFor(upcoming, current))
        player.repeatMode = Player.REPEAT_MODE_ALL
        player.shuffleModeEnabled = true
      }
      else -> player.repeatMode = Player.REPEAT_MODE_ONE
    }
    saveQueue()
  }

  private fun indexOf(id: String?): Int = if (id == null) -1 else entries.keys.indexOf(id)

  private fun currentId(): String? = player.currentMediaItem?.mediaId

  private fun playbackOrder(): List<String> =
    if (player.shuffleModeEnabled) shuffledIds else entries.keys.toList()

  private fun syncShuffle(order: List<String>) {
    val indexes = entries.keys.withIndex().associate { it.value to it.index }
    shuffledIds = QueueOrder.normalize(indexes.keys, order)
    if (shuffledIds.isNotEmpty()) {
      player.setShuffleOrder(DefaultShuffleOrder(shuffledIds.map { indexes.getValue(it) }.toIntArray(), Random.nextLong()))
    }
  }

  private fun mediaItem(entry: JSONObject, artwork: Uri? = null): MediaItem {
    val track = entry.getJSONObject("track")
    val uri = Uri.parse(track.getString("uri"))
    require(uri.scheme == "content" || uri.scheme == "file") { "Select a local audio file." }
    return MediaItem.Builder()
      .setMediaId(entry.getString("id"))
      .setUri(uri)
      .setMediaMetadata(MediaMetadata.Builder()
        .setTitle(track.getString("title"))
        .setArtist(track.getString("artist"))
        .setAlbumTitle(track.optString("album").ifBlank { null })
        .setArtworkUri(artwork)
        .build())
      .build()
  }

  private fun setQueue(items: List<JSONObject>, current: String?, position: Long, shuffle: Boolean, order: List<String>, play: Boolean) {
    val media = items.map { mediaItem(it) }
    entries.clear()
    items.forEach { entries[it.getString("id")] = it }
    lastHistoryId = null
    player.pause()
    if (media.isEmpty()) {
      player.clearMediaItems()
    } else {
      player.setMediaItems(media, indexOf(current).coerceAtLeast(0), position.coerceAtLeast(0))
    }
    val shuffled = if (order.isEmpty() && shuffle) {
      shuffleOrderFor(entries.keys, current ?: entries.keys.firstOrNull())
    } else order
    syncShuffle(shuffled)
    player.shuffleModeEnabled = shuffle
    if (shuffle) player.repeatMode = Player.REPEAT_MODE_ALL
    lastTransitionId = currentId()
    if (media.isNotEmpty()) {
      if (play) {
        player.prepare()
        player.play()
      }
      loadCurrentArtwork()
    }
    saveQueue()
  }

  private fun dispatch(action: String, payload: JSONObject) {
    if (action !in setOf("checkpoint", "migrateHistory", "clearHistory", "reconcile")) error = null
    when (action) {
      "set" -> {
        failedIds.clear()
        setQueue(objects(payload.getJSONArray("entries")), payload.optString("currentId"),
          payload.optLong("positionMs"), payload.optBoolean("shuffle"), strings(payload.optJSONArray("order")),
          payload.optBoolean("play", true))
        if (payload.has("repeat")) {
          player.repeatMode = if (!player.shuffleModeEnabled && payload.getInt("repeat") == Player.REPEAT_MODE_ONE)
            Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_ALL
          checkpoint()
        }
      }
      "append", "nextUp" -> insert(payload.getJSONObject("entry"), action == "nextUp")
      "remove" -> remove(payload.getString("id"))
      "move" -> move(payload.getString("id"), payload.getString("beforeId"))
      "clearUpcoming" -> {
        val order = playbackOrder()
        val upcoming = order.drop((currentId()?.let(order::indexOf) ?: -1) + 1)
        upcoming.sortedByDescending(::indexOf).forEach { id ->
          val index = indexOf(id)
          entries.remove(id)
          player.removeMediaItem(index)
        }
        syncShuffle(order)
        saveQueue()
      }
      "jump" -> {
        val index = indexOf(payload.optString("id"))
        if (index >= 0) {
          player.seekTo(index, 0)
          player.prepare()
          player.play()
        }
      }
      "toggle" -> if (player.playWhenReady) player.pause() else resume()
      "pause" -> player.pause()
      "resume" -> resume()
      "seek" -> {
        val position = payload.getLong("positionMs").coerceAtLeast(0)
        val duration = player.duration.takeIf { it > 0 }
          ?: (currentId()?.let(entries::get)?.optJSONObject("track")?.optDouble("duration", 0.0)?.times(1000)?.toLong() ?: 0)
        player.seekTo(if (duration > 0) minOf(position, duration) else position)
      }
      "next" -> step(true)
      "previous" -> step(false)
      "cycleMode" -> cycleMode()
      "sleep" -> {
        handler.removeCallbacks(stopForSleep)
        val minutes = payload.getInt("minutes").coerceIn(0, 180)
        sleepUntil = if (minutes > 0) SystemClock.elapsedRealtime() + minutes * 60_000L else 0
        if (minutes > 0) handler.postDelayed(stopForSleep, minutes * 60_000L)
      }
      "checkpoint" -> Unit
      "reconcile" -> reconcile(objects(payload.getJSONArray("tracks")))
      "migrateHistory" -> {
        objects(payload.getJSONArray("recent")).forEach { track ->
          if (history.none { it.optString("id") == track.optString("id") }) {
            history.add(track)
          }
        }
        if (history.size > 20) history.subList(20, history.size).clear()
        prefs.edit().putString("recent", JSONArray(history).toString()).apply()
      }
      "clearHistory" -> {
        history.clear()
        prefs.edit().remove("recent").apply()
      }
      "reset" -> {
        handler.removeCallbacks(stopForSleep)
        sleepUntil = 0
        failedIds.clear()
        player.stop()
        player.repeatMode = Player.REPEAT_MODE_ALL
        setQueue(emptyList(), null, 0, false, emptyList(), false)
      }
      else -> throw IllegalArgumentException("Unknown playback command.")
    }
  }

  private fun resume() {
    if (entries.isEmpty()) return
    if (player.playbackState == Player.STATE_ENDED) {
      val first = playbackOrder().firstOrNull() ?: return
      player.seekTo(indexOf(first), 0)
    }
    failedIds.clear()
    if (player.playbackState == Player.STATE_IDLE) player.prepare()
    player.play()
  }

  private fun step(forward: Boolean) {
    if (entries.isEmpty()) return
    if (forward) {
      if (player.hasNextMediaItem()) player.seekToNextMediaItem() else return
    } else {
      player.seekToPrevious()
    }
    if (player.playbackState == Player.STATE_IDLE) player.prepare()
  }

  private fun insert(entry: JSONObject, next: Boolean) {
    val id = entry.getString("id")
    val item = mediaItem(entry)
    if (entries.isEmpty()) {
      setQueue(listOf(entry), id, 0, player.shuffleModeEnabled, emptyList(), next)
      return
    }
    val before = playbackOrder()
    val current = currentId()
    val index = if (next && !player.shuffleModeEnabled) indexOf(current) + 1 else entries.size
    val updated = entries.values.toMutableList().apply { add(index, entry) }
    entries.clear()
    updated.forEach { entries[it.getString("id")] = it }
    player.addMediaItem(index, item)
    syncShuffle(QueueOrder.insert(before, id, current, next))
    saveQueue()
  }

  private fun remove(id: String) {
    val index = indexOf(id)
    if (index < 0 || id == currentId()) return
    entries.remove(id)
    player.removeMediaItem(index)
    syncShuffle(shuffledIds)
    saveQueue()
  }

  private fun move(id: String, targetId: String) {
    if (id == currentId() || targetId == currentId() || id == targetId) return
    val before = playbackOrder()
    val order = QueueOrder.moveUpcoming(before, currentId(), id, targetId)
    if (order == before) return
    if (player.shuffleModeEnabled) {
      syncShuffle(order)
    } else {
      val updated = order.map(entries::getValue)
      entries.clear()
      updated.forEach { entries[it.getString("id")] = it }
      player.moveMediaItem(before.indexOf(id), before.indexOf(targetId))
      syncShuffle(order)
    }
    saveQueue()
  }

  private fun reconcile(tracks: List<JSONObject>) {
    val available = tracks.associateBy { it.getString("id") }
    var changed = false
    entries.entries.forEachIndexed { index, (id, entry) ->
      val saved = entry.getJSONObject("track")
      val updated = available[saved.getString("id")] ?: return@forEachIndexed
      if (saved.toString() == updated.toString()) return@forEachIndexed
      if (id == currentId() && player.playbackState != Player.STATE_IDLE &&
        saved.optString("uri") != updated.optString("uri")) return@forEachIndexed

      val art = player.getMediaItemAt(index).mediaMetadata.artworkUri.takeIf {
        saved.optLong("modificationTime") == updated.optLong("modificationTime")
      }
      entry.put("track", updated)
      player.replaceMediaItem(index, mediaItem(entry, art))
      if (id == currentId() && art == null) loadCurrentArtwork()
      changed = true
    }
    val playing = currentId()
    if (player.playbackState == Player.STATE_IDLE && !player.playWhenReady && playing != null) {
      val order = playbackOrder()
      val current = order.indexOf(playing)
      fun availableEntry(id: String) = entries[id]?.getJSONObject("track")?.getString("id")?.let(available::containsKey) == true
      if (current >= 0 && !availableEntry(order[current])) {
        val next = order.drop(current + 1).firstOrNull(::availableEntry) ?: order.firstOrNull(::availableEntry)
        if (next != null) player.seekTo(indexOf(next), 0)
      }
    }
    if (changed) saveQueue()
  }

  private fun updateEffectsSession(id: Int) {
    if (effectsSession == id) return
    if (effectsSession != C.AUDIO_SESSION_ID_UNSET) broadcastEffect(AudioEffect.ACTION_CLOSE_AUDIO_EFFECT_CONTROL_SESSION, effectsSession)
    effectsSession = id
    if (id != C.AUDIO_SESSION_ID_UNSET) broadcastEffect(AudioEffect.ACTION_OPEN_AUDIO_EFFECT_CONTROL_SESSION, id)
  }

  private fun broadcastEffect(action: String, id: Int) {
    sendBroadcast(Intent(action).apply {
      putExtra(AudioEffect.EXTRA_AUDIO_SESSION, id)
      putExtra(AudioEffect.EXTRA_PACKAGE_NAME, packageName)
      putExtra(AudioEffect.EXTRA_CONTENT_TYPE, AudioEffect.CONTENT_TYPE_MUSIC)
    })
  }

  private fun snapshot(knownQueueVersion: String) = JSONObject()
    .put("queueVersion", queueVersion)
    .apply { if (knownQueueVersion != queueVersion) put("entries", JSONArray(playbackOrder().mapNotNull(entries::get))) }
    .put("currentId", currentId())
    .put("isPlaying", player.isPlaying)
    .put("isBuffering", player.playbackState == Player.STATE_BUFFERING)
    .put("isShuffle", player.shuffleModeEnabled)
    .put("repeat", player.repeatMode)
    .put("error", error)
    .put("sleepRemaining", (sleepUntil - SystemClock.elapsedRealtime()).coerceAtLeast(0))
    .put("initialized", prefs.contains("queue"))
    .put("recent", JSONArray(history))

  private fun saveQueue() {
    queueVersion = UUID.randomUUID().toString()
    prefs.edit()
      .putString("queue", JSONArray(entries.values.toList()).toString())
      .putString("order", JSONArray(shuffledIds).toString())
      .putBoolean("shuffle", player.shuffleModeEnabled)
      .putString("current", currentId())
      .putLong("position", player.currentPosition)
      .putInt("repeat", player.repeatMode)
      .apply()
  }

  private fun checkpoint() {
    if (entries.isEmpty()) return
    prefs.edit().putString("current", currentId())
      .putLong("position", player.currentPosition)
      .putInt("repeat", player.repeatMode).apply()
  }

  private fun restore() {
    history.addAll(runCatching { objects(JSONArray(prefs.getString("recent", "[]"))) }.getOrDefault(emptyList()))
    val raw = prefs.getString("queue", null) ?: return
    runCatching {
      val saved = objects(JSONArray(raw))
      val current = prefs.getString("current", null)
      val position = prefs.getLong("position", 0)
      val repeat = prefs.getInt("repeat", Player.REPEAT_MODE_ALL)
      player.repeatMode = if (repeat == Player.REPEAT_MODE_ONE) repeat else Player.REPEAT_MODE_ALL
      val currentTrack = saved.firstOrNull { it.optString("id") == current }?.optJSONObject("track")
      val duration = (currentTrack?.optDouble("duration", 0.0) ?: 0.0) * 1000
      val time = if (duration > 0) position.coerceIn(0, duration.toLong()) else position
      setQueue(saved, current, time, prefs.getBoolean("shuffle", false),
        strings(JSONArray(prefs.getString("order", "[]"))), false)
    }
  }

  private fun recordHistory(track: JSONObject) {
    history.removeAll { it.optString("id") == track.optString("id") }
    history.add(0, track)
    if (history.size > 20) history.removeAt(history.lastIndex)
    prefs.edit().putString("recent", JSONArray(history).toString()).apply()
  }

  private fun loadCurrentArtwork() {
    val ticket = ++artworkRequest
    val id = currentId() ?: return
    val entry = entries[id] ?: return
    val track = entry.getJSONObject("track")
    ArtworkCache.request(this, track.getString("uri"), track.optLong("modificationTime")) { artwork ->
      handler.post {
        if (ticket != artworkRequest || artwork == null || currentId() != id || indexOf(id) < 0) return@post
        val index = indexOf(id)
        val item = player.getMediaItemAt(index)
        if (item.mediaMetadata.artworkUri == artwork) return@post
        player.replaceMediaItem(index, mediaItem(entry, artwork))
      }
    }
  }

  private fun notifyApp() {
    if (!::session.isInitialized) return
    session.connectedControllers.filter { it.packageName == packageName }.forEach {
      session.sendCustomCommand(it, SessionCommand(PLAYBACK_COMMAND, Bundle.EMPTY), Bundle.EMPTY)
    }
  }

  private fun objects(array: JSONArray): List<JSONObject> = List(array.length()) { array.getJSONObject(it) }

  private fun strings(array: JSONArray?): List<String> =
    if (array == null) emptyList() else List(array.length()) { array.getString(it) }
}
