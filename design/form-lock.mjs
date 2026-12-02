// Keep the submitted draft stable until its storage transaction has settled.
export function lockFormControls(root){
 const controls=[...root.querySelectorAll('input,select,textarea,button')].map(control=>[control,control.disabled]);
 const busy=root.getAttribute('aria-busy');
 for(const [control] of controls)control.disabled=true;
 root.setAttribute('aria-busy','true');
 return ()=>{for(const [control,disabled] of controls)control.disabled=disabled;if(busy===null)root.removeAttribute('aria-busy');else root.setAttribute('aria-busy',busy);};
}
