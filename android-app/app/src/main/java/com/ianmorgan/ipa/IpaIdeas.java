package com.ianmorgan.ipa;

import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/**
 * Ideas 38-76 helpers (pure logic + SharedPreferences lists, no views).
 * Everything here is honest about what IPA can and cannot do: nothing
 * claims a capability the phone does not have.
 *
 * Storage: simple newline-separated lines in SharedPreferences, e.g.
 * timetable lines are "Day|HH:MM|Subject|Room".
 */
final class IpaIdeas {
    private IpaIdeas() {}

    // ------------------------------------------------------------------
    // 43. Code helper: spot common mistakes in pasted code and explain
    // them in plain words. Only brackets/quotes are checked — this is a
    // simple check, not a full compiler.
    // ------------------------------------------------------------------
    static String checkCode(String code) {
        if (code == null || code.isBlank()) return "Paste some code first, then tap Check code.";
        StringBuilder out = new StringBuilder();
        int paren = 0, bracket = 0, brace = 0;
        boolean inSingle = false, inDouble = false, escaped = false;
        int line = 1, parenLine = 0, bracketLine = 0, braceLine = 0, quoteLine = 0;
        for (int i = 0; i < code.length(); i++) {
            char c = code.charAt(i);
            if (c == '\n') line++;
            if (escaped) { escaped = false; continue; }
            if (c == '\\' && (inSingle || inDouble)) { escaped = true; continue; }
            if (c == '\'' && !inDouble) { inSingle = !inSingle; if (inSingle) quoteLine = line; continue; }
            if (c == '"' && !inSingle) { inDouble = !inDouble; if (inDouble) quoteLine = line; continue; }
            if (inSingle || inDouble) continue;
            if (c == '(') { paren++; if (parenLine == 0) parenLine = line; }
            else if (c == ')') { paren--; if (paren < 0) { out.append("Line ").append(line).append(": a closing bracket ) has no opening bracket ( before it.\n"); paren = 0; } }
            else if (c == '[') { bracket++; if (bracketLine == 0) bracketLine = line; }
            else if (c == ']') { bracket--; if (bracket < 0) { out.append("Line ").append(line).append(": a closing bracket ] has no opening bracket [ before it.\n"); bracket = 0; } }
            else if (c == '{') { brace++; if (braceLine == 0) braceLine = line; }
            else if (c == '}') { brace--; if (brace < 0) { out.append("Line ").append(line).append(": a closing brace } has no opening brace { before it.\n"); brace = 0; } }
        }
        if (inSingle) out.append("A single quote ' opened on line ").append(quoteLine).append(" was never closed.\n");
        if (inDouble) out.append("A double quote \" opened on line ").append(quoteLine).append(" was never closed.\n");
        if (paren > 0) out.append(paren).append(" opening bracket ( from line ").append(parenLine).append(" was never closed.\n");
        if (bracket > 0) out.append(bracket).append(" opening bracket [ from line ").append(bracketLine).append(" was never closed.\n");
        if (brace > 0) out.append(brace).append(" opening brace { from line ").append(braceLine).append(" was never closed.\n");
        if (out.length() == 0) return "Brackets and quotes look balanced. This is only a simple check — it does not run your code, so a typing mistake or a wrong word can still be in there.";
        return "Simple code check — brackets and quotes only, it does not run your code:\n" + out.toString().trim();
    }

