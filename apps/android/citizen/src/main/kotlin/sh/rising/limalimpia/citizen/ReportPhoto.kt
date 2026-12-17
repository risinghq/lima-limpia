package sh.rising.limalimpia.citizen

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import androidx.core.content.FileProvider
import androidx.exifinterface.media.ExifInterface
import java.io.ByteArrayOutputStream
import java.io.File
import kotlin.math.max
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The server refuses a photo over 1 MB (MAX_PHOTO_BYTES in the API). */
const val MAX_PHOTO_BYTES = 1024 * 1024

private const val LONG_SIDE = 1280

/** A fresh file in the cache the camera app writes to, shared through the photos FileProvider. */
fun cameraTarget(context: Context): Uri {
  val dir = File(context.cacheDir, "photos").apply { mkdirs() }
  val file = File(dir, "camera.jpg")
  return FileProvider.getUriForFile(context, "${context.packageName}.photos", file)
}

/**
 * Reads the image at [uri] and returns it as an upright JPEG under
 * [MAX_PHOTO_BYTES], with the long side at most 1280 px. Null when the image
 * cannot be read. Re-encoding also drops the EXIF block, so the upload carries
 * no GPS position or camera details.
 */
suspend fun preparePhoto(context: Context, uri: Uri): ByteArray? = withContext(Dispatchers.IO) {
  val resolver = context.contentResolver
  val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  // A bounds-only decode always returns null; the sizes land in bounds.
  val stream = resolver.openInputStream(uri) ?: return@withContext null
  stream.use { BitmapFactory.decodeStream(it, null, bounds) }
  if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return@withContext null

  val options = BitmapFactory.Options().apply { inSampleSize = sampleSize(max(bounds.outWidth, bounds.outHeight)) }
  val decoded = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) } ?: return@withContext null
  val rotation = resolver.openInputStream(uri)?.use { ExifInterface(it).rotationDegrees } ?: 0
  compress(upright(decoded, rotation))
}

// The largest power of two that keeps the long side at or above LONG_SIDE,
// so the decode stays small and the scale step only shrinks.
private fun sampleSize(longSide: Int): Int {
  var size = 1
  while (longSide / (size * 2) >= LONG_SIDE) size *= 2
  return size
}

private fun upright(bitmap: Bitmap, rotation: Int): Bitmap {
  val scale = minOf(1f, LONG_SIDE.toFloat() / max(bitmap.width, bitmap.height))
  if (rotation == 0 && scale == 1f) return bitmap
  val matrix = Matrix().apply {
    postScale(scale, scale)
    postRotate(rotation.toFloat())
  }
  return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
}

private fun compress(bitmap: Bitmap): ByteArray? {
  var quality = 80
  while (quality >= 40) {
    val out = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.JPEG, quality, out)
    if (out.size() <= MAX_PHOTO_BYTES) return out.toByteArray()
    quality -= 10
  }
  return null
}
