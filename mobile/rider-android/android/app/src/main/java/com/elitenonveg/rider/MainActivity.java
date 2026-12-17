package com.elitenonveg.rider;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RiderLocationPlugin.class);
        super.onCreate(savedInstanceState);
        // "Back" only hides the app. Closing the page would leave nobody to tell the service about Offline and sign-out.
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    moveTaskToBack(true);
                }
            }
        );
    }
}
