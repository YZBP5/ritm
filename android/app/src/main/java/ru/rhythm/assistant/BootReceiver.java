package ru.rhythm.assistant;
import android.content.*;
public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c,Intent i){
        String action=i.getAction();
        if(Intent.ACTION_BOOT_COMPLETED.equals(action)||Intent.ACTION_TIME_CHANGED.equals(action)||Intent.ACTION_TIMEZONE_CHANGED.equals(action)){ReminderScheduler.reschedule(c);AlarmScheduler.restore(c);WidgetUpdater.updateAll(c);SyncJobService.schedule(c);}
        if((Intent.ACTION_BOOT_COMPLETED.equals(action)||Intent.ACTION_MY_PACKAGE_REPLACED.equals(action))&&c.getSharedPreferences("steps",0).getBoolean("enabled",false))try{c.startForegroundService(new Intent(c,StepCounterService.class));}catch(Exception e){StepRecoveryReceiver.schedule(c);}
    }
}
