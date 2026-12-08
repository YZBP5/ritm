package ru.rhythm.assistant;
import android.appwidget.AppWidgetManager;
import android.content.*;
public class WidgetPinnedReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c,Intent i){int id=i.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,-1);if(id!=-1)WidgetUpdater.updateAll(c);}
}
