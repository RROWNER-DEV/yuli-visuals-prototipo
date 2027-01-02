// Demo only: fictitious metadata in the current tab, no real files or server writes.
const KEY='yuli-demo-projects-v1';
export function projects(){try{const value=JSON.parse(sessionStorage.getItem(KEY)||'[]');return Array.isArray(value)?value:[];}catch{return [];}}
export function saveProjects(value){try{sessionStorage.setItem(KEY,JSON.stringify(value));return true;}catch{return false;}}
export function getProject(code){return projects().find(g=>'DEMO-'+g.id===code&&g.id>=105);}
export function updateProject(code,change){const list=projects(),i=list.findIndex(g=>'DEMO-'+g.id===code&&g.id>=105);if(i<0)return false;list[i]={...list[i],...change};return saveProjects(list);}
export function projectCode(value){const code=value.trim().toUpperCase();return /^DEMO-\d{3,8}$/.test(code)?code:null;}
