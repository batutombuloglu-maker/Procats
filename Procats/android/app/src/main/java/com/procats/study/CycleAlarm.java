package com.procats.study;

import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;

// Only the next boundary is armed, even for an unbounded plan.
final class CycleAlarm {
    static final String ACTION="com.procats.study.CYCLE_BOUNDARY";
    private static final int ID=11006;
    private static final String CHANNEL="procats-cycle-v1";
    private static Runnable silence;
    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("procats-cycle-v1", Context.MODE_PRIVATE);
    }
    private static PendingIntent intent(Context c,long at) {
        return PendingIntent.getBroadcast(c,ID,new Intent(c,AlarmReceiver.class)
            .setAction(ACTION).putExtra("at",at),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    static long next(long start,long work,long rest,int rounds,long now) {
        if(now<start)return start;
        long period=work+rest, n=(now-start)/period, base=start+n*period;
        if(rounds>0 && (n>=rounds || (n==rounds-1 && now>=base+work)))return 0;
        return now<base+work?base+work:base+period;
    }
    static synchronized void cancel(Context c) {
        prefs(c).edit().clear().commit();
        c.getSystemService(AlarmManager.class).cancel(intent(c,0));
        new Handler(Looper.getMainLooper()).post(()->{if(silence!=null)silence.run();});
        c.getSystemService(NotificationManager.class).cancel(ID);
    }
    static synchronized void start(Context c,long start,int work,int rest,int rounds,String mode,String study,String pause,String done) {
        if(start<=0||start>8630000000000000L||work<1||work>240||rest<1||rest>120||rounds<0||rounds>12)
            throw new IllegalArgumentException("cycle");
        cancel(c);
        AlarmState.stop(c);
        prefs(c).edit().putLong("start",start).putLong("work",work*60000L).putLong("rest",rest*60000L)
            .putInt("rounds",rounds).putString("mode",mode).putString("study",study)
            .putString("pause",pause).putString("done",done).commit();
        arm(c,System.currentTimeMillis());
    }
    private static long arm(Context c,long now) {
        SharedPreferences p=prefs(c);
        long start=p.getLong("start",0);
        if(start==0)return 0;
        long at=next(start,p.getLong("work",0),p.getLong("rest",0),p.getInt("rounds",0),now);
        if(at==0){p.edit().clear().commit();return 0;}
        p.edit().putLong("at",at).commit();
        AlarmManager am=c.getSystemService(AlarmManager.class);
        PendingIntent pi=intent(c,at);
        if(AlarmState.exact(c)){
            try{am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);return at;}
            catch(SecurityException ignored){}
        }
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);
        return at;
    }
    static synchronized void receive(Context c,Intent i,BroadcastReceiver receiver) {
        SharedPreferences p=prefs(c);
        long at=p.getLong("at",0),now=System.currentTimeMillis();
        if(at==0)return;
        boolean fire=ACTION.equals(i.getAction());
        if(fire&&at!=i.getLongExtra("at",-1))return;
        long work=p.getLong("work",0),rest=p.getLong("rest",0),start=p.getLong("start",0);
        String phase=(now-start)%(work+rest)<work?"study":"pause";
        String label=p.getString(phase,"Procats"),done=p.getString("done","Procats"),mode=p.getString("mode","sound");
        long following=arm(c,now);
        if(!fire||now<at||now-at>45000||!AlarmState.notifications(c))return;
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        NotificationChannel channel=new NotificationChannel(CHANNEL,"Procats · Ders ve mola",NotificationManager.IMPORTANCE_HIGH);
        channel.setSound(null,null);channel.enableVibration(false);nm.createNotificationChannel(channel);
        if(nm.getNotificationChannel(CHANNEL).getImportance()==NotificationManager.IMPORTANCE_NONE)return;
        PendingIntent open=PendingIntent.getActivity(c,ID,new Intent(c,MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        nm.notify(ID,new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.ic_stat_timer)
            .setContentTitle("Procats").setContentText(following==0?done:label).setContentIntent(open)
            .setCategory(Notification.CATEGORY_ALARM).setAutoCancel(true).setTimeoutAfter(3000).build());
        AudioAttributes attrs=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build();
        if("vibrate".equals(mode)){
            Vibrator v=(Vibrator)c.getSystemService(Context.VIBRATOR_SERVICE);
            if(v!=null&&v.hasVibrator())v.vibrate(VibrationEffect.createWaveform(new long[]{0,550,650,550,700,550},-1),attrs);
        }else if("sound".equals(mode)){
            final BroadcastReceiver.PendingResult pending=receiver.goAsync();
            final MediaPlayer player=new MediaPlayer();
            final Handler handler=new Handler(Looper.getMainLooper());
            Runnable stop=new Runnable(){
                boolean closed;
                public void run(){
                    if(closed)return;
                    closed=true;player.release();pending.finish();
                    if(silence==this)silence=null;
                }
            };
            silence=stop;
            handler.postDelayed(stop,5000);
            try{
                player.setWakeMode(c,PowerManager.PARTIAL_WAKE_LOCK);
                player.setAudioAttributes(attrs);
                int raw=c.getResources().getIdentifier("procats_alarm","raw",c.getPackageName());
                if(raw!=0){
                    try(android.content.res.AssetFileDescriptor fd=c.getResources().openRawResourceFd(raw)){
                        player.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());
                    }
                }else player.setDataSource(c,RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM));
                player.setLooping(true);
                player.setOnErrorListener((mp,w,e)->{stop.run();return true;});
                player.setOnPreparedListener(mp->{mp.start();handler.postDelayed(stop,3000);});
                player.prepareAsync();
            }catch(Exception ex){stop.run();}
        }
    }
}
