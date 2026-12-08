package ru.rhythm.assistant;

import android.app.*;
import android.content.*;
import org.json.*;

/** Inexact local alarms; no server, network, or exact-alarm permission required. */
public final class ReminderScheduler {
    public static final String CHANNEL="rhythm_priority_v3";
    private static final String PREFS="reminders";
    public static void createChannel(Context c){
        NotificationChannel channel=new NotificationChannel(CHANNEL,"Важные напоминания",NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("Выход на учёбу, пары, дела и смены");channel.enableVibration(true);channel.setShowBadge(true);
        c.getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }
    public static synchronized void replace(Context c,String json){
        if(json==null||json.length()>500000)return;
        try{
            JSONArray next=new JSONArray(json);if(next.length()>200)return;
            JSONArray old=new JSONArray(c.getSharedPreferences(PREFS,0).getString("items","[]"));
            AlarmManager alarms=c.getSystemService(AlarmManager.class);
            for(int i=0;i<old.length();i++){
                alarms.cancel(pending(c,old.getJSONObject(i),i));
                // Cancel alarms scheduled by v0.2's index-based format as well.
                Intent legacy=new Intent(c,ReminderReceiver.class).setAction("ru.rhythm.REMINDER."+i);
                alarms.cancel(PendingIntent.getBroadcast(c,i,legacy,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
            }
            c.getSharedPreferences(PREFS,0).edit().putString("items",json).apply();
            for(int i=0;i<next.length();i++){
                JSONObject item=next.getJSONObject(i);long time=item.optLong("time",0);
                if(time>System.currentTimeMillis()){
                    PendingIntent pi=pending(c,item,i);
                    try{if(android.os.Build.VERSION.SDK_INT<31||alarms.canScheduleExactAlarms())alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,time,pi);else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,time,pi);}catch(SecurityException ex){alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,time,pi);}
                }
            }
        }catch(Exception ignored){}
    }
    private static PendingIntent pending(Context c,JSONObject item,int i){
        int id=item.optString("id",String.valueOf(i)).hashCode()&0x7fffffff;
        Intent intent=new Intent(c,ReminderReceiver.class).setAction("ru.rhythm.ITEM."+id).putExtra("notificationId",id).putExtra("title",item.optString("title","Ритм")).putExtra("body",item.optString("body","")).putExtra("departureDate",item.optString("departureDate","")).putExtra("kind",item.optString("kind",""));
        return PendingIntent.getBroadcast(c,id,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    public static void reschedule(Context c){replace(c,c.getSharedPreferences(PREFS,0).getString("items","[]"));}
}
