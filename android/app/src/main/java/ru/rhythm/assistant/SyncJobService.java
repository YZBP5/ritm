package ru.rhythm.assistant;
import android.app.job.*;
import android.content.*;
public class SyncJobService extends JobService {
    private static final int PERIODIC=3901,SOON=3902;
    public static void schedule(Context c){
        JobScheduler scheduler=c.getSystemService(JobScheduler.class);
        String url=c.getSharedPreferences("sync",0).getString("url","");
        if(url.isEmpty()){scheduler.cancel(PERIODIC);scheduler.cancel(SOON);return;}
        scheduler.schedule(new JobInfo.Builder(PERIODIC,new ComponentName(c,SyncJobService.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(15*60*1000).setPersisted(true).build());
    }
    public static void requestSoon(Context c){if(c.getSharedPreferences("sync",0).getString("url","").isEmpty())return;c.getSystemService(JobScheduler.class).schedule(new JobInfo.Builder(SOON,new ComponentName(c,SyncJobService.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setMinimumLatency(1000).build());}
    @Override public boolean onStartJob(JobParameters params){new Thread(()->{try{SyncTransport.synchronize(this);}catch(Exception ignored){}jobFinished(params,false);},"rhythm-sync").start();return true;}
    @Override public boolean onStopJob(JobParameters params){return true;}
}
