package ru.rhythm.assistant;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.Button;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;

/** Local-only WebView host. The bridge exposes specific capabilities, never arbitrary commands. */
public class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> fileCallback;
    private String pendingBackup;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if(Build.VERSION.SDK_INT>=30)getWindow().setDecorFitsSystemWindows(false);
        else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        int initialColor="light".equals(getSharedPreferences("appearance",0).getString("theme","dark"))?0xffffffff:0xff111925;
        root=new FrameLayout(this);root.setBackgroundColor(initialColor);
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(initialColor));
        getWindow().setSoftInputMode(Build.VERSION.SDK_INT>=30?WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING:WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        web = new WebView(this);web.setBackgroundColor(initialColor);
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
        // Margins resize the actual WebView viewport. WebView padding left fixed CSS
        // controls under system bars and produced the white IME gap in v0.3.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int left,top,right,bottom;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                android.graphics.Insets keyboard=insets.getInsets(WindowInsets.Type.ime());
                left=bars.left;top=bars.top;right=bars.right;bottom=Math.max(bars.bottom,keyboard.bottom);
            } else {left=insets.getSystemWindowInsetLeft();top=insets.getSystemWindowInsetTop();right=insets.getSystemWindowInsetRight();bottom=insets.getSystemWindowInsetBottom();}
            FrameLayout.LayoutParams layout=(FrameLayout.LayoutParams)web.getLayoutParams();
            if(layout.leftMargin!=left||layout.topMargin!=top||layout.rightMargin!=right||layout.bottomMargin!=bottom){layout.setMargins(left,top,right,bottom);web.setLayoutParams(layout);}
            return Build.VERSION.SDK_INT>=30?WindowInsets.CONSUMED:insets.consumeSystemWindowInsets();
        });
        root.requestApplyInsets();
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        // Read only files explicitly selected through the Android document picker.
        web.getSettings().setAllowContentAccess(true);
        web.getSettings().setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new NativeBridge(), "RhythmNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view,String url){
                String route=getIntent().getStringExtra("route");
                if(route!=null&&route.matches("today|steps|notes|settings|focus")){js("location.hash="+JSONObject.quote(route));getIntent().removeExtra("route");}
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !isLocal(req.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri uri=req.getUrl();
                if (!isLocal(uri)) {
                    String origin=getSharedPreferences("sync",0).getString("url","");
                    if(SyncTransport.validOrigin(origin)&&origin.equals(uri.getScheme()+"://"+uri.getAuthority()))return null;
                    return response("text/plain", "External requests disabled");
                }
                try {
                    String path=uri.getPath();
                    if(path==null || path.contains(".."))return response("text/plain","Invalid path");
                    String file=path.equals("/")?"index.html":path.substring(1);
                    String mime=file.endsWith(".js")?"text/javascript":file.endsWith(".css")?"text/css":file.endsWith(".svg")?"image/svg+xml":"text/html";
                    return new WebResourceResponse(mime,"UTF-8",getAssets().open("public/"+file));
                } catch(IOException ex) {return new WebResourceResponse("text/plain","UTF-8",404,"Not found",null,new ByteArrayInputStream(new byte[0]));}
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if(fileCallback!=null)fileCallback.onReceiveValue(null);
                fileCallback=callback;
                String[] accept=String.join(",",params.getAcceptTypes()).split("\\s*,\\s*");
                String mime=accept.length>1?"*/*":accept.length==1&&!accept[0].isEmpty()?accept[0]:"*/*";
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType(mime).addCategory(Intent.CATEGORY_OPENABLE);
                if(accept.length>1)intent.putExtra(Intent.EXTRA_MIME_TYPES,accept);
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try{startActivityForResult(intent,102);}catch(ActivityNotFoundException ex){fileCallback.onReceiveValue(null);fileCallback=null;}
                return true;
            }
        });
        ReminderScheduler.createChannel(this);
        web.loadUrl(ORIGIN+"/index.html");
    }
    private boolean isLocal(Uri uri){return "https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getHost());}
    private WebResourceResponse response(String mime,String text){return new WebResourceResponse(mime,"UTF-8",new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8)));}
    private void js(String text){runOnUiThread(()->web.evaluateJavascript(text,null));}
    @Override public void onBackPressed(){js("window.handleNativeBack && window.handleNativeBack()");}
    @Override public void onConfigurationChanged(android.content.res.Configuration c){super.onConfigurationChanged(c);if(root!=null)root.requestApplyInsets();}
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);String route=intent.getStringExtra("route");if(route!=null&&route.matches("today|steps|notes|settings|focus"))js("location.hash="+JSONObject.quote(route));}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();ReminderScheduler.reschedule(this);AlarmScheduler.restore(this);if(getSharedPreferences("steps",0).getBoolean("enabled",false)&&(Build.VERSION.SDK_INT<29||checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION)==PackageManager.PERMISSION_GRANTED))try{startForegroundService(new Intent(this,StepCounterService.class));}catch(Exception ignored){}}
    @Override protected void onPause(){if(voice!=null)voice.finishRecording(false);if(web!=null)web.onPause();super.onPause();}
    @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] results){
        super.onRequestPermissionsResult(requestCode,permissions,results);
        if(requestCode==SecretaryVoice.MICROPHONE)voice().permission(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED);
        if(requestCode==101)js("window.nativeNotificationPermission("+(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)+")");
        if(requestCode==104&&results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)startStepCounter();
    }
    private void startStepCounter(){try{if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},101);getSharedPreferences("steps",0).edit().putFloat("counter",-1).apply();startForegroundService(new Intent(this,StepCounterService.class));js("window.nativeStepsUpdated && window.nativeStepsUpdated()");}catch(Exception e){Toast.makeText(this,"Не удалось запустить шагомер",Toast.LENGTH_LONG).show();}}
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode==102&&fileCallback!=null){
            Uri[] selected=null;
            if(resultCode==RESULT_OK&&data!=null){
                if(data.getClipData()!=null){int count=data.getClipData().getItemCount();selected=new Uri[count];for(int i=0;i<count;i++)selected[i]=data.getClipData().getItemAt(i).getUri();}
                else if(data.getData()!=null)selected=new Uri[]{data.getData()};
            }
            fileCallback.onReceiveValue(selected);fileCallback=null;
        }
        if(requestCode==105){if(resultCode==RESULT_OK&&data!=null){java.util.ArrayList<String> words=data.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS);if(words!=null&&!words.isEmpty())js("window.nativeVoiceText && window.nativeVoiceText("+JSONObject.quote(words.get(0))+")");}return;}
        if(requestCode==103){
            boolean ok=false;
            try{
                if(resultCode==RESULT_OK&&data!=null&&pendingBackup!=null){
                    try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){if(out!=null){out.write(pendingBackup.getBytes(StandardCharsets.UTF_8));ok=true;}}
                }
            }catch(Exception ignored){}
            pendingBackup=null;js("window.nativeFileResult("+ok+")");
        }
    }
    private SecretaryVoice voice;
    private SecretaryVoice voice(){if(voice==null)voice=new SecretaryVoice(this,text->js("window.nativeVoiceError && window.nativeVoiceError("+JSONObject.quote(text)+")"),data->js("window.nativeVoiceAudio && window.nativeVoiceAudio("+JSONObject.quote(data)+")"),active->js("window.nativeVoiceRecording && window.nativeVoiceRecording("+active+")"));return voice;}
    @Override protected void onDestroy(){if(voice!=null)voice.close();super.onDestroy();}
    private class NativeBridge {
        @JavascriptInterface public void listen(){runOnUiThread(()->voice().listen());}
        @JavascriptInterface public void playVoice(String data){if(data!=null&&data.length()<12000000)runOnUiThread(()->voice().play(data));}
        @JavascriptInterface public void stopSpeech(){runOnUiThread(()->voice().stop());}
        
        @JavascriptInterface public void setTheme(String theme){runOnUiThread(()->{
            boolean dark="dark".equals(theme);int color=dark?0xff111925:"sepia".equals(theme)?0xfff4eee1:0xfff2f5fa;
            getSharedPreferences("appearance",0).edit().putString("theme",theme).apply();
            web.setBackgroundColor(color);root.setBackgroundColor(color);getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(color));getWindow().setStatusBarColor(color);getWindow().setNavigationBarColor(color);
            View decor=getWindow().getDecorView();int flags=decor.getSystemUiVisibility();
            if(dark)flags&=~(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);else flags|=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;decor.setSystemUiVisibility(flags);
        });}
        @JavascriptInterface public String getSteps(){return StepStore.status(MainActivity.this).toString();}
        @JavascriptInterface public void startSteps(){runOnUiThread(()->{
            if(Build.VERSION.SDK_INT>=29&&checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION)!=PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{Manifest.permission.ACTIVITY_RECOGNITION},104);else startStepCounter();
        });}
        @JavascriptInterface public void requestBackgroundSteps(){runOnUiThread(()->{try{PowerManager power=getSystemService(PowerManager.class);if(!power.isIgnoringBatteryOptimizations(getPackageName()))startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,Uri.parse("package:"+getPackageName())));else Toast.makeText(MainActivity.this,"Работа без ограничений уже разрешена",Toast.LENGTH_LONG).show();}catch(Exception e){startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));}});}
        @JavascriptInterface public void stopSteps(){getSharedPreferences("steps",0).edit().putBoolean("enabled",false).apply();stopService(new Intent(MainActivity.this,StepCounterService.class));WidgetUpdater.updateAll(MainActivity.this);}
        @JavascriptInterface public void pinWidget(String kind){runOnUiThread(()->{
            android.appwidget.AppWidgetManager manager=android.appwidget.AppWidgetManager.getInstance(MainActivity.this);
            Class<?> provider="focus".equals(kind)?FocusWidget.class:"steps".equals(kind)?StepsWidget.class:TodayWidget.class;
            ((android.view.inputmethod.InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(web.getWindowToken(),0);
            if(!manager.isRequestPinAppWidgetSupported()){js("window.nativeWidgetResult && window.nativeWidgetResult('unsupported')");return;}
            try{
                android.widget.RemoteViews preview=new android.widget.RemoteViews(getPackageName(),R.layout.widget_card);preview.setTextViewText(R.id.widget_title,"steps".equals(kind)?"Шаги сегодня":"Сегодня · Ритм");preview.setTextViewText(R.id.widget_body,"steps".equals(kind)?"Количество шагов за день":"Пары, дела и смены");preview.setTextViewText(R.id.widget_hint,"Нажми, чтобы открыть Ритм");
                if("steps".equals(kind))preview=WidgetUpdater.stepNumber(MainActivity.this);
                Bundle extras=new Bundle();extras.putParcelable(android.appwidget.AppWidgetManager.EXTRA_APPWIDGET_PREVIEW,preview);
                PendingIntent done=PendingIntent.getBroadcast(MainActivity.this,"steps".equals(kind)?45:46,new Intent(MainActivity.this,WidgetPinnedReceiver.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_MUTABLE);
                boolean accepted=manager.requestPinAppWidget(new ComponentName(MainActivity.this,provider),extras,done);
                js("window.nativeWidgetResult && window.nativeWidgetResult("+JSONObject.quote(accepted?"requested":"unsupported")+")");
            }catch(Exception e){js("window.nativeWidgetResult && window.nativeWidgetResult('error')");}
        });}
        @JavascriptInterface public void openHome(){runOnUiThread(()->startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)));}
        @JavascriptInterface public String appVersion(){try{return getPackageManager().getPackageInfo(getPackageName(),0).versionName;}catch(Exception e){return "unknown";}}
        @JavascriptInterface public void cacheDashboard(String state){if(state.length()>10000000)return;getSharedPreferences("dashboard",0).edit().putString("state",state).apply();WidgetUpdater.updateAll(MainActivity.this);}
        @JavascriptInterface public void scheduleWakeAlarms(String alarms){AlarmScheduler.replace(MainActivity.this,alarms);}
        @JavascriptInterface public void testWakeAlarm(){runOnUiThread(()->{try{JSONObject a=new JSONObject().put("id","wake-test").put("title","Проверка будильника").put("time",System.currentTimeMillis()+10000).put("snoozed",true);AlarmScheduler.scheduleOne(MainActivity.this,a);}catch(Exception ignored){}});}
        @JavascriptInterface public void requestFullScreenAlarm(){runOnUiThread(()->{if(Build.VERSION.SDK_INT>=34)try{startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,Uri.parse("package:"+getPackageName())));}catch(Exception ignored){}});}
        @JavascriptInterface public void openClock(String time,String label){runOnUiThread(()->{
            try{String[] parts=time.split(":");Intent i=new Intent(android.provider.AlarmClock.ACTION_SET_ALARM).putExtra(android.provider.AlarmClock.EXTRA_HOUR,Integer.parseInt(parts[0])).putExtra(android.provider.AlarmClock.EXTRA_MINUTES,Integer.parseInt(parts[1])).putExtra(android.provider.AlarmClock.EXTRA_MESSAGE,label).putExtra(android.provider.AlarmClock.EXTRA_SKIP_UI,true);startActivity(i);}catch(Exception e){Toast.makeText(MainActivity.this,"Приложение часов недоступно",Toast.LENGTH_LONG).show();}
        });}
        @JavascriptInterface public void setSyncOrigin(String url){if(SyncTransport.validOrigin(url))getSharedPreferences("sync",0).edit().putString("url",url).apply();}
        @JavascriptInterface public void configureSync(String url,String token){
            if(!url.isEmpty()&&!SyncTransport.validOrigin(url))return;
            getSharedPreferences("sync",0).edit().putString("url",url).putString("token",token).apply();SyncJobService.schedule(MainActivity.this);
        }
        @JavascriptInterface public void cacheSyncSnapshot(String snapshot,String base){
            if(snapshot.length()>10000000||base.length()>10000000)return;
            getSharedPreferences("sync",0).edit().putString("snapshot",snapshot).putString("base",base).apply();
            try{JSONObject marks=new JSONObject(snapshot).optJSONObject("departures");if(marks!=null){android.content.SharedPreferences.Editor edit=getSharedPreferences("departure",0).edit();java.util.Iterator<String> dates=marks.keys();while(dates.hasNext()){String date=dates.next();edit.putString(date,marks.optString(date));}edit.apply();}}catch(Exception ignored){}
        }
        @JavascriptInterface public String consumeDepartureMarks(){
            android.content.SharedPreferences p=getSharedPreferences("departurePending",0);JSONObject json=new JSONObject(p.getAll());p.edit().clear().apply();return json.toString();
        }
        @JavascriptInterface public void setDeparture(String date,String status){SyncTransport.markDeparture(MainActivity.this,date,status);SyncJobService.requestSoon(MainActivity.this);}
        @JavascriptInterface public String reminderStatus(){
            JSONObject data=new JSONObject();try{data.put("notifications",getSystemService(android.app.NotificationManager.class).areNotificationsEnabled());data.put("exact",Build.VERSION.SDK_INT<31||getSystemService(android.app.AlarmManager.class).canScheduleExactAlarms());}catch(Exception ignored){}return data.toString();
        }
        @JavascriptInterface public void requestExactAlarms(){runOnUiThread(()->{
            if(Build.VERSION.SDK_INT>=31){try{startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));}catch(Exception ignored){}}
        });}
        @JavascriptInterface public void openNotificationSettings(){runOnUiThread(()->startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName())));}
        @JavascriptInterface public void testNotification(){runOnUiThread(()->{
            Intent intent=new Intent(MainActivity.this,ReminderReceiver.class).putExtra("title","Ритм: проверка напоминаний").putExtra("body","Уведомления включены. Пары и выход будут напоминаться автоматически.").putExtra("notificationId",3903);sendBroadcast(intent);
        });}
        @JavascriptInterface public void copyText(String text){runOnUiThread(()->((ClipboardManager)getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Ритм",text)));}
        @JavascriptInterface public void closeApp(){runOnUiThread(()->finish());}
        @JavascriptInterface public void requestNotifications(){runOnUiThread(()->{
            if(Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},101);
            else js("window.nativeNotificationPermission("+getSystemService(android.app.NotificationManager.class).areNotificationsEnabled()+")");
        });}
        @JavascriptInterface public void scheduleReminders(String json){ReminderScheduler.replace(MainActivity.this,json);}
        @JavascriptInterface public void exportBackup(String name,String text){
            if(text.length()>10000000)return;
            runOnUiThread(()->{
                pendingBackup=text;
                Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,name.replaceAll("[^a-zA-Z0-9.\\-]","_"));
                try{startActivityForResult(intent,103);}catch(ActivityNotFoundException ex){pendingBackup=null;js("window.nativeFileResult(false)");}
            });
        }
    }
}
