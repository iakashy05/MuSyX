package app.musyx.player.artwork

import android.content.ContentUris
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.util.AtomicFile
import java.io.File
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executors

class ArtworkModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private val scanWorker = Executors.newSingleThreadExecutor()

  private val index by lazy { AtomicFile(File(context.cacheDir, "musyx_library_v2.json")) }

  @ReactMethod
  fun readIndex(promise: Promise) {
    scanWorker.execute {
      try { promise.resolve(if (index.baseFile.exists()) String(index.readFully(), Charsets.UTF_8) else null) }
      catch (failure: Exception) { promise.reject("LIBRARY_CACHE", "Could not read the library index.", failure) }
    }
  }

  @ReactMethod
  fun saveIndex(data: String, promise: Promise) {
    scanWorker.execute {
      try {
        val stream = index.startWrite()
        try { stream.write(data.toByteArray(Charsets.UTF_8)); index.finishWrite(stream) }
        catch (failure: Exception) { index.failWrite(stream); throw failure }
        promise.resolve(null)
      } catch (failure: Exception) { promise.reject("LIBRARY_CACHE", "Could not save the library index.", failure) }
    }
  }

  override fun getName() = "MuSyXArtwork"

  @ReactMethod
  fun getArtwork(uri: String, modified: Double, promise: Promise) {
    ArtworkCache.request(context, uri, modified.toLong()) { promise.resolve(it?.toString()) }
  }

  @ReactMethod
  fun clearArtwork(promise: Promise) {
    ArtworkCache.clear(context) { cleared ->
      if (cleared) promise.resolve(null)
      else promise.reject("ARTWORK_CACHE_BUSY", "Try again after the artwork requests finish.")
    }
  }

  @ReactMethod
  fun audioRevision(promise: Promise) {
    scanWorker.execute {
      if (Build.VERSION.SDK_INT < 30) {
        promise.resolve(null)
        return@execute
      }
      try {
        // Generation numbers are only comparable within one database version and volume.
        val revision = JSONArray()
        MediaStore.getExternalVolumeNames(context).sorted().forEach { volume ->
          revision.put(JSONArray().put(volume).put(MediaStore.getVersion(context, volume))
            .put(MediaStore.getGeneration(context, volume)))
        }
        promise.resolve(revision.toString())
      } catch (_: Exception) {
        // A provider may be unavailable while removable storage is changing.
        promise.resolve(null)
      }
    }
  }

  @ReactMethod
  fun scanLocalAudio(promise: Promise) {
    scanWorker.execute {
      try {
        val result = JSONArray()
        val volumes = if (Build.VERSION.SDK_INT >= 29) MediaStore.getExternalVolumeNames(context) else setOf("external")
        volumes.forEach { volume -> scanVolume(volume, result) }
        promise.resolve(result.toString())
      } catch (failure: Exception) {
        promise.reject("LIBRARY_SCAN", "Could not read the device music library.", failure)
      }
    }
  }

  override fun invalidate() {
    scanWorker.shutdown()
    super.invalidate()
  }

  private fun scanVolume(volume: String, result: JSONArray) {
    val collection = MediaStore.Audio.Media.getContentUri(volume)
    val columns = mutableListOf("_id", "_display_name", "title", "artist", "album",
      "album_id", "duration", "track", "date_added", "date_modified")
    columns.add(if (Build.VERSION.SDK_INT >= 29) "relative_path" else "_data")
    val detailed = if (Build.VERSION.SDK_INT >= 30) columns + listOf("album_artist", "disc_number", "cd_track_number") else columns
    val cursor = try {
      context.contentResolver.query(collection, detailed.toTypedArray(), null, null, null)
    } catch (failure: IllegalArgumentException) {
      if (detailed === columns) throw failure
      context.contentResolver.query(collection, columns.toTypedArray(), null, null, null)
    } ?: throw IllegalStateException("MediaStore did not return audio for $volume")
    cursor.use {
      val indexes = detailed.associateWith(cursor::getColumnIndex)
      fun value(key: String): String? {
        val index = indexes[key] ?: -1
        return if (index >= 0 && !cursor.isNull(index)) cursor.getString(index)?.trim()?.takeUnless { it == "<unknown>" || it.isBlank() } else null
      }
      fun number(key: String) = value(key)?.substringBefore('/')?.toIntOrNull()
      while (cursor.moveToNext()) {
        val id = value("_id")?.toLongOrNull() ?: continue
        val filename = value("_display_name") ?: continue
        val folder = if (Build.VERSION.SDK_INT >= 29) value("relative_path")?.trimEnd('/') else value("_data")?.substringBeforeLast('/')
        val track = number("track") ?: 0
        val disc = number("disc_number") ?: (track / 1000).takeIf { it > 0 }
        val trackNumber = number("cd_track_number") ?: (track % 1000).takeIf { it > 0 }
        val localId = if (volume == "external_primary" || volume == "external") id.toString() else "$volume:$id"
        result.put(JSONObject()
          .put("id", localId)
          .put("uri", ContentUris.withAppendedId(collection, id).toString())
          .put("filename", filename)
          .put("title", value("title"))
          .put("artist", value("artist"))
          .put("album", value("album"))
          .put("albumArtist", value("album_artist"))
          .put("albumId", value("album_id")?.let { "$volume:$it" })
          .put("discNumber", disc)
          .put("trackNumber", trackNumber)
          .put("folder", folder?.substringAfterLast('/') ?: "Music")
          .put("folderPath", "$volume/${folder.orEmpty()}")
          .put("duration", (value("duration")?.toLongOrNull() ?: 0) / 1000.0)
          .put("creationTime", (value("date_added")?.toLongOrNull() ?: 0) * 1000)
          .put("modificationTime", (value("date_modified")?.toLongOrNull() ?: 0) * 1000))
      }
    }
  }
}
