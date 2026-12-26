package com.noor.companion;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The tasbih count for the widget. The app owns the real count (src/lib/useTasbih.ts). Here is a copy
 * of it plus the taps made on the widget since then, which the app collects when it is opened.
 */
final class TasbihStore {
    private static final String STORE = "noor_tasbih";
    private static final String KEY_COUNTER = "counter";
    private static final String KEY_TAPS = "taps";
    /** Taps closer together than this are kept as one entry */
    private static final long SAME_SITTING_MS = 10 * 60 * 1000;

    private TasbihStore() {}

    static final class Counter {
        int count = 0;
        int goal = 33;
        String label = "SubhanAllah";
        /** Position in the after-prayer set, or -1 */
        int step = -1;
        JSONArray set = new JSONArray();
        boolean bangla = false;

        /** A number with the digits of the app's language */
        String number(int value) {
            StringBuilder text = new StringBuilder(String.valueOf(value));
            if (bangla) for (int i = 0; i < text.length(); i++) text.setCharAt(i, (char) (text.charAt(i) - '0' + '০'));
            return text.toString();
        }

        String goalText() {
            if (goal <= 0) return bangla ? "মুক্ত গণনা" : "free count";
            return bangla ? "লক্ষ্য " + number(goal) : "of " + goal;
        }

        /** The same rules as countOne() in useTasbih.ts. Returns true when a goal was reached. */
        boolean tap() {
            count = goal > 0 && count >= goal ? 1 : count + 1;
            boolean reached = goal > 0 && count == goal;
            if (step >= 0 && reached) {
                JSONObject following = set.optJSONObject(step + 1);
                if (following != null) {
                    step++;
                    count = 0;
                    label = following.optString("label");
                    goal = following.optInt("goal");
                } else {
                    step = -1;
                }
            }
            return reached;
        }
    }

    /** The app's count, with the taps it has not seen yet */
    static synchronized Counter read(Context context) {
        Counter counter = new Counter();
        try {
            JSONObject saved = new JSONObject(store(context).getString(KEY_COUNTER, "{}"));
            counter.count = saved.optInt("count", counter.count);
            counter.goal = saved.optInt("goal", counter.goal);
            counter.label = saved.optString("label", counter.label);
            counter.step = saved.optInt("step", counter.step);
            counter.bangla = "bn".equals(saved.optString("lang"));
            counter.set = saved.optJSONArray("set") != null ? saved.getJSONArray("set") : counter.set;
            JSONArray taps = taps(context);
            for (int i = 0; i < taps.length(); i++) {
                for (int n = taps.getJSONObject(i).getInt("count"); n > 0; n--) counter.tap();
            }
        } catch (JSONException ignored) {
            // Start from what could be read
        }
        return counter;
    }

    static synchronized void setCounter(Context context, JSONObject counter) {
        store(context).edit().putString(KEY_COUNTER, counter.toString()).apply();
    }

    /** Returns true when this tap reached the goal. */
    static synchronized boolean tap(Context context, long now) throws JSONException {
        boolean reached = read(context).tap();
        JSONArray taps = taps(context);
        JSONObject last = taps.optJSONObject(taps.length() - 1);
        if (last != null && Math.abs(now - last.getLong("at")) < SAME_SITTING_MS) {
            last.put("at", now).put("count", last.getInt("count") + 1);
        } else {
            taps.put(new JSONObject().put("at", now).put("count", 1));
        }
        store(context).edit().putString(KEY_TAPS, taps.toString()).apply();
        return reached;
    }

    /** Hands the taps over to the app. */
    static synchronized JSONArray takeTaps(Context context) throws JSONException {
        JSONArray taps = taps(context);
        store(context).edit().remove(KEY_TAPS).apply();
        return taps;
    }

    private static JSONArray taps(Context context) throws JSONException {
        return new JSONArray(store(context).getString(KEY_TAPS, "[]"));
    }

    private static SharedPreferences store(Context context) {
        return context.getSharedPreferences(STORE, Context.MODE_PRIVATE);
    }
}
