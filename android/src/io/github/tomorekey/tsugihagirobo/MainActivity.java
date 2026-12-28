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
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/** ゲーム（assets/www）を、画面いっぱいに出すだけのアプリ。通信はしない */
public class MainActivity extends Activity {
    // 実在しない住所。アプリの中のファイルを、この住所のページとして読ませる（.invalid は、だれも使えない決まりの名前）
    private static final String HOST = "tsugihagi.invalid";
    private WebView web;
    private ImageView logo;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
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
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); full(); }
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
                InputStream in = getAssets().open("www" + p);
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

        @JavascriptInterface public void ready() { runOnUiThread(new Runnable() { @Override public void run() { logoOff(); } }); }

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
