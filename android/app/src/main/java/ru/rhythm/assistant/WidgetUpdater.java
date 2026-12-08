package ru.rhythm.assistant;
import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import org.json.*;
import java.time.*;
import java.time.format.*;
import java.util.*;

public final class WidgetUpdater {
    static void style(Context context, RemoteViews views) {
        boolean dark = "dark".equals(context.getSharedPreferences("appearance",0).getString("theme","dark"));
        views.setInt(R.id.widget_root,"setBackgroundResource",dark ? R.drawable.widget_dark : R.drawable.widget_light);
        views.setTextColor(R.id.widget_title,dark ? 0xffa6c0ff : 0xff315fc9);
        views.setTextColor(R.id.widget_body,dark ? 0xffeef4ff : 0xff192c47);
        views.setTextColor(R.id.widget_hint,dark ? 0xffb1c0d6 : 0xff526583);
    }
    static RemoteViews stepNumber(Context c) {
        RemoteViews views = new RemoteViews(c.getPackageName(), R.layout.widget_step_count);
        boolean dark = "dark".equals(c.getSharedPreferences("appearance",0).getString("theme","dark"));
        String count = String.valueOf(StepStore.todayCount(c));
        views.setTextViewText(R.id.step_count, count);
        views.setContentDescription(R.id.step_count, "Шагов сегодня: " + count);
        views.setTextColor(R.id.step_count, dark ? 0xffeef4ff : 0xff192c47);
        views.setInt(R.id.step_count,"setBackgroundResource",dark ? R.drawable.widget_dark : R.drawable.widget_light);
        Intent open = new Intent(c,MainActivity.class).putExtra("route","steps");
        views.setOnClickPendingIntent(R.id.step_count,PendingIntent.getActivity(c,42,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
        return views;
    }
    public static void updateAll(Context c){update(c,false);update(c,true);FocusWidget.refresh(c);}
    public static void update(Context c,boolean steps){
        AppWidgetManager manager=AppWidgetManager.getInstance(c);int[] ids=manager.getAppWidgetIds(new ComponentName(c,steps?StepsWidget.class:TodayWidget.class));if(ids.length==0)return;
        if(steps){manager.updateAppWidget(ids,stepNumber(c));return;}
        RemoteViews views=new RemoteViews(c.getPackageName(),R.layout.widget_card);
        style(c,views);
        String date=LocalDate.now().format(DateTimeFormatter.ofPattern("d MMMM",new Locale("ru")));
        views.setTextViewText(R.id.widget_title,"Сегодня · "+date);
        String body="Пока нет записей";
        try{
            {
                String raw=c.getSharedPreferences("dashboard",0).getString("state",c.getSharedPreferences("sync",0).getString("snapshot",""));
                if(!raw.isEmpty()){JSONObject state=new JSONObject(raw);List<String> lines=new ArrayList<>();String today=StepStore.today(),group=state.getJSONObject("settings").optString("group").replaceAll("[^А-Яа-яA-Za-z0-9]","");
                    for(String key:new String[]{"lessons","tasks","shifts"}){JSONArray items=state.optJSONArray(key);if(items==null)continue;for(int i=0;i<items.length();i++){JSONObject item=items.getJSONObject(i);if(!today.equals(item.optString("date"))||item.optBoolean("done")||"cancelled".equals(item.optString("status")))continue;if(key.equals("lessons")&&!item.optString("group",state.getJSONObject("settings").optString("group")).replaceAll("[^А-Яа-яA-Za-z0-9]","").equalsIgnoreCase(group))continue;lines.add(item.optString("time","—")+"  "+item.optString("title"));}}
                    Collections.sort(lines);if(!lines.isEmpty())body=String.join("\n",lines.subList(0,Math.min(5,lines.size())));
                }
            }
        }catch(Exception ignored){}
        views.setTextViewText(R.id.widget_body,body);views.setTextViewText(R.id.widget_hint,"Ритм  ·  открыть");
        PendingIntent open=PendingIntent.getActivity(c,41,new Intent(c,MainActivity.class).putExtra("route","today"),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);views.setOnClickPendingIntent(R.id.widget_root,open);
        for(int id:ids)manager.updateAppWidget(id,views);
    }
}
