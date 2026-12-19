let movies=[], foodItems=[], bookings=[], taken=[];
let serverToday="", scheduleRows=[],scheduleMovieId="",scheduleVersion=0;
let selectedCategory = "All";
let selectedMovie = null;
let selectedSeats = [];
let branches=[], halls=[], availableShows=[], historyResults=[];
let seatReady=false, submitting=false, requestVersion=0;
const el=id=>document.getElementById(id);
const currentShow=()=>availableShows.find(x=>String(x.id)===el('show-time').value);
function setOptions(id, options, placeholder, preferred='') {
    const select=el(id);
    select.innerHTML=options.length?options.map(x=>`<option value="${escapeHTML(x.value)}" ${x.disabled?"disabled":""}>${escapeHTML(x.label)}</option>`).join(''):`<option value="">${escapeHTML(placeholder)}</option>`;
    select.disabled=!options.some(x=>!x.disabled);
    const first=options.find(x=>!x.disabled); if(first)select.value=String(first.value);
    if(options.some(x=>!x.disabled&&String(x.value)===String(preferred))) select.value=String(preferred);
}
function tomorrowDate() {
    const date=new Date(); date.setDate(date.getDate()+1);
    return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function invalidateSeats() {
    requestVersion++; seatReady=false; selectedSeats=[]; taken=[];
    el('seat-container').innerHTML='';
    updateTotal();
}

const movieContainer = document.getElementById("movie-container");
const upcomingContainer = document.getElementById("upcoming-container");
const foodContainer = document.getElementById("food-container");
const modal = document.getElementById("booking-modal");

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&":"&amp;", "<":"&lt;", ">":"&gt;",
        '"':"&quot;", "'":"&#039;"
    })[char]);
}

