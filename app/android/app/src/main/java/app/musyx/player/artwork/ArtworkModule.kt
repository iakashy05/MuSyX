package app.musyx.player.artwork

import android.media.MediaMetadataRetriever
import android.media.MediaScannerConnection
import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest

class ArtworkModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "MuSyXArtwork"

  private val cacheDir: File by lazy {
    File(reactContext.cacheDir, "musyx_artworks").apply {
      if (!exists()) mkdirs()
    }
  }

  private fun hashString(input: String): String {
    val md = MessageDigest.getInstance("MD5")
    return md.digest(input.toByteArray()).joinToString("") { "%02x".format(it) }
  }

  private fun isFileAvailable(rawUri: String): Boolean {
    return try {
      if (rawUri.startsWith("content://")) {
        reactContext.contentResolver.openInputStream(Uri.parse(rawUri))?.use { true } ?: false
      } else {
        val cleanPath = if (rawUri.startsWith("file://")) {
          Uri.parse(rawUri).path ?: rawUri.removePrefix("file://")
        } else {
          rawUri
        }
        val file = File(cleanPath)
        file.exists() && file.length() > 0
      }
    } catch (_: Exception) {
      false
    }
  }

  private fun extractArtwork(rawUri: String): String? {
    try {
      val hash = hashString(rawUri)
      val targetFile = File(cacheDir, "$hash.jpg")
      if (targetFile.exists() && targetFile.length() > 0) {
        return "file://${targetFile.absolutePath}"
      }

      val retriever = MediaMetadataRetriever()
      try {
        if (rawUri.startsWith("content://")) {
          retriever.setDataSource(reactContext, Uri.parse(rawUri))
        } else {
          val cleanPath = if (rawUri.startsWith("file://")) {
            Uri.parse(rawUri).path ?: rawUri.removePrefix("file://")
          } else {
            rawUri
          }
          retriever.setDataSource(cleanPath)
        }

        val picture = retriever.embeddedPicture
        if (picture != null && picture.isNotEmpty()) {
          FileOutputStream(targetFile).use { out ->
            out.write(picture)
            out.flush()
          }
          return "file://${targetFile.absolutePath}"
        }
      } finally {
        try {
          retriever.release()
        } catch (_: Exception) {}
      }
    } catch (_: Exception) {}
    return null
  }

  @ReactMethod
  fun getArtwork(uri: String, promise: Promise) {
    CoroutineScope(Dispatchers.IO).launch {
      val result = extractArtwork(uri)
      promise.resolve(result)
    }
  }

  @ReactMethod
  fun getBatchArtwork(uris: ReadableArray, promise: Promise) {
    CoroutineScope(Dispatchers.IO).launch {
      val map: WritableMap = Arguments.createMap()
      for (i in 0 until uris.size()) {
        val uri = uris.getString(i) ?: continue
        val artUri = extractArtwork(uri)
        if (artUri != null) {
          map.putString(uri, artUri)
        }
      }
      promise.resolve(map)
    }
  }

  @ReactMethod
  fun scanAndValidateTracks(uris: ReadableArray, promise: Promise) {
    CoroutineScope(Dispatchers.IO).launch {
      val validUris = Arguments.createArray()
      val artworkMap = Arguments.createMap()

      for (i in 0 until uris.size()) {
        val rawUri = uris.getString(i) ?: continue

        // 1. Verify physical file existence
        val exists = isFileAvailable(rawUri)
        if (!exists) {
          // File was deleted from storage! Prune stale entry from Android MediaStore
          try {
            val cleanPath = if (rawUri.startsWith("file://")) {
              Uri.parse(rawUri).path ?: rawUri.removePrefix("file://")
            } else {
              null
            }
            if (cleanPath != null) {
              MediaScannerConnection.scanFile(reactContext, arrayOf(cleanPath), null, null)
            }
          } catch (_: Exception) {}
          continue
        }

        validUris.pushString(rawUri)

        // 2. Extract or resolve cached artwork
        val artUri = extractArtwork(rawUri)
        if (artUri != null) {
          artworkMap.putString(rawUri, artUri)
        }
      }

      val result = Arguments.createMap().apply {
        putArray("validUris", validUris)
        putMap("artworks", artworkMap)
      }
      promise.resolve(result)
    }
  }
}
