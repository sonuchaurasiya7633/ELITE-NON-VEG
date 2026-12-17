package com.elitenonveg.rider;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.CookieManager;
import androidx.core.app.NotificationChannelCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONException;
import org.json.JSONObject;

/** The door between the web page and the location service. Used by apps/rider-app/src/lib/riderNative.ts. */
@CapacitorPlugin(
    name = "RiderLocation",
    permissions = {
        @Permission(
            alias = RiderLocationPlugin.LOCATION,
            strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }
        ),
        @Permission(alias = RiderLocationPlugin.NOTIFICATIONS, strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class RiderLocationPlugin extends Plugin {

    static final String LOCATION = "location";
    static final String NOTIFICATIONS = "notifications";
    private static final String ALERT_CHANNEL = "orders";
    private static final int ALERT_ID = 2;

    /** Used on the main thread only. Null while the rider is Offline or signed out. */
    private RiderLocationService.Options wanted;
    private boolean isAsking;

    private final RiderLocationService.Listener listener = new RiderLocationService.Listener() {
        @Override
        public void onState(String state) {
            tellState(state);
        }

        @Override
        public void onPosition(JSONObject position) {
            tell("position", position);
        }

        @Override
        public void onTrip(JSONObject trip) {
            tell("trip", trip);
        }
    };

    @Override
    public void load() {
        NotificationManagerCompat.from(getContext()).createNotificationChannel(
            new NotificationChannelCompat.Builder(ALERT_CHANNEL, NotificationManagerCompat.IMPORTANCE_HIGH)
                .setName(getContext().getString(R.string.alert_channel))
                .setVibrationEnabled(true)
                .build()
        );
        RiderLocationService.addListener(listener);
    }

    @Override
    protected void handleOnDestroy() {
        RiderLocationService.removeListener(listener);
    }

    /** Back from the settings, or Android refused the start because the app was not in front. */
    @Override
    protected void handleOnResume() {
        if (wanted != null && !isAsking && !RiderLocationService.isRunning()) startService();
    }

    /** start({ isOnline, isOnTrip }): also used to change these two while it runs. */
    @PluginMethod
    public void start(PluginCall call) {
        boolean isOnline = Boolean.TRUE.equals(call.getBoolean("isOnline"));
        boolean isOnTrip = Boolean.TRUE.equals(call.getBoolean("isOnTrip"));
        getActivity().runOnUiThread(() -> {
            Uri app = Uri.parse(getBridge().getAppUrl());
            wanted = new RiderLocationService.Options(app.getScheme() + "://" + app.getEncodedAuthority(), isOnline, isOnTrip);
            // The login must survive when Android closes the app
            CookieManager.getInstance().flush();
            if (isAsking) call.resolve();
            else if (canAsk(LOCATION)) explainAndAsk(call);
            else if (hasLocation() && canAsk(NOTIFICATIONS)) ask(call, NOTIFICATIONS);
            else startAndResolve(call);
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            wanted = null;
            RiderLocationService.stop();
            call.resolve();
        });
    }

    /** A new order while the app is not in front: a web page inside an app cannot show notifications itself. */
    @SuppressLint("MissingPermission") // Checked with areNotificationsEnabled
    @PluginMethod
    public void alert(PluginCall call) {
        NotificationManagerCompat manager = NotificationManagerCompat.from(getContext());
        if (!getBridge().getApp().isActive() && manager.areNotificationsEnabled()) {
            PendingIntent open = PendingIntent.getActivity(
                getContext(),
                0,
                new Intent(getContext(), MainActivity.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
            );
            manager.notify(
                ALERT_ID,
                new NotificationCompat.Builder(getContext(), ALERT_CHANNEL)
                    .setSmallIcon(R.drawable.ic_notification)
                    .setContentTitle(call.getString("title", ""))
                    .setContentText(call.getString("body", ""))
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setContentIntent(open)
                    .setAutoCancel(true)
                    .build()
            );
        }
        call.resolve();
    }

    /** The page of this app in the phone settings: Permissions and Battery are there. */
    @PluginMethod
    public void openSettings(PluginCall call) {
        Uri app = Uri.fromParts("package", getContext().getPackageName(), null);
        getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app));
        call.resolve();
    }

    private boolean hasLocation() {
        return getPermissionState(LOCATION) == PermissionState.GRANTED;
    }

    private boolean canAsk(String alias) {
        // Before Android 13 notifications need no permission
        if (alias.equals(NOTIFICATIONS) && Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return false;
        PermissionState state = getPermissionState(alias);
        return state == PermissionState.PROMPT || (alias.equals(LOCATION) && state == PermissionState.PROMPT_WITH_RATIONALE);
    }

    /** Google Play wants this explanation before the permission question of Android. */
    private void explainAndAsk(PluginCall call) {
        isAsking = true;
        new AlertDialog.Builder(getActivity())
            .setTitle(R.string.location_why_title)
            .setMessage(R.string.location_why)
            .setCancelable(false)
            .setPositiveButton(R.string.location_why_yes, (dialog, which) -> ask(call, LOCATION))
            .setNegativeButton(R.string.location_why_no, (dialog, which) -> {
                isAsking = false;
                startAndResolve(call);
            })
            .show();
    }

    private void ask(PluginCall call, String alias) {
        isAsking = true;
        requestPermissionForAlias(alias, call, "onAnswer");
    }

    @PermissionCallback
    private void onAnswer(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            isAsking = false;
            if (hasLocation() && canAsk(NOTIFICATIONS)) ask(call, NOTIFICATIONS);
            else startAndResolve(call);
        });
    }

    private void startAndResolve(PluginCall call) {
        startService();
        call.resolve();
    }

    private void startService() {
        if (wanted == null) return; // Went Offline while the question was open
        if (!hasLocation()) {
            tellState("denied");
            return;
        }
        try {
            RiderLocationService.start(getContext(), wanted);
        } catch (IllegalStateException e) {
            // Not in front: handleOnResume tries again
            tellState(RiderLocationService.STATE_NO_SIGNAL);
        }
    }

    private void tellState(String state) {
        JSObject data = new JSObject();
        data.put("state", state);
        notifyListeners("state", data);
    }

    private void tell(String event, JSONObject data) {
        try {
            notifyListeners(event, JSObject.fromJSONObject(data));
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }
}
