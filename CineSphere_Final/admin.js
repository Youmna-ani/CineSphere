/* ELEMENTS */

const movieForm = document.getElementById("movie-form");
const movieTable = document.getElementById("movie-table");
const foodTable = document.getElementById("food-table");
const bookingTable = document.getElementById("booking-table");

let movies = [];
let foodItems = [];
let bookings = [], branches=[], halls=[], showtimes=[], branchStats=[], failedPayments=[];
const el=id=>document.getElementById(id);
function localDate(offset=0) {
    const d=new Date();d.setDate(d.getDate()+offset);
    return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}

/* SECURITY HELPER */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&":"&amp;",
        "<":"&lt;",
        ">":"&gt;",
        '"':"&quot;",
        "'":"&#039;"
    })[char]);
}

function showMessage(message,type='success') {
    const msg=document.getElementById("admin-message");msg.textContent=message;msg.className='admin-message '+type;
}

/* DASHBOARD */

function updateDashboard() {



    const confirmed = bookings.filter(
        booking => booking.status === "Confirmed"
    );

    const revenue = branchStats.reduce((sum,b)=>sum+Number(b.revenue),0);

    document.getElementById("total-movies").textContent = movies.filter(m=>m.status!=='Archived').length;
    document.getElementById("total-bookings").textContent = bookings.length;
    document.getElementById("confirmed-bookings").textContent = confirmed.length;
    document.getElementById("total-revenue").textContent =
        "Rs. " + revenue.toLocaleString("en-PK");
}

/* MOVIE MANAGEMENT */

function durationLabel(minutes) {
    const n=Number(minutes);
    if(!Number.isFinite(n)||n<1)return 'Not entered';
    const hours=Math.floor(n/60),rest=n%60;
    return (hours?hours+'h':'')+(hours&&rest?' ':'')+(rest?rest+'m':'');
}
function renderMovies() {


    const visible=movies.filter(m=>el("movie-filter").value==="All"||(el("movie-filter").value==="Archived"?m.status==="Archived":m.status!=="Archived"));
    if (!visible.length) {
        movieTable.innerHTML =
            '<tr><td colspan="5">No movies available.</td></tr>';
        return;
    }

    movieTable.innerHTML = visible.map(movie => `
        <tr>
            <td>${escapeHTML(movie.name)}<br><small>${movie.runtime?escapeHTML(durationLabel(movie.runtime)):"Runtime not entered"}</small></td>
            <td>${escapeHTML(movie.category)}</td>
            <td>Rs. ${Number(movie.price)}</td>
            <td>${escapeHTML(movie.status)}${movie.releaseDate?"<br>"+escapeHTML(movie.releaseDate):""}</td>
            <td>
                <button class="edit-btn" onclick="editMovie('${escapeHTML(movie.id)}')">${movie.status==='Archived'?'Restore / Edit':'Edit'}</button>
                ${movie.status==='Archived'? `<button class="delete-btn" onclick="purgeMovie('${escapeHTML(movie.id)}')">Delete permanently</button>` : `<button class="delete-btn" onclick="deleteMovie('${escapeHTML(movie.id)}')">Archive</button>`}
            </td>
        </tr>
    `).join("");
}

function resetMovieForm() {
    movieForm.reset();
    clearPoster();
    clearDesktop();
    el("movie-runtime").required=true;
    document.getElementById("movie-id").value = "";
    document.getElementById("save-movie").textContent = "Add Movie";
}

function editMovie(id) {


    const movie = movies.find(item => item.id === id);
    if (!movie) return;

    document.getElementById("movie-id").value = movie.id;
    document.getElementById("movie-name").value = movie.name;
    document.getElementById("movie-category").value = movie.category;
    document.getElementById("movie-price").value = movie.price;
    document.getElementById("movie-image").value = movie.image;
    el('movie-release').value=movie.releaseDate||'';
    el("movie-runtime").value=movie.runtime||"";
    el("movie-runtime").required=false;
    clearPoster();
    el('desktop-image').value=movie.desktopImage||'';
    clearDesktop();
    el('poster-preview').src=movie.image||'poster-placeholder.svg';
    document.getElementById("movie-status").value = movie.status==="Archived"?(movie.releaseDate&&movie.releaseDate>localDate()?"Upcoming":"Now Showing"):movie.status;

    document.getElementById("save-movie").textContent = movie.status==="Archived"?"Restore Movie":"Update Movie";

    movieForm.scrollIntoView({behavior:"smooth"});
}

