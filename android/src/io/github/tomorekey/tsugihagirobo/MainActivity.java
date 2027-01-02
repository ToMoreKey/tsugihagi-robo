package io.github.tomorekey.tsugihagirobo;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.File;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/** ゲーム（assets/www）を、画面いっぱいに出すだけのアプリ。通信は、TEST版の自動更新（Updater）だけ。ゲームのページからは、通信できない */
public class MainActivity extends Activity {
    // 実在しない住所。アプリの中のファイルを、この住所のページとして読ませる（.invalid は、だれも使えない決まりの名前）
    private static final String HOST = "tsugihagi.invalid";
    private WebView web;
    private ImageView logo;
    private Updater up;
    private boolean busy;       // 更新を調べているところ
    private long looked;        // 前に調べた時こく
    private static final long EVERY = 5 * 60000, AGAIN = 20000;
    private boolean front;      // 画面に出ているところ
    private int misses;         // 続けて失敗した数

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        try {
            String from = "";
            try { InputStream in = getAssets().open("update.txt"); byte[] b = new byte[200]; int n = in.read(b); in.close(); from = n > 0 ? new String(b, 0, n, "UTF-8").trim() : ""; } catch (IOException e) { /* 正式版。自動更新はしない */ }
            if (!from.startsWith("https://tomorekey.github.io/")) from = "";
            up = new Updater(new File(getNoBackupFilesDir(), "web"), new Updater.Apk() { @Override public InputStream open(String name) throws IOException { return getAssets().open("www/" + name); } }, from);
            up.clean();
            up.step = new Updater.Step() { @Override public void at(final int done, final int all) { tell("appLoad", done + "," + all + ",''"); } };
        } catch (IOException e) { throw new RuntimeException(e); }
        web = new WebView(this);
        web.setBackgroundColor(0xff16212b);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);   // 触らなくても、タイトルの曲を流す
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new Files());
        web.addJavascriptInterface(new Bridge(), "TGApp");
        FrameLayout box = new FrameLayout(this);
        box.addView(web);
        // 起動画面：ゲームの絵がそろうまで、ロゴを出しておく（ゲームが ready を呼ぶか、8秒たつと消える）
        logo = new ImageView(this);
        logo.setBackgroundColor(0xff16212b);
        logo.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        int pad = (int) (28 * getResources().getDisplayMetrics().density);
        logo.setPadding(pad, pad, pad, pad);
        try { InputStream in = getAssets().open("www/assets/title/logo_tall.webp"); logo.setImageBitmap(BitmapFactory.decodeStream(in)); in.close(); } catch (IOException e) { /* 色だけの画面 */ }
        box.addView(logo);
        box.postDelayed(new Runnable() { @Override public void run() { logoOff(); } }, 8000);
        setContentView(box);
        full();
        web.loadUrl("https://" + HOST + "/");
    }

    /** 新しい版があれば、裏で取っておく。そろったら、ゲームに知らせる（ホームで読み込み直す）。ゲームが起動しきってから呼ぶ */
    private void look() {
        if (busy || System.currentTimeMillis() - looked < EVERY && looked > 0) return;
        busy = true; looked = System.currentTimeMillis();
        new Thread(new Runnable() { @Override public void run() {
            final int r = up.check();
            runOnUiThread(new Runnable() { @Override public void run() {
                busy = false;
                if (isDestroyed()) return;
                if (r == Updater.READY || r == Updater.OLD_SHELL) web.evaluateJavascript("window.appNews&&window.appNews(" + (r == Updater.READY) + ")", null);
                if (r != Updater.FAIL) { misses = 0; return; }
                // 失敗：理由を出して、画面に出ているあいだは、少しおいて続きから取り直す
                tell("appLoad", "-1,0,'" + up.why.replaceAll("[^\\w :./-]", "") + "'");
                looked = 0;
                if (++misses < 10) web.postDelayed(new Runnable() { @Override public void run() { if (front && !isDestroyed()) look(); } }, AGAIN);
            } });
        } }).start();
    }

    /** ゲームに知らせる（ゲームが受け取れる版のときだけ） */
    private void tell(final String f, final String args) {
        runOnUiThread(new Runnable() { @Override public void run() { if (!isDestroyed()) web.evaluateJavascript("window." + f + "&&window." + f + "(" + args + ")", null); } });
    }

    private void logoOff() {
        if (logo == null) return;
        final ImageView v = logo;
        logo = null;
        v.animate().alpha(0).setDuration(260).withEndAction(new Runnable() { @Override public void run() { ((FrameLayout) v.getParent()).removeView(v); } });
    }

    private void full() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean on) { super.onWindowFocusChanged(on); if (on) full(); }
    @Override protected void onPause() { front = false; web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); front = true; misses = 0; web.onResume(); full(); if (logo == null) look(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    /** 戻る：ゲームの中で1つ戻る。戻る先がなければ、アプリを後ろへ下げる */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.appBack&&window.appBack())", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    private class Files extends WebViewClient {
        private final Map<String, String> types = new HashMap<String, String>();
        Files() {
            types.put("html", "text/html"); types.put("js", "text/javascript"); types.put("json", "application/json"); types.put("webp", "image/webp");
            types.put("png", "image/png"); types.put("ogg", "audio/ogg");
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if ("data".equals(u.getScheme()) || "blob".equals(u.getScheme())) return null;
            String p = u.getPath() == null || u.getPath().equals("/") ? "/index.html" : u.getPath(), ext = p.substring(p.lastIndexOf('.') + 1), type = types.get(ext);
            if (HOST.equals(u.getHost()) && type != null) try {
                if (q.isForMainFrame()) up.pick();   // 版を替えるのは、ページを読みこむときだけ。とちゅうで混ざらないように
                InputStream in = up.open(p.substring(1));
                Map<String, String> head = new HashMap<String, String>();
                head.put("Cache-Control", "no-cache");
                return new WebResourceResponse(type, type.startsWith("text") || type.endsWith("json") ? "utf-8" : null, 200, "OK", head, in);
            } catch (IOException e) { /* 下で「ない」と返す */ }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }

        /** ゲームの外へのリンク（メールなど）は、ほかのアプリで開く */
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, String url) {
            if (HOST.equals(Uri.parse(url).getHost())) return false;
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (RuntimeException e) { /* 開けるアプリがない */ }
            return true;
        }
    }

    /** ゲームから呼ぶ機能。src/js/85_app.js の NATIVE が使う */
    private class Bridge {
        @JavascriptInterface public String version() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return ""; } }

        @JavascriptInterface public void ready() { up.ok(); runOnUiThread(new Runnable() { @Override public void run() { logoOff(); look(); } }); }

        @JavascriptInterface public void copy(final String text) {
            runOnUiThread(new Runnable() { @Override public void run() { ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("ツギハギロボ！", text)); } });
        }

        @JavascriptInterface public void view(final String v) {
            runOnUiThread(new Runnable() { @Override public void run() {
                setRequestedOrientation("tall".equals(v) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT : "wide".equals(v) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            } });
        }

        /** PNGを写真に残す。ok / ask（許可を聞いた）/ ng */
        @JavascriptInterface public String photo(String base64, boolean send) {
            if (Build.VERSION.SDK_INT < 29 && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[] {Manifest.permission.WRITE_EXTERNAL_STORAGE}, 1); return "ask";
            }
            Uri u = null;
            try {
                ContentValues c = new ContentValues();
                c.put(MediaStore.Images.Media.DISPLAY_NAME, "tsugihagi-robo-" + System.currentTimeMillis() + ".png");
                c.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                if (Build.VERSION.SDK_INT >= 29) c.put("relative_path", "Pictures/TsugihagiRobo");
                u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, c);
                if (u == null) return "ng";
                OutputStream o = getContentResolver().openOutputStream(u);
                try { o.write(Base64.decode(base64, Base64.DEFAULT)); } finally { o.close(); }
                if (send) {
                    Intent i = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    i.setClipData(ClipData.newRawUri("", u));
                    startActivity(Intent.createChooser(i, "送る"));
                }
                return "ok";
            } catch (IOException e) { if (u != null) getContentResolver().delete(u, null, null); return "ng"; }
            catch (RuntimeException e) { return "ng"; }
        }
    }
}
