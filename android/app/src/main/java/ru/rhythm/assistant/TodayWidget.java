package ru.rhythm.assistant;
import android.appwidget.*;
import android.content.*;
public class TodayWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){WidgetUpdater.update(c,false);}
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,android.os.Bundle options){WidgetUpdater.update(c,false);}
}
