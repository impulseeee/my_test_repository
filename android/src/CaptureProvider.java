package app.miaosao.local;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.util.UUID;

/** Narrow read/write grants for explicit system-camera fallback only. */
public final class CaptureProvider extends ContentProvider {
    private static final String AUTHORITY = "app.miaosao.local.capture";

    private static File dir(Context context) {
        File folder = new File(context.getCacheDir(), "photos");
        folder.mkdirs();
        return folder;
    }

    static Uri newPhoto(Context context) {
        return new Uri.Builder().scheme("content").authority(AUTHORITY)
                .appendPath(UUID.randomUUID() + ".jpg").build();
    }

    static void clear(Context context) {
        File[] files = dir(context).listFiles();
        if (files != null) for (File f : files) f.delete();
    }

    static File resolve(Context context, Uri uri) {
        String name = uri.getLastPathSegment();
        if (!AUTHORITY.equals(uri.getAuthority()) || uri.getPathSegments().size() != 1 ||
                name == null || !name.matches("[a-f0-9-]{36}\\.jpg")) {
            throw new SecurityException("Invalid capture");
        }
        return new File(dir(context), name);
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { return "image/jpeg"; }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(resolve(getContext(), uri), ParcelFileDescriptor.parseMode(mode));
    }

    @Override public Cursor query(Uri uri, String[] projection, String filter, String[] args, String sort) {
        File file = resolve(getContext(), uri);
        if (projection == null) projection = new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor cursor = new MatrixCursor(projection);
        MatrixCursor.RowBuilder row = cursor.newRow();
        for (String column : projection) {
            if (OpenableColumns.DISPLAY_NAME.equals(column)) row.add(file.getName());
            else if (OpenableColumns.SIZE.equals(column)) row.add(file.length());
            else row.add(null);
        }
        return cursor;
    }

    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String where, String[] args) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues values, String where, String[] args) { throw new UnsupportedOperationException(); }
}
