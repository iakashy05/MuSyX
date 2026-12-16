package app.musyx.player.artwork

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaMetadataRetriever
import android.net.Uri
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit

internal object ArtworkCache {
  private const val MAX_CACHE_BYTES = 32L * 1024 * 1024
  private const val MAX_SOURCE_BYTES = 16 * 1024 * 1024
  private const val IMAGE_SIZE = 512
  private val worker = ThreadPoolExecutor(1, 1, 15, TimeUnit.SECONDS, ArrayBlockingQueue(64))
    .apply { allowCoreThreadTimeOut(true) }
  private val misses = linkedSetOf<String>()
  // Only the single artwork worker writes these files. Android can evict
  // them independently, so recount before deleting anything.
  private var estimatedBytes: Long? = null

  private fun directory(context: Context) = File(context.cacheDir, "musyx_thumbnails").apply { mkdirs() }

  fun request(context: Context, source: String, modified: Long, completed: (Uri?) -> Unit) {
    val application = context.applicationContext
    try {
      worker.execute {
        val result = runCatching { thumbnail(application, source, modified) }.getOrNull()
        completed(result)
      }
    } catch (_: RejectedExecutionException) {
      completed(null)
    }
  }

  fun clear(context: Context, completed: (Boolean) -> Unit) {
    val application = context.applicationContext
    try {
      worker.execute {
        directory(application).listFiles().orEmpty().forEach(File::delete)
        File(application.cacheDir, "musyx_artworks").listFiles().orEmpty().forEach(File::delete)
        misses.clear()
        estimatedBytes = null
        completed(true)
      }
    } catch (_: RejectedExecutionException) {
      completed(false)
    }
  }

  private fun thumbnail(context: Context, source: String, modified: Long): Uri? {
    val key = MessageDigest.getInstance("SHA-256")
      .digest("$source:$modified".toByteArray()).joinToString("") { "%02x".format(it) }
    if (key in misses) return null
    val folder = directory(context)
    val target = File(folder, "$key.jpg")
    if (target.length() > 0) {
      val now = System.currentTimeMillis()
      if (now - target.lastModified() > 60_000) target.setLastModified(now)
      return Uri.fromFile(target)
    }
    val picture = runCatching {
      val retriever = MediaMetadataRetriever()
      try {
        retriever.setDataSource(context, Uri.parse(source))
        retriever.embeddedPicture
      } finally {
        retriever.release()
      }
    }.getOrElse { return null }
    if (picture == null || picture.isEmpty() || picture.size > MAX_SOURCE_BYTES) {
      misses.add(key)
      if (misses.size > 512) misses.remove(misses.first())
      return null
    }

    val dimensions = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(picture, 0, picture.size, dimensions)
    var sample = 1
    while (maxOf(dimensions.outWidth, dimensions.outHeight) / sample > IMAGE_SIZE * 2) sample *= 2
    val decoded = BitmapFactory.decodeByteArray(picture, 0, picture.size,
      BitmapFactory.Options().apply { inSampleSize = sample }) ?: return null
    val largestSide = maxOf(decoded.width, decoded.height)
    val scaled = if (largestSide > IMAGE_SIZE) {
      val scale = IMAGE_SIZE.toFloat() / largestSide
      Bitmap.createScaledBitmap(decoded, (decoded.width * scale).toInt().coerceAtLeast(1),
        (decoded.height * scale).toInt().coerceAtLeast(1), true)
    } else decoded

    val temporary = File(folder, "$key.tmp")
    try {
      val written = temporary.outputStream().use { scaled.compress(Bitmap.CompressFormat.JPEG, 85, it) }
      if (!written || !temporary.renameTo(target)) return null
    } finally {
      if (scaled !== decoded) scaled.recycle()
      decoded.recycle()
      temporary.delete()
    }

    trimIfNeeded(folder, target)
    return Uri.fromFile(target)
  }

  private fun trimIfNeeded(folder: File, target: File) {
    val estimate = estimatedBytes?.plus(target.length())
    if (estimate != null && estimate <= MAX_CACHE_BYTES) {
      estimatedBytes = estimate
      return
    }
    val files = folder.listFiles() ?: return
    var bytes = files.sumOf(File::length)
    if (bytes > MAX_CACHE_BYTES) {
      // Free space in batches so a full cache doesn't require sorting on every write.
      val oldest = files.map { it to it.lastModified() }.sortedBy { it.second }
      for ((file, _) in oldest) {
        if (bytes <= MAX_CACHE_BYTES * 9 / 10) break
        val length = file.length()
        if (file != target && file.delete()) bytes -= length
      }
    }
    estimatedBytes = bytes
  }
}
