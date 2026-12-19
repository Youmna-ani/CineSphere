let csrf='';
async function api(action,data={}){
 const response=await fetch('api/index.php',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify({action,...data})});
 const result=await response.json(); if(response.status===401&&location.pathname.endsWith('admin.php'))location.href='admin-login.html';
 if(!response.ok||!result.success)throw new Error(result.message||'Server error');if(result.csrf)csrf=result.csrf;return result;
}
