package ru.rhythm.assistant;
import android.app.NotificationManager;
import android.content.*;
public class DepartureReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c,Intent i){
        String date=i.getStringExtra("date"),status=i.getStringExtra("status");
        if(date==null||status==null)return;
        SyncTransport.markDeparture(c,date,status);
        c.getSystemService(NotificationManager.class).cancel(i.getIntExtra("notificationId",1));
        SyncJobService.requestSoon(c);
    }
}