async function deleteMovie(id) {
    if (!confirm("Archive this movie? Booking history will be retained.")) {
        return;
    }

    try{await api('deleteMovie',{id});await initializeAdmin();showMessage('Movie removed.');}catch(e){showMessage(e.message,"error");}
}

async function purgeMovie(id){
    if(!confirm('Permanently delete this archived movie? Only movies with no screenings can be deleted.')) return;
    try{await api('purgeMovie',{id});await initializeAdmin();showMessage('Movie permanently deleted.');}catch(e){showMessage(e.message,'error');}
}
let posterData='',posterReading=false,posterSequence=0;
function clearPoster(){posterSequence++;posterReading=false;posterData='';el('poster-file').value='';el('poster-preview').src=el('movie-image').value||'poster-placeholder.svg';}
el('poster-preview').addEventListener('error',()=>{const preview=el('poster-preview');if(!preview.src.endsWith('poster-placeholder.svg'))preview.src='poster-placeholder.svg';});
el('movie-image').addEventListener('input',()=>{if(!posterData)el('poster-preview').src=el('movie-image').value||'poster-placeholder.svg';});
el('poster-file').addEventListener('change',()=>{
    const sequence=++posterSequence,file=el('poster-file').files[0];posterData='';posterReading=false;
    if(!file){clearPoster();return;}
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>4194304){clearPoster();showMessage('Choose a JPG, PNG or WebP under 4 MB.','error');return;}
    posterReading=true;
    const reader=new FileReader();
    reader.onload=()=>{if(sequence!==posterSequence)return;posterReading=false;posterData=reader.result;el('poster-preview').src=posterData;};
    reader.onerror=()=>{if(sequence===posterSequence){clearPoster();showMessage('Could not read poster.','error');}};
    reader.readAsDataURL(file);
});
let desktopPosterData='',desktopReading=false,desktopSequence=0;
function clearDesktop(){
    desktopSequence++;desktopReading=false;desktopPosterData='';
    el('desktop-file').value='';
    el('desktop-preview').src=el('desktop-image').value||'poster-placeholder.svg';
}
el('desktop-preview').addEventListener('error',()=>{const preview=el('desktop-preview');if(!preview.src.endsWith('poster-placeholder.svg'))preview.src='poster-placeholder.svg';});
el('desktop-image').addEventListener('input',clearDesktop);
el('clear-desktop').addEventListener('click',()=>{el('desktop-image').value='';clearDesktop();});
el('desktop-file').addEventListener('change',()=>{
    const sequence=++desktopSequence,file=el('desktop-file').files[0];desktopPosterData='';desktopReading=false;
    if(!file){clearDesktop();return;}
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2097152){clearDesktop();showMessage('Choose a JPG, PNG or WebP desktop image under 2 MB.','error');return;}
    desktopReading=true;
    const reader=new FileReader();
    reader.onload=()=>{if(sequence!==desktopSequence)return;desktopReading=false;desktopPosterData=reader.result;el('desktop-preview').src=desktopPosterData;};
    reader.onerror=()=>{if(sequence===desktopSequence){clearDesktop();showMessage('Could not read desktop poster.','error');}};
    reader.readAsDataURL(file);
});
el('movie-filter').addEventListener('change',renderMovies);
movieForm.addEventListener("submit", async function(event) {
    event.preventDefault();


    const id = document.getElementById("movie-id").value;
    const name = document.getElementById("movie-name").value.trim();
    const category = document.getElementById("movie-category").value;
    const price = Number(document.getElementById("movie-price").value);
    const image = document.getElementById("movie-image").value.trim()||"poster-placeholder.svg";
    const releaseDate=el("movie-release").value;
    const runtime=el("movie-runtime").value;
    if((!id&&!runtime)||(runtime&&(!/^\d+$/.test(runtime)||Number(runtime)<1||Number(runtime)>360))){showMessage('Enter the movie runtime in whole minutes (1–360).','error');return;}
    const status = document.getElementById("movie-status").value;

    if (posterReading || desktopReading || !name || !Number.isFinite(price) || price <= 0 || (status==="Upcoming"&&!releaseDate)) {
        showMessage("Enter valid movie details and a release date for upcoming movies. Wait for the poster preview to load.","error");
        return;
    }

    if(posterData.length+desktopPosterData.length>6991000){showMessage('Combined image uploads must be under 5 MB.','error');return;}
    const desktopImage=el('desktop-image').value.trim();
    el('save-movie').disabled=true;
    try{await api('saveMovie',{id,name,category,price,image,status,releaseDate,posterData,desktopImage,desktopPosterData,runtime});el('movie-filter').value='Active';await initializeAdmin();resetMovieForm();showMessage('Movie saved.');}catch(e){showMessage(e.message,"error");}finally{el('save-movie').disabled=false;}
});

