package it.trackiq.local;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;

public class MainActivity extends Activity {
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private byte[] pdf;
    private static final String ROOT="https://appassets.androidplatform.net/";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(12,13,16));
        web.setOnApplyWindowInsetsListener((view,insets)->{
            view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(web);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new PdfExport(),"TrackIQAndroid");
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){ return true; }
            public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest req){
                Uri uri=req.getUrl();
                String file=uri.getPath();
                if(uri.toString().startsWith(ROOT)&&file!=null&&!file.contains("..")){
                    String ext=MimeTypeMap.getFileExtensionFromUrl(uri.toString());
                    String type=MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                    if(ext.equals("js")) type="application/javascript";
                    if(ext.equals("wasm")) type="application/wasm";
                    if(ext.equals("woff2")) type="font/woff2";
                    if(type==null) type="application/octet-stream";
                    try {return new WebResourceResponse(type,null,getAssets().open(file.substring(1)));}
                    catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","utf-8",null);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("video/*"),1);
                return true;
            }
        });
        web.loadUrl(ROOT+"index.html");
    }
    public class PdfExport {
        @JavascriptInterface public void savePdf(String encoded){
            if(encoded.length()>8000000)return;
            byte[] data=Base64.decode(encoded,Base64.DEFAULT);
            runOnUiThread(()->{
                pdf=data;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf")
                    .putExtra(Intent.EXTRA_TITLE,"TrackIQ.pdf"),2);
            });
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(code==1&&picker!=null){
            picker.onReceiveValue(uri==null?null:new Uri[]{uri});
            picker=null;
        }else if(code==2&&pdf!=null){
            if(uri!=null){
                try(OutputStream out=getContentResolver().openOutputStream(uri)){
                    out.write(pdf);
                }catch(Exception e){Toast.makeText(this,"Salvataggio PDF non riuscito",Toast.LENGTH_LONG).show();}
            }
            pdf=null;
        }
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("(function(){const d=document.querySelector('dialog[open]');if(d){d.dispatchEvent(new Event('cancel'));return true}const b=document.querySelector('[aria-label=Riduci]');if(b){b.click();return true}return false})()",r->{if(!"true".equals(r))moveTaskToBack(true);});
    }
    @Override protected void onPause(){web.evaluateJavascript("document.querySelectorAll('video').forEach(v=>v.pause())",null);super.onPause();}
    @Override protected void onDestroy(){web.destroy();super.onDestroy();}
}