function formatPrice(amount){return Number(amount||0).toLocaleString('en-PK',{maximumFractionDigits:2});}
function renderMovies() {

    renderUpcomingMovies();
    const searchInput = document.getElementById("movie-search");
    const searchText = searchInput.value.toLowerCase().trim();

    const availableMovies = movies.filter(movie => {
        const matchesCategory =
            selectedCategory === "All" ||
            movie.category === selectedCategory;

        const matchesSearch =
            movie.name.toLowerCase().includes(searchText);

        return movie.status === "Now Showing" &&
               matchesCategory &&
               matchesSearch;
    });

    const recent=availableMovies.filter(movie=>movie.releaseDate&&serverToday&&movie.releaseDate<=serverToday&&((Date.parse(serverToday)-Date.parse(movie.releaseDate))/86400000)<=30);
    el('recent-section').hidden=!recent.length;
    el('recent-container').innerHTML=recent.map(movie=>movieCard(movie,true)).join('');
    const others=availableMovies.filter(movie=>!recent.includes(movie));
    movieContainer.innerHTML=others.map(movie=>movieCard(movie,false)).join('')||(!recent.length?'<p>No movies found.</p>':'');
}
function posterFallback(img){
    const source=img.parentElement.querySelector('source');
    if(source){source.remove();return;}
    img.onerror=null;img.src='poster-placeholder.svg';
}
function posterMarkup(movie,featured=false){
    const banner=featured&&movie.desktopImage;
    const desktopUrl=banner?banner.split('/').map(encodeURIComponent).join('/'):'';
    return `<picture class="movie-picture ${banner?'has-desktop-poster':''}">${banner?`<source media="(min-width: 601px)" srcset="${escapeHTML(desktopUrl)}">`:''}<img src="${escapeHTML(movie.image||'poster-placeholder.svg')}" alt="${escapeHTML(movie.name)}" loading="lazy" onerror="posterFallback(this)"></picture>`;
}
function movieRuntime(movie){
    const n=Number(movie.runtime);
    if(!Number.isInteger(n)||n<=0)return '';
    return ' · '+(Math.floor(n/60)?Math.floor(n/60)+'h ':'')+(n%60?n%60+'m':'');
}
function movieCard(movie,featured=false){
    return `<div class="movie-card">
        <button type="button" class="poster-link" aria-label="View showtimes for ${escapeHTML(movie.name)}" onclick="openSchedule('${escapeHTML(movie.id)}')">
            ${posterMarkup(movie,featured)}
        </button>
        <div class="movie-info">
            <h3><button type="button" class="movie-title-btn" onclick="openSchedule('${escapeHTML(movie.id)}')">${escapeHTML(movie.name)}</button></h3>
            <p>${escapeHTML(movie.category)}${movieRuntime(movie)}</p>
            <p class="movie-price">Rs. ${formatPrice(movie.price)}</p>
            <button type="button" class="gold-button" onclick="openSchedule('${escapeHTML(movie.id)}')">View Showtimes</button>
        </div>
    </div>`;
}
function displayDay(day){return new Date(day+'T12:00:00').toLocaleDateString('en-PK',{weekday:'short',day:'numeric',month:'short',year:'numeric'});}
async function openSchedule(movieId){
    const movie=movies.find(x=>String(x.id)===String(movieId));if(!movie)return;
    const version=++scheduleVersion;scheduleMovieId=String(movie.id);scheduleRows=[];
    el('schedule-title').textContent=movie.name;
    el('schedule-summary').textContent='Loading showtimes…';el('movie-schedule').innerHTML='';
    el('schedule-modal').classList.add('show');document.body.style.overflow='hidden';
    el('close-schedule').focus();
    try{
        const result=await api('schedule',{movie:movie.id});
        if(version!==scheduleVersion)return;
        if(movie.status!==result.status){movie.status=result.status;renderMovies();}
        scheduleRows=result.showtimes;
        const dates=[...new Set(scheduleRows.map(s=>s.date))];
        const released=result.status==='Now Showing';
        const releaseInfo=result.releaseDate?'Release: '+displayDay(result.releaseDate)+'. ':'';
        el('schedule-summary').textContent=releaseInfo+(dates.length?dates.length+' scheduled day'+(dates.length===1?'':'s')+' · '+scheduleRows.length+' screening'+(scheduleRows.length===1?'':'s')+(released?'':' · Booking opens on release day'):'No future screenings scheduled yet.');
        el('movie-schedule').innerHTML=dates.map(date=>`<section class="schedule-day"><h3>${escapeHTML(displayDay(date))}</h3>${scheduleRows.map((show,i)=>show.date===date?`<div class="schedule-row"><div><strong>${escapeHTML(show.branchName)} · ${escapeHTML(show.hallName)}</strong><p>${escapeHTML(show.timeLabel)}</p></div>${released?`<button type="button" class="gold-button" onclick="bookSchedule(${i})">Book Now</button>`:'<span class="schedule-note">Coming soon</span>'}</div>`:'').join('')}</section>`).join('');
    }catch(e){if(version===scheduleVersion)el('schedule-summary').textContent=e.message;}
}
function closeSchedule(){scheduleVersion++;el('schedule-modal').classList.remove('show');document.body.style.overflow='';}
function bookSchedule(index){const s=scheduleRows[index];if(!s)return;closeSchedule();openBooking(scheduleMovieId,s);}
el('close-schedule').addEventListener('click',closeSchedule);
el('schedule-modal').addEventListener('click',e=>{if(e.target===el('schedule-modal'))closeSchedule();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el('schedule-modal').classList.contains('show'))closeSchedule();});

/* =========================================
   9. UPCOMING MOVIES
========================================= */

