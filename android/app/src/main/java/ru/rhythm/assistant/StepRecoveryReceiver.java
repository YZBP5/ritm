package ru.rhythm.assistant;
import android.app.*;
import android.content.*;
import android.os.Build;
public class StepRecoveryReceiver extends android.content.BroadcastReceiver {
    public static void schedule(Context c){
        if(!c.getSharedPreferences("steps",0).getBoolean("enabled",false))return;
        AlarmManager m=c.getSystemService(AlarmManager.class);PendingIntent p=PendingIntent.getBroadcast(c,4490,new Intent(c,StepRecoveryReceiver.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        long when=System.currentTimeMillis()+10000;
        try{if(Build.VERSION.SDK_INT<31||m.canScheduleExactAlarms())m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,when,p);else m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,when,p);}catch(Exception ignored){}
    }
    @Override public void onReceive(Context c,Intent i){
        if(!c.getSharedPreferences("steps",0).getBoolean("enabled",false))return;
        try{c.startForegroundService(new Intent(c,StepCounterService.class));}catch(Exception e){c.getSharedPreferences("steps",0).edit().putString("lastError","Android ограничил фоновый запуск. Открой приложение и разреши работу без ограничений.").apply();}
    }
}
