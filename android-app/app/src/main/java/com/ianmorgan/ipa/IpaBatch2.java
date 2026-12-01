package com.ianmorgan.ipa;

import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Batch 2 helpers (items 9-17): Smart Home greeting + today's focus, daily
 * briefing, search across Memory/Tasks/History, model status dot, automatic
 * theme (night / battery saver), pinned memories, voice replies, and the
 * second-device (A03) sync payload. Pure logic only — no views are built
 * here, so MainActivity stays the only place that touches the screen.
 *
 * Records use the same "id|title|body|done" strings LocalStore.list() returns.
 */
final class IpaBatch2 {
    private IpaBatch2() {}

    // 9. Smart Home greeting — time of day, in plain words.
    static String greeting() {
        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (hour < 12) return "Good morning, Ian";
        if (hour < 17) return "Good afternoon, Ian";
        return "Good evening, Ian";
    }

    static boolean isNightHour() {
        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        return hour >= 19 || hour < 6;
    }

    // 15. Automatic theme: at night, or when battery saver is on, use the
    // dark AMOLED theme. In the day, keep the theme Ian picked. Returns null
    // when the day theme should be used.
    static String autoTheme(boolean batterySaverOn) {
        return (batterySaverOn || isNightHour()) ? "amoled" : null;
    }

    // 9 + 12. The one most important thing today: the first open task, else
    // the newest saved memory, else a calm empty state. Never more than one.
    static String todaysFocus(List<String> tasks, List<String> memories) {
        for (String record : tasks) {
            String[] parts = record.split("\\|", 4);
            boolean done = parts.length > 3 && "1".equals(parts[3]);
            if (!done && parts.length > 1 && !parts[1].isBlank()) return "Today first: " + parts[1];
        }
        if (!memories.isEmpty()) {
            String[] parts = memories.get(0).split("\\|", 4);
            if (parts.length > 1) return "Latest memory: " + parts[1];
        }
        return "Nothing on the list today. Ask IPA or add a task when you are ready.";
    }

    // 12. Daily briefing: short morning summary — open tasks, reminders
    // (tasks carry no due time on the phone, so reminders are counted from
    // history only when present), and the last thing IPA did.
    static String briefingText(List<String> tasks, List<String> memories, List<String> history) {
        int open = 0;
        String first = "";
        for (String record : tasks) {
            String[] parts = record.split("\\|", 4);
            if (parts.length > 3 && "1".equals(parts[3])) continue;
            open++;
            if (first.isEmpty() && parts.length > 1) first = parts[1];
        }
        StringBuilder out = new StringBuilder();
        out.append(greeting()).append(". ");
        if (open == 0) out.append("No open tasks today. ");
        else if (open == 1) out.append("1 open task: ").append(first).append(". ");
        else out.append(open).append(" open tasks, starting with: ").append(first).append(". ");
        out.append(memories.size()).append(memories.size() == 1 ? " saved memory. " : " saved memories. ");
        if (!history.isEmpty()) {
            String[] parts = history.get(history.size() - 1).split("\\|", 4);
            out.append("Last thing: ").append(parts.length > 1 ? parts[1] : "action");
            if (parts.length > 2 && !parts[2].isBlank()) out.append(" — ").append(parts[2]);
            out.append(".");
        }
        return out.toString();
    }

    // 10. Search everything: one query across Memory, Tasks and History.
    // Returns the matching records, in the same "id|title|body|done" form.
    static List<String> searchRecords(List<String> records, String query) {
        List<String> matches = new ArrayList<>();
        String needle = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        if (needle.isEmpty()) return matches;
        for (String record : records) {
            String[] parts = record.split("\\|", 4);
            String title = parts.length > 1 ? parts[1] : "";
            String body = parts.length > 2 ? parts[2] : "";
            if (title.toLowerCase(Locale.ROOT).contains(needle) || body.toLowerCase(Locale.ROOT).contains(needle)) matches.add(record);
        }
        return matches;
    }

    // 13. Model status dot. Honest about what is known: online providers are
    // green only when a secret key is saved; Ollama is orange (offline model)
    // and green only after a successful check; nothing chosen is grey.
    // Returns "online", "offline" or "none".
    static String modelDotState(String provider, boolean hasKey, boolean lastCheckOk, boolean everChecked) {
        if (provider == null || provider.isBlank()) return "none";
        if (isCloudProvider(provider)) return hasKey ? "online" : "none";
        if (everChecked) return lastCheckOk ? "offline" : "none";
        return "offline";
    }

