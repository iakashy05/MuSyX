package app.musyx.player.artwork

import android.app.Activity
import android.content.Intent
import android.provider.OpenableColumns
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.concurrent.Executors

class LocalDocumentsModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private data class Request(val promise: Promise, val contents: String?)

  private val worker = Executors.newSingleThreadExecutor()
  private var pending: Request? = null
  private val listener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != DOCUMENT_REQUEST) return
      val request = pending ?: return
      pending = null
      val uri = data?.data
      if (resultCode != Activity.RESULT_OK || uri == null) {
        request.promise.resolve(null)
        return
      }
      worker.execute {
        try {
          if (request.contents == null) {
            val name = context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
              if (it.moveToFirst()) it.getString(0) else null
            }
            val contents = context.contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { reader ->
              val output = StringBuilder()
              val buffer = CharArray(4096)
              while (true) {
                val read = reader.read(buffer)
                if (read < 0) break
                output.append(buffer, 0, read)
                require(output.length <= MAX_DOCUMENT_CHARS) { "The document is too large." }
              }
              output.toString()
            } ?: error("The file could not be opened.")
            request.promise.resolve(Arguments.createMap().apply {
              putString("name", name ?: "Local file")
              putString("contents", contents)
            })
          } else {
            val stream = context.contentResolver.openOutputStream(uri, "wt") ?: error("The file could not be saved.")
            stream.bufferedWriter(Charsets.UTF_8).use { it.write(request.contents) }
            request.promise.resolve(true)
          }
        } catch (failure: Exception) {
          request.promise.reject("LOCAL_DOCUMENT", failure.message ?: "Could not open the document.", failure)
        }
      }
    }
  }

  init { context.addActivityEventListener(listener) }

  override fun getName() = "MuSyXDocuments"

  @ReactMethod
  fun read(promise: Promise) {
    launch(Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = "*/*"
      putExtra(Intent.EXTRA_LOCAL_ONLY, true)
    }, Request(promise, null))
  }

  @ReactMethod
  fun write(name: String, contents: String, promise: Promise) {
    if (contents.length > MAX_DOCUMENT_CHARS) {
      promise.reject("DOCUMENT_SIZE", "The playlist is too large to export.")
      return
    }
    launch(Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = "audio/x-mpegurl"
      putExtra(Intent.EXTRA_TITLE, name)
      putExtra(Intent.EXTRA_LOCAL_ONLY, true)
    }, Request(promise, contents))
  }

  private fun launch(intent: Intent, request: Request) {
    val activity = context.currentActivity
    if (activity == null) {
      request.promise.reject("LOCAL_DOCUMENT", "Open MuSyX to choose a file.")
      return
    }
    activity.runOnUiThread {
      if (pending != null) {
        request.promise.reject("LOCAL_DOCUMENT", "A document picker is already open.")
        return@runOnUiThread
      }
      try {
        pending = request
        activity.startActivityForResult(intent, DOCUMENT_REQUEST)
      } catch (failure: Exception) {
        pending = null
        request.promise.reject("LOCAL_DOCUMENT", "Could not open Android's file picker.", failure)
      }
    }
  }

  override fun invalidate() {
    context.removeActivityEventListener(listener)
    worker.shutdown()
    super.invalidate()
  }

  private companion object {
    const val DOCUMENT_REQUEST = 4510
    const val MAX_DOCUMENT_CHARS = 1_000_000
  }
}
