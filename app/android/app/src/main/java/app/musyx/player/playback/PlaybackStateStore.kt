package app.musyx.player.playback

import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

internal data class SavedPlaybackQueue(
  val entries: List<JSONObject>,
  val order: List<String>,
  val currentId: String?,
  val position: Long,
  val shuffle: Boolean,
  val repeat: Int,
)

internal class PlaybackStateStore(
  private val prefs: SharedPreferences,
  private val progress: SharedPreferences,
) {
  val initialized: Boolean get() = prefs.contains("queue")

  fun loadQueue(defaultRepeat: Int): SavedPlaybackQueue? {
    val raw = prefs.getString("queue", null) ?: return null
    // Older installs have no version. A queue saved just before process death
    // can also be newer than the last checkpoint, so retain its own position.
    val version = prefs.getString("queueVersion", null)
    val latest = if (version != null && version == progress.getString("queueVersion", null)) progress else prefs
    return SavedPlaybackQueue(
      entries = jsonObjects(JSONArray(raw)),
      order = jsonStrings(JSONArray(prefs.getString("order", "[]"))),
      currentId = latest.getString("current", null),
      position = latest.getLong("position", 0),
      shuffle = prefs.getBoolean("shuffle", false),
      repeat = latest.getInt("repeat", defaultRepeat),
    )
  }

  fun saveQueue(version: String, queue: SavedPlaybackQueue) {
    prefs.edit()
      .putString("queueVersion", version)
      .putString("queue", JSONArray(queue.entries).toString())
      .putString("order", JSONArray(queue.order).toString())
      .putBoolean("shuffle", queue.shuffle)
      .putString("current", queue.currentId)
      .putLong("position", queue.position)
      .putInt("repeat", queue.repeat)
      .apply()
  }

  fun checkpoint(currentId: String?, position: Long, repeat: Int) {
    val version = prefs.getString("queueVersion", null) ?: return
    progress.edit().putString("queueVersion", version)
      .putString("current", currentId).putLong("position", position).putInt("repeat", repeat).apply()
  }

  fun loadHistory(): List<JSONObject> = runCatching {
    jsonObjects(JSONArray(prefs.getString("recent", "[]")))
  }.getOrDefault(emptyList())

  fun saveHistory(history: List<JSONObject>) {
    prefs.edit().putString("recent", JSONArray(history).toString()).apply()
  }

  fun clearHistory() {
    prefs.edit().remove("recent").apply()
  }
}
