const STORAGE_KEY="starshipTrackerAlertPrefs";
const defaults={launches:true,vehicles:true,tests:true,documents:true,sites:true};
const controls=[...document.querySelectorAll("[data-alert-pref]")];
const feedback=document.querySelector("#alerts-feedback");
function loadPrefs(){
 try{return {...defaults,...JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")};}
 catch{return {...defaults};}
}
function applyPrefs(prefs){controls.forEach(input=>{input.checked=Boolean(prefs[input.dataset.alertPref]);});}
function currentPrefs(){return Object.fromEntries(controls.map(input=>[input.dataset.alertPref,input.checked]));}
applyPrefs(loadPrefs());
document.querySelector("#save-alert-prefs").addEventListener("click",()=>{
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(currentPrefs()));feedback.textContent="Preferencias guardadas en este dispositivo.";}
 catch{feedback.textContent="No se pudieron guardar las preferencias en este navegador.";}
});
document.querySelector("#reset-alert-prefs").addEventListener("click",()=>{
 applyPrefs(defaults);
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(defaults));feedback.textContent="Preferencias restablecidas.";}
 catch{feedback.textContent="No se pudieron guardar los cambios.";}
});
