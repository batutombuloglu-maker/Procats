package com.procats.study;
import org.junit.Test;
import static org.junit.Assert.assertEquals;
public class CycleAlarmTest {
 @Test public void scheduledStartAndLastLesson(){
  long m=60000L,s=1000000000L;
  for(int i=0;i<4;i++){
   long start=s+i*60*m;
   assertEquals(start,CycleAlarm.next(s,50*m,10*m,4,start-1));
   assertEquals(start+50*m,CycleAlarm.next(s,50*m,10*m,4,start));
   assertEquals(i==3?0:start+60*m,CycleAlarm.next(s,50*m,10*m,4,start+50*m));
  }
 }
 @Test public void missedAlarmsSkipAheadWithoutDrift(){
  long m=60000L;
  assertEquals(1+6000*m,CycleAlarm.next(1,50*m,10*m,0,1+5999*m));
  assertEquals(0,CycleAlarm.next(1,50*m,10*m,3,1+5999*m));
 }
}