function renderUpcomingMovies() {

    const upcomingMovies = movies.filter(
        movie => movie.status === "Upcoming"
    );

    if (!upcomingMovies.length) {
        upcomingContainer.innerHTML =
            "<p>No upcoming movies currently.</p>";
        return;
    }

    upcomingContainer.innerHTML = upcomingMovies.map(movie => `
        <div class="upcoming-card">

            <button type="button" class="poster-link" aria-label="View showtimes for ${escapeHTML(movie.name)}" onclick="openSchedule('${escapeHTML(movie.id)}')">${posterMarkup(movie,true)}</button>

            <div class="upcoming-info">

                <span class="upcoming-badge">
                    ${movie.releaseDate?'Releases '+escapeHTML(displayDay(movie.releaseDate)):'Coming Soon'}
                </span>

                <h3><button type="button" class="movie-title-btn" onclick="openSchedule('${escapeHTML(movie.id)}')">${escapeHTML(movie.name)}</button></h3>

                <p>${escapeHTML(movie.category)}${movieRuntime(movie)}</p>

                <p class="movie-price">
                    Rs. ${formatPrice(movie.price)}
                </p>
                <button type="button" class="gold-button" onclick="openSchedule('${escapeHTML(movie.id)}')">View Showtimes</button>
            </div>
        </div>
    `).join("");
}


function renderFood() {

    if (!foodItems.length) {
        foodContainer.innerHTML =
            "<p>No food items available.</p>";
        return;
    }

    foodContainer.innerHTML = foodItems.map(item => `
        <div class="food-card">

            <h3>${escapeHTML(item.name)}</h3>

            <p>Rs. ${formatPrice(item.price)}</p>

        </div>
    `).join("");
}


async function openBooking(movieId,preferredShow=null) {

    selectedMovie = movies.find(movie => movie.id === movieId);

    if (!selectedMovie) return;

    if (selectedMovie.status === "Upcoming") {
        alert("This movie is coming soon!");
        return;
    }

    selectedSeats = [];
    document.getElementById("booking-movie-title").textContent = selectedMovie.name;
    document.getElementById("booking-movie-price").textContent =
        "Ticket Price: Rs. " + formatPrice(selectedMovie.price);

    const dateInput = document.getElementById("booking-date");
    const today = new Date();
    const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
        .toISOString().slice(0, 10);

    dateInput.min = localToday;
    dateInput.value = preferredShow?.date||tomorrowDate();

    document.getElementById("customer-name").value = "";
    document.getElementById("customer-phone").value = "";
    document.getElementById("booking-message").textContent = "";

    el('payment-method').value='JazzCash';
    el('payment-outcome').value='success';
    updatePaymentUI();
    renderBookingFood();
    invalidateSeats();
    modal.classList.add("show");
    document.body.style.overflow="hidden";
    await loadShows(preferredShow);
}

