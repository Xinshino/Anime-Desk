package tw.anime.desk;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.os.Bundle;
import android.os.Environment;
import android.net.Uri;
import android.content.Intent;
import android.content.Context;
import android.content.BroadcastReceiver;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.media.MediaMetadata;
import android.provider.Settings;
import android.widget.Toast;
import android.app.PictureInPictureParams;
import android.util.Rational;
import android.util.Base64;
import android.content.res.Configuration;
import android.os.Handler;
import android.os.Looper;
import android.graphics.Color;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONObject;
import org.json.JSONArray;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final String HOME = "https://ani.gamer.com.tw/";
    private static final String LOGIN = "https://user.gamer.com.tw/login.php";
    private static final String RELEASES_API = "https://api.github.com/repos/Xinshino/Anime-Desk/releases/latest";
    private static final String RELEASES_LIST_API = "https://api.github.com/repos/Xinshino/Anime-Desk/releases?per_page=30";
    private static boolean validStandardApkName(String name) {
        return name != null && name.matches("AnimeDesk-(?:v[0-9]+\\.[0-9]+\\.[0-9]+(?:-beta\\.[0-9]+)?-Android-Standard|[0-9]+\\.[0-9]+\\.[0-9]+(?:-beta\\.[0-9]+)?-Standard-release)\\.apk");
    }
    private static final int SIGNED_UPDATE_BASELINE = 8;
    private static final String MEDIA_CHANNEL = "anime_playback";
    private static final int MEDIA_NOTIFICATION = 27031;
    private static final int BACKGROUND_REQUEST = 27032;
    private static final String MEDIA_PLAY = "tw.anime.desk.MEDIA_PLAY";
    private static final String MEDIA_PAUSE = "tw.anime.desk.MEDIA_PAUSE";
    private static final String MEDIA_BACK = "tw.anime.desk.MEDIA_BACK";
    private static final String MEDIA_FORWARD = "tw.anime.desk.MEDIA_FORWARD";
    private final ExecutorService network = Executors.newFixedThreadPool(4);
    private FrameLayout root, officialLayer;
    private WebView shell, official;
    private View customView;
    private WebChromeClient.CustomViewCallback customCallback;
    private boolean showingOfficial;
    private JSONObject account = new JSONObject();
    private String plusSource = "";
    private String mobilePlayerCss = "";
    private String defaultAgent = "";
    private boolean desktopPlayback;
    private TextView officialTitle;
    private TextView pipButton, fullscreenPip;
    private boolean inPip;
    private int previousOrientation;
    private boolean orientationChanged;
    private boolean resumed;
    private MediaSession mediaSession;
    private String mediaTitle = "", mediaSeries = "";
    private long mediaDuration, mediaPosition;
    private boolean mediaPlaying, mediaNotificationShown;
    private BroadcastReceiver updateDownloadReceiver;
    private volatile boolean authReady;
    private boolean authStarted, authChecking, loginFlow, authDialog, shellStarted;
    private String uiLanguage() {
        String choice = getSharedPreferences("settings", MODE_PRIVATE).getString("languageChoice", "system");
        if ("en".equals(choice) || "zh-Hant".equals(choice)) return choice;
        return Locale.getDefault().getLanguage().toLowerCase(Locale.ROOT)
            .matches("zh|cmn|yue|wuu|hak|nan|gan|hsn") ? "zh-Hant" : "en";
    }
    private String tr(String chinese, String english) {
        return "en".equals(uiLanguage()) ? english : chinese;
    }
    private static final int CONSENT_VERSION = 1;
    private final Runnable authPoll = new Runnable() {
        @Override public void run() {
            if (!resumed || !authStarted) return;
            checkSession();
            mainHandler.postDelayed(this, 30000);
        }
    };
    private String gestureSource = "";
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable screenCheck = new Runnable() {
        @Override public void run() {
            if (!resumed || !showingOfficial || official == null || !videoUrl(official.getUrl()) || !keepScreenEnabled()) {
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                return;
            }
            official.evaluateJavascript("(function(){var v=document.querySelector('video');"
                + "return !!v&&!v.paused&&!v.ended&&v.readyState>=2})()", playing -> {
                if (resumed && showingOfficial && keepScreenEnabled() && "true".equals(playing))
                    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
            mainHandler.postDelayed(this, 3000);
        }
    };
    private final Runnable playbackPoll = new Runnable() {
        @Override public void run() {
            if (!showingOfficial || official == null || !videoUrl(official.getUrl())) {
                clearPlaybackMedia();
                return;
            }
            official.evaluateJavascript("(function(){var v=document.querySelector('video');if(!v)return null;"
                + "var og=document.querySelector('meta[property=\"og:title\"]');"
                + "return {url:location.href,title:document.title||'',series:og?og.content:'',"
                + "position:Math.floor((v.currentTime||0)*1000),duration:Number.isFinite(v.duration)?Math.floor(v.duration*1000):0,"
                + "playing:!v.paused&&!v.ended,ended:!!v.ended}})()", value -> updatePlaybackMedia(value));
            mainHandler.postDelayed(this, 1000);
        }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xff101323);
        getWindow().setNavigationBarColor(0xff101323);
        root = new FrameLayout(this);
        root.setBackgroundColor(0xff101323);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (customView == null && !inPip) {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        setContentView(root);
        registerUpdateDownloadReceiver();
        shell = new WebView(this);
        shell.setBackgroundColor(0xff101323);
        shell.getSettings().setJavaScriptEnabled(true);
        shell.getSettings().setAllowFileAccess(false);
        shell.getSettings().setAllowContentAccess(false);
        shell.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        shell.addJavascriptInterface(new DeskBridge(), "Desk");
        root.addView(shell, new FrameLayout.LayoutParams(-1, -1));
        shell.setVisibility(View.GONE);
        createOfficial();
        initializeMediaSession();
        handleMediaIntent(getIntent());
        if (getSharedPreferences("settings", MODE_PRIVATE).getInt("consentVersion", 0) == CONSENT_VERSION) {
            startAuth();
        } else {
            new AlertDialog.Builder(this)
                .setTitle(tr("使用前請閱讀免責聲明", "Please read the disclaimer"))
                .setMessage(tr("Anime Desk 是獨立開發的非官方客戶端，與巴哈姆特及動畫瘋無隸屬、合作或背書關係。動畫瘋的商標、影音及圖片權利屬各權利人。\n\n"
                    + (EditionPlus.available() ? "動畫瘋·Plus 為第三方插件，權利屬原作者。功能與相容性不受本專案保證，請自行確認使用與散布授權。\n\n" : "")
                    + "登入與播放由官方網站提供。使用時請遵守網站服務條款及所在地法律。軟體依現況提供，此聲明無法免除依法應負的責任。",
                    "Anime Desk is an independent, unofficial client and is not affiliated with Bahamut Anime. Trademarks, video and images belong to their respective owners.\n\n"
                    + (EditionPlus.available() ? "Anime Plus is a third-party extension. Check its license before use or redistribution.\n\n" : "")
                    + "Sign-in and playback use the official website. Follow its terms and applicable laws. The software is provided as is. This notice does not exclude legal liability."))
                .setCancelable(false)
                .setPositiveButton(tr("確定並繼續", "Accept and continue"), (d, w) -> {
                    getSharedPreferences("settings", MODE_PRIVATE).edit().putInt("consentVersion", CONSENT_VERSION).apply();
                    startAuth();
                })
                .setNegativeButton(tr("離開", "Exit"), (d, w) -> finish())
                .show();
        }
    }

    private void startAuth() {
        authStarted = true;
        checkSession();
        mainHandler.removeCallbacks(authPoll);
        mainHandler.postDelayed(authPoll, 30000);
    }
    private void checkSession() {
        if (!authStarted || authChecking || authDialog || isFinishing() || isDestroyed()) return;
        String cookies = CookieManager.getInstance().getCookie(HOME);
        if (cookies == null || !cookies.contains("BAHAID=")) {
            sessionResult("guest");
            return;
        }
        authChecking = true;
        network.execute(() -> {
            String status = "unknown";
            try {
                JSONObject body = new JSONObject(fetch("https://api.gamer.com.tw/anime/v3/history.php?page=1"));
                JSONObject error = body.optJSONObject("error"), data = body.optJSONObject("data");
                if (error != null && ("NO_LOGIN".equals(error.optString("status")) || error.optInt("code") == 401)) status = "guest";
                else if (error == null && data != null && data.optJSONArray("history") != null) status = "authenticated";
            } catch (Exception e) {
                if ("網站回應 401".equals(e.getMessage())) status = "guest";
            }
            final String result = status;
            runOnUiThread(() -> {
                authChecking = false;
                if (!isFinishing() && !isDestroyed()) sessionResult(result);
            });
        });
    }
    private void sessionResult(String status) {
        if ("authenticated".equals(status)) {
            boolean first = !authReady, returning = loginFlow;
            authReady = true; loginFlow = false;
            getSharedPreferences("settings", MODE_PRIVATE).edit().putBoolean("authenticatedBefore", true).apply();
            if (first) {
                shell.setVisibility(View.VISIBLE);
                if (!shellStarted) { shellStarted = true; shell.loadUrl("file:///android_asset/index.html"); }
                if (returning) closeOfficial(); else official.loadUrl(HOME);
            }
        } else if ("guest".equals(status)) {
            authReady = false;
            account = new JSONObject();
            shell.setVisibility(View.GONE);
            if (!loginFlow) showLoginRequired();
        } else if (!authReady && !loginFlow && !authDialog) {
            authDialog = true;
            new AlertDialog.Builder(this).setTitle(tr("無法確認登入狀態", "Unable to verify sign-in"))
                .setMessage(tr("目前無法連線確認帳號。", "Unable to connect to verify your account."))
                .setCancelable(false)
                .setPositiveButton(tr("重試", "Retry"), (d, w) -> { authDialog = false; checkSession(); })
                .setNegativeButton(tr("離開", "Exit"), (d, w) -> finish()).show();
        }
    }
    private void showLoginRequired() {
        if (authDialog || isFinishing()) return;
        authDialog = true;
        boolean previous = getSharedPreferences("settings", MODE_PRIVATE).getBoolean("authenticatedBefore", false);
        new AlertDialog.Builder(this).setTitle(tr("需要登入動畫瘋", "Bahamut Anime sign-in required"))
            .setMessage(previous ? tr("登入已失效，請重新登入。", "Your session expired. Please sign in again.")
                : tr("請先登入巴哈姆特動畫瘋帳號。登入將透過官方頁面進行。", "Please sign in on the official Bahamut Anime website."))
            .setCancelable(false)
            .setPositiveButton(tr("前往官方登入", "Official sign-in"), (d, w) -> {
                authDialog = false; loginFlow = true; showOfficial(LOGIN);
            })
            .setNegativeButton(tr("離開", "Exit"), (d, w) -> finish()).show();
    }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private boolean keepScreenEnabled() {
        return getSharedPreferences("settings", MODE_PRIVATE).getBoolean("keepScreen", true);
    }
    private boolean gesturesEnabled() {
        return getSharedPreferences("settings", MODE_PRIVATE).getBoolean("gestures", false);
    }
    private void startScreenCheck() {
        mainHandler.removeCallbacks(screenCheck);
        mainHandler.post(screenCheck);
    }
    private void stopScreenCheck() {
        mainHandler.removeCallbacks(screenCheck);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
    private void initializeMediaSession() {
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(MEDIA_CHANNEL,
                tr("動畫播放", "Anime playback"), NotificationManager.IMPORTANCE_LOW);
            channel.setDescription(tr("播放頁的媒體控制通知", "Media controls for the player"));
            channel.setShowBadge(false);
            manager.createNotificationChannel(channel);
        }
        mediaSession = new MediaSession(this, "Anime Desk playback");
        mediaSession.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
        mediaSession.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { executeVideoCommand("play", 0); }
            @Override public void onPause() { executeVideoCommand("pause", 0); }
            @Override public void onStop() { executeVideoCommand("pause", 0); }
            @Override public void onSeekTo(long position) { executeVideoCommand("seek", position); }
            @Override public void onFastForward() { executeVideoCommand("relative-seek", 10000); }
            @Override public void onRewind() { executeVideoCommand("relative-seek", -10000); }
        }, mainHandler);
        mediaSession.setActive(false);
    }
    private PendingIntent mediaActionIntent(String action, int requestCode) {
        Intent intent = new Intent(this, MainActivity.class).setAction(action)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(this, requestCode, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    private Notification.Action mediaAction(int icon, String label, String action, int requestCode) {
        return new Notification.Action.Builder(icon, label, mediaActionIntent(action, requestCode)).build();
    }
    private void postPlaybackNotification() {
        if (mediaSession == null || mediaTitle.isEmpty()) return;
        Notification.Builder builder = new Notification.Builder(this, MEDIA_CHANNEL)
            .setSmallIcon(R.drawable.icon)
            .setContentTitle(mediaTitle)
            .setContentText(mediaSeries.isEmpty() ? tr("動畫瘋 · Anime Desk", "Bahamut Anime · Anime Desk") : mediaSeries)
            .setCategory(Notification.CATEGORY_TRANSPORT)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .setContentIntent(mediaActionIntent("", 27030))
            .addAction(mediaAction(android.R.drawable.ic_media_rew, tr("倒退 10 秒", "Back 10 seconds"), MEDIA_BACK, 27032))
            .addAction(mediaAction(mediaPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                mediaPlaying ? tr("暫停", "Pause") : tr("播放", "Play"),
                mediaPlaying ? MEDIA_PAUSE : MEDIA_PLAY, 27033))
            .addAction(mediaAction(android.R.drawable.ic_media_ff, tr("快轉 10 秒", "Forward 10 seconds"), MEDIA_FORWARD, 27034));
        builder.setStyle(new Notification.MediaStyle().setMediaSession(mediaSession.getSessionToken())
            .setShowActionsInCompactView(0, 1, 2));
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        manager.notify(MEDIA_NOTIFICATION, builder.build());
        mediaNotificationShown = true;
    }
    private void updatePlaybackMedia(String raw) {
        if (raw == null || "null".equals(raw) || raw.isEmpty()) return;
        try {
            JSONObject data = new JSONObject(raw);
            if (!videoUrl(data.optString("url")) || data.optBoolean("ended")) {
                clearPlaybackMedia();
                return;
            }
            String title = data.optString("title", "").trim();
            String series = data.optString("series", "").trim();
            if (title.isEmpty()) title = tr("動畫瘋影片", "Bahamut Anime video");
            if (title.length() > 180) title = title.substring(0, 180);
            if (series.length() > 120) series = series.substring(0, 120);
            long duration = Math.max(0, data.optLong("duration", 0));
            long position = Math.max(0, data.optLong("position", 0));
            boolean playing = data.optBoolean("playing", false);
            if (duration <= 0 || (!playing && !mediaNotificationShown)) return;
            boolean notificationChanged = !mediaTitle.equals(title) || !mediaSeries.equals(series)
                || mediaPlaying != playing || !mediaNotificationShown;
            mediaTitle = title;
            mediaSeries = series;
            mediaDuration = duration;
            mediaPosition = Math.min(position, duration);
            mediaPlaying = playing;
            mediaSession.setMetadata(new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, mediaTitle)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, mediaSeries.isEmpty() ? "Anime Desk" : mediaSeries)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, "動畫瘋")
                .putLong(MediaMetadata.METADATA_KEY_DURATION, mediaDuration)
                .build());
            long actions = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
                | PlaybackState.ACTION_SEEK_TO | PlaybackState.ACTION_FAST_FORWARD | PlaybackState.ACTION_REWIND;
            mediaSession.setPlaybackState(new PlaybackState.Builder().setActions(actions)
                .setState(mediaPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                    mediaPosition, mediaPlaying ? 1.0f : 0.0f).build());
            mediaSession.setActive(true);
            if (notificationChanged) postPlaybackNotification();
        } catch (Exception ignored) {}
    }
    private void executeVideoCommand(String command, long value) {
        mainHandler.post(() -> {
            if (!showingOfficial || official == null || !videoUrl(official.getUrl())) return;
            String script = "(function(){var v=document.querySelector('video');if(!v)return;"
                + ("play".equals(command) ? "v.play().catch(function(){});"
                : "pause".equals(command) ? "v.pause();"
                : "seek".equals(command) ? "v.currentTime=" + (Math.max(0, value) / 1000.0) + ";"
                : "v.currentTime=Math.max(0,Math.min(v.duration||Infinity,v.currentTime+" + (value / 1000.0) + "));" )
                + "})()";
            official.evaluateJavascript(script, null);
            mainHandler.removeCallbacks(playbackPoll);
            mainHandler.post(playbackPoll);
        });
    }
    private void handleMediaIntent(Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        switch (intent.getAction()) {
            case MEDIA_PLAY: executeVideoCommand("play", 0); break;
            case MEDIA_PAUSE: executeVideoCommand("pause", 0); break;
            case MEDIA_BACK: executeVideoCommand("relative-seek", -10000); break;
            case MEDIA_FORWARD: executeVideoCommand("relative-seek", 10000); break;
            default: break;
        }
    }
    private void clearPlaybackMedia() {
        mainHandler.removeCallbacks(playbackPoll);
        if (!mediaNotificationShown) return;
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        manager.cancel(MEDIA_NOTIFICATION);
        mediaNotificationShown = false;
        mediaPlaying = false;
        mediaTitle = "";
        mediaSeries = "";
        mediaDuration = 0;
        mediaPosition = 0;
        if (mediaSession != null) {
            mediaSession.setPlaybackState(new PlaybackState.Builder().setState(PlaybackState.STATE_STOPPED, 0, 0).build());
            mediaSession.setMetadata(null);
            mediaSession.setActive(false);
        }
    }
    private void startPlaybackMonitor() {
        mainHandler.removeCallbacks(playbackPoll);
        mainHandler.post(playbackPoll);
    }
    private void registerUpdateDownloadReceiver() {
        updateDownloadReceiver = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) {
                if (!DownloadManager.ACTION_DOWNLOAD_COMPLETE.equals(intent.getAction())) return;
                long completed = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                long pending = getSharedPreferences("settings", MODE_PRIVATE).getLong("pendingUpdateDownloadId", -1);
                if (completed == pending) maybeInstallDownloadedUpdate();
            }
        };
        IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (android.os.Build.VERSION.SDK_INT >= 33) registerReceiver(updateDownloadReceiver, filter, Context.RECEIVER_EXPORTED);
        else registerReceiver(updateDownloadReceiver, filter);
    }
    private void maybeInstallDownloadedUpdate() {
        if (!resumed || isFinishing() || isDestroyed()) return;
        android.content.SharedPreferences prefs = getSharedPreferences("settings", MODE_PRIVATE);
        long id = prefs.getLong("pendingUpdateDownloadId", -1);
        if (id < 0) return;
        DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
        DownloadManager.Query query = new DownloadManager.Query().setFilterById(id);
        try (android.database.Cursor cursor = manager.query(query)) {
            if (cursor == null || !cursor.moveToFirst()) return;
            int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            if (status == DownloadManager.STATUS_FAILED) {
                prefs.edit().remove("pendingUpdateDownloadId").remove("pendingUpdateDownloadName").apply();
                Toast.makeText(this, tr("更新下載失敗，請重新檢查後再試。", "Update download failed. Check for updates and try again."), Toast.LENGTH_LONG).show();
                return;
            }
            if (status != DownloadManager.STATUS_SUCCESSFUL) return;
        } catch (Exception ignored) { return; }
        Uri apkUri = manager.getUriForDownloadedFile(id);
        String filename = prefs.getString("pendingUpdateDownloadName", "");
        if (apkUri == null || !"content".equals(apkUri.getScheme()) || !validStandardApkName(filename)) return;
        if (android.os.Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            try {
                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                Toast.makeText(this, tr("允許 Anime Desk 安裝更新後會自動開啟安裝畫面。", "Allow Anime Desk to install updates; the installer will open automatically."), Toast.LENGTH_LONG).show();
            } catch (Exception e) {
                Toast.makeText(this, tr("無法開啟安裝權限設定。", "Could not open install permission settings."), Toast.LENGTH_LONG).show();
            }
            return;
        }
        Intent install = new Intent(Intent.ACTION_VIEW)
            .setDataAndType(apkUri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(install);
            prefs.edit().remove("pendingUpdateDownloadId").remove("pendingUpdateDownloadName").apply();
        } catch (Exception e) {
            Toast.makeText(this, tr("無法開啟 APK 安裝畫面，請點下載完成通知。", "Could not open the installer. Tap the completed download notification."), Toast.LENGTH_LONG).show();
        }
    }
    private TextView toolbarButton(String text, String description, int size) {
        TextView button = new TextView(this);
        button.setText(text);
        button.setTextSize(size);
        button.setTextColor(0xffb6f8ea);
        button.setGravity(Gravity.CENTER);
        button.setContentDescription(description);
        GradientDrawable shape = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[] { 0xff34445c, 0xff243047 });
        shape.setCornerRadius(dp(14));
        shape.setStroke(dp(1), 0xff465974);
        button.setBackground(new RippleDrawable(ColorStateList.valueOf(0x557cebd6), shape, null));
        return button;
    }
    private static boolean officialHost(Uri uri) {
        if (uri == null || !"https".equalsIgnoreCase(uri.getScheme())) return false;
        String h = uri.getHost();
        return h != null && (h.equals("gamer.com.tw") || h.endsWith(".gamer.com.tw")
            || h.equals("bahamut.com.tw") || h.endsWith(".bahamut.com.tw"));
    }
    private static boolean videoUrl(String value) {
        try {
            Uri u = Uri.parse(value);
            return officialHost(u) && "ani.gamer.com.tw".equals(u.getHost())
                && ("/animeVideo.php".equals(u.getPath()) || "/animeRef.php".equals(u.getPath()))
                && u.getQueryParameter("sn") != null && u.getQueryParameter("sn").matches("[0-9]+");
        } catch (Exception e) { return false; }
    }
    private void createOfficial() {
        officialLayer = new FrameLayout(this);
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setBackgroundColor(0xff101323);
        LinearLayout toolbar = new LinearLayout(this);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        toolbar.setPadding(dp(10), dp(5), dp(10), dp(5));
        toolbar.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[] { 0xff26374b, 0xff1c263a, 0xff242b45 }));
        TextView close = toolbarButton("‹ 返回", "返回 Anime Desk", 15);
        close.setOnClickListener(v -> closeOfficial());
        toolbar.addView(close, new LinearLayout.LayoutParams(dp(72), dp(40)));
        officialTitle = new TextView(this);
        officialTitle.setText("官方頁面");
        officialTitle.setTextColor(0xffe5f3ff);
        officialTitle.setTextSize(15);
        officialTitle.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        officialTitle.setGravity(Gravity.CENTER);
        toolbar.addView(officialTitle, new LinearLayout.LayoutParams(0, -1, 1));
        pipButton = toolbarButton("▣", tr("小窗播放", "Picture-in-picture"), 21);
        pipButton.setVisibility(View.GONE);
        pipButton.setOnClickListener(v -> enterPip());
        toolbar.addView(pipButton, new LinearLayout.LayoutParams(dp(42), dp(40)));
        TextView reload = toolbarButton("↻", "重新整理頁面", 23);
        reload.setOnClickListener(v -> official.reload());
        toolbar.addView(reload, new LinearLayout.LayoutParams(dp(42), dp(40)));
        column.addView(toolbar, new LinearLayout.LayoutParams(-1, dp(52)));
        official = new WebView(this);
        official.getSettings().setJavaScriptEnabled(true);
        official.getSettings().setDomStorageEnabled(true);
        official.getSettings().setMediaPlaybackRequiresUserGesture(true);
        official.getSettings().setAllowFileAccess(false);
        official.getSettings().setAllowContentAccess(false);
        official.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        defaultAgent = official.getSettings().getUserAgentString();
        official.getSettings().setUseWideViewPort(true);
        official.getSettings().setLoadWithOverviewMode(false);
        CookieManager.getInstance().setAcceptCookie(true);
        plusSource = EditionPlus.load(this);
        try (InputStream in = getAssets().open("player-mobile.css"); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096]; int n;
            while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
            mobilePlayerCss = out.toString("UTF-8");
        } catch (Exception ignored) {}
        try (InputStream in = getAssets().open("player-gestures.js"); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096]; int n;
            while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
            gestureSource = out.toString("UTF-8");
        } catch (Exception ignored) {}
        official.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (request.isForMainFrame() && videoUrl(uri.toString()) && desktopEnabled() && !desktopPlayback) {
                    setPlaybackMode(true);
                    v.loadUrl(uri.toString());
                    return true;
                }
                if (officialHost(uri)) return false;
                if (request.isForMainFrame() && "https".equals(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) {}
                }
                return true;
            }
            @Override public void onPageFinished(WebView v, String url) {
                if (authStarted && loginFlow && url != null && url.startsWith("https://")) {
                    mainHandler.postDelayed(() -> checkSession(), 1000);
                }
                if (officialTitle != null) officialTitle.setText(videoUrl(url) ? "播放頁" : "官方頁面");
                if (pipButton != null) pipButton.setVisibility(videoUrl(url) && pipSupported() ? View.VISIBLE : View.GONE);
                if (showingOfficial && videoUrl(url)) {
                    if (gesturesEnabled() && !gestureSource.isEmpty()) v.evaluateJavascript(gestureSource, null);
                    startScreenCheck();
                    startPlaybackMonitor();
                } else { stopScreenCheck(); clearPlaybackMedia(); }
                if (url == null || !"ani.gamer.com.tw".equals(Uri.parse(url).getHost())) return;
                if (videoUrl(url) && desktopPlayback) {
                    String style = "(function(){var m=document.querySelector('meta[name=viewport]');"
                        + "if(!m){m=document.createElement('meta');m.name='viewport';document.head.appendChild(m)}"
                        + "m.content='width=device-width,initial-scale=1';"
                        + "var s=document.getElementById('anime-desk-mobile-style');"
                        + "if(!s){s=document.createElement('style');s.id='anime-desk-mobile-style';document.head.appendChild(s)}"
                        + "s.textContent=" + JSONObject.quote(mobilePlayerCss) + ";})()";
                    v.evaluateJavascript(style, null);
                }
                if (videoUrl(url) && plusEnabled()) EditionPlus.inject(v, plusSource);
                v.evaluateJavascript("(function(){try{var l=window.User&&User.Login;"
                    + "if(!l||!l.isLogin())return null;var u=l.getUser();"
                    + "return {id:l.getUserid(),name:u.nickname,avatar:l.getAvatarUrl()};}catch(e){return null}})()", value -> {
                    try {
                        if (value != null && value.startsWith("{")) account = new JSONObject(value);
                        else if (value != null && value.equals("null")) account = new JSONObject();
                        notifyAccount();
                    } catch (Exception ignored) {}
                });
            }
        });
        official.setWebChromeClient(new WebChromeClient() {
            @Override public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customView != null) { callback.onCustomViewHidden(); return; }
                customView = view;
                customCallback = callback;
                previousOrientation = getRequestedOrientation();
                orientationChanged = true;
                root.setPadding(0, 0, 0, 0);
                root.addView(view, new FrameLayout.LayoutParams(-1, -1));
                getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
                view.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                if (pipSupported() && showingOfficial && videoUrl(official.getUrl())) {
                    fullscreenPip = toolbarButton("▣", tr("小窗播放", "Picture-in-picture"), 20);
                    fullscreenPip.setOnClickListener(v -> enterPip());
                    FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(dp(44), dp(40), Gravity.TOP | Gravity.END);
                    p.topMargin = dp(10); p.rightMargin = dp(10);
                    root.addView(fullscreenPip, p);
                }
            }
            @Override public void onHideCustomView() { hideFullscreen(false); }
        });
        column.addView(official, new LinearLayout.LayoutParams(-1, 0, 1));
        officialLayer.addView(column);
        root.addView(officialLayer, new FrameLayout.LayoutParams(-1, -1));
        officialLayer.setVisibility(View.GONE);
    }
    private void hideFullscreen(boolean requestExit) {
        if (customView == null) return;
        if (fullscreenPip != null) { root.removeView(fullscreenPip); fullscreenPip = null; }
        root.removeView(customView);
        customView = null;
        WebChromeClient.CustomViewCallback callback = customCallback;
        customCallback = null;
        if (orientationChanged) {
            orientationChanged = false;
            setRequestedOrientation(previousOrientation);
        }
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        root.requestApplyInsets();
        if (requestExit && callback != null) callback.onCustomViewHidden();
    }
    private boolean pipSupported() {
        return getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE);
    }
    private void enterPip() {
        if (!pipSupported() || !showingOfficial || official == null || !videoUrl(official.getUrl())) return;
        try {
            enterPictureInPictureMode(new PictureInPictureParams.Builder()
                .setAspectRatio(new Rational(16, 9)).build());
        } catch (IllegalStateException | IllegalArgumentException ignored) {}
    }
    @Override public void onPictureInPictureModeChanged(boolean enabled, Configuration config) {
        super.onPictureInPictureModeChanged(enabled, config);
        inPip = enabled;
        if (fullscreenPip != null) fullscreenPip.setVisibility(enabled ? View.GONE : View.VISIBLE);
        if (officialLayer != null && officialLayer.getChildAt(0) instanceof LinearLayout) {
            LinearLayout column = (LinearLayout) officialLayer.getChildAt(0);
            column.getChildAt(0).setVisibility(enabled ? View.GONE : View.VISIBLE);
        }
        if (enabled) root.setPadding(0, 0, 0, 0);
        else root.requestApplyInsets();
    }
    private void showOfficial(String url) {
        showingOfficial = true;
        setPlaybackMode(videoUrl(url) && desktopEnabled());
        officialLayer.setVisibility(View.VISIBLE);
        official.loadUrl(url);
    }
    private boolean desktopEnabled() {
        return getSharedPreferences("settings", MODE_PRIVATE).getBoolean("desktopPlayback", true);
    }
    private void setPlaybackMode(boolean enabled) {
        if (desktopPlayback == enabled) return;
        desktopPlayback = enabled;
        String agent = defaultAgent;
        if (enabled) {
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/([0-9.]+)").matcher(defaultAgent);
            String version = m.find() ? m.group(1) : "120.0.0.0";
            agent = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/"
                + version + " Safari/537.36";
        }
        official.getSettings().setUserAgentString(agent);
    }
    private void closeOfficial() {
        if (authStarted && !authReady) {
            loginFlow = false;
            showLoginRequired();
            return;
        }
        stopScreenCheck();
        clearPlaybackMedia();
        hideFullscreen(true);
        showingOfficial = false;
        officialLayer.setVisibility(View.GONE);
        official.loadUrl("about:blank");
        setPlaybackMode(false);
        CookieManager.getInstance().flush();
        String cookies = CookieManager.getInstance().getCookie(HOME);
        if (cookies != null && cookies.contains("BAHAID=")) official.loadUrl(HOME);
        else { account = new JSONObject(); notifyAccount(); }
    }
    private void notifyAccount() {
        shell.evaluateJavascript("window.setAccount && window.setAccount(" + account.toString() + ")", null);
        shell.evaluateJavascript("window.setPlusAvailable && window.setPlusAvailable(" + EditionPlus.available() + ")", null);
        shell.evaluateJavascript("window.setPlus && window.setPlus(" + plusEnabled() + ")", null);
        shell.evaluateJavascript("window.setDesktop && window.setDesktop(" + desktopEnabled() + ")", null);
        shell.evaluateJavascript("window.setViewingAids && window.setViewingAids("
            + keepScreenEnabled() + "," + gesturesEnabled() + ")", null);
    }
    private boolean plusEnabled() {
        return EditionPlus.available() && getSharedPreferences("settings", MODE_PRIVATE).getBoolean("plus", false);
    }
    private void deliver(int id, String body, String error, int offset) {
        if (isFinishing() || isDestroyed()) return;
        int end = Math.min(offset + 48000, body.length());
        if (end < body.length() && end > offset && Character.isHighSurrogate(body.charAt(end - 1))) end--;
        boolean done = end == body.length();
        final int next = end;
        String js = "window.receiveChunk(" + id + "," + JSONObject.quote(body.substring(offset, end))
            + "," + done + "," + JSONObject.quote(error) + ")";
        shell.evaluateJavascript(js, ignored -> {
            if (!done) deliver(id, body, error, next);
        });
    }
    private String fetch(String address) throws Exception {
        for (int redirects = 0; redirects < 6; redirects++) {
            Uri uri = Uri.parse(address);
            if (!officialHost(uri)) throw new Exception("網址不受支援");
            HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000); c.setReadTimeout(20000);
            c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android " + android.os.Build.VERSION.RELEASE
                + ") AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36");
            String cookie = CookieManager.getInstance().getCookie(address);
            if (cookie != null) c.setRequestProperty("Cookie", cookie);
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String location = c.getHeaderField("Location");
                c.disconnect();
                if (location == null) throw new Exception("網站重新導向失敗");
                address = new URL(new URL(address), location).toString();
                if ("user.gamer.com.tw".equals(Uri.parse(address).getHost())) throw new Exception("請先登入巴哈帳號");
                continue;
            }
            if (code != 200) { c.disconnect(); throw new Exception("網站回應 " + code); }
            try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[8192]; int count;
                while ((count = in.read(buffer)) != -1) {
                    out.write(buffer, 0, count);
                    if (out.size() > 16 * 1024 * 1024) throw new Exception("頁面資料過大");
                }
                return out.toString(StandardCharsets.UTF_8.name());
            } finally { c.disconnect(); }
        }
        throw new Exception("網站重新導向次數過多");
    }
    private String lookupTitle(String title) throws Exception {
        title = title.trim();
        if (title.isEmpty() || title.length() > 160) return "";
        HttpURLConnection c = (HttpURLConnection) new URL("https://api.bgm.tv/v0/search/subjects").openConnection();
        try {
            c.setConnectTimeout(12000); c.setReadTimeout(12000);
            c.setRequestMethod("POST"); c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("User-Agent", "AnimeDesk/0.3 (https://github.com/Xinshino/Anime-Desk)");
            JSONObject query = new JSONObject().put("keyword", title)
                .put("filter", new JSONObject().put("type", new JSONArray().put(2))).put("limit", 8);
            try (java.io.OutputStream out = c.getOutputStream()) {
                out.write(query.toString().getBytes(StandardCharsets.UTF_8));
            }
            if (c.getResponseCode() != 200) throw new Exception("Title lookup unavailable");
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) {
                byte[] buffer = new byte[8192]; int n;
                while ((n = in.read(buffer)) != -1) {
                    bytes.write(buffer, 0, n);
                    if (bytes.size() > 4000000) throw new Exception("Title response too large");
                }
            }
            JSONArray data = new JSONObject(bytes.toString("UTF-8")).optJSONArray("data");
            JSONArray reduced = new JSONArray();
            if (data != null) for (int i = 0; i < data.length(); i++) {
                JSONObject item = data.optJSONObject(i);
                if (item != null) reduced.put(new JSONObject().put("name", item.optString("name"))
                    .put("name_cn", item.optString("name_cn")).put("infobox", item.optJSONArray("infobox")));
            }
            return new JSONObject().put("data", reduced).toString();
        } finally { c.disconnect(); }
    }
    public class DeskBridge {
        @JavascriptInterface public void openReleasePage() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://github.com/Xinshino/Anime-Desk/releases"))); }
                catch (Exception ignored) { Toast.makeText(MainActivity.this, tr("無法開啟 GitHub Release。", "Could not open GitHub Releases."), Toast.LENGTH_LONG).show(); }
            });
        }
        @JavascriptInterface public void checkUpdates(String requestId) {
            if (requestId == null || !requestId.matches("[A-Za-z0-9_-]{1,80}")) return;
            network.execute(() -> {
                JSONObject result = new JSONObject();
                String error = "";
                try {
                    android.content.pm.PackageInfo installed = getPackageManager().getPackageInfo(getPackageName(), 0);
                    long installedCode = android.os.Build.VERSION.SDK_INT >= 28 ? installed.getLongVersionCode() : installed.versionCode;
                    String channel = getSharedPreferences("settings", MODE_PRIVATE).getString("updateChannel", "stable");
                    HttpURLConnection c = (HttpURLConnection) new URL("beta".equals(channel) ? RELEASES_LIST_API : RELEASES_API).openConnection();
                    c.setConnectTimeout(12000); c.setReadTimeout(15000);
                    c.setRequestProperty("Accept", "application/vnd.github+json");
                    c.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
                    c.setRequestProperty("User-Agent", "AnimeDesk/" + installed.versionName);
                    if (c.getResponseCode() != 200) throw new Exception("GitHub 回應 " + c.getResponseCode());
                    String responseBody;
                    try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                        byte[] buffer = new byte[8192]; int count;
                        while ((count = in.read(buffer)) != -1) {
                            out.write(buffer, 0, count);
                            if (out.size() > 2_000_000) throw new Exception("GitHub release 資料過大");
                        }
                        responseBody = out.toString("UTF-8");
                    } finally { c.disconnect(); }
                    JSONObject release;
                    if ("beta".equals(channel)) {
                        JSONArray releases = new JSONArray(responseBody);
                        release = new JSONObject();
                        for (int i = 0; i < releases.length(); i++) {
                            JSONObject candidate = releases.optJSONObject(i);
                            if (candidate != null && !candidate.optBoolean("draft", false)) { release = candidate; break; }
                        }
                        if (release.length() == 0) throw new Exception("找不到可用的 GitHub Release");
                    } else release = new JSONObject(responseBody);
                    String tag = release.optString("tag_name", "");
                    String version = tag.replaceFirst("^[vV]", "");
                    String[] expectedNames = { "AnimeDesk-" + tag + "-Android-Standard.apk", "AnimeDesk-" + version + "-Standard-release.apk" };
                    String apkName = "";
                    String apkUrl = "";
                    JSONArray assets = release.optJSONArray("assets");
                    if (assets != null) for (int i = 0; i < assets.length(); i++) {
                        JSONObject asset = assets.optJSONObject(i);
                        if (asset != null && validStandardApkName(asset.optString("name"))) {
                            for (String expected : expectedNames) if (expected.equals(asset.optString("name"))) {
                                apkName = expected; apkUrl = asset.optString("browser_download_url", ""); break;
                            }
                            if (!apkUrl.isEmpty()) break;
                        }
                    }
                    boolean fdroid = getPackageName().endsWith(".fdroid");
                    result.put("version", version).put("tag", tag)
                        .put("releaseUrl", release.optString("html_url", "https://github.com/Xinshino/Anime-Desk/releases"))
                        .put("apkUrl", apkUrl).put("apkName", apkName)
                        .put("currentVersion", installed.versionName).put("currentCode", installedCode)
                        .put("signedBaseline", SIGNED_UPDATE_BASELINE).put("fdroid", fdroid).put("channel", channel);
                } catch (Exception e) { error = e.getMessage() == null ? "更新檢查失敗" : e.getMessage(); }
                final String body = result.toString(), message = error;
                runOnUiThread(() -> {
                    if (shell == null || isFinishing() || isDestroyed()) return;
                    shell.evaluateJavascript("window.updateCheckResult&&window.updateCheckResult(" +
                        JSONObject.quote(requestId) + "," + JSONObject.quote(body) + "," + JSONObject.quote(message) + ")", null);
                });
            });
        }
        @JavascriptInterface public void downloadUpdate(String url, String filename) {
            if (url == null || filename == null || !url.startsWith("https://github.com/Xinshino/Anime-Desk/releases/download/") ||
                !validStandardApkName(filename)) return;
            runOnUiThread(() -> {
                try {
                    DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url))
                        .setTitle(filename).setDescription(tr("Anime Desk 更新 APK", "Anime Desk update APK"))
                        .setMimeType("application/vnd.android.package-archive")
                        .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                        .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename);
                    long downloadId = manager.enqueue(request);
                    getSharedPreferences("settings", MODE_PRIVATE).edit()
                        .putLong("pendingUpdateDownloadId", downloadId)
                        .putString("pendingUpdateDownloadName", filename)
                        .apply();
                    Toast.makeText(MainActivity.this,
                        tr("已開始下載；完成後會自動開啟安裝畫面。", "Download started. The installer will open automatically when it finishes."),
                        Toast.LENGTH_LONG).show();
                } catch (Exception e) { Toast.makeText(MainActivity.this, tr("無法開始下載更新。", "Could not start the update download."), Toast.LENGTH_LONG).show(); }
            });
        }
        @JavascriptInterface public String getPreferences() {
            android.content.SharedPreferences p = getSharedPreferences("settings", MODE_PRIVATE);
            try {
                String customBackground = "";
                File image = new File(getFilesDir(), "custom-background.jpg");
                if (p.getBoolean("customBackground", false) && image.isFile() && image.length() <= 6 * 1024 * 1024) {
                    try (InputStream input = new FileInputStream(image); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                        byte[] buffer = new byte[8192]; int count;
                        while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                        customBackground = "data:image/jpeg;base64," + Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP);
                    }
                }
                return new JSONObject().put("languageChoice", p.getString("languageChoice", "system"))
                    .put("titleChoice", p.getString("titleChoice", "system"))
                    .put("colorTheme", p.getString("colorTheme", "ocean"))
                    .put("updateChannel", p.getString("updateChannel", "stable"))
                    .put("hiddenTabs", p.getString("hiddenTabs", ""))
                    .put("accentColor", p.getString("accentColor", ""))
                    .put("customBackground", customBackground)
                    .put("glass", p.getBoolean("glass", true))
                    .put("uiLanguage", uiLanguage()).toString();
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public void selectBackground() {
            runOnUiThread(() -> {
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*")
                    .addCategory(Intent.CATEGORY_OPENABLE);
                try { startActivityForResult(picker, BACKGROUND_REQUEST); }
                catch (Exception e) { Toast.makeText(MainActivity.this, tr("無法開啟圖片選擇器。", "Could not open the image picker."), Toast.LENGTH_LONG).show(); }
            });
        }
        @JavascriptInterface public void clearBackground() {
            runOnUiThread(() -> {
                new File(getFilesDir(), "custom-background.jpg").delete();
                getSharedPreferences("settings", MODE_PRIVATE).edit().putBoolean("customBackground", false).apply();
                if (shell != null) shell.evaluateJavascript("window.backgroundUpdated&&window.backgroundUpdated()", null);
            });
        }
        @JavascriptInterface public void setPreference(String key, String value) {
            boolean valid = ("languageChoice".equals(key) && ("system".equals(value) || "en".equals(value) || "zh-Hant".equals(value)))
                || ("titleChoice".equals(key) && ("system".equals(value) || "original".equals(value) || "en".equals(value)));
            if ("glass".equals(key) && ("true".equals(value) || "false".equals(value))) {
                getSharedPreferences("settings", MODE_PRIVATE).edit().putBoolean(key, Boolean.parseBoolean(value)).apply();
                return;
            }
            valid |= "colorTheme".equals(key) && ("ocean".equals(value) || "violet".equals(value) || "slate".equals(value)
                || "heartbeat".equals(value) || "sky".equals(value));
            valid |= "updateChannel".equals(key) && ("stable".equals(value) || "beta".equals(value));
            valid |= "hiddenTabs".equals(key) && value.matches("(?:home|list|schedule|collection|history|account)(?:,(?:home|list|schedule|collection|history|account))*|^$");
            valid |= "accentColor".equals(key) && (value.isEmpty() || value.matches("#[0-9a-fA-F]{6}"));
            if (valid) getSharedPreferences("settings", MODE_PRIVATE).edit().putString(key, value).commit();
        }
        @JavascriptInterface public void open(String url) {
            if (!authReady) return;
            if ("login".equals(url)) runOnUiThread(() -> showOfficial(LOGIN));
            else if ("account".equals(url)) runOnUiThread(() -> {
                String id = account.optString("id", "");
                showOfficial(id.matches("[a-zA-Z][a-zA-Z0-9]{1,11}")
                    ? "https://home.gamer.com.tw/" + id : LOGIN);
            });
            else if (videoUrl(url)) runOnUiThread(() -> showOfficial(url));
        }
        @JavascriptInterface public void getAccount() { runOnUiThread(() -> notifyAccount()); }
        @JavascriptInterface public void setPlus(boolean enabled) {
            if (!EditionPlus.available()) return;
            getSharedPreferences("settings", MODE_PRIVATE).edit().putBoolean("plus", enabled).apply();
        }
        @JavascriptInterface public void setDesktop(boolean enabled) {
            getSharedPreferences("settings", MODE_PRIVATE).edit().putBoolean("desktopPlayback", enabled).apply();
        }
        @JavascriptInterface public void setViewingAid(String key, boolean enabled) {
            if (!"keepScreen".equals(key) && !"gestures".equals(key)) return;
            getSharedPreferences("settings", MODE_PRIVATE).edit().putBoolean(key, enabled).apply();
        }
        @JavascriptInterface public void request(int id, String kind, String arg) {
            if (!authReady) {
                runOnUiThread(() -> deliver(id, "", "請先登入動畫瘋帳號", 0));
                return;
            }
            network.execute(() -> {
                String result = "", error = "";
                try {
                    if ("title-search".equals(kind)) {
                        result = lookupTitle(arg);
                    } else {
                    String address;
                    switch (kind) {
                        case "home": address = HOME; break;
                        case "schedule": address = HOME; break;
                        case "list": address = HOME + "animeList.php"; break;
                        case "history": address = HOME + "viewList.php"; break;
                        case "collection": address = HOME + "mygather.php"; break;
                        case "search": address = HOME + "search.php?keyword=" + URLEncoder.encode(arg, "UTF-8"); break;
                        case "info":
                            if (!videoUrl(arg)) throw new Exception("無效的播放網址");
                            address = arg; break;
                        case "checkpoints":
                            int page = Integer.parseInt(arg);
                            if (page < 1 || page > 50) throw new Exception("無效頁碼");
                            address = "https://api.gamer.com.tw/anime/v3/history.php?page=" + page; break;
                        default: throw new Exception("未知請求");
                    }
                    result = fetch(address);
                    }
                } catch (Exception e) { error = e.getMessage() == null ? "連線失敗" : e.getMessage(); }
                final String body = result, message = error;
                runOnUiThread(() -> deliver(id, body, message, 0));
            });
        }
    }
    @Override public void onBackPressed() {
        if (customView != null) { hideFullscreen(true); return; }
        if (showingOfficial) {
            if (official.canGoBack()) official.goBack(); else closeOfficial();
            return;
        }
        shell.evaluateJavascript("window.handleBack && window.handleBack()", value -> {
            if (!"true".equals(value)) super.onBackPressed();
        });
    }
    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != BACKGROUND_REQUEST || resultCode != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            try (InputStream input = getContentResolver().openInputStream(uri)) {
                if (input == null) throw new Exception("無法讀取圖片");
                BitmapFactory.decodeStream(input, null, bounds);
            }
            if (bounds.outWidth < 1 || bounds.outHeight < 1) throw new Exception("圖片格式無效");
            int sample = 1, largest = Math.max(bounds.outWidth, bounds.outHeight);
            while (largest / sample > 1920 && sample < 64) sample *= 2;
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inSampleSize = sample;
            Bitmap bitmap;
            try (InputStream input = getContentResolver().openInputStream(uri)) {
                if (input == null) throw new Exception("無法讀取圖片");
                bitmap = BitmapFactory.decodeStream(input, null, options);
            }
            if (bitmap == null) throw new Exception("圖片解碼失敗");
            File image = new File(getFilesDir(), "custom-background.jpg");
            try (FileOutputStream output = new FileOutputStream(image, false)) {
                if (!bitmap.compress(Bitmap.CompressFormat.JPEG, 86, output)) throw new Exception("圖片儲存失敗");
            } finally { bitmap.recycle(); }
            getSharedPreferences("settings", MODE_PRIVATE).edit().putBoolean("customBackground", true).apply();
            if (shell != null) shell.evaluateJavascript("window.backgroundUpdated&&window.backgroundUpdated()", null);
        } catch (Exception e) {
            Toast.makeText(this, tr("無法設定這張背景圖片。", "Could not set this background image."), Toast.LENGTH_LONG).show();
        }
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleMediaIntent(intent);
    }
    @Override protected void onDestroy() {
        mainHandler.removeCallbacks(authPoll);
        stopScreenCheck();
        clearPlaybackMedia();
        if (updateDownloadReceiver != null) {
            try { unregisterReceiver(updateDownloadReceiver); } catch (IllegalArgumentException ignored) { }
            updateDownloadReceiver = null;
        }
        network.shutdownNow();
        if (official != null) official.destroy();
        if (shell != null) shell.destroy();
        if (mediaSession != null) { mediaSession.setCallback(null); mediaSession.release(); mediaSession = null; }
        super.onDestroy();
    }
    @Override protected void onPause() {
        resumed = false;
        stopScreenCheck();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        maybeInstallDownloadedUpdate();
        if (authStarted) {
            mainHandler.removeCallbacks(authPoll);
            mainHandler.post(authPoll);
        }
        if (showingOfficial && official != null && videoUrl(official.getUrl())) startScreenCheck();
    }
}
