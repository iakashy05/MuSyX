package app.musyx.player.playback

import android.os.Bundle
import org.json.JSONArray
import org.json.JSONObject

internal class PlaybackRequest private constructor(val payload: JSONObject) {
  val action: String = payload.optString("action")
  val queueVersion: String = payload.optString("queueVersion")

  companion object {
    fun decode(args: Bundle): PlaybackRequest = PlaybackRequest(JSONObject(args.getString("payload") ?: "{}"))
  }
}

internal data class PlaybackState(
  val queueVersion: String,
  val currentId: String?,
  val isPlaying: Boolean,
  val isBuffering: Boolean,
  val isShuffle: Boolean,
  val repeat: Int,
  val error: String?,
  val sleepRemaining: Long,
  val initialized: Boolean,
  val recent: List<JSONObject>,
) {
  fun encode(entries: List<JSONObject>?) = JSONObject()
    .put("queueVersion", queueVersion)
    .apply { if (entries != null) put("entries", JSONArray(entries)) }
    .put("currentId", currentId)
    .put("isPlaying", isPlaying)
    .put("isBuffering", isBuffering)
    .put("isShuffle", isShuffle)
    .put("repeat", repeat)
    .put("error", error)
    .put("sleepRemaining", sleepRemaining)
    .put("initialized", initialized)
    .put("recent", JSONArray(recent))
}

internal fun jsonObjects(array: JSONArray): List<JSONObject> = List(array.length()) { array.getJSONObject(it) }

internal fun jsonStrings(array: JSONArray?): List<String> =
  if (array == null) emptyList() else List(array.length()) { array.getString(it) }
