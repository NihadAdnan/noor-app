package com.noor.companion;

import android.content.Context;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.Surface;
import android.view.View;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity implements SensorEventListener {
    private SensorManager sensorManager;
    private Sensor rotationSensor;
    private Sensor accelSensor;
    private Sensor magSensor;
    private boolean usingRotationVector = false;

    private final float[] gravity = new float[3];
    private final float[] geomagnetic = new float[3];
    private boolean hasGravity = false;
    private boolean hasMag = false;
    private final float[] rotationMatrix = new float[9];
    private final float[] remappedMatrix = new float[9];
    private final float[] orientationAngles = new float[3];

    private long lastEmitMs = 0L;
    // Sensors run only while the Qibla screen is open AND the app is in the foreground.
    private volatile boolean compassWanted = false;
    private boolean resumed = false;
    private boolean sensorsOn = false;
    private float smoothedHeading = Float.NaN;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Local plugin the web app uses to switch the compass on/off (see NoorCompassPlugin)
        registerPlugin(NoorCompassPlugin.class);
        // Sound and vibration for taps (see NoorFeedbackPlugin)
        registerPlugin(NoorFeedbackPlugin.class);
        // Prayer alerts with a picture (see NoorAlertsPlugin)
        registerPlugin(NoorAlertsPlugin.class);
        // Home screen widgets (see NoorWidgetsPlugin)
        registerPlugin(NoorWidgetsPlugin.class);
        // The exact position (see NoorLocationPlugin)
        registerPlugin(NoorLocationPlugin.class);
        // The recitation on the lock screen (see NoorPlaybackPlugin)
        registerPlugin(NoorPlaybackPlugin.class);
        super.onCreate(savedInstanceState);

        // Keep content clear of status bar, camera cutout, and navigation bar on Android 15/16+
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.parseColor("#080D22"));
        getWindow().setNavigationBarColor(Color.parseColor("#121A3A"));

        View rootView = findViewById(android.R.id.content);
        if (rootView != null) {
            rootView.setBackgroundColor(Color.parseColor("#080D22"));
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(rootView);
        }

        // Initialize native Android hardware compass sensors
        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if (rotationSensor != null) {
                usingRotationVector = true;
            } else {
                accelSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
                magSensor = sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
            }
        }
    }

    /** Called by NoorCompassPlugin when the Qibla screen opens or closes. */
    void setCompassWanted(boolean active) {
        compassWanted = active;
        runOnUiThread(this::updateSensors);
    }

    private void updateSensors() {
        boolean shouldRun = compassWanted && resumed && sensorManager != null;
        if (shouldRun == sensorsOn) return;
        if (shouldRun) {
            if (usingRotationVector && rotationSensor != null) {
                sensorManager.registerListener(this, rotationSensor, SensorManager.SENSOR_DELAY_GAME);
            } else {
                if (accelSensor != null) {
                    sensorManager.registerListener(this, accelSensor, SensorManager.SENSOR_DELAY_GAME);
                }
                if (magSensor != null) {
                    sensorManager.registerListener(this, magSensor, SensorManager.SENSOR_DELAY_GAME);
                }
            }
        } else {
            sensorManager.unregisterListener(this);
            smoothedHeading = Float.NaN;
        }
        sensorsOn = shouldRun;
    }

    @Override
    public void onResume() {
        super.onResume();
        resumed = true;
        updateSensors();
    }

    @Override
    public void onPause() {
        super.onPause();
        resumed = false;
        updateSensors();
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event == null || event.sensor == null) return;

        boolean updated = false;
        if (usingRotationVector && event.sensor.getType() == Sensor.TYPE_ROTATION_VECTOR) {
            SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values);
            updated = true;
        } else if (event.sensor.getType() == Sensor.TYPE_ACCELEROMETER) {
            System.arraycopy(event.values, 0, gravity, 0, 3);
            hasGravity = true;
            if (hasMag) {
                updated = SensorManager.getRotationMatrix(rotationMatrix, null, gravity, geomagnetic);
            }
        } else if (event.sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) {
            System.arraycopy(event.values, 0, geomagnetic, 0, 3);
            hasMag = true;
            if (hasGravity) {
                updated = SensorManager.getRotationMatrix(rotationMatrix, null, gravity, geomagnetic);
            }
        }

        if (!updated) return;
        orientationForScreen();

        long now = System.currentTimeMillis();
        if (now - lastEmitMs < 33L) return; // ~30 Hz; the web view interpolates every frame
        lastEmitMs = now;

        float rawDeg = (float) ((Math.toDegrees(orientationAngles[0]) + 360.0) % 360.0);
        if (Float.isNaN(smoothedHeading)) {
            smoothedHeading = rawDeg;
        } else {
            float delta = ((rawDeg - smoothedHeading + 540f) % 360f) - 180f;
            smoothedHeading = (smoothedHeading + delta * 0.5f + 360f) % 360f; // light noise filter only
        }

        final float headingToSend = smoothedHeading;
        final WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.post(() -> {
                String js = "window.__NOOR_NATIVE_COMPASS__=true;" +
                    "window.dispatchEvent(new CustomEvent('noor-compass',{detail:{heading:" +
                    headingToSend + ",native:true}}));";
                webView.evaluateJavascript(js, null);
            });
        }
    }

    /**
     * Heading must follow the top of the SCREEN, not the top of the device:
     * remap the axes when the display is rotated to landscape or upside down.
     * Note: this is MAGNETIC north; the web layer adds the local declination.
     */
    private void orientationForScreen() {
        Display display = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
            ? getDisplay()
            : getWindowManager().getDefaultDisplay();
        int rotation = display != null ? display.getRotation() : Surface.ROTATION_0;
        int axisX;
        int axisY;
        switch (rotation) {
            case Surface.ROTATION_90:
                axisX = SensorManager.AXIS_Y;
                axisY = SensorManager.AXIS_MINUS_X;
                break;
            case Surface.ROTATION_180:
                axisX = SensorManager.AXIS_MINUS_X;
                axisY = SensorManager.AXIS_MINUS_Y;
                break;
            case Surface.ROTATION_270:
                axisX = SensorManager.AXIS_MINUS_Y;
                axisY = SensorManager.AXIS_X;
                break;
            default:
                axisX = SensorManager.AXIS_X;
                axisY = SensorManager.AXIS_Y;
                break;
        }
        if (axisX == SensorManager.AXIS_X && axisY == SensorManager.AXIS_Y) {
            SensorManager.getOrientation(rotationMatrix, orientationAngles);
        } else {
            SensorManager.remapCoordinateSystem(rotationMatrix, axisX, axisY, remappedMatrix);
            SensorManager.getOrientation(remappedMatrix, orientationAngles);
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // No action required
    }
}