document.getElementById("reset-movie").addEventListener("click",e=>{e.preventDefault();resetMovieForm();});

/* FOOD MANAGEMENT */

function renderFood(){
    foodTable.innerHTML=foodItems.map(item=>`<tr><td>${escapeHTML(item.name)}</td><td>Rs. ${Number(item.price).toLocaleString('en-PK')}</td><td><span>${Number(item.active)?'Active':'Archived'}</span> <button class="edit-btn" onclick="updateFoodPrice('${escapeHTML(item.id)}')">Edit Price</button> <button class="${Number(item.active)?'delete-btn':'edit-btn'}" onclick="setFoodActive('${escapeHTML(item.id)}',${Number(item.active)?0:1})">${Number(item.active)?'Archive':'Restore'}</button></td></tr>`).join('');
}
async function updateFoodPrice(id){
    const food=foodItems.find(x=>String(x.id)===String(id));if(!food)return;
    const answer=prompt('Enter new price for '+food.name,food.price);
    if(answer===null)return;
    const price=Number(answer);
    if(!Number.isFinite(price)||price<=0){showMessage('Please enter a valid price.','error');return;}
    await saveOperation('foodPrice',{id,price},'Food price updated.');
}
async function setFoodActive(id,active){
    if(!confirm(active?'Restore this item?':'Archive this item? Past food orders will be retained.'))return;
    await saveOperation('foodActive',{id,active},active?'Food restored.':'Food archived.');
}
/* CUSTOMER BOOKINGS */

function renderBookings() {


    const searchInput = document.getElementById("booking-search");
    const query = searchInput.value.toLowerCase().trim();

    const filtered = bookings.filter(booking => {
        return [
            booking.bookingId,
            booking.customerName,
            booking.customerPhone,
            booking.movieTitle, booking.branchName, booking.hallName, booking.paymentStatus
        ].some(value =>
            String(value || "").toLowerCase().includes(query)
        );
    });

    if (!filtered.length) {
        bookingTable.innerHTML =
            '<tr><td colspan="8">No bookings found.</td></tr>';
        return;
    }

    bookingTable.innerHTML = filtered.map(booking => `
        <tr>
            <td>${escapeHTML(booking.bookingId)}</td>
            <td>
                ${escapeHTML(booking.customerName)}
                <br>
                ${escapeHTML(booking.customerPhone)}
            </td>
            <td>${escapeHTML(booking.movieTitle)}<br><small>${escapeHTML(booking.branchName)} · ${escapeHTML(booking.hallName)}</small></td>
            <td>
                ${escapeHTML(booking.date)}
                <br>
                ${escapeHTML(booking.time)}
            </td>
            <td>
                ${(Array.isArray(booking.seats) ? booking.seats : [])
                    .map(seat => escapeHTML(seat)).join(", ")}
            </td>
            <td>Rs. ${Number(booking.total || 0)}</td>
            <td>${escapeHTML(booking.status)}<br><small>${escapeHTML(booking.paymentStatus)} · ${escapeHTML(booking.paymentMethod||'Legacy')}</small><br><small>${escapeHTML(booking.transactionRef||'')}</small></td>
            <td>
                ${booking.status==='Pending'&&booking.paymentStatus==='Pending'&&booking.paymentMethod==='Counter'? `<button class="edit-btn" onclick="markPaid('${escapeHTML(booking.bookingId)}')">Mark counter paid</button>`:''}
                ${["Confirmed","Pending"].includes(booking.status) ? `
                    <button class="cancel-btn"
                        onclick="cancelBooking('${escapeHTML(booking.bookingId)}')">
                        Cancel
                    </button>
                ` : "—"}
            </td>
        </tr>
    `).join("");
}

