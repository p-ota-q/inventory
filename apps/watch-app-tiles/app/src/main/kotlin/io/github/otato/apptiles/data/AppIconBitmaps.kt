package io.github.otato.apptiles.data

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.drawable.Drawable
import androidx.core.graphics.createBitmap
import java.io.ByteArrayOutputStream

/**
 * アプリのアイコンを、丸い画像にする。
 *
 * タイルは Drawable をそのまま描けないので、画像（PNG）にして渡す。
 * Wear OS のランチャーと同じく丸く切り抜き、形のそろわない古いアイコンも丸に見せる。
 */
object AppIconBitmaps {

    fun circle(icon: Drawable, sizePx: Int): Bitmap {
        val bitmap = createBitmap(sizePx, sizePx)
        val canvas = Canvas(bitmap)
        val previousBounds = icon.copyBounds()
        icon.setBounds(0, 0, sizePx, sizePx)
        icon.draw(canvas)
        icon.bounds = previousBounds

        // 円の外側を透明にする
        val mask = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
        }
        val radius = sizePx / 2f
        canvas.drawCircle(radius, radius, radius, mask)
        return bitmap
    }

    fun png(bitmap: Bitmap): ByteArray =
        ByteArrayOutputStream().use { out ->
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
            out.toByteArray()
        }
}
