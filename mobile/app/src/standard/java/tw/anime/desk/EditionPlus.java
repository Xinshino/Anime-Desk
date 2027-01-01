package tw.anime.desk;

import android.content.Context;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

final class EditionPlus {
    static boolean available() { return true; }
    static String load(Context context) {
        try (InputStream in = context.getAssets().open("plus.user.js"); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192]; int n;
            while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
            return out.toString("UTF-8");
        } catch (Exception ignored) { return ""; }
    }
    static void inject(WebView view, String source) {
        if (source.isEmpty()) return;
        String bootstrap = "(function(){const GM_info={script:{version:'2.2.4'}};"
            + "const unsafeWindow=window;"
            + "const GM_getValue=(k,d)=>{try{let v=localStorage.getItem('anime-desk-plus:'+k);return v===null?d:JSON.parse(v)}catch(e){return d}};"
            + "const GM_setValue=(k,v)=>localStorage.setItem('anime-desk-plus:'+k,JSON.stringify(v));"
            + "try{\n" + source + "\n}catch(e){console.warn('Anime Desk Plus',String(e))}})()";
        view.evaluateJavascript(bootstrap, null);
    }
}