async function cancelBooking(id) {
    if (!confirm("Are you sure you want to cancel this booking?")) {
        return;
    }


    try{await api('cancel',{id});await initializeAdmin();showMessage('Booking cancelled.');}catch(e){showMessage(e.message,"error");}
}

document.getElementById("booking-search")
    .addEventListener("input", renderBookings);

// Branches, halls and showtimes use persistent MySQL records.
function options(id,values,placeholder=''){
    const select=el(id),old=select.value;
    select.innerHTML=(placeholder?`<option value="">${escapeHTML(placeholder)}</option>`:'')+values.map(v=>`<option value="${escapeHTML(v.value)}">${escapeHTML(v.label)}</option>`).join('');
    if(values.some(v=>String(v.value)===old))select.value=old;
}
function statusText(x){return Number(x.active)?'Active':'Inactive';}
let availabilityVersion=0, availability=null;
function showTimeLabel(value){
    const [h,m]=value.split(':').map(Number);
    return (h%12||12)+':'+String(m).padStart(2,'0')+' '+(h<12?'AM':'PM');
}
function screeningTimeRange(s){
    const start=showTimeLabel(s.time);
    if(!s.ends)return start;
    const endDate=s.ends.slice(0,10),end=showTimeLabel(s.ends.slice(11,16));
    return start+' – '+end+(endDate!==s.date?' (next day)':'');
}
function availabilityKey(){return [el('show-movie').value,el('show-hall').value,el('show-date').value,el('show-id').value].join('|');}
function isAvailableTime(time){
    return !!availability&&availability.key===availabilityKey()&&availability.ranges.some(r=>time>=r.start&&time<=r.end);
}
function checkSelectedTime(){
    const time=el('show-time').value,feedback=el('time-feedback');
    if(!availability||availability.key!==availabilityKey()){feedback.textContent='';return;}
    feedback.textContent=isAvailableTime(time)?'✓ This start time is available.':'Choose a start time from the available ranges above.';
    feedback.style.color=isAvailableTime(time)?'#75c987':'#ed9292';
}
function pickAvailableTime(time){el('show-time').value=time;checkSelectedTime();}
async function refreshAvailability(){
    const version=++availabilityVersion,key=availabilityKey(),movie=el('show-movie').value,hall=el('show-hall').value,date=el('show-date').value,id=el('show-id').value;
    availability=null;
    const message=el('availability-message'), ranges=el('available-ranges'), occupied=el('occupied-times');
    ranges.innerHTML='';occupied.innerHTML='';el('time-feedback').textContent='';el('duration-summary').textContent='';
    if(!movie||!hall||!date){message.textContent='Choose a movie, hall and date.';return;}
    message.textContent='Checking hall availability…';
    try{
        const r=await api('hallAvailability',{movie,hall,date,id});
        if(version!==availabilityVersion||key!==availabilityKey())return;
        availability={key,ranges:r.ranges};
        el('duration-summary').textContent=r.runtime?'Runtime: '+durationLabel(r.runtime)+' + 30m buffer = '+durationLabel(r.blockMinutes)+' reserved':'Runtime not entered — default 4h reservation.';
        message.textContent=r.reason||'Choose a start time within these ranges. Click a range to select its earliest time.';
        ranges.innerHTML=r.ranges.map(x=>`<button type="button" class="edit-btn" onclick="pickAvailableTime('${escapeHTML(x.start)}')" style="padding:8px 12px">${escapeHTML(showTimeLabel(x.start))}${x.start===x.end?'':' – '+escapeHTML(showTimeLabel(x.end))}</button>`).join('');
        occupied.innerHTML=r.busy.length?'<p class="admin-note">Existing screenings (reserved hall time)</p>'+r.busy.map(x=>`<p class="admin-note" style="margin:3px 0">• ${escapeHTML(x.date===date?'':x.date+' · ')}${escapeHTML(screeningTimeRange(x))} — ${escapeHTML(x.movieTitle)} · ${escapeHTML(durationLabel(x.blockMinutes))} reserved${Number(x.active)?'':' (inactive, slot retained)'}</p>`).join(''):'<p class="admin-note">No existing screenings affecting this day.</p>';
        checkSelectedTime();
    }catch(e){if(version===availabilityVersion)message.textContent=e.message;}
}
function renderOperations(){
    options('hall-branch',branches.map(b=>({value:b.id,label:b.name})));
    options('show-movie',movies.filter(m=>m.status==='Now Showing'||(m.status==='Upcoming'&&m.releaseDate)).map(m=>({value:m.id,label:m.name+(m.status==='Upcoming'?' (from '+m.releaseDate+')':'')})));
    options('show-hall',halls.filter(h=>Number(h.active)&&branches.some(b=>String(b.id)===String(h.branch)&&Number(b.active))).map(h=>({value:h.id,label:h.branchName+' / '+h.name})));
    options('show-filter-branch',branches.map(b=>({value:b.id,label:b.name})),'All branches');
    el('branch-table').innerHTML=branches.map(b=>`<tr><td>${escapeHTML(b.name)}</td><td>${statusText(b)}</td><td><button class="edit-btn" onclick="editBranch(${Number(b.id)})">Edit</button></td></tr>`).join('');
    el('hall-table').innerHTML=halls.map(h=>`<tr><td>${escapeHTML(h.branchName)}</td><td>${escapeHTML(h.name)}</td><td>${statusText(h)}</td><td><button class="edit-btn" onclick="editHall(${Number(h.id)})">Edit</button></td></tr>`).join('');
    el('branch-stats').innerHTML=branchStats.map(b=>`<tr><td>${escapeHTML(b.name)}</td><td>${Number(b.confirmed)}</td><td>${Number(b.pending)}</td><td>Rs. ${Number(b.revenue).toLocaleString('en-PK')}</td></tr>`).join('');
    el('failed-table').innerHTML=failedPayments.map(p=>`<tr><td>${escapeHTML(p.transactionRef)}</td><td>${escapeHTML(p.method)}</td><td>Rs. ${Number(p.amount)}</td><td>${escapeHTML(p.created)}</td></tr>`).join('')||'<tr><td colspan="4">No declined demo payments.</td></tr>';
    renderShows();
    refreshAvailability();
}
function renderShows(){
    const date=el('show-filter-date').value,branch=el('show-filter-branch').value;
    const matches=showtimes.filter(s=>(!date||s.date===date)&&(!branch||String(s.branch)===branch));
    el('show-table').innerHTML=matches.map(s=>`<tr><td>${escapeHTML(s.movieTitle)}</td><td>${escapeHTML(s.branchName)} / ${escapeHTML(s.hallName)}</td><td>${escapeHTML(s.date)} · ${escapeHTML(screeningTimeRange(s))} · ${escapeHTML(durationLabel(s.blockMinutes))} reserved</td><td>${statusText(s)}</td><td><button class="edit-btn" onclick="editShow(${Number(s.id)})">Edit</button><button class="edit-btn" onclick="toggleShow(${Number(s.id)},${Number(s.active)?0:1})">${Number(s.active)?'Deactivate':'Activate'}</button></td></tr>`).join('')||'<tr><td colspan="5">No showtimes for this filter.</td></tr>';
}
function resetBranch(){el('branch-form').reset();el('branch-id').value='';}
function resetHall(){el('hall-form').reset();el('hall-id').value='';el('hall-branch').disabled=false;}
function resetShow(){el('show-form').reset();el('show-id').value='';el('show-date').value=localDate(1);refreshAvailability();}
function editBranch(id){
    const b=branches.find(x=>Number(x.id)===id);if(!b)return;
    el('branch-id').value=b.id;el('branch-name').value=b.name;el('branch-active').value=b.active;
    el('branch-form').scrollIntoView({behavior:'smooth'});
}
function editHall(id){
    const h=halls.find(x=>Number(x.id)===id);if(!h)return;
    el('hall-id').value=h.id;el('hall-branch').value=h.branch;el('hall-branch').disabled=true;
    el('hall-name').value=h.name;el('hall-active').value=h.active;
    el('hall-form').scrollIntoView({behavior:'smooth'});
}
function editShow(id){
    const s=showtimes.find(x=>Number(x.id)===id);if(!s)return;
    el('show-id').value=s.id;el('show-movie').value=s.movie;el('show-hall').value=s.hall;el('show-date').value=s.date;el('show-time').value=s.time;
    refreshAvailability();
    el('show-form').scrollIntoView({behavior:'smooth'});
}
async function saveOperation(action,data,message,reset,form){
    const button=form?.querySelector('button[type=submit]');if(button)button.disabled=true;
    try{await api(action,data);if(reset)reset();await initializeAdmin();showMessage(message);}
    catch(e){showMessage(e.message,"error");if(action==='saveShow')refreshAvailability();}
    finally{if(button)button.disabled=false;}
}
el('branch-form').addEventListener('submit',e=>{e.preventDefault();saveOperation('saveBranch',{id:el('branch-id').value,name:el('branch-name').value,active:el('branch-active').value},'Branch saved.',resetBranch,e.currentTarget);});
el('hall-form').addEventListener('submit',e=>{e.preventDefault();saveOperation('saveHall',{id:el('hall-id').value,branch:el('hall-branch').value,name:el('hall-name').value,active:el('hall-active').value},'Hall saved.',resetHall,e.currentTarget);});
el('show-form').addEventListener('submit',e=>{e.preventDefault();if(!isAvailableTime(el('show-time').value)){checkSelectedTime();showMessage('Choose a verified available start time first.','error');return;}const date=el('show-date').value;el('show-filter-date').value=date;saveOperation('saveShow',{id:el('show-id').value,movie:el('show-movie').value,hall:el('show-hall').value,date,time:el('show-time').value},'Showtime saved.',resetShow,e.currentTarget);});
el('branch-reset').addEventListener('click',resetBranch);
el('hall-reset').addEventListener('click',resetHall);
el('show-reset').addEventListener('click',resetShow);
for(const field of ['show-date','show-hall','show-movie'])el(field).addEventListener('change',refreshAvailability);
el('show-time').addEventListener('input',checkSelectedTime);
el('show-filter-date').addEventListener('change',renderShows);
el('show-filter-branch').addEventListener('change',renderShows);
el('show-date').min=localDate();el('show-date').value=localDate(1);el('show-filter-date').value=localDate(1);
async function toggleShow(id,active){if(confirm(active?'Activate this showtime?':'Deactivate this showtime?'))await saveOperation('toggleShow',{id,active},'Showtime status updated.');}
async function markPaid(id){if(confirm('Record simulated counter payment? No real money is processed.'))await saveOperation('markPaid',{id},'Counter payment recorded.');}
async function initializeAdmin(){
    try{
        const r=await api('admin');
        movies=r.movies;foodItems=r.food;bookings=r.bookings;branches=r.branches;halls=r.halls;showtimes=r.showtimes;branchStats=r.branchStats;failedPayments=r.failedPayments;
        el('movie-category').innerHTML=r.categories.map(c=>`<option>${escapeHTML(c)}</option>`).join('');
        renderMovies();renderFood();renderBookings();updateDashboard();renderOperations();
    }catch(e){showMessage(e.message,"error");}
}
el('movie-runtime').required=true;
initializeAdmin();
el("logout-btn").addEventListener("click",()=>{if(confirm("Log out of admin?"))logout();});
async function logout(){try{await api('logout');location.href='admin-login.html';}catch(e){showMessage(e.message,"error");}}