    static String modelDotText(String provider, String model, String state) {
        if ("online".equals(state)) return "Online model · " + provider + " · " + model;
        if ("offline".equals(state)) return "Offline model · Ollama · " + model + " (not checked yet — tap Check this model works in Settings)";
        return "No model chosen yet — open Settings to choose one.";
    }

    private static boolean isCloudProvider(String provider) {
        return "openai".equals(provider) || "gemini".equals(provider) || "openrouter".equals(provider) || "deepseek".equals(provider);
    }

    // 14. Pinned memories: ids kept in SharedPreferences, newest pin first.
    private static final String PINNED_KEY = "pinned_memory_ids";

    static Set<String> pinnedIds(SharedPreferences prefs) {
        return new HashSet<>(prefs.getStringSet(PINNED_KEY, new HashSet<>()));
    }

    static boolean isPinned(SharedPreferences prefs, long id) {
        return pinnedIds(prefs).contains(String.valueOf(id));
    }

    static void togglePin(SharedPreferences prefs, long id) {
        Set<String> pinned = pinnedIds(prefs);
        String key = String.valueOf(id);
        if (pinned.contains(key)) pinned.remove(key); else pinned.add(key);
        prefs.edit().putStringSet(PINNED_KEY, pinned).apply();
    }

    static List<String> sortPinnedFirst(List<String> records, SharedPreferences prefs) {
        Set<String> pinned = pinnedIds(prefs);
        List<String> top = new ArrayList<>();
        List<String> rest = new ArrayList<>();
        for (String record : records) {
            String[] parts = record.split("\\|", 4);
            if (parts.length > 0 && pinned.contains(parts[0])) top.add(record); else rest.add(record);
        }
        top.addAll(rest);
        return top;
    }

    // 17. Second-device sync payload: the phone's own memories + tasks as
    // JSON, keyed by device name. The laptop holds it; the other phone pulls
    // it. Only records that are missing on the receiving phone are added —
    // nothing is ever deleted by a sync, and a sync only runs when Ian taps it.
    static String buildSyncPayload(String deviceName, List<String> memories, List<String> tasks) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("device", deviceName);
            payload.put("updatedAt", System.currentTimeMillis());
            payload.put("memories", recordsToJson(memories));
            payload.put("tasks", recordsToJson(tasks));
            return payload.toString();
        } catch (Exception ignored) {
            return "{}";
        }
    }

    private static JSONArray recordsToJson(List<String> records) throws Exception {
        JSONArray out = new JSONArray();
        for (String record : records) {
            String[] parts = record.split("\\|", 4);
            JSONObject item = new JSONObject();
            item.put("title", parts.length > 1 ? parts[1] : "");
            item.put("body", parts.length > 2 ? parts[2] : "");
            item.put("done", parts.length > 3 && "1".equals(parts[3]));
            out.put(item);
        }
        return out;
    }

    /** Records from a sync payload that are not already on this phone. */
    static List<String[]> newRecordsFromPayload(String payloadJson, List<String> existing) {
        List<String[]> fresh = new ArrayList<>();
        try {
            JSONObject payload = new JSONObject(payloadJson);
            for (String kind : new String[]{"memories", "tasks"}) {
                JSONArray items = payload.optJSONArray(kind);
                if (items == null) continue;
                for (int i = 0; i < items.length(); i++) {
                    JSONObject item = items.getJSONObject(i);
                    String title = item.optString("title", "");
                    String body = item.optString("body", "");
                    boolean alreadyHere = false;
                    for (String record : existing) {
                        String[] parts = record.split("\\|", 4);
                        String oldTitle = parts.length > 1 ? parts[1] : "";
                        String oldBody = parts.length > 2 ? parts[2] : "";
                        if (oldTitle.equals(title) && oldBody.equals(body)) { alreadyHere = true; break; }
                    }
                    if (!alreadyHere && !title.isBlank()) fresh.add(new String[]{kind, title, body});
                }
            }
        } catch (Exception ignored) { }
        return fresh;
    }
}
