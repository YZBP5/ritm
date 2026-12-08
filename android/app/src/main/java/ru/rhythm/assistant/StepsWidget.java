package ru.rhythm.assistant;
import android.appwidget.*;
import android.content.*;
public class StepsWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){WidgetUpdater.update(c,true);}
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,android.os.Bundle options){WidgetUpdater.update(c,true);}
}
