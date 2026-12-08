package ru.rhythm.assistant;
import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.media.*;
import android.net.Uri;
import android.os.*;
import org.json.*;
public class AlarmRingingService extends Service {
    private MediaPlayer player;private Vibrator vibrator;private PowerManager.WakeLock lock;private AudioFocusRequest focus;private final Handler handler=new Handler(Looper.getMainLooper());
    @Override public int onStartCommand(Intent i,int flags,int startId){
        String raw=i==null?null:i.getStringExtra("alarm");if(raw==null){stopSelf();return START_NOT_STICKY;}
        try{
            JSONObject a=new JSONObject(raw);getSharedPreferences("wake",0).edit().putString("active",raw).apply();
            NotificationManager nm=getSystemService(NotificationManager.class);NotificationChannel channel=new NotificationChannel("rhythm_alarm_v1","Будильник пробуждения",NotificationManager.IMPORTANCE_HIGH);channel.setSound(null,null);channel.enableVibration(false);nm.createNotificationChannel(channel);
            PendingIntent screen=PendingIntent.getActivity(this,74,new Intent(this,AlarmActivity.class).putExtra("title",a.optString("title","Пора вставать")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
            Notification.Builder notification=new Notification.Builder(this,"rhythm_alarm_v1").setSmallIcon(R.drawable.ic_notification).setContentTitle("Пора вставать").setContentText(a.optString("title","Будильник Ритм")).setContentIntent(screen).setFullScreenIntent(screen,true).setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(true);
            for(String action:new String[]{"ru.rhythm.ALARM_SNOOZE","ru.rhythm.ALARM_STOP"})notification.addAction(new Notification.Action.Builder(null,action.endsWith("STOP")?"Выключить":"Ещё 10 минут",PendingIntent.getBroadcast(this,action.hashCode(),new Intent(this,AlarmReceiver.class).setAction(action),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE)).build());
            if(Build.VERSION.SDK_INT>=29)startForeground(7401,notification.build(),ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);else startForeground(7401,notification.build());
            if(player!=null){player.stop();player.release();}
            AudioAttributes audio=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            focus=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(audio).build();getSystemService(AudioManager.class).requestAudioFocus(focus);
            Uri sound=RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);if(sound==null)sound=RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            player=new MediaPlayer();player.setAudioAttributes(audio);player.setDataSource(this,sound);player.setLooping(true);player.prepare();player.start();
            vibrator=(Vibrator)getSystemService(VIBRATOR_SERVICE);if(vibrator!=null)vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0,600,600},0));
            if(lock==null){lock=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"rhythm:wake-alarm");lock.acquire(30*60*1000L);}
            handler.removeCallbacksAndMessages(null);handler.postDelayed(()->AlarmReceiver.dismiss(this,false),30*60*1000L);
        }catch(Exception e){stopSelf();}
        return START_NOT_STICKY;
    }
    @Override public void onDestroy(){handler.removeCallbacksAndMessages(null);if(player!=null){try{player.stop();}catch(Exception ignored){}player.release();}if(vibrator!=null)vibrator.cancel();if(lock!=null&&lock.isHeld())lock.release();if(focus!=null)getSystemService(AudioManager.class).abandonAudioFocusRequest(focus);getSharedPreferences("wake",0).edit().remove("active").apply();stopForeground(true);super.onDestroy();}
    @Override public IBinder onBind(Intent i){return null;}
}
