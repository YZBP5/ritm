package ru.rhythm.assistant;
import android.app.*;
import android.content.*;
import android.os.Build;
import org.json.*;
public final class AlarmScheduler {
    public static synchronized void replace(Context c,String raw){
        if(raw==null||raw.length()>500000)return;
        try{
            JSONArray next=new JSONArray(raw),old=new JSONArray(c.getSharedPreferences("wake",0).getString("items","[]"));if(next.length()>200)return;
            AlarmManager manager=c.getSystemService(AlarmManager.class);
            java.util.Set<String> ids=new java.util.HashSet<>();for(int i=0;i<next.length();i++)ids.add(next.getJSONObject(i).optString("id"));
            for(int i=0;i<old.length();i++){JSONObject a=old.getJSONObject(i);manager.cancel(pending(c,a));if(a.optBoolean("snoozed")&&a.optLong("time")>System.currentTimeMillis()&&ids.add(a.optString("id")))next.put(a);}
            c.getSharedPreferences("wake",0).edit().putString("items",next.toString()).apply();
            for(int i=0;i<next.length();i++)set(c,next.getJSONObject(i));
        }catch(Exception ignored){}
    }
    private static PendingIntent pending(Context c,JSONObject a){String id=a.optString("id");return PendingIntent.getBroadcast(c,id.hashCode(),new Intent(c,AlarmReceiver.class).setAction("ru.rhythm.WAKE."+id).putExtra("alarm",a.toString()),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
    private static void set(Context c,JSONObject a)throws Exception{
        long time=a.getLong("time");if(time<=System.currentTimeMillis())return;
        AlarmManager m=c.getSystemService(AlarmManager.class);PendingIntent open=PendingIntent.getActivity(c,73,new Intent(c,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        try{if(Build.VERSION.SDK_INT<31||m.canScheduleExactAlarms())m.setAlarmClock(new AlarmManager.AlarmClockInfo(time,open),pending(c,a));else m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,time,pending(c,a));}catch(SecurityException e){m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,time,pending(c,a));}
    }
    public static synchronized void scheduleOne(Context c,JSONObject a){try{JSONArray old=new JSONArray(c.getSharedPreferences("wake",0).getString("items","[]")),items=new JSONArray();for(int i=0;i<old.length();i++)if(!old.getJSONObject(i).optString("id").equals(a.optString("id")))items.put(old.getJSONObject(i));items.put(a);c.getSharedPreferences("wake",0).edit().putString("items",items.toString()).apply();set(c,a);}catch(Exception ignored){}}
    public static void restore(Context c){replace(c,c.getSharedPreferences("wake",0).getString("items","[]"));}
}
