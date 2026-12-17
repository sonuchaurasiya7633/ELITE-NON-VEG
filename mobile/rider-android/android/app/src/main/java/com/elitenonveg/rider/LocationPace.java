package com.elitenonveg.rider;

/**
 * How often a position is sent. Same idea as ON_TRIP and WAITING in apps/rider-app/src/lib/useRiderLocation.ts.
 * The gaps are a little shorter than the GPS interval, so a position that comes early is not skipped.
 */
enum LocationPace {
    ON_TRIP(4000, 3500, 10, 14500),
    WAITING(30000, 25000, 100, 55000);

    private static final long RETRY_MS = 4000;

    final long gpsIntervalMs;
    private final long gapMs;
    private final double moveMeters;
    private final long heartbeatMs;

    LocationPace(long gpsIntervalMs, long gapMs, double moveMeters, long heartbeatMs) {
        this.gpsIntervalMs = gpsIntervalMs;
        this.gapMs = gapMs;
        this.moveMeters = moveMeters;
        this.heartbeatMs = heartbeatMs;
    }

    boolean isDue(long waitedMs, double movedMeters, boolean hasFailed) {
        if (hasFailed) return waitedMs >= RETRY_MS;
        return waitedMs >= gapMs && (movedMeters >= moveMeters || waitedMs >= heartbeatMs);
    }
}
