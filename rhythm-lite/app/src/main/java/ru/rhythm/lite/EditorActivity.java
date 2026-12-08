package ru.rhythm.lite;

import android.app.Activity;
import android.os.Bundle;
import android.widget.*;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

public class EditorActivity extends Activity {
    private EditText title, note;
    private Button sample;
    private long id;
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.editor);
        title = findViewById(R.id.title);
        note = findViewById(R.id.note);
        sample = findViewById(R.id.sample);
        id = getIntent().getLongExtra("id", -1);
        if (id != -1) {
            sample.setVisibility(android.view.View.GONE);
            try (TaskStore store = new TaskStore(this)) {
                TaskStore.Task t = store.get(id);
                if (t == null) { finish(); return; }
                title.setText(t.title);
                note.setText(t.note);
            }
        }
        sample.setOnClickListener(v -> {
            if (title.length() + note.length() > 0) {
                Toast.makeText(this, "Пример можно загрузить в пустую карточку", Toast.LENGTH_SHORT).show();
                return;
            }
            sample.setEnabled(false);
            new Thread(this::loadExample).start();
        });
        findViewById(R.id.save).setOnClickListener(v -> {
            String name = title.getText().toString().trim();
            if (name.isEmpty()) { title.setError("Введите название"); return; }
            try (TaskStore store = new TaskStore(this)) {
                store.save(id, name, note.getText().toString().trim());
            }
            finish();
        });
    }

    private void loadExample() {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection)new URL("https://site.nurik24.online:9444/lite/example.json").openConnection();
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(5000);
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                StringBuilder body = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) body.append(line);
                JSONObject json = new JSONObject(body.toString());
                String name = json.getString("title"), text = json.getString("note");
                runOnUiThread(() -> {
                    if (!isFinishing() && !isDestroyed() && title.length() + note.length() == 0) {
                        title.setText(name);
                        note.setText(text);
                    }
                });
            }
        } catch (Exception e) {
            runOnUiThread(() -> { if (!isDestroyed() && !isFinishing()) Toast.makeText(this, "Сервер недоступен. Можно ввести дело вручную.", Toast.LENGTH_LONG).show(); });
        } finally {
            if (conn != null) conn.disconnect();
            runOnUiThread(() -> sample.setEnabled(true));
        }
    }
}
