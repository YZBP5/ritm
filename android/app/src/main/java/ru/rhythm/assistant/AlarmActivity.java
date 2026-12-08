package ru.rhythm.assistant;
import android.app.*;
import android.os.*;
import android.content.*;
import android.view.*;
import android.widget.*;
public class AlarmActivity extends Activity {
    private final BroadcastReceiver close=new BroadcastReceiver(){@Override public void onReceive(Context c,Intent i){finish();}};
    @Override public void onCreate(Bundle state){super.onCreate(state);
        if(Build.VERSION.SDK_INT>=27){setShowWhenLocked(true);setTurnScreenOn(true);}else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED|WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);getWindow().setStatusBarColor(0xff101114);getWindow().setNavigationBarColor(0xff101114);
        LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);layout.setGravity(Gravity.CENTER_HORIZONTAL|Gravity.BOTTOM);layout.setPadding(32,90,32,100);layout.setBackgroundColor(0xff101114);
        TextView title=new TextView(this);title.setText("Пора вставать");title.setTextColor(0xffeef1fa);title.setTextSize(34);title.setGravity(Gravity.CENTER);layout.addView(title,new LinearLayout.LayoutParams(-1,-2));
        TextView subtitle=new TextView(this);subtitle.setText(getIntent().getStringExtra("title"));subtitle.setTextColor(0xffabb4cc);subtitle.setTextSize(18);subtitle.setPadding(0,18,0,45);subtitle.setGravity(Gravity.CENTER);layout.addView(subtitle);
        float density=getResources().getDisplayMetrics().density;
        layout.setOnApplyWindowInsetsListener((v,insets)->{int top=insets.getSystemWindowInsetTop(),bottom=insets.getSystemWindowInsetBottom();v.setPadding((int)(24*density),top+(int)(24*density),(int)(24*density),bottom+(int)(32*density));return insets;});
        for(boolean snooze:new boolean[]{true,false}){Button b=new Button(this);b.setText(snooze?"Ещё 10 минут":"Выключить");b.setTextSize(20);LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,(int)(64*density));p.setMargins(0,(int)(12*density),0,0);layout.addView(b,p);b.setOnClickListener(v->{AlarmReceiver.dismiss(this,snooze);finish();});}
        setContentView(layout);IntentFilter filter=new IntentFilter("ru.rhythm.ALARM_DISMISSED");if(Build.VERSION.SDK_INT>=33)registerReceiver(close,filter,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(close,filter);
    }
    @Override protected void onDestroy(){try{unregisterReceiver(close);}catch(Exception ignored){}super.onDestroy();}
    @Override public void onBackPressed(){/* The explicit buttons stop or snooze the ringing alarm. */}
}