function getTakenSeats(){return taken;}
async function loadShows(preferredShow=null){
    const movie=selectedMovie.id, date=el('booking-date').value;
    const preferred=preferredShow?.branch||el('branch-select').value;
    invalidateSeats();
    const version=requestVersion;
    availableShows=[];
    setOptions('branch-select',[],'Loading branches…');
    setOptions('hall-select',[],'Select a branch');
    setOptions('show-time',[],'Select a hall');
    el('schedule-message').textContent='Finding scheduled screenings…';
    try {
        const result=await api('shows',{movie,date});
        if(version!==requestVersion)return;
        availableShows=result.showtimes;
        const branchOptions=branches.map(b=>({value:b.id,label:b.name,disabled:!availableShows.some(s=>String(s.branch)===String(b.id))})).map(b=>({...b,label:b.label+(b.disabled?' — no screening':'')})).sort((a,b)=>Number(a.disabled)-Number(b.disabled));
        setOptions('branch-select',branchOptions,'No branches scheduled',preferred);
        if(!branchOptions.some(b=>!b.disabled)) {
            el('schedule-message').textContent='No screenings for this movie on this date. Choose another date.';
            return;
        }
        el('schedule-message').textContent='Choose a branch, hall and available time.';
        await updateHalls(preferredShow);
    } catch(e) { if(version===requestVersion)el('schedule-message').textContent=e.message; }
}
async function updateHalls(preferredShow=null){
    const matches=availableShows.filter(s=>String(s.branch)===el('branch-select').value);
    const hallOptions=halls.filter(h=>String(h.branch)===el('branch-select').value).map(h=>({value:h.id,label:h.name,disabled:!matches.some(s=>String(s.hall)===String(h.id))})).map(h=>({...h,label:h.label+(h.disabled?' — unavailable':'')})).sort((a,b)=>Number(a.disabled)-Number(b.disabled));
    setOptions('hall-select',hallOptions,'No halls scheduled',preferredShow?.hall||el('hall-select').value);
    await updateTimes(preferredShow);
}
async function updateTimes(preferredShow=null){
    const matches=availableShows.filter(s=>String(s.branch)===el('branch-select').value&&String(s.hall)===el('hall-select').value);
    setOptions('show-time',matches.map(s=>({value:s.id,label:s.timeLabel})),'No times scheduled',preferredShow?.id||el('show-time').value);
    if(preferredShow?.id&&!matches.some(s=>String(s.id)===String(preferredShow.id)))el('schedule-message').textContent='That screening changed. Please check the selected time before booking.';
    await refreshSeats();
}
async function refreshSeats(){
    invalidateSeats();
    const version=requestVersion, show=currentShow();
    if(!show)return;
    try{
        const result=await api('seats',{showtime:show.id});
        if(version!==requestVersion)return;
        taken=result.seats; seatReady=true; renderSeats(); updateTotal();
    }catch(e){if(version===requestVersion)el('booking-message').textContent=e.message;}
}
function renderSeats() {
    const container = document.getElementById("seat-container");
    const takenSeats = getTakenSeats();
    const seatNames = [];

    for (const row of ["A","B","C","D"]) {
        for (let col = 1; col <= 8; col++) {
            seatNames.push(row + col);
        }
    }

    container.innerHTML = seatNames.map(seat => {
        const booked = takenSeats.includes(seat);
        const selected = selectedSeats.includes(seat);

        return `
            <button class="seat ${booked ? "booked" : ""} ${selected ? "selected" : ""}"
                ${booked ? "disabled" : ""}
                onclick="toggleSeat('${seat}')">${seat}</button>
        `;
    }).join("");
}

function toggleSeat(seat) {
    if(!seatReady || submitting || taken.includes(seat)) return;
    if (selectedSeats.includes(seat)) {
        selectedSeats = selectedSeats.filter(item => item !== seat);
    } else {
        selectedSeats.push(seat);
    }

    renderSeats();
    updateTotal();
}

function renderBookingFood(){
    el('booking-food').innerHTML=foodItems.map(item=>`<div class="food-choice"><div><strong>${escapeHTML(item.name)}</strong><p class="food-unit">Rs. ${formatPrice(item.price)} each</p></div><div class="food-count-row"><div class="food-stepper"><button type="button" class="food-minus" aria-label="Remove one ${escapeHTML(item.name)}" disabled>−</button><output class="food-quantity" data-id="${escapeHTML(item.id)}" aria-live="polite">0</output><button type="button" class="food-plus" aria-label="Add one ${escapeHTML(item.name)}">+</button></div><strong class="food-subtotal">Rs. 0</strong></div></div>`).join('');
    document.querySelectorAll('.food-choice').forEach(row=>{
        const qty=row.querySelector('.food-quantity'),minus=row.querySelector('.food-minus'),plus=row.querySelector('.food-plus');
        const item=foodItems.find(f=>String(f.id)===qty.dataset.id);
        function change(delta){
            if(submitting)return;
            const next=Math.max(0,Math.min(20,Number(qty.textContent)+delta));
            qty.textContent=String(next);minus.disabled=next===0;plus.disabled=next===20;
            row.querySelector('.food-subtotal').textContent='Rs. '+formatPrice(next*item.price);updateTotal();
        }
        minus.addEventListener('click',()=>change(-1));plus.addEventListener('click',()=>change(1));
    });
}
function getFoodOrder(){
    return Array.from(document.querySelectorAll('.food-quantity')).map(x=>({id:x.dataset.id,quantity:Number(x.textContent)})).filter(x=>x.quantity>0);
}
function calculateFoodTotal(){
    return getFoodOrder().reduce((sum,x)=>sum+Number(foodItems.find(f=>String(f.id)===String(x.id))?.price||0)*x.quantity,0);
}
function updateTotal() {
    const ticketTotal = selectedMovie ? selectedSeats.length * selectedMovie.price : 0;
    const foodTotal = calculateFoodTotal();

    document.getElementById("ticket-total").textContent = "Rs. "+formatPrice(ticketTotal);
    document.getElementById("food-total").textContent = "Rs. "+formatPrice(foodTotal);
    document.getElementById("grand-total").textContent = "Rs. "+formatPrice(ticketTotal+foodTotal);
    el('confirm-booking').disabled=!seatReady||submitting||!selectedSeats.length;
}
function updatePaymentUI(){
    const counter=el('payment-method').value==='Counter';
    el('payment-outcome-group').hidden=counter;
    el('confirm-booking').textContent=counter?'Reserve & Pay at Counter':'Pay & Confirm Booking';
}

