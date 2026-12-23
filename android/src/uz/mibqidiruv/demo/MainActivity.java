package uz.mibqidiruv.demo;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * MIB Qidiruv — butunlay oflayn ilova.
 * Barcha fayllar APK ichida (assets/). Ular https://appassets.androidplatform.net/ manzili orqali
 * ilovaning o'zidan beriladi: tarmoqqa hech qanday so'rov ketmaydi, INTERNET ruxsati yo'q.
 * Xavfsiz manzil kamera (getUserMedia), chiroq va raqamni o'qish moduli (WebAssembly) uchun kerak.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/assets/index.html";
    private static final int PICK = 7, CAM = 8;
    private WebView web;
    private ValueCallback<Uri[]> pending;
    private PermissionRequest camReq;

    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html"); MIME.put("js", "application/javascript"); MIME.put("css", "text/css");
        MIME.put("json", "application/json"); MIME.put("wasm", "application/wasm"); MIME.put("gz", "application/gzip");
        MIME.put("png", "image/png"); MIME.put("jpg", "image/jpeg"); MIME.put("jpeg", "image/jpeg"); MIME.put("svg", "image/svg+xml");
        MIME.put("webp", "image/webp"); MIME.put("mjs", "text/javascript"); MIME.put("onnx", "application/octet-stream"); MIME.put("txt", "text/plain; charset=utf-8"); MIME.put("mp4", "video/mp4"); MIME.put("woff2", "font/woff2"); MIME.put("xlsx", "application/octet-stream");
    }

    private static final String API_HOST = "markazcrm.uz";
    private WebResourceResponse asset(Uri u) {
        if (u == null || !HOST.equals(u.getHost())) return null;
        String path = u.getPath();
        if (path == null || !path.startsWith("/assets/") || path.contains("..")) return notFound();
        String rel = path.substring("/assets/".length());
        String ext = rel.contains(".") ? rel.substring(rel.lastIndexOf('.') + 1).toLowerCase() : "";
        String mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
        try {
            InputStream in = getAssets().open(rel);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            h.put("Access-Control-Allow-Origin", "https://" + HOST);
            // bir nechta yadroda o'qish (SharedArrayBuffer) uchun sahifa izolyatsiyasi
            h.put("Cross-Origin-Opener-Policy", "same-origin");
            h.put("Cross-Origin-Embedder-Policy", "require-corp");
            h.put("Cross-Origin-Resource-Policy", "same-origin");
            return new WebResourceResponse(mime, mime.startsWith("text/") || mime.endsWith("javascript") ? "utf-8" : null, 200, "OK", h, in);
        } catch (IOException e) {
            return notFound();
        }
    }

    private WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new java.io.ByteArrayInputStream(new byte[0]));
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Skrinshot, ekran yozuvi va «so'nggi ilovalar» oynasidagi ko'rinish taqiqlanadi (ekran qora bo'lib chiqadi)
        getWindow().setFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE, android.view.WindowManager.LayoutParams.FLAG_SECURE);
        web = new WebView(this);
        web.setBackgroundColor(0xFF04081A);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setGeolocationEnabled(false);
        s.setSaveFormData(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl(); String h = u == null ? null : u.getHost();
                if (API_HOST.equals(h) && "https".equals(u.getScheme()) && u.getPath() != null && u.getPath().startsWith("/mibapi/")) return null; // faqat o'z serveri (HTTPS)
                if (!HOST.equals(h)) return notFound(); // boshqa hech qayerga so'rov ketmaydi
                return asset(u);
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return !HOST.equals(Uri.parse(url).getHost()); // tashqi sahifalarga o'tish taqiqlangan
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest req) {
                boolean video = false;
                for (String r : req.getResources()) if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) video = true;
                if (!video || req.getOrigin() == null || !HOST.equals(req.getOrigin().getHost())) { req.deny(); return; }
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    req.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
                } else {
                    camReq = req;
                    requestPermissions(new String[] { Manifest.permission.CAMERA }, CAM);
                }
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pending != null) pending.onReceiveValue(null);
                pending = cb;
                boolean image = false;
                for (String t : p.getAcceptTypes()) if (t != null && t.startsWith("image")) image = true;
                Intent i;
                if (image) {
                    i = new Intent(Intent.ACTION_PICK);
                    i.setDataAndType(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "image/*");
                } else {
                    i = new Intent(Intent.ACTION_GET_CONTENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    i.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        "application/vnd.ms-excel",
                        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                        "application/msword", "text/csv", "text/comma-separated-values",
                        "application/csv", "application/octet-stream" });
                }
                try {
                    startActivityForResult(Intent.createChooser(i, null), PICK);
                } catch (ActivityNotFoundException e) {
                    try {
                        Intent g = new Intent(Intent.ACTION_GET_CONTENT);
                        g.addCategory(Intent.CATEGORY_OPENABLE);
                        g.setType(image ? "image/*" : "*/*");
                        startActivityForResult(g, PICK);
                    } catch (ActivityNotFoundException e2) {
                        pending = null;
                        return false;
                    }
                }
                return true;
            }
        });
        setContentView(web);
        if (state != null) web.restoreState(state);
        else web.loadUrl(HOME);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code == CAM && camReq != null) {
            if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED)
                camReq.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
            else camReq.deny();
            camReq = null;
        } else super.onRequestPermissionsResult(code, perms, res);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == PICK && pending != null) {
            Uri[] r = null;
            if (res == RESULT_OK && data != null) {
                if (data.getData() != null) r = new Uri[] { data.getData() };
                else r = WebChromeClient.FileChooserParams.parseResult(res, data);
            }
            final Uri[] out = r; final ValueCallback<Uri[]> cb = pending; pending = null;
            if (out == null) { cb.onReceiveValue(null); return; }
            // Telegram, Drive kabi manbalardagi fayl birinchi ochilishda hali yuklanayotgan bo'ladi:
            // ilovaga berishdan oldin uni bir marta to'liq o'qib chiqamiz (fayl tayyor bo'ladi, birinchi bosishda ham yuklanadi).
            new Thread(new Runnable() { public void run() {
                for (Uri u : out) {
                    java.io.InputStream in = null;
                    try { in = getContentResolver().openInputStream(u); byte[] buf = new byte[65536]; if (in != null) while (in.read(buf) > 0) { } }
                    catch (Exception e) { }
                    finally { try { if (in != null) in.close(); } catch (Exception e) { } }
                }
                runOnUiThread(new Runnable() { public void run() { cb.onReceiveValue(out); } });
            } }).start();
        } else super.onActivityResult(req, res, data);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript(
            "(function(){var b=document.querySelector('#sheet:not([hidden]) [data-a=close]')||document.querySelector('#view [data-a=back],header [data-a=back],[data-a=back]');if(b){b.click();return true}return false})()",
            new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String v) {
                    if (!"true".equals(v)) finish();
                }
            });
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
