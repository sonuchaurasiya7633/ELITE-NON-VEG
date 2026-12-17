package com.elitenonveg.rider;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.webkit.CookieManager;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationChannelCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.ServiceCompat;
import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationAvailability;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Sends the rider's position while the screen is locked or another app is open. Runs only while the rider is Online or
 * has a delivery, and always with a notification. Everything except the upload happens on the main thread.
 */
public class RiderLocationService extends Service {

    static final String STATE_SEARCHING = "searching";
    static final String STATE_LIVE = "live";
    static final String STATE_NOT_SENT = "notSent";
    static final String STATE_NO_SIGNAL = "noSignal";

    private static final String CHANNEL = "location";
    private static final int NOTIFICATION_ID = 1;
    private static final long SIGNAL_LOST_MS = 30000;
    private static final long WAKE_LOCK_MS = 60000;

    static class Options {

        final String origin;
        final boolean isOnline;
        final boolean isOnTrip;

        Options(String origin, boolean isOnline, boolean isOnTrip) {
            this.origin = origin;
            this.isOnline = isOnline;
            this.isOnTrip = isOnTrip;
        }
    }

    interface Listener {
        void onState(String state);
        void onPosition(JSONObject position);
        void onTrip(JSONObject trip);
    }

    /** What the page asked for last. Null means: do not run. */
    private static Options wanted;
    private static RiderLocationService running;
    private static Listener listener;

    /** The app must be in front for the first start: Android blocks starting location from the background. */
    static void start(Context context, Options options) {
        wanted = options;
        if (running != null) running.apply();
        else context.startService(new Intent(context, RiderLocationService.class));
    }

    static void stop() {
        wanted = null;
        if (running != null) running.finish();
    }

    static boolean isRunning() {
        return running != null;
    }

    static void addListener(Listener next) {
        listener = next;
    }

    /** An old screen may be destroyed after the new one was opened, so it only removes its own. */
    static void removeListener(Listener old) {
        if (listener == old) listener = null;
    }

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService uploads = Executors.newSingleThreadExecutor();
    private FusedLocationProviderClient gps;
    private PowerManager.WakeLock wakeLock;
    private RiderApi api;
    private LocationPace pace;
    private String state = STATE_SEARCHING;
    private Location sent;
    private long sentAt;
    private long seenAt;
    private boolean hasFailed;
    private boolean isSending;
    private boolean isAppClosed;
    /** Counts the orders of the page, so an answer to an older position cannot undo a newer one. */
    private int revision;

    private final LocationCallback onLocation = new LocationCallback() {
        @Override
        public void onLocationResult(@NonNull LocationResult result) {
            Location location = result.getLastLocation();
            if (location == null || running != RiderLocationService.this) return;
            // The first answer can be an old position from before the app was opened
            if (SystemClock.elapsedRealtimeNanos() - location.getElapsedRealtimeNanos() > SIGNAL_LOST_MS * 1_000_000) return;
            seenAt = SystemClock.elapsedRealtime();
            if (listener != null) listener.onPosition(toJson(location));
            send(location);
        }

        @Override
        public void onLocationAvailability(@NonNull LocationAvailability availability) {
            boolean isLost = SystemClock.elapsedRealtime() - seenAt > SIGNAL_LOST_MS;
            if (!availability.isLocationAvailable() && isLost) report(STATE_NO_SIGNAL);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        gps = LocationServices.getFusedLocationProviderClient(this);
        wakeLock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "EliteRider:location");
        wakeLock.setReferenceCounted(false);
        NotificationManagerCompat.from(this).createNotificationChannel(
            new NotificationChannelCompat.Builder(CHANNEL, NotificationManagerCompat.IMPORTANCE_LOW)
                .setName(getString(R.string.location_channel))
                .build()
        );
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (wanted == null) {
            stopSelf();
        } else {
            running = this;
            apply();
        }
        // Android may not restart location from the background. The page starts it again when the rider opens the app.
        return START_NOT_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    /** The rider swiped the app away. A delivery goes on, waiting for orders does not. */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        isAppClosed = true;
        if (pace != LocationPace.ON_TRIP) stop();
    }

    @Override
    public void onDestroy() {
        finish();
        super.onDestroy();
    }

