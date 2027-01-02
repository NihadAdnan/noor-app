package com.noor.companion;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import androidx.core.location.LocationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * The phone's own position, for the web app (src/lib/gps.ts). The web view's own location may be an old or a
 * rough one and does not say which, so the phone is asked directly:
 *   check()          -> { access: "precise" | "approximate" | "prompt" | "denied", enabled: whether location is on }
 *   ask()            asks for the precise position, then answers like check()
 *   start() / stop() what the phone knows already comes first, then every new position arrives as a "fix" event: { lat, lng, accuracy (m) }
 *   openSettings({ page: "app" | "location" })
 */
@CapacitorPlugin(
    name = "NoorLocation",
    permissions = {
        @Permission(alias = "location", strings = { Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION })
    }
)
public class NoorLocationPlugin extends Plugin implements LocationListener {
    /** An older position may be from another place */
    private static final long MAX_AGE_NS = 120_000_000_000L;
    /** Somebody on foot can be this much further away for every second a position is old */
    private static final double WALK_MS = 1.5;
    /** The app stops by itself long before this; it is only so that GPS can never be left on */
    private static final long LONGEST_MS = 60_000;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable stopNow = this::stopUpdates;

    private LocationManager manager() {
        return (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
    }

    private boolean has(String permission) {
        return ContextCompat.checkSelfPermission(getContext(), permission) == PackageManager.PERMISSION_GRANTED;
    }

    private void answer(PluginCall call) {
        String access;
        if (has(Manifest.permission.ACCESS_FINE_LOCATION)) access = "precise";
        else if (has(Manifest.permission.ACCESS_COARSE_LOCATION)) access = "approximate";
        else access = getPermissionState("location") == PermissionState.DENIED ? "denied" : "prompt";
        JSObject result = new JSObject();
        result.put("access", access);
        result.put("enabled", LocationManagerCompat.isLocationEnabled(manager()));
        call.resolve(result);
    }

    @PluginMethod
    public void check(PluginCall call) {
        answer(call);
    }

    @PluginMethod
    public void ask(PluginCall call) {
        if (has(Manifest.permission.ACCESS_FINE_LOCATION)) answer(call);
        else requestPermissionForAlias("location", call, "asked");
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        answer(call);
    }

    @SuppressLint("MissingPermission") // checked right here
    @PluginMethod
    public void start(PluginCall call) {
        boolean fine = has(Manifest.permission.ACCESS_FINE_LOCATION);
        if (!fine && !has(Manifest.permission.ACCESS_COARSE_LOCATION)) {
            call.reject("No permission");
            return;
        }
        handler.post(() -> {
            stopUpdates();
            LocationManager manager = manager();
            int started = 0;
            // All at once: the network is quick and works indoors, GPS is the most exact, and "fused" joins them
            for (String provider : manager.getAllProviders()) {
                boolean isFused = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && LocationManager.FUSED_PROVIDER.equals(provider);
                boolean isGps = LocationManager.GPS_PROVIDER.equals(provider);
                if (!isFused && !isGps && !LocationManager.NETWORK_PROVIDER.equals(provider)) continue;
                if (isGps && !fine) continue;
                try {
                    if (!manager.isProviderEnabled(provider)) continue;
                    Location known = manager.getLastKnownLocation(provider);
                    if (known != null) onLocationChanged(known);
                    manager.requestLocationUpdates(provider, 0, 0, this, Looper.getMainLooper());
                    started++;
                } catch (SecurityException | IllegalArgumentException e) {
                    // This phone does not offer it after all
                }
            }
            handler.postDelayed(stopNow, LONGEST_MS);
            JSObject result = new JSObject();
            result.put("sources", started);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        handler.post(() -> {
            stopUpdates();
            call.resolve();
        });
    }

    private void stopUpdates() {
        handler.removeCallbacks(stopNow);
        manager().removeUpdates(this);
    }

    @Override
    public void onLocationChanged(Location location) {
        long age = Math.max(0, SystemClock.elapsedRealtimeNanos() - location.getElapsedRealtimeNanos());
        if (!location.hasAccuracy() || age > MAX_AGE_NS) return;
        JSObject fix = new JSObject();
        fix.put("lat", location.getLatitude());
        fix.put("lng", location.getLongitude());
        fix.put("accuracy", location.getAccuracy() + age / 1e9 * WALK_MS);
        notifyListeners("fix", fix);
    }

    // Android 8 to 10 call these, and stop the app if they are missing
    @Override
    public void onProviderEnabled(String provider) {}

    @Override
    public void onProviderDisabled(String provider) {}

    @Override
    @SuppressWarnings("deprecation")
    public void onStatusChanged(String provider, int status, Bundle extras) {}

    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = "location".equals(call.getString("page"))
            ? new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
            : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
        getActivity().startActivity(intent);
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        stopUpdates();
    }
}
