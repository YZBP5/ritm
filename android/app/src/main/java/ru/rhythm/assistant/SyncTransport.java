package ru.rhythm.assistant;
import android.content.*;
import java.net.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

/** HTTPS-only, token-authenticated sync; never loads remote pages into the bridge-enabled WebView. */
public final class SyncTransport {
    public static boolean validOrigin(String value){
        try{URI u=new URI(value);return "https".equals(u.getScheme())&&u.getHost()!=null&&u.getUserInfo()==null&&(u.getPath()==null||u.getPath().isEmpty())&&u.getQuery()==null&&u.getFragment()==null;}catch(Exception e){return false;}
    }
    public static void markDeparture(Context c,String date,String status){
        if(!date.matches("\\d{4}-\\d{2}-\\d{2}")||!(status.equals("left")||status.equals("arrived")||status.equals("not-left")))return;
        c.getSharedPreferences("departure",0).edit().putString(date,status).apply();
        c.getSharedPreferences("departurePending",0).edit().putString(date,status).apply();
        try{
            SharedPreferences p=c.getSharedPreferences("sync",0);String raw=p.getString("snapshot","");
            if(!raw.isEmpty()){JSONObject state=new JSONObject(raw);JSONObject marks=state.optJSONObject("departures");if(marks==null){marks=new JSONObject();state.put("departures",marks);}marks.put(date,status);state.put("revision",state.optInt("revision")+1);p.edit().putString("snapshot",state.toString()).apply();}
        }catch(Exception ignored){}
    }
    private static JSONObject request(String origin,String token,String path,JSONObject body)throws Exception{
        if(!validOrigin(origin))throw new IOException("HTTPS required");
        HttpURLConnection conn=(HttpURLConnection)new URL(origin+path).openConnection();
        conn.setConnectTimeout(10000);conn.setReadTimeout(12000);conn.setInstanceFollowRedirects(false);conn.setRequestProperty("Authorization","Bearer "+token);
        try{
            if(body!=null){conn.setRequestMethod("POST");conn.setDoOutput(true);conn.setRequestProperty("Content-Type","application/json");try(OutputStream out=conn.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}}
            int status=conn.getResponseCode();if(status!=200)throw new IOException("Sync HTTP "+status);
            try(InputStream in=conn.getInputStream();ByteArrayOutputStream buffer=new ByteArrayOutputStream()){
                byte[] chunk=new byte[8192];int read,total=0;while((read=in.read(chunk))!=-1){total+=read;if(total>12000000)throw new IOException("Response too large");buffer.write(chunk,0,read);}return new JSONObject(buffer.toString("UTF-8"));
            }
        }finally{conn.disconnect();}
    }
    public static void synchronize(Context c)throws Exception{
        StepStore.updateSnapshot(c);
        SharedPreferences p=c.getSharedPreferences("sync",0);String url=p.getString("url",""),token=p.getString("token","");if(!validOrigin(url)||token.isEmpty())return;
        String snapshot=p.getString("snapshot",""),base=p.getString("base","");
        if(!snapshot.isEmpty()&&!base.isEmpty()){
            JSONObject body=new JSONObject().put("state",new JSONObject(snapshot)).put("base",new JSONObject(base));
            JSONObject result=request(url,token,"/api/sync",body);String state=result.getJSONObject("state").toString();
            if(!p.getString("snapshot","").equals(snapshot))return; // UI changed data during the request.
            p.edit().putString("snapshot",state).putString("base",state).apply();
            c.getSharedPreferences("dashboard",0).edit().putString("state",state).apply();WidgetUpdater.updateAll(c);
        }
        JSONObject response=request(url,token,"/api/reminders",null);
        ReminderScheduler.replace(c,response.getJSONArray("items").toString());
        if(response.has("alarms"))AlarmScheduler.replace(c,response.getJSONArray("alarms").toString());
        p.edit().putLong("lastSuccess",System.currentTimeMillis()).apply();
    }
}
