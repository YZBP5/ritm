package ru.rhythm.assistant;
import android.content.*;
import org.json.*;
public class AlarmReceiver extends BroadcastReceiver {
    public static void dismiss(Context c,boolean snooze){
        String raw=c.getSharedPreferences("wake",0).getString("active","");
        if(snooze&&!raw.isEmpty())try{JSONObject a=new JSONObject(raw);a.put("id",a.optString("id").replace("-snooze","")+"-snooze");a.put("time",System.currentTimeMillis()+600000);a.put("snoozed",true);a.put("daily",false);AlarmScheduler.scheduleOne(c,a);}catch(Exception ignored){}
        c.stopService(new Intent(c,AlarmRingingService.class));c.sendBroadcast(new Intent("ru.rhythm.ALARM_DISMISSED").setPackage(c.getPackageName()));
    }
    @Override public void onReceive(Context c,Intent i){
        if("ru.rhythm.ALARM_STOP".equals(i.getAction())){dismiss(c,false);return;}
        if("ru.rhythm.ALARM_SNOOZE".equals(i.getAction())){dismiss(c,true);return;}
        try{String raw=i.getStringExtra("alarm");JSONObject a=new JSONObject(raw);if(a.optBoolean("daily")){JSONObject next=new JSONObject(raw);java.util.Calendar calendar=java.util.Calendar.getInstance();calendar.setTimeInMillis(a.getLong("time"));calendar.add(java.util.Calendar.DAY_OF_YEAR,1);next.put("time",calendar.getTimeInMillis());AlarmScheduler.scheduleOne(c,next);}c.startForegroundService(new Intent(c,AlarmRingingService.class).putExtra("alarm",raw));}catch(Exception ignored){}
    }
}
