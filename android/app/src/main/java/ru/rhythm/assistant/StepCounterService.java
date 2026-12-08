package ru.rhythm.assistant;
import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.hardware.*;
import android.os.*;

public class StepCounterService extends Service implements SensorEventListener {
    private SensorManager manager;private Sensor sensor;private long refreshed;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private boolean refreshQueued;
    private final Runnable refreshCount=()->{
        refreshQueued=false;
        getSystemService(NotificationManager.class).notify(4401,stepNotification());
        WidgetUpdater.update(this,true);
    };
    private final BroadcastReceiver dateChange=new BroadcastReceiver(){
        @Override public void onReceive(Context c,Intent intent){refreshCount.run();}
    };
    private Notification stepNotification(){
        PendingIntent open=PendingIntent.getActivity(this,44,new Intent(this,MainActivity.class).putExtra("route","steps"),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this,"rhythm_steps").setSmallIcon(R.drawable.ic_notification)
            .setContentTitle("Шаги сегодня: "+StepStore.todayCount(this)).setContentIntent(open)
            .setOnlyAlertOnce(true).setOngoing(true).setShowWhen(false).build();
    }
    @Override public void onCreate(){super.onCreate();registerReceiver(dateChange,new IntentFilter(Intent.ACTION_DATE_CHANGED));manager=getSystemService(SensorManager.class);sensor=manager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);if(sensor==null)sensor=manager.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);}
    @Override public int onStartCommand(Intent intent,int flags,int id){
        NotificationManager nm=getSystemService(NotificationManager.class);nm.createNotificationChannel(new NotificationChannel("rhythm_steps","Шагомер",NotificationManager.IMPORTANCE_LOW));
        Notification n=stepNotification();
        try{
            if(Build.VERSION.SDK_INT>=34)startForeground(4401,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH);else startForeground(4401,n);
            if(sensor==null){getSharedPreferences("steps",0).edit().putBoolean("enabled",false).apply();stopSelf();return START_NOT_STICKY;}
            // First callback after restarting establishes a fresh baseline.
            if(!getSharedPreferences("steps",0).getBoolean("enabled",false))getSharedPreferences("steps",0).edit().putFloat("counter",-1).apply();
            getSharedPreferences("steps",0).edit().putBoolean("enabled",true).putBoolean("running",true).remove("lastError").apply();
            manager.registerListener(this,sensor,SensorManager.SENSOR_DELAY_NORMAL);
        }catch(SecurityException e){getSharedPreferences("steps",0).edit().putBoolean("enabled",false).apply();stopSelf();return START_NOT_STICKY;}
        return START_STICKY;
    }
    @Override public void onSensorChanged(SensorEvent event){StepStore.record(this,event.values[0],event.sensor.getType()==Sensor.TYPE_STEP_DETECTOR);if(!refreshQueued){refreshQueued=true;handler.postDelayed(refreshCount,2000);}if(System.currentTimeMillis()-refreshed>10000){refreshed=System.currentTimeMillis();StepStore.updateSnapshot(this);WidgetUpdater.updateAll(this);}}
    @Override public void onAccuracyChanged(Sensor sensor,int accuracy){}
    @Override public void onTaskRemoved(Intent rootIntent){StepRecoveryReceiver.schedule(this);super.onTaskRemoved(rootIntent);}
    @Override public void onDestroy(){handler.removeCallbacks(refreshCount);unregisterReceiver(dateChange);stopForeground(STOP_FOREGROUND_REMOVE);if(manager!=null)manager.unregisterListener(this);getSharedPreferences("steps",0).edit().putBoolean("running",false).apply();StepRecoveryReceiver.schedule(this);super.onDestroy();}
    @Override public IBinder onBind(Intent i){return null;}
}
