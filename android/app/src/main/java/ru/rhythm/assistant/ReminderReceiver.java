package ru.rhythm.assistant;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
public class ReminderReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent){
        if(Build.VERSION.SDK_INT>=33&&context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
        String date=intent.getStringExtra("departureDate");
        if(date!=null&&!date.isEmpty()){
            String mark=context.getSharedPreferences("departure",0).getString(date,"");
            if(mark.equals("left")||mark.equals("arrived"))return;
        }
        ReminderScheduler.createChannel(context);
        PendingIntent open=PendingIntent.getActivity(context,0,new Intent(context,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder=new Notification.Builder(context,ReminderScheduler.CHANNEL).setSmallIcon(ru.rhythm.assistant.R.drawable.ic_notification).setContentTitle(intent.getStringExtra("title")).setContentText(intent.getStringExtra("body")).setStyle(new Notification.BigTextStyle().bigText(intent.getStringExtra("body"))).setContentIntent(open).setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true);
        if(date!=null&&!date.isEmpty()){
            for(String status:new String[]{"left","arrived"}){
                Intent action=new Intent(context,DepartureReceiver.class).setAction("ru.rhythm."+date+status).putExtra("date",date).putExtra("status",status).putExtra("notificationId",intent.getIntExtra("notificationId",1));
                PendingIntent pi=PendingIntent.getBroadcast(context,(date+status).hashCode(),action,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                builder.addAction(new Notification.Action.Builder(null,status.equals("left")?"Я вышел":"Я на месте",pi).build());
            }
        }
        try{context.getSystemService(NotificationManager.class).notify(intent.getIntExtra("notificationId",1),builder.build());}catch(SecurityException ignored){}
    }
}
