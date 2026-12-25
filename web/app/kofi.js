// Widget do Ko-fi, só no site oficial. Nas outras cópias, e se ele for bloqueado, fica o link.
if(location.hostname==='marckkill.github.io'){
  const script=document.createElement('script');
  script.src='https://storage.ko-fi.com/cdn/scripts/overlay-widget.js';
  script.onload=()=>{
    kofiWidgetOverlay.draw('marckkill',{
      'type':'floating-chat',
      'floating-chat.donateButton.text':'Support me',
      'floating-chat.donateButton.background-color':'#fcbf47',
      'floating-chat.donateButton.text-color':'#323842',
      'floating-chat.stylesheets':'[]'
    },'kofi');
    for(const frame of document.querySelectorAll('#kofi iframe')){
      frame.title='Apoiar marckkill no Ko-fi';
      const doc=frame.contentDocument,button=doc?.querySelector('.floatingchat-donate-button');
      if(!button)continue;
      Object.assign(doc.body.style,{width:'100%',display:'flex',justifyContent:'center'});
      button.tabIndex=0;
      button.setAttribute('role','button');
      button.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();button.click()}});
    }
  };
  document.head.append(script);
}
