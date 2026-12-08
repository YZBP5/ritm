package ru.rhythm.assistant;
import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import org.json.*;
import java.time.*;
public class FocusWidget extends AppWidgetProvider {
 public void onUpdate(Context c,AppWidgetManager m,int[] ids){refresh(c);}
 public static void refresh(Context c){
  AppWidgetManager m=AppWidgetManager.getInstance(c);int[] ids=m.getAppWidgetIds(new ComponentName(c,FocusWidget.class));
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.widget_card);WidgetUpdater.style(c,v);long seconds=0;String today=LocalDate.now().toString();
  try{JSONObject s=new JSONObject(c.getSharedPreferences("dashboard",0).getString("state","{}"));JSONArray sessions=s.optJSONArray("focusSessions");if(sessions!=null)for(int i=0;i<sessions.length();i++){JSONObject x=sessions.getJSONObject(i);if(today.equals(x.optString("date")))seconds+=x.optLong("seconds");}
   JSONObject f=s.optJSONObject("focus");if(f!=null&&f.optBoolean("programming")&&f.optLong("start")>0){long midnight=LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli();seconds+=Math.max(0,(Math.min(System.currentTimeMillis(),f.optLong("end"))-Math.max(midnight,f.optLong("start")))/1000);}
  }catch(Exception ignored){}
  v.setTextViewText(R.id.widget_title,"Программирование сегодня");v.setTextViewText(R.id.widget_body,(seconds/60)+" из 60 минут");v.setTextViewText(R.id.widget_hint,"Открыть таймер");
  v.setOnClickPendingIntent(R.id.widget_root,PendingIntent.getActivity(c,47,new Intent(c,MainActivity.class).putExtra("route","focus"),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
  for(int id:ids)m.updateAppWidget(id,v);
 }
}
