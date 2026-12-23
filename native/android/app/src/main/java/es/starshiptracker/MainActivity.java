package es.starshiptracker;
import android.app.Activity;
import android.os.*;
import android.widget.*;
import android.content.Intent;
import android.net.Uri;
import java.net.*;
import java.util.concurrent.*;
import java.time.Instant;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final String ROOT="https://2d7g8bd6nd-sudo.github.io/starship-tracker/";
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private TextView clock;
    private long target,expires;
    private int flight,session;
    private final Runnable tick=new Runnable(){
        public void run(){
            long now=System.currentTimeMillis(),s=(target-now+999)/1000;
            clock.setText(now<expires && target>now && flight>0 ?
                String.format(java.util.Locale.ROOT,"Flight %d · T− %02d:%02d:%02d",flight,s/3600,s/60%60,s%60)
                : "Sin T−0 vigente");
            ui.postDelayed(this,1000);
        }
    };
    private final Runnable refresh=new Runnable(){
        public void run(){
            final int id=session;
            worker.execute(()->{
                try {
                    HttpURLConnection c=(HttpURLConnection)new URL(ROOT+"data/countdown.json").openConnection();
                    c.setConnectTimeout(7000);c.setReadTimeout(7000);c.setUseCaches(false);
                    try(java.util.Scanner sc=new java.util.Scanner(c.getInputStream(),"UTF-8").useDelimiter("\\A")){
                        JSONObject d=new JSONObject(sc.next());
                        long valid=Instant.parse(d.getString("checked_at")).toEpochMilli()+360000;
                        ui.post(()->{if(session==id){
                            expires=valid<System.currentTimeMillis()+365000?valid:0;
                            flight=d.optInt("flight");target="scheduled".equals(d.optString("phase"))?d.optLong("target"):0;
                        }});
                    } finally {c.disconnect();}
                } catch(Exception ex){ui.post(()->{if(session==id)expires=0;});}
            });
            ui.postDelayed(this,30000);
        }
    };
    public void onCreate(Bundle b){
        super.onCreate(b);
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(android.view.Gravity.CENTER);box.setPadding(40,100,40,100);
        TextView title=new TextView(this);title.setText("STARSHIP TRACKER");title.setTextSize(26);box.addView(title);
        clock=new TextView(this);clock.setTextSize(20);clock.setPadding(0,40,0,60);box.addView(clock);
        for(String[] item:new String[][]{{"Mission Control","mission"},{"Starbase","starbase"},{"Raptor 3D","raptor"},{"Operaciones","operaciones"}}){
            Button btn=new Button(this);btn.setText(item[0]);
            btn.setOnClickListener(v->startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(ROOT+item[1]+".html"))));
            box.addView(btn);
        }
        ScrollView page=new ScrollView(this);page.setFillViewport(true);page.addView(box);setContentView(page);
    }
    protected void onStart(){super.onStart();session++;refresh.run();tick.run();}
    protected void onStop(){session++;ui.removeCallbacksAndMessages(null);super.onStop();}
    protected void onDestroy(){worker.shutdownNow();super.onDestroy();}
}
