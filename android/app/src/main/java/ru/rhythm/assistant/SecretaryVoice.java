package ru.rhythm.assistant;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.MediaRecorder;
import android.media.MediaPlayer;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import java.io.File;
import java.nio.file.Files;
import java.util.function.Consumer;

/** Records AAC directly; recognition and speech synthesis are performed by Gemini. */
final class SecretaryVoice {
    static final int MICROPHONE=106;
    private final Activity activity;
    private final Consumer<String> error,audio;
    private final Consumer<Boolean> status;
    private final Handler timer=new Handler(Looper.getMainLooper());
    private MediaRecorder recorder;
    private MediaPlayer player;
    private File recording,playback;
    private final Runnable finish=()->finishRecording(true);
    SecretaryVoice(Activity activity,Consumer<String> error,Consumer<String> audio,Consumer<Boolean> status){this.activity=activity;this.error=error;this.audio=audio;this.status=status;}
    void listen(){
        if(recorder!=null){finishRecording(true);return;}
        if(activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
            if(activity.getPreferences(0).getBoolean("micAsked",false)&&!activity.shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO)){
                new android.app.AlertDialog.Builder(activity).setMessage("Разреши микрофон в настройках Ритма.").setPositiveButton("Настройки",(d,w)->activity.startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,android.net.Uri.parse("package:"+activity.getPackageName())))).setNegativeButton("Позже",null).show();return;
            }
            activity.getPreferences(0).edit().putBoolean("micAsked",true).apply();activity.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},MICROPHONE);return;
        }
        stop();
        try{
            recording=File.createTempFile("secretary-recording-",".m4a",activity.getCacheDir());
            recorder=new MediaRecorder();recorder.setAudioSource(MediaRecorder.AudioSource.MIC);recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);recorder.setAudioSamplingRate(16000);recorder.setAudioEncodingBitRate(48000);recorder.setOutputFile(recording.getAbsolutePath());recorder.prepare();recorder.start();status.accept(true);timer.postDelayed(finish,60000);
        }catch(Exception e){finishRecording(false);error.accept("Не удалось начать запись микрофона. Проверь разрешение и закрой другое приложение, использующее микрофон.");}
    }
    void permission(boolean granted){if(granted)listen();else error.accept("Микрофон не разрешён. Нажми «Говорить» ещё раз, чтобы настроить доступ.");}
    void finishRecording(boolean send){
        timer.removeCallbacks(finish);MediaRecorder current=recorder;recorder=null;if(current==null)return;
        boolean valid=true;try{current.stop();}catch(Exception e){valid=false;}finally{current.release();status.accept(false);}
        try{if(send&&valid&&recording!=null){byte[] bytes=Files.readAllBytes(recording.toPath());if(bytes.length>100)audio.accept(Base64.encodeToString(bytes,Base64.NO_WRAP));else error.accept("Запись слишком короткая. Нажми «Говорить», скажи сообщение и нажми ещё раз.");}else if(send)error.accept("Запись слишком короткая. Попробуй ещё раз.");}catch(Exception e){error.accept("Не удалось прочитать запись.");}finally{if(recording!=null)recording.delete();recording=null;}
    }
    void play(String data){
        stop();
        try{byte[] bytes=Base64.decode(data,Base64.DEFAULT);playback=File.createTempFile("secretary-reply-",".wav",activity.getCacheDir());Files.write(playback.toPath(),bytes);player=new MediaPlayer();player.setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SPEECH).build());player.setDataSource(playback.getAbsolutePath());player.setOnPreparedListener(p->p.start());player.setOnCompletionListener(p->stop());player.setOnErrorListener((p,w,e)->{stop();error.accept("Не удалось воспроизвести голос Gemini.");return true;});player.prepareAsync();}catch(Exception e){stop();error.accept("Не удалось воспроизвести голос Gemini.");}
    }
    void stop(){if(player!=null){player.release();player=null;}if(playback!=null){playback.delete();playback=null;}}
    void close(){finishRecording(false);stop();}
}