async function confirmBooking() {
    const name = document.getElementById("customer-name").value.trim();
    const phone = document.getElementById("customer-phone").value.trim();
    const date = document.getElementById("booking-date").value;
    const show = currentShow();
    const message = document.getElementById("booking-message");

    if (!name || !phone || !date) {
        message.textContent = "Please complete all customer details.";
        return;
    }

    if (!/^[0-9+\-\s]{7,15}$/.test(phone)) {
        message.textContent = "Please enter a valid phone number.";
        return;
    }

    if (!show || !seatReady || selectedSeats.length === 0) {
        message.textContent = "Please select at least one seat.";
        return;
    }

    const today = new Date();
    const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
        .toISOString().slice(0, 10);

    if (date < localToday) {
        message.textContent = "Please select today or a future date.";
        return;
    }


    if(submitting)return;
    submitting=true; updateTotal(); message.textContent='Processing demo checkout…';
    try {
        const food=getFoodOrder();
        const r=await api('book',{name,phone,showtime:show.id,seats:[...selectedSeats],food,paymentMethod:el('payment-method').value,outcome:el('payment-outcome').value});
        modal.classList.remove('show'); document.body.style.overflow='';
        selectedSeats=[]; seatReady=false;
        el('booking-search').value=phone;
        await findBookings();
        el('my-bookings').scrollIntoView({behavior:'smooth'});
        el('booking-notice').textContent=`${r.status==='Pending'?'Reservation created — pay at counter':'Demo payment successful'}! Booking ${r.bookingId} · Rs. ${r.total} · ${r.transactionRef}`;
    }catch(e){
        message.textContent=e.message;
        if(!e.message.includes('Demo payment declined'))await refreshSeats();
    }finally{submitting=false;updateTotal();}
}

async function findBookings() {
    const phone = document.getElementById("booking-search").value.trim();
    const history = document.getElementById("booking-history");

    if (!phone) {
        history.innerHTML = "<p>Please enter your phone number.</p>";
        return;
    }

    let results; try{results=(await api('history',{phone})).bookings;}catch(e){history.textContent=e.message;return;}

    if (!results.length) {
        history.innerHTML = "<p>No bookings found for this phone number.</p>";
        return;
    }

    historyResults=results;
    history.innerHTML = results.map((booking,i) => `
        <div class="booking-card">
            <h3>${escapeHTML(booking.movieTitle)}</h3>
            <p>Booking ID: ${escapeHTML(booking.bookingId)}</p>
            <p>Date: ${escapeHTML(booking.date)} | Time: ${escapeHTML(booking.time)}</p>
            <p>Branch: ${escapeHTML(booking.branchName)} · ${escapeHTML(booking.hallName)}</p>
            <p>Seats: ${booking.seats.map(escapeHTML).join(", ")}</p>
            <p>Food: ${booking.food.map(f=>escapeHTML(f.name)+' × '+Number(f.quantity)).join(', ')||'None'}</p>
            <p>Total: Rs. ${Number(booking.total)}</p>
            <p>Status: ${escapeHTML(booking.status)} · Payment: ${escapeHTML(booking.paymentStatus)}</p>
            <p>${escapeHTML(booking.paymentMethod||'Legacy booking')} ${escapeHTML(booking.transactionRef||'')}</p>
            <button class="gold-button" onclick="printTicket(${i})">Print ticket / receipt</button>
        </div>
    `).join("");
}

