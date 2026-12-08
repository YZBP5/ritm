package ru.rhythm.lite;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import java.util.ArrayList;

class TaskStore extends SQLiteOpenHelper {
    static class Task {
        long id;
        String title;
        String note;
        boolean done;

        @Override public String toString() {
            return (done ? "✓  " : "○  ") + title;
        }
    }

    TaskStore(Context context) { super(context, "planner.db", null, 1); }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT NOT NULL, note TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0)");
    }

    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {}

    private Task read(Cursor row) {
        Task t = new Task();
        t.id = row.getLong(0);
        t.title = row.getString(1);
        t.note = row.getString(2);
        t.done = row.getInt(3) != 0;
        return t;
    }

    ArrayList<Task> list() {
        ArrayList<Task> result = new ArrayList<>();
        try (Cursor rows = getReadableDatabase().rawQuery("SELECT id,title,note,done FROM tasks ORDER BY done, id DESC", null)) {
            while (rows.moveToNext()) result.add(read(rows));
        }
        return result;
    }

    Task get(long id) {
        try (Cursor rows = getReadableDatabase().rawQuery("SELECT id,title,note,done FROM tasks WHERE id=?", args(id))) {
            return rows.moveToFirst() ? read(rows) : null;
        }
    }

    void save(long id, String title, String note) {
        ContentValues values = new ContentValues();
        values.put("title", title);
        values.put("note", note);
        if (id == -1) getWritableDatabase().insertOrThrow("tasks", null, values);
        else getWritableDatabase().update("tasks", values, "id=?", args(id));
    }

    void toggle(Task t) {
        ContentValues values = new ContentValues();
        values.put("done", t.done ? 0 : 1);
        getWritableDatabase().update("tasks", values, "id=?", args(t.id));
    }

    void delete(long id) { getWritableDatabase().delete("tasks", "id=?", args(id)); }
    private String[] args(long id) { return new String[]{Long.toString(id)}; }
}
