package com.noor.companion;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;

/** The filled part of a widget's ring. White: the layout gives it its colour, for light and dark mode. */
final class WidgetRing {
    private static final int SIZE = 360;
    // Same proportions as res/drawable/widget_ring_track.xml
    private static final float STROKE = SIZE * 0.06f;
    private static final float INSET = SIZE * 0.04f;

    private WidgetRing() {}

    static Bitmap draw(float progress) {
        Bitmap bitmap = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888);
        float sweep = 360 * Math.max(0, Math.min(1, progress));
        if (sweep > 0) {
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
            paint.setColor(Color.WHITE);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(STROKE);
            paint.setStrokeCap(Paint.Cap.ROUND);
            new Canvas(bitmap).drawArc(INSET, INSET, SIZE - INSET, SIZE - INSET, -90, sweep, false, paint);
        }
        return bitmap;
    }
}
