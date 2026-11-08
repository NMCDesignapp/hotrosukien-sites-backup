package vn.nmc.hotrosukien.remote.sites;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.view.View;
import android.view.Gravity;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.*;

/** Embedded controller. The event server owns password validation and sessions;
 * this app contains no password, access token or ChatGPT dependency. */
public final class MainActivity extends Activity {
    private static final String BASE="https://nmc-ho-tro-su-kien.chaunm1101.chatgpt.site";
    private WebView web;
    private ProgressBar progress;
    private LinearLayout errorPanel;
    private ValueCallback<Uri[]> fileCallback;
    private boolean destroyed;

    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        getWindow().setStatusBarColor(0xff172e43);getWindow().setNavigationBarColor(0xffeef2f6);
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(0xffeef2f6);root.setFitsSystemWindows(true);setContentView(root);
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);progress.setMax(100);root.addView(progress,new LinearLayout.LayoutParams(-1,dp(2)));
        FrameLayout content=new FrameLayout(this);root.addView(content,new LinearLayout.LayoutParams(-1,0,1));
        web=new WebView(this);web.setBackgroundColor(0xffeef2f6);web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);settings.setAllowFileAccess(false);settings.setAllowContentAccess(true);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);settings.setSafeBrowsingEnabled(true);settings.setUseWideViewPort(true);settings.setLoadWithOverviewMode(true);settings.setTextZoom(100);settings.setSupportZoom(false);settings.setMediaPlaybackRequiresUserGesture(true);settings.setUserAgentString(settings.getUserAgentString()+" NMCRemote/2.1.2");
        CookieManager.getInstance().setAcceptCookie(true);CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){if(!request.isForMainFrame())return false;Uri uri=request.getUrl();if(sameSite(uri))return false;if(request.hasGesture()&&"https".equals(uri.getScheme())){try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(ActivityNotFoundException ignored){}}return true;}
            @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap favicon){progress.setVisibility(View.VISIBLE);}
            @Override public void onPageFinished(WebView view,String url){progress.setVisibility(View.GONE);CookieManager.getInstance().flush();}
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error){if(request.isForMainFrame())showError();}
            @Override public void onReceivedHttpError(WebView view,WebResourceRequest request,WebResourceResponse response){if(request.isForMainFrame()&&response.getStatusCode()>=400)showError();}
            @Override public void onReceivedSslError(WebView view,SslErrorHandler handler,SslError error){handler.cancel();showError();}
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){new AlertDialog.Builder(MainActivity.this).setTitle("Mở lại Remote").setMessage("Bộ hiển thị vừa dừng. Dữ liệu sự kiện vẫn được lưu trên máy chủ.").setPositiveButton("Mở lại",(d,w)->recreate()).setCancelable(false).show();return true;}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView view,int value){progress.setProgress(value);if(value==100)progress.setVisibility(View.GONE);}
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){if(fileCallback!=null)fileCallback.onReceiveValue(null);fileCallback=callback;Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType("*/*");String[] accepts=params.getAcceptTypes();if(accepts!=null&&accepts.length>0)intent.putExtra(Intent.EXTRA_MIME_TYPES,accepts);try{startActivityForResult(intent,41);}catch(ActivityNotFoundException e){fileCallback.onReceiveValue(null);fileCallback=null;}return true;}
        });
        web.setDownloadListener((url, userAgent, disposition, mime, length) -> {
            Uri uri = Uri.parse(url);
            if (!sameSite(uri)) return;
            if ("/api/customer-export".equals(uri.getPath())) {
                downloadExcel(uri, userAgent, disposition, mime);
                return;
            }
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException ignored) {}
        });
        content.addView(web,new FrameLayout.LayoutParams(-1,-1));
        errorPanel=new LinearLayout(this);errorPanel.setOrientation(LinearLayout.VERTICAL);errorPanel.setGravity(Gravity.CENTER);errorPanel.setPadding(dp(24),dp(24),dp(24),dp(24));errorPanel.setBackgroundColor(0xffeef2f6);
        TextView error=new TextView(this);error.setText("Chưa tải được Remote.\nKiểm tra Internet rồi thử lại.");error.setTextSize(17);error.setTextColor(0xff172e43);error.setGravity(Gravity.CENTER);errorPanel.addView(error);
        Button retry=new Button(this);retry.setText("Thử lại");retry.setOnClickListener(v->{errorPanel.setVisibility(View.GONE);web.loadUrl(BASE+"/remote");});LinearLayout.LayoutParams retryParams=new LinearLayout.LayoutParams(-1,dp(52));retryParams.topMargin=dp(20);errorPanel.addView(retry,retryParams);errorPanel.setVisibility(View.GONE);content.addView(errorPanel,new FrameLayout.LayoutParams(-1,-1));
        if(saved==null||web.restoreState(saved)==null)web.loadUrl(BASE+"/remote");
    }
    private boolean sameSite(Uri uri){return "https".equals(uri.getScheme())&&"nmc-ho-tro-su-kien.chaunm1101.chatgpt.site".equals(uri.getHost())&&(uri.getPort()==-1||uri.getPort()==443);}
    private void downloadExcel(Uri uri, String userAgent, String disposition, String mime) {
        String cookie = CookieManager.getInstance().getCookie(uri.toString());
        if (cookie == null || cookie.isEmpty()) {
            Toast.makeText(this, "Vui lòng đăng nhập để tải Excel.", Toast.LENGTH_LONG).show();
            return;
        }

        String filename = URLUtil.guessFileName(uri.toString(), disposition, mime);
        if (!filename.matches("[a-zA-Z0-9-]+\\.xlsx")) filename = "danh-sach-khach-hang.xlsx";
        String suffix = new java.text.SimpleDateFormat("HHmmss-SSS", java.util.Locale.ROOT).format(new java.util.Date());
        filename = filename.replace(".xlsx", "-" + suffix + ".xlsx");
        try {
            DownloadManager.Request request = new DownloadManager.Request(uri)
                .setTitle(filename)
                .setMimeType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                .addRequestHeader("Cookie", cookie)
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            if (userAgent != null && !userAgent.isEmpty()) request.addRequestHeader("User-Agent", userAgent);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename);
            } else {
                request.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, filename);
            }
            getSystemService(DownloadManager.class).enqueue(request);
            Toast.makeText(this, "Đang tải file Excel…", Toast.LENGTH_SHORT).show();
        } catch (RuntimeException error) {
            Toast.makeText(this, "Chưa tải được file Excel. Vui lòng thử lại.", Toast.LENGTH_LONG).show();
        }
    }
    private void showError(){if(!destroyed){progress.setVisibility(View.GONE);errorPanel.setVisibility(View.VISIBLE);}}
    private int dp(int x){return Math.round(x*getResources().getDisplayMetrics().density);}
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==41&&fileCallback!=null){fileCallback.onReceiveValue(result==RESULT_OK?WebChromeClient.FileChooserParams.parseResult(result,data):null);fileCallback=null;}}
    @Override protected void onSaveInstanceState(Bundle state){if(web!=null)web.saveState(state);super.onSaveInstanceState(state);}
    @Override protected void onPause(){super.onPause();if(web!=null){CookieManager.getInstance().flush();web.onPause();}}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
    @Override protected void onDestroy(){destroyed=true;if(fileCallback!=null){fileCallback.onReceiveValue(null);fileCallback=null;}if(web!=null){web.stopLoading();web.destroy();web=null;}super.onDestroy();}
}
