package app.miaosao.local;

import android.content.ClipData;
import android.content.Intent;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import java.io.IOException;
import java.io.OutputStream;

/** Writes only newly created, pending MediaStore rows. No broad storage permission. */
public final class ExportBridge {
    private final MainActivity owner;
    private final ContentResolver db;
    private Uri target;
    private boolean savingPdf;
    private volatile Uri latestPdf;
    private OutputStream out;
    private long bytes;

    ExportBridge(MainActivity owner) {
        this.owner = owner;
        this.db = owner.getContentResolver();
    }

    @JavascriptInterface public synchronized boolean begin(String filename, String mime) {
        abort();
        try {
            if (filename == null || mime == null) return failed();
            mime = mime.split(";", 2)[0].trim().toLowerCase(java.util.Locale.ROOT);
            String extension;
            switch (mime) {
                case "application/pdf": extension = ".pdf"; break;
                case "image/jpeg": extension = ".jpg"; break;
                case "image/png": extension = ".png"; break;
                case "text/plain": extension = ".txt"; break;
                default: return failed();
            }
            filename = filename.replaceAll("(?i)\\.(pdf|jpg|jpeg|png|txt)$", "")
                    .replaceAll("[^\\p{L}\\p{N} _()（）-]", "_").trim();
            if (filename.length() > 64) filename = filename.substring(0, 64);
            if (filename.isEmpty()) filename = "喵扫";
            ContentValues row = new ContentValues();
            row.put(MediaStore.Downloads.DISPLAY_NAME, filename + extension);
            row.put(MediaStore.Downloads.MIME_TYPE, mime);
            row.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/喵扫");
            row.put(MediaStore.Downloads.IS_PENDING, 1);
            target = db.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, row);
            if (target == null) return failed();
            out = db.openOutputStream(target, "w");
            if (out == null) return failed();
            bytes = 0;
            savingPdf = "application/pdf".equals(mime);
            return true;
        } catch (Exception e) { return failed(); }
    }

    @JavascriptInterface public synchronized boolean append(String data) {
        try {
            if (out == null || data == null || data.length() > 524288) return failed();
            byte[] chunk = Base64.decode(data, Base64.DEFAULT);
            out.write(chunk);
            bytes += chunk.length;
            return true;
        } catch (Exception e) { return failed(); }
    }

    @JavascriptInterface public synchronized boolean finish() {
        try {
            if (out == null || bytes == 0) return failed();
            out.close();
            out = null;
            ContentValues row = new ContentValues();
            row.put(MediaStore.Downloads.IS_PENDING, 0);
            if (db.update(target, row, null, null) != 1) return failed();
            latestPdf = savingPdf ? target : null;
            savingPdf = false;
            target = null;
            owner.notifyUser("已保存至 Download/喵扫");
            return true;
        } catch (Exception e) { return failed(); }
    }

    // No caller-supplied path, URI or recipient. Only the current successful
    // PDF export may be shared, and the user chooses the recipient each time.
    @JavascriptInterface public synchronized boolean shareLast() {
        final Uri pdf = latestPdf;
        if (pdf == null || target != null) return false;
        try {
            if (!"application/pdf".equals(db.getType(pdf))) return false;
            owner.runOnUiThread(() -> {
                if (latestPdf != pdf || owner.isFinishing() || owner.isDestroyed()) return;
                try {
                    Intent send = new Intent(Intent.ACTION_SEND)
                        .setType("application/pdf")
                        .putExtra(Intent.EXTRA_STREAM, pdf)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    send.setClipData(ClipData.newRawUri("PDF", pdf));
                    owner.startActivity(Intent.createChooser(send, "分享 PDF"));
                } catch (RuntimeException unavailable) {
                    owner.notifyUser("无法打开分享面板，请从下载目录分享");
                }
            });
            return true;
        } catch (RuntimeException missing) { return false; }
    }

    private boolean failed() {
        abort();
        owner.notifyUser("保存失败，请检查可用空间后重试");
        return false;
    }

    @JavascriptInterface public synchronized void abort() {
        latestPdf = null;
        savingPdf = false;
        if (out != null) try { out.close(); } catch (IOException ignored) {}
        if (target != null) try { db.delete(target, null, null); } catch (RuntimeException ignored) {}
        target = null;
        out = null;
        bytes = 0;
    }
}