    // ------------------------------------------------------------------
    // 63. College timetable: lines "Day|HH:MM|Subject|Room", Day = Mon..Sun.
    // nextClass returns the next class today, else the first class
    // tomorrow, else null. Home's "one most important thing" uses this.
    // ------------------------------------------------------------------
    private static final String[] DAYS = {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"};

    static List<String> timetableLines(SharedPreferences prefs) {
        List<String> out = new ArrayList<>();
        String saved = prefs.getString("timetable", "");
        if (saved.isBlank()) return out;
        for (String line : saved.split("\n")) if (!line.isBlank()) out.add(line);
        return out;
    }

    static void saveTimetableLines(SharedPreferences prefs, List<String> lines) {
        prefs.edit().putString("timetable", String.join("\n", lines)).apply();
    }

    static String nextClass(SharedPreferences prefs) {
        List<String> lines = timetableLines(prefs);
        if (lines.isEmpty()) return null;
        Calendar now = Calendar.getInstance();
        // Calendar: Sunday=1 .. Saturday=7. Our DAYS list starts Monday.
        int todayIdx = (now.get(Calendar.DAY_OF_WEEK) + 5) % 7;
        int nowMinutes = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        for (int dayOffset = 0; dayOffset < 7; dayOffset++) {
            int dayIdx = (todayIdx + dayOffset) % 7;
            String best = null;
            int bestMinutes = Integer.MAX_VALUE;
            for (String line : lines) {
                String[] parts = line.split("\\|", -1);
                if (parts.length < 3 || !DAYS[dayIdx].equals(parts[0])) continue;
                int minutes = parseTimeMinutes(parts[1]);
                if (minutes < 0) continue;
                if (dayOffset == 0 && minutes < nowMinutes) continue;
                if (minutes < bestMinutes) { bestMinutes = minutes; best = line; }
            }
            if (best != null) {
                String[] parts = best.split("\\|", -1);
                String when = dayOffset == 0 ? "today at " + parts[1] : DAYS[dayIdx] + " at " + parts[1];
                return "Next class: " + parts[2] + " " + when + (parts.length > 3 && !parts[3].isBlank() ? " · Room " + parts[3] : "");
            }
        }
        return null;
    }

    static int parseTimeMinutes(String hhmm) {
        try {
            String[] p = hhmm.trim().split(":");
            int h = Integer.parseInt(p[0]);
            int m = Integer.parseInt(p[1]);
            if (h < 0 || h > 23 || m < 0 || m > 59) return -1;
            return h * 60 + m;
        } catch (Exception ignored) { return -1; }
    }

    // ------------------------------------------------------------------
    // 46. Smart sleep alarm: suggest a wake time 7 hours 30 minutes after
    // the sleep time (five 90-minute sleep cycles). A simple suggestion,
    // not a sleep study.
    // ------------------------------------------------------------------
    static String suggestWakeTime(int sleepHour, int sleepMinute) {
        int total = (sleepHour * 60 + sleepMinute + 450) % (24 * 60);
        return String.format(Locale.US, "%02d:%02d", total / 60, total % 60);
    }

    // ------------------------------------------------------------------
    // 41. Saved places (offline maps are not ready — this is a list only).
    // 62. Matatu times: example times Ian can change.
    // ------------------------------------------------------------------
    static List<String> savedPlaces(SharedPreferences prefs) {
        String saved = prefs.getString("saved_places", "");
        if (!saved.isBlank()) {
            List<String> out = new ArrayList<>();
            for (String line : saved.split("\n")) if (!line.isBlank()) out.add(line);
            return out;
        }
        List<String> defaults = new ArrayList<>();
        defaults.add("Murang'a town | Home base — Murang'a University of Technology area");
        defaults.add("Nairobi | City centre");
        defaults.add("Home | Where I live");
        return defaults;
    }

    static void savePlaces(SharedPreferences prefs, List<String> places) {
        prefs.edit().putString("saved_places", String.join("\n", places)).apply();
    }

    static List<String> matatuTimes(SharedPreferences prefs) {
        String saved = prefs.getString("matatu_times", "");
        if (!saved.isBlank()) {
            List<String> out = new ArrayList<>();
            for (String line : saved.split("\n")) if (!line.isBlank()) out.add(line);
            return out;
        }
        List<String> defaults = new ArrayList<>();
        defaults.add("Murang'a → Nairobi | 06:00 | Example — change it to the real time");
        defaults.add("Murang'a → Nairobi | 07:30 | Example — change it to the real time");
        defaults.add("Murang'a → Nairobi | 09:00 | Example — change it to the real time");
        defaults.add("Murang'a → Nairobi | 12:00 | Example — change it to the real time");
        defaults.add("Murang'a → Nairobi | 15:00 | Example — change it to the real time");
        defaults.add("Murang'a → Nairobi | 17:30 | Example — change it to the real time");
        defaults.add("Nairobi → Murang'a | 18:00 | Example — change it to the real time");
        return defaults;
    }

    static void saveMatatuTimes(SharedPreferences prefs, List<String> times) {
        prefs.edit().putString("matatu_times", String.join("\n", times)).apply();
    }

    // ------------------------------------------------------------------
    // 42. Study mode: while on, IPA does not read replies out loud and
    // does not speak reminders. The study timer itself is unchanged.
    // ------------------------------------------------------------------
    static boolean studyModeOn(SharedPreferences prefs) {
        return prefs.getBoolean("studyModeOn", false);
    }
}
