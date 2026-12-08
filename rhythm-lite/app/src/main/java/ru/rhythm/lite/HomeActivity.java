package ru.rhythm.lite;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.widget.TextView;

public class HomeActivity extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.home);
        findViewById(R.id.tasks).setOnClickListener(v -> startActivity(new Intent(this, TasksActivity.class)));
        findViewById(R.id.add).setOnClickListener(v -> startActivity(new Intent(this, EditorActivity.class)));
    }

    @Override protected void onResume() {
        super.onResume();
        int open = 0, done = 0;
        try (TaskStore store = new TaskStore(this)) {
            for (TaskStore.Task task : store.list()) {
                if (task.done) done++; else open++;
            }
        }
        TextView summary = findViewById(R.id.summary);
        summary.setText("В плане: " + open + "     Готово: " + done);
    }
}
