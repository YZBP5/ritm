package ru.rhythm.assistant;
import android.content.*;
import android.hardware.*;
import android.os.Build;
import android.Manifest;
import android.content.pm.PackageManager;
import org.json.*;
import java.time.LocalDate;

/** The sensor's lifetime counter is converted to counts recorded by Rhythm per day. */
public final class StepStore {
    public static String today(){return LocalDate.now().toString();}
    static int todayCount(Context c){return c.getSharedPreferences("steps",0).getInt("day."+today(),0);}
    public static boolean supported(Context c){SensorManager m=c.getSystemService(SensorManager.class);return m.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)!=null||m.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR)!=null;}
    public static synchronized int record(Context c,float counter,boolean detector){
        SharedPreferences p=c.getSharedPreferences("steps",0);String date=today(),previous=p.getString("day","");
        int count=p.getInt("day."+date,0);float last=p.getFloat("counter",-1);
        // Starting after a pause or crossing midnight cannot attribute old counter
        // increments to today; establish a new baseline instead of inventing steps.
        int delta=detector?1:date.equals(previous)&&last>=0&&counter>=last?Math.round(counter-last):0;
        if(delta>=0&&delta<100000)count+=delta;
        p.edit().putString("day",date).putFloat("counter",counter).putInt("day."+date,count).putLong("updatedAt",System.currentTimeMillis()).apply();
        return count;
    }
    public static JSONObject status(Context c){
        JSONObject out=new JSONObject();SharedPreferences p=c.getSharedPreferences("steps",0);
        try{out.put("supported",supported(c));out.put("enabled",p.getBoolean("enabled",false));out.put("permission",Build.VERSION.SDK_INT<29||c.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION)==PackageManager.PERMISSION_GRANTED);out.put("date",today());out.put("steps",p.getInt("day."+today(),0));out.put("updatedAt",p.getLong("updatedAt",0));
            out.put("batteryRestricted",!c.getSystemService(android.os.PowerManager.class).isIgnoringBatteryOptimizations(c.getPackageName()));out.put("lastError",p.getString("lastError",""));
            JSONArray days=new JSONArray();for(int i=6;i>=0;i--){String date=LocalDate.now().minusDays(i).toString();if(p.contains("day."+date))days.put(new JSONObject().put("date",date).put("steps",p.getInt("day."+date,0)));}out.put("history",days);
        }catch(JSONException ignored){}return out;
    }
    public static void updateSnapshot(Context c){
        SharedPreferences p=c.getSharedPreferences("sync",0);String raw=p.getString("snapshot","");if(raw.isEmpty())return;
        try{JSONObject state=new JSONObject(raw);JSONArray health=state.getJSONArray("health"),history=status(c).getJSONArray("history");boolean changed=false;
            for(int i=0;i<history.length();i++){JSONObject day=history.getJSONObject(i);String id="rhythm-steps-"+day.getString("date");JSONObject record=null;for(int j=0;j<health.length();j++)if(id.equals(health.getJSONObject(j).optString("id")))record=health.getJSONObject(j);
                if(record==null){record=new JSONObject().put("id",id).put("date",day.getString("date")).put("source","Ритм · датчик телефона");health.put(record);}
                if(record.optInt("steps",-1)!=day.getInt("steps")){record.put("steps",day.getInt("steps"));changed=true;}
            }
            if(changed){state.put("revision",state.optInt("revision")+1);p.edit().putString("snapshot",state.toString()).apply();}
        }catch(Exception ignored){}
    }
}
