package vn.nmc.hotrosukien.remote.sites;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.List;

/** The trusted browser owns ChatGPT credentials; no cookies, passwords or
 * Sites service-access credentials are stored or embedded in this APK. */
public final class MainActivity extends Activity {
    private static final String REMOTE="https://nmc-ho-tro-su-kien.chaunm1101.chatgpt.site/remote?client=android";
    private static final int NAVY=0xff172e43, BLUE=0xff1c6b9f, MUTED=0xff637588;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private ConnectivityManager connectivity;
    private ConnectivityManager.NetworkCallback networkCallback;
    private TextView network;
    private Button launch;
    private boolean opened, destroyed;

    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(NAVY);getWindow().setNavigationBarColor(0xffeef2f6);
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setGravity(Gravity.CENTER_VERTICAL);root.setPadding(dp(26),dp(28),dp(26),dp(28));root.setBackgroundColor(0xffeef2f6);root.setFitsSystemWindows(true);setContentView(root);
        TextView mark=text("NMC",32,BLUE);mark.setTypeface(null,Typeface.BOLD);root.addView(mark);
        TextView title=text("Điều khiển sự kiện",27,NAVY);title.setTypeface(null,Typeface.BOLD);root.addView(title);
        TextView subtitle=text("Danh sách khách hàng · Quay thưởng · Màn hình chiếu",15,MUTED);subtitle.setPadding(0,dp(12),0,dp(25));root.addView(subtitle);
        network=text("Đang kiểm tra kết nối…",13,MUTED);network.setPadding(0,0,0,dp(18));network.setAccessibilityLiveRegion(1);root.addView(network);
        launch=new Button(this);launch.setText("MỞ REMOTE");launch.setTextColor(Color.WHITE);launch.setTextSize(15);launch.setAllCaps(false);launch.setBackground(background(BLUE));launch.setOnClickListener(v->openRemote());root.addView(launch,new LinearLayout.LayoutParams(-1,dp(54)));
        TextView info=text("Đăng nhập bằng tài khoản ChatGPT đã được cấp quyền. Phiên đăng nhập được giữ trong trình duyệt bảo mật trên điện thoại.",14,MUTED);info.setPadding(0,dp(20),0,dp(10));root.addView(info);
        TextView privacy=text("Không lưu mật khẩu trong APK. Dữ liệu sự kiện được lưu trên Sites.",12,MUTED);privacy.setPadding(0,dp(8),0,dp(20));root.addView(privacy);
        TextView version=text("Remote NMC Sites 2.0.0 · Android 8+",11,MUTED);root.addView(version);
        connectivity=(ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);
        networkCallback=new ConnectivityManager.NetworkCallback(){@Override public void onAvailable(Network n){handler.post(()->refreshNetwork());}@Override public void onLost(Network n){handler.post(()->refreshNetwork());}@Override public void onCapabilitiesChanged(Network n,NetworkCapabilities c){handler.post(()->refreshNetwork());}};
        try{connectivity.registerDefaultNetworkCallback(networkCallback);}catch(RuntimeException ignored){}
        refreshNetwork();
        opened=saved!=null&&saved.getBoolean("opened",false);
        if(!opened&&online())handler.postDelayed(()->{if(!destroyed)openRemote();},250);
    }
    private boolean online(){Network n=connectivity==null?null:connectivity.getActiveNetwork();NetworkCapabilities c=n==null?null:connectivity.getNetworkCapabilities(n);return c!=null&&c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);}
    private void refreshNetwork(){if(destroyed)return;boolean ok=online();network.setText(ok?"Có Internet · Sẵn sàng mở Remote":"Chưa có Internet. Kết nối mạng rồi mở Remote.");network.setTextColor(ok?0xff197451:0xffa4473e);launch.setEnabled(ok);launch.setAlpha(ok?1f:.55f);}
    private void openRemote(){
        if(!online()){refreshNetwork();return;}
        Intent intent=new Intent(Intent.ACTION_VIEW,Uri.parse(REMOTE));
        Bundle extras=new Bundle();extras.putBinder("android.support.customtabs.extra.SESSION",null);
        extras.putInt("android.support.customtabs.extra.TOOLBAR_COLOR",NAVY);
        extras.putInt("android.support.customtabs.extra.NAVIGATION_BAR_COLOR",0xffeef2f6);
        extras.putInt("android.support.customtabs.extra.TITLE_VISIBILITY",1);
        extras.putInt("androidx.browser.customtabs.extra.SHARE_STATE",2);
        extras.putBoolean("android.support.customtabs.extra.ENABLE_URLBAR_HIDING",true);
        intent.putExtras(extras);
        // Prefer the default browser if it supports Custom Tabs, sharing the
        // same ChatGPT sign-in instead of an isolated WebView cookie store.
        ResolveInfo browser=getPackageManager().resolveActivity(intent,0x00010000);
        String preferred=browser==null?null:browser.activityInfo.packageName;
        Intent service=new Intent("android.support.customtabs.action.CustomTabsService");
        List<ResolveInfo> providers=getPackageManager().queryIntentServices(service,0);
        String selected=null;
        for(ResolveInfo p:providers)if(p.serviceInfo.packageName.equals(preferred)){selected=preferred;break;}
        if(selected==null&&!providers.isEmpty())selected=providers.get(0).serviceInfo.packageName;
        if(selected!=null)intent.setPackage(selected);
        try{opened=true;startActivity(intent);}catch(ActivityNotFoundException e){network.setText("Cài hoặc cập nhật Chrome để mở Remote.");network.setTextColor(0xffa4473e);}
    }
    private TextView text(String s,int size,int color){TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);t.setLineSpacing(dp(3),1);return t;}
    private GradientDrawable background(int color){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(12));return d;}
    private int dp(int x){return Math.round(x*getResources().getDisplayMetrics().density);}
    @Override protected void onResume(){super.onResume();if(network!=null)refreshNetwork();}
    @Override protected void onSaveInstanceState(Bundle state){state.putBoolean("opened",opened);super.onSaveInstanceState(state);}
    @Override protected void onDestroy(){destroyed=true;handler.removeCallbacksAndMessages(null);if(connectivity!=null&&networkCallback!=null){try{connectivity.unregisterNetworkCallback(networkCallback);}catch(RuntimeException ignored){}}super.onDestroy();}
}
