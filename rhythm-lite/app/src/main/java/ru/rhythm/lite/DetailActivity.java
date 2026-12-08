package ru.rhythm.lite;

import android.app.*;
import android.content.Intent;
import android.os.Bundle;
import android.widget.*;

public class DetailActivity extends Activity {
    private TaskStore store;
    private TaskStore.Task task;
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.detail);
        store = new TaskStore(this);
        findViewById(R.id.toggle).setOnClickListener(v -> { store.toggle(task); showTask(); });
        findViewById(R.id.edit).setOnClickListener(v ->
            startActivity(new Intent(this, EditorActivity.class).putExtra("id", task.id)));
        findViewById(R.id.delete).setOnClickListener(v -> new AlertDialog.Builder(this)
            .setMessage("Удалить дело «" + task.title + "»?")
            .setNegativeButton("Отмена", null)
            .setPositiveButton("Удалить", (dialog, which) -> { store.delete(task.id); finish(); }).show());
    }
    @Override protected void onResume() { super.onResume(); showTask(); }
    @Override protected void onDestroy() { store.close(); super.onDestroy(); }
    private void showTask() {
        task = store.get(getIntent().getLongExtra("id", -1));
        if (task == null) { finish(); return; }
        ((TextView)findViewById(R.id.title)).setText(task.title);
        ((TextView)findViewById(R.id.note)).setText(task.note);
        ((TextView)findViewById(R.id.status)).setText(task.done ? "Готово" : "В плане");
        ((Button)findViewById(R.id.toggle)).setText(task.done ? "Вернуть в план" : "Отметить готовым");
    }
}
