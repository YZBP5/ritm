package ru.rhythm.lite;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.widget.*;
import java.util.ArrayList;

public class TasksActivity extends Activity {
    private ListView list;
    private ArrayAdapter<TaskStore.Task> adapter;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.tasks);
        list = findViewById(R.id.list);
        list.setEmptyView(findViewById(R.id.empty));
        list.setOnItemClickListener((parent, view, position, id) -> {
            TaskStore.Task task = adapter.getItem(position);
            startActivity(new Intent(this, DetailActivity.class).putExtra("id", task.id));
        });
        EditText search = findViewById(R.id.search);
        search.addTextChangedListener(new android.text.TextWatcher() {
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            public void onTextChanged(CharSequence s, int start, int before, int count) { refresh(); }
            public void afterTextChanged(android.text.Editable s) {}
        });
    }

    @Override protected void onResume() { super.onResume(); refresh(); }

    private void refresh() {
        String query = ((EditText)findViewById(R.id.search)).getText().toString().trim().toLowerCase(java.util.Locale.ROOT);
        try (TaskStore store = new TaskStore(this)) {
            ArrayList<TaskStore.Task> tasks = store.list();
            tasks.removeIf(t -> !t.title.toLowerCase(java.util.Locale.ROOT).contains(query));
            adapter = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1, tasks);
            list.setAdapter(adapter);
        }
        ((TextView)findViewById(R.id.empty)).setText(query.isEmpty() ? "Дел пока нет" : "Совпадений нет");
    }
}
