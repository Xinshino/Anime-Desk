package tw.anime.desk;

import android.content.Context;
import android.webkit.WebView;

// The F-Droid edition contains no Plus script or injection implementation.
final class EditionPlus {
    static boolean available() { return false; }
    static String load(Context context) { return ""; }
    static void inject(WebView view, String source) {}
}
