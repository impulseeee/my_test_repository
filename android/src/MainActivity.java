package app.miaosao.local;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.WindowInsets;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int WEB_CAMERA = 1, SYSTEM_CAMERA = 2, PICK_IMAGES = 3, TAKE_PHOTO = 4;
    private static final int GRANTS = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private WebView browser;
    private PermissionRequest pending;
    private ValueCallback<Uri[]> picker;
    private Uri capture;
    private ExportBridge bridge;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        CaptureProvider.clear(this);
        FrameLayout container = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            container.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets safe = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        browser = new WebView(this);
        container.addView(browser);
        setContentView(container);
        WebSettings prefs = browser.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setDomStorageEnabled(true);
        prefs.setMediaPlaybackRequiresUserGesture(false);
        prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        prefs.setAllowFileAccess(false);
        // Block content:// URL loads. Chromium gives the file chooser's
        // selected entries their own file read grants, then forwards File
        // objects. The app reads those through blob: URLs, never content://.
        prefs.setAllowContentAccess(false);
        prefs.setGeolocationEnabled(false);
        prefs.setCacheMode(WebSettings.LOAD_NO_CACHE);
        browser.setWebViewClient(new AppAssets());
        browser.setWebChromeClient(new Chrome());
        bridge = new ExportBridge(this);
        browser.addJavascriptInterface(bridge, "MiaoAndroid");
        browser.loadUrl("https://" + HOST + "/index.html");
    }

    private static boolean local(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getAuthority());
    }

    /** Serve only bundled data. The manifest also omits INTERNET permission. */
    private final class AppAssets extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !local(request.getUrl()) || !"/index.html".equals(request.getUrl().getPath());
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri url = req.getUrl();
            String path = url.getPath();
            if (local(url) && "GET".equals(req.getMethod()) && path != null && path.matches("/[a-zA-Z0-9_./@~-]*") &&
                    !path.contains("..") && !path.contains("//")) {
                if ("/".equals(path)) path = "/index.html";
                try {
                    InputStream data = getAssets().open("app" + path);
                    String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(path.substring(path.lastIndexOf('.') + 1));
                    if (path.endsWith(".js") || path.endsWith(".mjs")) mime = "application/javascript";
                    if (path.endsWith(".svg")) mime = "image/svg+xml";
                    if (path.endsWith(".webp")) mime = "image/webp";
                    if (path.endsWith(".wasm")) mime = "application/wasm";
                    if (path.endsWith(".webmanifest")) mime = "application/manifest+json";
                    if (path.endsWith(".gz") || mime == null) mime = "application/octet-stream";
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-store");
                    headers.put("X-Content-Type-Options", "nosniff");
                    if (path.endsWith(".html")) {
                        headers.put("Content-Security-Policy", "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; " +
                                "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; " +
                                "worker-src 'self' blob: data:; connect-src 'self' blob: data:; font-src 'self' data:; " +
                                "manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
                    }
                    String charset = mime.startsWith("text/") || mime.equals("application/javascript") ? "UTF-8" : null;
                    return new WebResourceResponse(mime, charset, 200, "OK", headers, data);
                } catch (IOException ignored) {}
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
        }
    }

    private boolean hasCameraPermission() {
        return checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
    }

    private final class Chrome extends WebChromeClient {
        @Override public void onPermissionRequest(PermissionRequest request) {
            boolean video = false;
            for (String r : request.getResources()) if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) video = true;
            if (!local(request.getOrigin()) || !video || pending != null) { request.deny(); return; }
            if (hasCameraPermission()) request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            else {
                pending = request;
                requestPermissions(new String[]{Manifest.permission.CAMERA}, WEB_CAMERA);
            }
        }

        @Override public void onPermissionRequestCanceled(PermissionRequest request) {
            if (pending == request) pending = null;
        }

        @Override public boolean onShowFileChooser(WebView web, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (picker != null) completePick(null);
            picker = callback;
            if (params.isCaptureEnabled()) {
                if (hasCameraPermission()) launchCamera();
                else requestPermissions(new String[]{Manifest.permission.CAMERA}, SYSTEM_CAMERA);
            } else {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(intent, PICK_IMAGES); }
                catch (RuntimeException e) {
                    completePick(null);
                    notifyUser("未能打开图片选择器");
                }
            }
            return true;
        }
    }

    private void launchCamera() {
        capture = CaptureProvider.newPhoto(this);
        Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, capture).addFlags(GRANTS);
        intent.setClipData(ClipData.newRawUri("喵扫", capture));
        try { startActivityForResult(intent, TAKE_PHOTO); }
        catch (RuntimeException e) {
            capture = null;
            completePick(null);
            notifyUser("未能启动系统相机，请使用相册导入");
        }
    }

    private void completePick(Uri[] uris) {
        ValueCallback<Uri[]> listener = picker;
        picker = null;
        if (listener != null) listener.onReceiveValue(uris);
    }

    @Override public void onRequestPermissionsResult(int request, String[] names, int[] results) {
        super.onRequestPermissionsResult(request, names, results);
        if (request == WEB_CAMERA && pending != null) {
            PermissionRequest p = pending;
            pending = null;
            if (hasCameraPermission()) p.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            else p.deny();
        } else if (request == SYSTEM_CAMERA && picker != null) {
            if (hasCameraPermission()) launchCamera();
            else {
                completePick(null);
                notifyUser("请在应用权限设置中允许使用相机");
            }
        }
    }

    private void choose(ArrayList<Uri> uris, Uri uri) {
        if (uri == null || !"content".equals(uri.getScheme()) || "app.miaosao.local.capture".equals(uri.getAuthority())) return;
        try {
            String type = getContentResolver().getType(uri);
            if (type != null && type.startsWith("image/")) uris.add(uri);
        } catch (RuntimeException ignored) {}
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK_IMAGES) {
            ArrayList<Uri> images = new ArrayList<>();
            if (result == RESULT_OK && data != null) {
                ClipData items = data.getClipData();
                if (items != null) for (int i=0; i<items.getItemCount(); i++) choose(images, items.getItemAt(i).getUri());
                else choose(images, data.getData());
                if (images.isEmpty()) notifyUser("无法读取该图片");
            }
            completePick(images.isEmpty() ? null : images.toArray(new Uri[0]));
        } else if (request == TAKE_PHOTO) {
            Uri target = capture;
            capture = null;
            if (target != null) revokeUriPermission(target, GRANTS);
            if (result == RESULT_OK && target != null && CaptureProvider.resolve(this, target).length() > 0) {
                completePick(new Uri[]{target});
            } else completePick(null);
        }
    }

    void notifyUser(String message) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this, message, Toast.LENGTH_SHORT).show());
    }

    @Override public void onBackPressed() {
        String handler = "(function(){var ds=document.querySelectorAll('dialog[open]'),d=ds[ds.length-1];" +
            "if(d){if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();return true;}" +
            "return !window.dispatchEvent(new Event('miaoback',{cancelable:true}));})()";
        browser.evaluateJavascript(handler, result -> {
            if ("true".equals(result) || isDestroyed()) return;
            if (browser.canGoBack()) browser.goBack();
            else moveTaskToBack(true);
        });
    }

    @Override protected void onPause() { browser.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); browser.onResume(); }
    @Override protected void onDestroy() {
        completePick(null);
        if (pending != null) pending.deny();
        bridge.abort();
        browser.removeJavascriptInterface("MiaoAndroid");
        browser.destroy();
        CaptureProvider.clear(this);
        super.onDestroy();
    }
}