    private void apply() {
        revision++;
        isAppClosed = false;
        if (api == null) {
            String loginUrl = wanted.origin + RiderApi.LOGIN_PATH;
            api = new RiderApi(wanted.origin, () -> CookieManager.getInstance().getCookie(loginUrl));
        }
        // A page that was just opened knows nothing yet
        report(state);
        setPace(wanted.isOnTrip ? LocationPace.ON_TRIP : LocationPace.WAITING);
    }

    private void finish() {
        if (running == this) running = null;
        gps.removeLocationUpdates(onLocation);
        uploads.shutdownNow();
        main.removeCallbacksAndMessages(null);
        if (wakeLock.isHeld()) wakeLock.release();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @SuppressLint("MissingPermission") // The plugin checks it before every start
    private void setPace(LocationPace next) {
        if (next == pace) return;
        pace = next;
        boolean isOnTrip = next == LocationPace.ON_TRIP;
        try {
            ServiceCompat.startForeground(
                this,
                NOTIFICATION_ID,
                buildNotification(isOnTrip),
                ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
            );
            gps.removeLocationUpdates(onLocation);
            LocationRequest request = new LocationRequest.Builder(
                isOnTrip ? Priority.PRIORITY_HIGH_ACCURACY : Priority.PRIORITY_BALANCED_POWER_ACCURACY,
                next.gpsIntervalMs
            ).build();
            gps.requestLocationUpdates(request, onLocation, Looper.getMainLooper());
        } catch (SecurityException | IllegalStateException e) {
            // Permission taken away, or the app left the screen in this moment. The plugin tries again when it is opened.
            report(STATE_NO_SIGNAL);
            finish();
        }
    }

    private Notification buildNotification(boolean isOnTrip) {
        PendingIntent open = PendingIntent.getActivity(
            this,
            0,
            new Intent(this, MainActivity.class),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(getString(isOnTrip ? R.string.location_on_trip : R.string.location_waiting))
            .setContentText(getString(isOnTrip ? R.string.location_on_trip_detail : R.string.location_waiting_detail))
            .setContentIntent(open)
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .build();
    }

    private void send(Location location) {
        long now = SystemClock.elapsedRealtime();
        double moved = sent == null ? Double.MAX_VALUE : sent.distanceTo(location);
        boolean isFirst = sentAt == 0;
        if (isSending || (!isFirst && !pace.isDue(now - sentAt, moved, hasFailed))) return;
        isSending = true;
        sentAt = now;
        int sentRevision = revision;
        JSONObject body = toJson(location);
        // The phone may go back to sleep after this callback, so keep it awake for the upload
        wakeLock.acquire(WAKE_LOCK_MS);
        uploads.execute(() -> {
            try {
                JSONObject answer = api.sendLocation(body);
                main.post(() -> onSent(location, answer, sentRevision));
            } catch (RiderApi.SignedOutException e) {
                // The page notices it by itself and shows the sign-in form
                main.post(() -> {
                    if (sentRevision == revision) stop();
                    else onNotSent();
                });
            } catch (Exception e) {
                // No internet: the newest position goes out with the next try
                main.post(this::onNotSent);
            }
        });
    }

    private void onNotSent() {
        isSending = false;
        hasFailed = true;
        if (wakeLock.isHeld()) wakeLock.release();
        report(STATE_NOT_SENT);
    }

    private void onSent(Location location, JSONObject answer, int sentRevision) {
        isSending = false;
        hasFailed = false;
        sent = location;
        if (wakeLock.isHeld()) wakeLock.release();
        report(STATE_LIVE);
        // No "location" means the server ignored this position, so it says nothing about deliveries
        if (answer == null || answer.isNull("location") || sentRevision != revision) return;
        JSONObject trip = answer.optJSONObject("trip");
        if (trip != null) {
            if (listener != null) listener.onTrip(trip);
            setPace(LocationPace.ON_TRIP);
        } else if (isAppClosed || !wanted.isOnline) {
            // The last delivery ended and the page did not say so
            stop();
        } else {
            setPace(LocationPace.WAITING);
        }
    }

    private void report(String next) {
        state = next;
        if (listener != null) listener.onState(next);
    }

    private static JSONObject toJson(Location location) {
        JSONObject json = new JSONObject();
        try {
            json.put("lat", location.getLatitude());
            json.put("lng", location.getLongitude());
            if (location.hasAccuracy()) json.put("accuracy", location.getAccuracy());
            json.put("heading", location.hasBearing() ? location.getBearing() : JSONObject.NULL);
            json.put("speed", location.hasSpeed() ? location.getSpeed() : JSONObject.NULL);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        return json;
    }
}