function printTicket(index){
    const b=historyResults[index]; if(!b)return;
    const w=window.open('','_blank','width=650,height=720');
    if(!w){alert('Allow popups to print the receipt.');return;}
    w.document.write(`<!doctype html><html><head><title>CineSphere ticket</title><style>body{font:16px Arial;color:#222;margin:35px}main{border:1px solid #999;padding:25px;max-width:520px;margin:auto}h1{margin:0;color:#30254d}h2{border-bottom:1px solid #ccc;padding-bottom:12px}p{margin:9px 0}.notice{background:#eee;padding:10px}button{margin-top:20px;padding:12px}@media print{button{display:none}}</style></head><body><main><h1>CineSphere</h1><p>Demo cinema ticket / receipt</p><h2>${escapeHTML(b.movieTitle)}</h2><p><b>Booking ID:</b> ${escapeHTML(b.bookingId)}</p><p><b>Branch / Hall:</b> ${escapeHTML(b.branchName)} / ${escapeHTML(b.hallName)}</p><p><b>Date and time:</b> ${escapeHTML(b.date)} · ${escapeHTML(b.time)}</p><p><b>Seats:</b> ${b.seats.map(escapeHTML).join(', ')}</p><p><b>Food:</b> ${b.food.map(f=>escapeHTML(f.name)+' × '+Number(f.quantity)).join(', ')||'None'}</p><p>Ticket total: Rs. ${Number(b.ticketTotal)} · Food total: Rs. ${Number(b.foodTotal)}</p><h2>Total: Rs. ${Number(b.total)}</h2><p><b>Booking:</b> ${escapeHTML(b.status)}</p><p><b>Payment:</b> ${escapeHTML(b.paymentStatus)} · ${escapeHTML(b.paymentMethod||'Legacy')}</p><p><b>Reference:</b> ${escapeHTML(b.transactionRef||'Not recorded')}</p><p class="notice">Classroom demonstration only. No real payment processed.</p><button onclick="window.print()">Print / Save PDF</button></main></body></html>`);
    w.document.close();
}
document.getElementById("category-buttons").addEventListener("click", event => {
    if (!event.target.classList.contains("category-btn")) return;

    document.querySelectorAll(".category-btn").forEach(button =>
        button.classList.remove("active")
    );

    event.target.classList.add("active");
    selectedCategory = event.target.dataset.category;
    renderMovies();
});

document.getElementById("movie-search").addEventListener("input", renderMovies);

document.getElementById("close-modal").addEventListener("click", () => {
    if(!submitting){modal.classList.remove("show");document.body.style.overflow="";}
});

modal.addEventListener("click", event => {
    if (event.target === modal && !submitting){modal.classList.remove("show");document.body.style.overflow="";}
});

el("booking-date").addEventListener("change", loadShows);
el('branch-select').addEventListener('change',updateHalls);
el('hall-select').addEventListener('change',updateTimes);
el('payment-method').addEventListener('change',updatePaymentUI);
document.getElementById("show-time").addEventListener("change", refreshSeats);
document.getElementById("confirm-booking").addEventListener("click", confirmBooking);
document.getElementById("find-bookings").addEventListener("click", findBookings);

async function load(){try{const r=await api('catalog');movies=r.movies;serverToday=r.today||new Date().toISOString().slice(0,10);foodItems=r.food;branches=r.branches;halls=r.halls;document.getElementById('category-buttons').innerHTML=['All',...r.categories.filter(c=>r.movies.some(m=>m.category===c))].map(c=>`<button class="category-btn ${c==='All'?'active':''}" data-category="${escapeHTML(c)}">${escapeHTML(c)}</button>`).join('');renderMovies();renderFood();}catch(e){movieContainer.textContent=e.message;}} load();
