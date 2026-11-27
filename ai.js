/* ai.js — طبقة القراءة بالذكاء الاصطناعي للنسخة المستقلة (GitHub Pages).
   تدعم: Google Gemini (افتراضي) / OpenAI / OpenRouter — مباشرة من المتصفح بدون سيرفر.
   الإعدادات في localStorage تحت المفتاح mandib_ai_v1: {provider, key, model} */
(function(){
"use strict";
var KEY="mandib_ai_v1";
function aiSettings(){
  try{ return JSON.parse(localStorage.getItem(KEY)||"{}")||{}; }
  catch(e){ return {}; }
}
function blobToDataURL(b){
  return new Promise(function(res,rej){
    try{
      var fr=new FileReader();
      fr.onload=function(){res(fr.result);};
      fr.onerror=function(){rej(new Error("encode"));};
      fr.readAsDataURL(b);
    }catch(e){ rej(e); }
  });
}
function extractJsonAI(txt){
  if(txt!=null&&typeof txt!=="string"){
    try{ txt=JSON.stringify(txt); }catch(e){ txt=""; }
  }
  txt=String(txt==null?"":txt);
  var s=txt.indexOf("{"),e=txt.lastIndexOf("}");
  if(s<0||e<=s) throw new Error("bad-ai");
  return JSON.parse(txt.slice(s,e+1));
}
async function aiReadRemote(prompt,blob){
  var s=aiSettings();
  if(!s||!s.key) throw new Error("no-key");
  var dataUrl=await blobToDataURL(blob);
  var provider=s.provider||"gemini";
  var model=(s.model||"").trim();
  var headers={"Content-Type":"application/json"};
  var url, body;
  if(provider==="openai"||provider==="openrouter"){
    if(!model){ model=(provider==="openai")?"gpt-4o-mini":"openai/gpt-4o-mini"; }
    if(provider==="openai"){
      url="https://api.openai.com/v1/chat/completions";
    }else{
      url="https://openrouter.ai/api/v1/chat/completions";
      headers["HTTP-Referer"]=location.href;
      headers["X-Title"]="mandib-app";
    }
    headers["Authorization"]="Bearer "+s.key;
    body={
      model:model,
      messages:[{role:"user",content:[{type:"text",text:prompt},{type:"image_url",image_url:{url:dataUrl}}]}],
      max_tokens:1200,
      temperature:0
    };
  }else{
    if(!model){ model="gemini-2.0-flash"; }
    url="https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent?key="+encodeURIComponent(s.key);
    var b64=String(dataUrl).split(",")[1]||"";
    body={
      contents:[{parts:[{text:prompt},{inlineData:{mimeType:"image/jpeg",data:b64}}]}],
      generationConfig:{temperature:0,maxOutputTokens:1200}
    };
  }
  var resp;
  try{
    resp=await fetch(url,{method:"POST",headers:headers,body:JSON.stringify(body)});
  }catch(e){ throw new Error("net-fail"); }
  if(!resp.ok){ throw new Error("ai-http-"+resp.status); }
  var j=await resp.json();
  var txt="";
  try{
    if(provider==="gemini"){
      txt=j.candidates[0].content.parts.map(function(p){return p.text||"";}).join("");
    }else{
      txt=j.choices[0].message.content;
    }
  }catch(e){ throw new Error("bad-ai"); }
  return extractJsonAI(txt);
}
try{
  window.__aiRemote={
    settings:aiSettings,
    read:function(p,b){ return aiReadRemote(p,b); },
    available:function(){ var s=aiSettings(); return !!(s&&s.key); }
  };
}catch(e){}
})();
