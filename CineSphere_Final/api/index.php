<?php
require __DIR__.'/config.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
session_start();
date_default_timezone_set('Asia/Karachi');
function fail($message,$code=400) {
    global $db,$newPosterPaths;
    foreach($newPosterPaths??[] as $path) @unlink($path);
    if(isset($db) && $db->inTransaction()) $db->rollBack();
    http_response_code($code);
    echo json_encode(['success'=>false,'message'=>$message]);
    exit;
}
function query($sql,$args=[]) {
    global $db;
    $s=$db->prepare($sql); $s->execute($args); return $s;
}
function rows($sql,$args=[]) { return query($sql,$args)->fetchAll(PDO::FETCH_ASSOC); }
function one($sql,$args=[]) { return query($sql,$args)->fetch(PDO::FETCH_ASSOC); }
function id($x) {
    if(!is_scalar($x)||!ctype_digit((string)$x)||(int)$x<1) fail('Invalid ID.');
    return (int)$x;
}
function price($x) {
    if(!is_numeric($x)||$x<=0||$x>1000000) fail('Invalid price.');
    return round((float)$x,2);
}
function field($x,$max) {
    if(!is_string($x)||trim($x)===''||strlen($x)>$max) fail('Invalid text field.');
    return trim($x);
}
function active($x) {
    if(!in_array($x,[0,1,'0','1'],true)) fail('Invalid status.');
    return (int)$x;
}
function syncReleases() {
    query("UPDATE MOVIE SET Movie_Status='Now Showing' WHERE Movie_Status='Upcoming' AND Release_Date IS NOT NULL AND Release_Date<=?",[date('Y-m-d')]);
}
function validDate($d) {
    if(!is_string($d)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$d)) return false;
    $dt=DateTime::createFromFormat('!Y-m-d',$d);
    return $dt && $dt->format('Y-m-d')===$d;
}
function storePoster($data) {
    global $newPosterPaths;
    if(!is_string($data)||!preg_match('~^data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$~D',$data,$m)||strlen($m[2])>5592408) fail('Choose a JPG, PNG or WebP poster under 4 MB.');
    $raw=base64_decode($m[2],true);
    if($raw===false||strlen($raw)>4194304) fail('Poster exceeds 4 MB.');
    $info=@getimagesizefromstring($raw);
    $types=['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'];
    if(!$info||!isset($types[$info['mime']])||$info['mime']!=='image/'.$m[1]||$info[0]>6000||$info[1]>6000) fail('Invalid poster image (maximum 6000 px each side).');
    $filename=bin2hex(random_bytes(16)).'.'.$types[$info['mime']];
    $dir=dirname(__DIR__).'/uploads';
    if(!is_dir($dir)||!is_writable($dir)) fail('Cannot save poster. Check the uploads folder permissions.');
    if(file_put_contents($dir.'/'.$filename,$raw,LOCK_EX)!==strlen($raw)){@unlink($dir.'/'.$filename);fail('Cannot save poster.');}
    $newPosterPaths[]=$dir.'/'.$filename;
    return 'uploads/'.$filename;
}
function runtimeBlock($runtime) { return $runtime===null?240:(int)$runtime+30; }
// Cinema is open 11:00 to 05:00 the following morning, Pakistan local time.
// The entire reserved block (including the buffer) must finish by closing.
function withinCinemaHours($start,$duration) {
    $minute=(int)date('G',$start)*60+(int)date('i',$start);
    if($minute>=660) return $minute+$duration<=1740;
    return $minute<300&&$minute+$duration<=300;
}

function catalog($admin=false) {
    return [
        'movies'=>rows("SELECT CAST(m.Movie_ID AS CHAR) id,m.Movie_Name name,c.Category_Name category,m.Ticket_Price price,m.Movie_Image image,m.Desktop_Image desktopImage,m.Movie_Status status,m.Release_Date releaseDate,m.Runtime_Minutes runtime FROM MOVIE m JOIN CATEGORY c ON c.Category_id=m.Category_ID ".($admin?'':"WHERE m.Movie_Status IN ('Now Showing','Upcoming')").' ORDER BY m.Release_Date DESC,m.Movie_ID'),
        'today'=>date('Y-m-d'),
         'food'=>rows('SELECT CAST(Food_ID AS CHAR) id,Food_Name name,Food_Price price,Is_Active active FROM FOOD_ITEM '.($admin?'':'WHERE Is_Active=1').' ORDER BY Food_ID'),
        'categories'=>array_column(rows('SELECT Category_Name FROM CATEGORY ORDER BY Category_id'),'Category_Name'),
        'branches'=>rows('SELECT Branch_ID id,Branch_Name name,Is_Active active FROM BRANCH '.($admin?'':'WHERE Is_Active=1').' ORDER BY Branch_ID'),
        'halls'=>rows('SELECT h.Hall_ID id,h.Branch_ID branch,h.Hall_Name name,h.Is_Active active,b.Branch_Name branchName FROM HALL h JOIN BRANCH b ON b.Branch_ID=h.Branch_ID '.($admin?'':'WHERE h.Is_Active=1 AND b.Is_Active=1').' ORDER BY h.Branch_ID,h.Hall_ID')
    ];
}
function showtimeSelect() {
    return "SELECT s.Showtime_ID id,s.Movie_ID movie,s.Hall_ID hall,s.Show_Date date,s.Block_Minutes blockMinutes,TIMESTAMPADD(MINUTE,s.Block_Minutes,TIMESTAMP(s.Show_Date,s.Show_Time)) ends,TIME_FORMAT(s.Show_Time,'%H:%i') time,TIME_FORMAT(s.Show_Time,'%h:%i %p') timeLabel,s.Is_Active active,h.Branch_ID branch,h.Hall_Name hallName,b.Branch_Name branchName,m.Movie_Name movieTitle FROM SHOWTIME s JOIN HALL h ON h.Hall_ID=s.Hall_ID JOIN BRANCH b ON b.Branch_ID=h.Branch_ID JOIN MOVIE m ON m.Movie_ID=s.Movie_ID ";
}
function nowParts() { return [date('Y-m-d'),date('H:i:s')]; }
function futureFilter() { return '(s.Show_Date>? OR (s.Show_Date=? AND s.Show_Time>?))'; }
function futureArgs() { [$day,$time]=nowParts(); return [$day,$day,$time]; }
function bookings($phone=null) {
    $r=rows("SELECT b.Booking_ID,CONCAT('CS',b.Booking_ID) bookingId,c.Customer_Name customerName,c.Phone customerPhone,m.Movie_Name movieTitle,s.Show_Date date,TIME_FORMAT(s.Show_Time,'%h:%i %p') time,h.Hall_Name hallName,br.Branch_Name branchName,b.Ticket_Total ticketTotal,b.Food_Total foodTotal,b.Grand_Total total,b.Booking_Status status,p.Payment_Method paymentMethod,COALESCE(p.Payment_Status,'Not recorded') paymentStatus,p.Transaction_Ref transactionRef FROM BOOKING b JOIN CUSTOMER c ON c.Customer_id=b.Customer_ID JOIN SHOWTIME s ON s.Showtime_ID=b.Showtime_ID JOIN MOVIE m ON m.Movie_ID=s.Movie_ID JOIN HALL h ON h.Hall_ID=s.Hall_ID JOIN BRANCH br ON br.Branch_ID=h.Branch_ID LEFT JOIN PAYMENT p ON p.Booking_ID=b.Booking_ID ".($phone===null?'':'WHERE c.Phone=?').' ORDER BY b.Booking_ID DESC',$phone===null?[]:[$phone]);
    foreach($r as &$b) {
        $b['seats']=array_column(rows('SELECT Seat_Number FROM BOOKING_SEAT WHERE Booking_ID=? ORDER BY Seat_Number',[$b['Booking_ID']]),'Seat_Number');
        $b['food']=rows('SELECT f.Food_Name name,bf.Quantity quantity,bf.Unit_Price unitPrice,bf.Subtotal subtotal FROM BOOKING_FOOD bf JOIN FOOD_ITEM f ON f.Food_ID=bf.Food_ID WHERE bf.Booking_ID=?',[$b['Booking_ID']]);
        unset($b['Booking_ID']);
        if($phone!==null) unset($b['customerName'],$b['customerPhone']);
    }
    return $r;
}
function taken($sid) {
    return array_column(rows("SELECT bs.Seat_Number FROM BOOKING_SEAT bs JOIN BOOKING b ON b.Booking_ID=bs.Booking_ID WHERE bs.Showtime_ID=? AND b.Booking_Status IN ('Confirmed','Pending')",[$sid]),'Seat_Number');
}
function availableShow($sid,$lock=false) {
    $s=one("SELECT s.*,m.Movie_Name,m.Ticket_Price,m.Movie_Status,m.Release_Date,h.Hall_Name,h.Is_Active hallActive,b.Branch_Name,b.Is_Active branchActive FROM SHOWTIME s JOIN MOVIE m ON m.Movie_ID=s.Movie_ID JOIN HALL h ON h.Hall_ID=s.Hall_ID JOIN BRANCH b ON b.Branch_ID=h.Branch_ID WHERE s.Showtime_ID=?".($lock?' FOR UPDATE':''),[$sid]);
    if(!$s || !$s['Is_Active'] || !$s['hallActive'] || !$s['branchActive'] || $s['Movie_Status']!=='Now Showing') fail('This showtime is unavailable.');
    if($s['Release_Date']&&$s['Show_Date']<$s['Release_Date']) fail('Showtime precedes the movie release.');
    if(strtotime($s['Show_Date'].' '.$s['Show_Time'])<=time()) fail('Choose a future showtime.');
    return $s;
}
function paymentRef() { return 'DEMO-'.strtoupper(bin2hex(random_bytes(8))); }
function liveBookings($where,$args) {
    return one("SELECT b.Booking_ID FROM BOOKING b JOIN SHOWTIME s ON s.Showtime_ID=b.Showtime_ID JOIN HALL h ON h.Hall_ID=s.Hall_ID WHERE b.Booking_Status IN ('Pending','Confirmed') AND ".futureFilter()." AND ".$where." LIMIT 1",array_merge(futureArgs(),$args));
}
function stats() {
    return rows("SELECT br.Branch_Name name,COUNT(DISTINCT CASE WHEN b.Booking_Status='Confirmed' THEN b.Booking_ID END) confirmed,COALESCE(SUM(CASE WHEN p.Payment_Status='Paid' THEN p.Amount ELSE 0 END),0) revenue,COUNT(DISTINCT CASE WHEN b.Booking_Status='Pending' THEN b.Booking_ID END) pending FROM BRANCH br LEFT JOIN HALL h ON h.Branch_ID=br.Branch_ID LEFT JOIN SHOWTIME s ON s.Hall_ID=h.Hall_ID LEFT JOIN BOOKING b ON b.Showtime_ID=s.Showtime_ID LEFT JOIN PAYMENT p ON p.Booking_ID=b.Booking_ID GROUP BY br.Branch_ID,br.Branch_Name ORDER BY br.Branch_ID");
}
try {
    if($_SERVER['REQUEST_METHOD']!=='POST') fail('POST required',405);
    $d=json_decode(file_get_contents('php://input'),true);
    if(!is_array($d)) fail('Invalid JSON.');
    $action=$d['action']??'';
    $db=new PDO('mysql:host='.DB_HOST.';dbname='.DB_NAME.';charset=utf8mb4',DB_USER,DB_PASS,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false]);
    $adminActions=['admin','saveMovie','deleteMovie','purgeMovie','foodPrice','foodActive','cancel','logout','saveBranch','saveHall','saveShow','toggleShow','markPaid','hallAvailability'];
    if(in_array($action,$adminActions,true)&&empty($_SESSION['admin'])) fail('Please log in as administrator.',401);
    if(in_array($action,$adminActions,true)&&$action!=='admin'&&(!isset($_SESSION['csrf'])||!hash_equals($_SESSION['csrf'],(string)($_SERVER['HTTP_X_CSRF_TOKEN']??'')))) fail('Invalid session token.',403);
    $r=[];
    if(in_array($action,['catalog','admin','shows','schedule','seats','book','saveShow'],true)) syncReleases();
    switch($action) {
    case 'login':
        $u=one('SELECT * FROM ADMIN WHERE Username=?',[$d['username']??'']);
        if(!$u||!password_verify($d['password']??'',$u['Password_Hash'])) fail('Invalid username or password',401);
        session_regenerate_id(true); $_SESSION['admin']=$u['Admin_id']; $_SESSION['csrf']=bin2hex(random_bytes(32)); break;
    case 'logout': session_destroy(); break;
    case 'catalog': $r=catalog(); break;
    case 'admin':
        $r=catalog(true)+['bookings'=>bookings(),'csrf'=>$_SESSION['csrf'],'showtimes'=>rows(showtimeSelect().'WHERE s.Show_Date>=? ORDER BY s.Show_Date,s.Show_Time,h.Branch_ID,h.Hall_ID',[date('Y-m-d')]),'branchStats'=>stats(),'failedPayments'=>rows("SELECT Transaction_Ref transactionRef,Payment_Method method,Amount amount,Created_At created FROM PAYMENT WHERE Payment_Status='Failed' ORDER BY Payment_ID DESC LIMIT 20")]; break;
    case 'history': $r=['bookings'=>bookings(field($d['phone']??'',20))]; break;
    case 'schedule':
        $mid=id($d['movie']??null);
        $m=one("SELECT Movie_Status,Release_Date,Runtime_Minutes FROM MOVIE WHERE Movie_ID=? AND Movie_Status IN ('Now Showing','Upcoming')",[$mid]);
        if(!$m) fail('Movie unavailable.',404);
        $r=['status'=>$m['Movie_Status'],'releaseDate'=>$m['Release_Date'],'showtimes'=>rows(showtimeSelect()."WHERE s.Movie_ID=? AND s.Is_Active=1 AND h.Is_Active=1 AND b.Is_Active=1 AND (m.Release_Date IS NULL OR s.Show_Date>=m.Release_Date) AND ".futureFilter()." ORDER BY s.Show_Date,s.Show_Time,b.Branch_Name,h.Hall_Name",array_merge([$mid],futureArgs()))]; break;
    case 'shows':
        $date=$d['date']??'';
        if(!is_string($date)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$date)) fail('Choose a valid date.');
        $r=['showtimes'=>rows(showtimeSelect()."WHERE s.Movie_ID=? AND s.Show_Date=? AND s.Is_Active=1 AND h.Is_Active=1 AND b.Is_Active=1 AND m.Movie_Status='Now Showing' AND (m.Release_Date IS NULL OR s.Show_Date>=m.Release_Date) AND ".futureFilter()." ORDER BY s.Show_Time,h.Hall_Name",array_merge([id($d['movie']??null),$date],futureArgs()))]; break;
    case 'seats':
        $sid=id($d['showtime']??null); availableShow($sid); $r=['seats'=>taken($sid)]; break;
    case 'book':
        $sid=id($d['showtime']??null);
        $name=field($d['name']??'',100); $phone=field($d['phone']??'',20);
        if(!preg_match('/^[0-9+\-\s]{7,15}$/D',$phone)) fail('Invalid phone.');
        $seats=$d['seats']??[];
        if(!is_array($seats)||!count($seats)||count($seats)>32) fail('Select seats.');
        foreach($seats as $seat) if(!is_string($seat)||!preg_match('/^[A-D][1-8]$/D',$seat)) fail('Invalid seat.');
        if(count(array_unique($seats))!==count($seats)) fail('Duplicate seat.');
        $method=$d['paymentMethod']??'';
        if(!in_array($method,['JazzCash','Easypaisa','Card','Counter'],true)) fail('Choose a payment method.');
        $outcome=$d['outcome']??'success';
        if(!in_array($outcome,['success','failure'],true)) fail('Invalid demo payment result.');
        $db->beginTransaction();
        // The row lock serializes transactions against this exact showtime.
        $s=availableShow($sid,true);
        if(array_intersect($seats,taken($sid))) fail('Seats already booked. Choose again.',409);
        $food=[]; $ft=0; $items=$d['food']??[];
        if(!is_array($items)) fail('Invalid food order.');
        foreach($items as $f) {
            if(!is_array($f)) fail('Invalid food order.');
            $qty=$f['quantity']??0;
            if(!is_int($qty)||$qty<0||$qty>20) fail('Invalid food quantity.');
            if(!$qty) continue;
            $fid=id($f['id']??null); if(isset($food[$fid])) fail('Duplicate food.');
            $item=one('SELECT Food_Price FROM FOOD_ITEM WHERE Food_ID=? AND Is_Active=1 FOR UPDATE',[$fid]);
            if(!$item) fail('Food unavailable.');
            $unit=(int)round($item['Food_Price']*100); $ft+=$unit*$qty; $food[$fid]=[$qty,$unit/100,$unit*$qty/100];
        }
        $tt=(int)round($s['Ticket_Price']*100)*count($seats); $total=($tt+$ft)/100;
        $ref=paymentRef();
        if($method!=='Counter'&&$outcome==='failure') {
            query("INSERT INTO PAYMENT(Booking_ID,Transaction_Ref,Payment_Method,Amount,Payment_Status) VALUES(NULL,?,?,?,'Failed')",[$ref,$method,$total]);
            $db->commit(); fail('Demo payment declined. No booking or seat reservation was created. Reference: '.$ref,402);
        }
        $state=$method==='Counter'?'Pending':'Confirmed'; $payment=$method==='Counter'?'Pending':'Paid';
        query('INSERT INTO CUSTOMER (Customer_Name,Phone) VALUES (?,?) ON DUPLICATE KEY UPDATE Customer_id=LAST_INSERT_ID(Customer_id)',[$name,$phone]);
        $cid=$db->lastInsertId();
        query('INSERT INTO BOOKING (Customer_ID,Showtime_ID,Ticket_Total,Food_Total,Grand_Total,Booking_Status) VALUES (?,?,?,?,?,?)',[$cid,$sid,$tt/100,$ft/100,$total,$state]);
        $bid=$db->lastInsertId();
        foreach($seats as $seat) query('INSERT INTO BOOKING_SEAT (Booking_ID,Showtime_ID,Seat_Number) VALUES (?,?,?)',[$bid,$sid,$seat]);
        foreach($food as $fid=>$f) query('INSERT INTO BOOKING_FOOD (Booking_ID,Food_ID,Quantity,Unit_Price,Subtotal) VALUES (?,?,?,?,?)',array_merge([$bid,$fid],$f));
        query('INSERT INTO PAYMENT(Booking_ID,Transaction_Ref,Payment_Method,Amount,Payment_Status) VALUES(?,?,?,?,?)',[$bid,$ref,$method,$total,$payment]);
        $db->commit();
        $r=['bookingId'=>'CS'.$bid,'total'=>$total,'status'=>$state,'paymentStatus'=>$payment,'transactionRef'=>$ref]; break;
    case 'saveMovie':
        $name=field($d['name']??'',150); $cat=one('SELECT Category_id FROM CATEGORY WHERE Category_Name=?',[$d['category']??'']);
        if(!$cat) fail('Invalid category.');
        $p=price($d['price']??null); $status=$d['status']??''; $release=$d['releaseDate']??'';
        if(!in_array($status,['Now Showing','Upcoming'],true)) fail('Invalid status.');
        if($release!==''&&!validDate($release)) fail('Invalid release date.');
        if($status==='Upcoming'&&$release==='') fail('Enter the upcoming movie release date.');
        if($release!=='') $status=$release>date('Y-m-d')?'Upcoming':'Now Showing';
        $mid=empty($d['id'])?0:id($d['id']);
        $db->beginTransaction();
        if($mid) {
            $oldMovie=one('SELECT Movie_ID,Desktop_Image,Runtime_Minutes FROM MOVIE WHERE Movie_ID=? FOR UPDATE',[$mid]);
            if(!$oldMovie) fail('Movie not found.');
            if($status==='Upcoming'&&liveBookings('s.Movie_ID=?',[$mid])) fail('Cannot postpone a movie with future active bookings.');
        }
        $runtime=$oldMovie['Runtime_Minutes']??null;
        if(array_key_exists('runtime',$d)) {
            $rawRuntime=$d['runtime'];
            if($rawRuntime===''||$rawRuntime===null) $runtime=null;
            elseif(!is_scalar($rawRuntime)||!ctype_digit((string)$rawRuntime)||(int)$rawRuntime<1||(int)$rawRuntime>360) fail('Runtime must be a whole number from 1 to 360 minutes.');
            else $runtime=(int)$rawRuntime;
        }
        if(!$mid&&$runtime===null) fail('Enter the movie runtime in minutes.');
        if(!empty($d['posterData'])&&!is_string($d['posterData'])) fail('Invalid portrait image.');
        if(!empty($d['desktopPosterData'])&&!is_string($d['desktopPosterData'])) fail('Invalid desktop image.');
        if(strlen($d['posterData']??'')+strlen($d['desktopPosterData']??'')>6991000) fail('Choose images with a combined size below 5 MB.');
        $desktop=$oldMovie['Desktop_Image']??null;
        if(array_key_exists('desktopImage',$d)) {
            if(!is_string($d['desktopImage'])) fail('Invalid desktop image.');
            $desktop=trim($d['desktopImage'])?:null;
        }
        if(!empty($d['desktopPosterData'])) {
            if(strlen($d['desktopPosterData'])>2796300) fail('Desktop image must be below 2 MB.');
            $desktop=storePoster($d['desktopPosterData']);
        } elseif($desktop!==null) {
            if(strlen($desktop)>255||strpos($desktop,chr(92))!==false||!preg_match('~^(?:uploads/)?[^/:]+\.(?:jpe?g|png|webp|avif|svg)$~iD',$desktop)) fail('Invalid desktop image filename.');
            if(!is_file(dirname(__DIR__).'/'.$desktop)) fail('Desktop image not found. Choose an image or clear the desktop filename.');
        }
        $image=empty($d['posterData'])?field($d['image']??'',255):storePoster($d['posterData']);
        if(empty($d['posterData'])) {
            if(strpos($image,chr(92))!==false||!preg_match('~^(?:uploads/)?[^/:]+\.(?:jpe?g|png|webp|avif|svg)$~iD',$image)) fail('Choose a valid local poster filename or upload an image.');
            if(!is_file(dirname(__DIR__).'/'.$image)) {
                $previous=$mid?one('SELECT Movie_Image FROM MOVIE WHERE Movie_ID=?',[$mid]):null;
                if(!$previous||$previous['Movie_Image']!==$image) fail('Poster file not found. Upload an image or leave the filename blank.');
                $image='poster-placeholder.svg';
            }
        }
        $args=[$cat['Category_id'],$name,$p,$image,$status,$release?:null,$desktop,$runtime];
        if($mid) query('UPDATE MOVIE SET Category_ID=?,Movie_Name=?,Ticket_Price=?,Movie_Image=?,Movie_Status=?,Release_Date=?,Desktop_Image=?,Runtime_Minutes=? WHERE Movie_ID=?',array_merge($args,[$mid]));
        else query('INSERT INTO MOVIE (Category_ID,Movie_Name,Ticket_Price,Movie_Image,Movie_Status,Release_Date,Desktop_Image,Runtime_Minutes) VALUES (?,?,?,?,?,?,?,?)',$args);
        $db->commit(); $newPosterPaths=[]; break;
    case 'deleteMovie':
        $mid=id($d['id']??null); $db->beginTransaction();
        if(!one('SELECT Movie_ID FROM MOVIE WHERE Movie_ID=? FOR UPDATE',[$mid])) fail('Movie not found.');
        if(liveBookings('s.Movie_ID=?',[$mid])) fail('Cancel future active bookings before archiving this movie.');
        query("UPDATE MOVIE SET Movie_Status='Archived' WHERE Movie_ID=?",[$mid]); $db->commit(); break;
    case 'purgeMovie':
        $mid=id($d['id']??null); $db->beginTransaction();
        if(!one("SELECT Movie_ID FROM MOVIE WHERE Movie_ID=? AND Movie_Status='Archived' FOR UPDATE",[$mid])) fail('Archive the movie first.');
        if(one('SELECT Showtime_ID FROM SHOWTIME WHERE Movie_ID=? LIMIT 1',[$mid])) fail('This movie has screening history. Keep it archived to preserve records.');
        query('DELETE FROM MOVIE WHERE Movie_ID=?',[$mid]); $db->commit(); break;
    case 'foodPrice':
        query('UPDATE FOOD_ITEM SET Food_Price=? WHERE Food_ID=?',[price($d['price']??null),id($d['id']??null)]); break;
    case 'foodActive':
        query('UPDATE FOOD_ITEM SET Is_Active=? WHERE Food_ID=?',[active($d['active']??null),id($d['id']??null)]); break;
    case 'saveBranch':
        $name=field($d['name']??'',50); $a=active($d['active']??1);
        if(empty($d['id'])) query('INSERT INTO BRANCH(Branch_Name,Is_Active) VALUES(?,?)',[$name,$a]);
        else {
            $bid=id($d['id']); $db->beginTransaction();
            if(!one('SELECT Branch_ID FROM BRANCH WHERE Branch_ID=? FOR UPDATE',[$bid])) fail('Branch not found.');
            if(!$a&&liveBookings('h.Branch_ID=?',[$bid])) fail('Cancel future active bookings before deactivating this branch.');
            query('UPDATE BRANCH SET Branch_Name=?,Is_Active=? WHERE Branch_ID=?',[$name,$a,$bid]); $db->commit();
        } break;
    case 'saveHall':
        $name=field($d['name']??'',50); $a=active($d['active']??1); $branch=id($d['branch']??null);
        if(!one('SELECT Branch_ID FROM BRANCH WHERE Branch_ID=?',[$branch])) fail('Branch not found.');
        if(empty($d['id'])) query('INSERT INTO HALL(Branch_ID,Hall_Name,Is_Active) VALUES(?,?,?)',[$branch,$name,$a]);
        else {
            $hid=id($d['id']); $db->beginTransaction();
            $h=one('SELECT * FROM HALL WHERE Hall_ID=? FOR UPDATE',[$hid]); if(!$h) fail('Hall not found.');
            if((int)$h['Branch_ID']!==$branch) fail('The branch of an existing hall cannot be changed.');
            if(!$a&&liveBookings('s.Hall_ID=?',[$hid])) fail('Cancel future active bookings before deactivating this hall.');
            query('UPDATE HALL SET Hall_Name=?,Is_Active=? WHERE Hall_ID=?',[$name,$a,$hid]); $db->commit();
        } break;
    case 'hallAvailability':
        $hall=id($d['hall']??null); $date=$d['date']??''; $movie=id($d['movie']??null);
        $edit=empty($d['id'])?0:id($d['id']);
        if(!validDate($date)) fail('Choose a valid date.');
        if(!one('SELECT h.Hall_ID FROM HALL h JOIN BRANCH b ON b.Branch_ID=h.Branch_ID WHERE h.Hall_ID=? AND h.Is_Active=1 AND b.Is_Active=1',[$hall])) fail('Select an active hall and branch.');
        $m=one("SELECT Movie_Status,Release_Date,Runtime_Minutes FROM MOVIE WHERE Movie_ID=? AND Movie_Status IN ('Now Showing','Upcoming')",[$movie]);
        if(!$m) fail('Choose an available movie.');
        $duration=runtimeBlock($m['Runtime_Minutes']);
        $day=new DateTimeImmutable($date.' 00:00:00');
        $next=$day->modify('+1 day');
        $locked=$edit&&one('SELECT Booking_ID FROM BOOKING WHERE Showtime_ID=? LIMIT 1',[$edit]);
        $busy=rows("SELECT s.Showtime_ID id, s.Show_Date date, TIME_FORMAT(s.Show_Time,'%H:%i') time, TIMESTAMP(s.Show_Date,s.Show_Time) starts, s.Is_Active active,s.Block_Minutes blockMinutes, TIMESTAMPADD(MINUTE,s.Block_Minutes,TIMESTAMP(s.Show_Date,s.Show_Time)) ends, COALESCE(m.Movie_Name,'Unassigned movie') movieTitle
                    FROM SHOWTIME s LEFT JOIN MOVIE m ON s.Movie_ID=m.Movie_ID
                    WHERE s.Hall_ID=? AND s.Showtime_ID<>?
                      AND TIMESTAMPADD(MINUTE,s.Block_Minutes,TIMESTAMP(s.Show_Date,s.Show_Time))>? AND TIMESTAMP(s.Show_Date,s.Show_Time)<?
                    ORDER BY s.Show_Date,s.Show_Time",
                    [$hall,$locked?0:$edit,$day->format('Y-m-d H:i:s'),$next->modify('+'.$duration.' minutes')->format('Y-m-d H:i:s')]);
        $ranges=[]; $reason='';
        if($locked) $reason='This screening has booking history and cannot be rescheduled.';
        elseif(($m['Movie_Status']==='Upcoming'&&!$m['Release_Date'])||($m['Release_Date']&&$date<$m['Release_Date'])) $reason='Choose a day on or after the movie release.';
        else {
            $blocks=array_map(fn($row)=>[strtotime($row['starts']),strtotime($row['ends'])],$busy);
            $now=time(); $first=null; $last=null;
            for($minute=0;$minute<1440;$minute++) {
                $candidate=$day->getTimestamp()+$minute*60;
                $free=$candidate>$now&&withinCinemaHours($candidate,$duration);
                if($free) foreach($blocks as $block) {if($candidate<$block[1]&&$candidate+$duration*60>$block[0]){$free=false;break;}}
                if($free) {if($first===null)$first=$minute;$last=$minute;}
                elseif($first!==null) {
                    $ranges[]=['start'=>sprintf('%02d:%02d',intdiv($first,60),$first%60),'end'=>sprintf('%02d:%02d',intdiv($last,60),$last%60)];
                    $first=null;$last=null;
                }
            }
            if($first!==null)$ranges[]=['start'=>sprintf('%02d:%02d',intdiv($first,60),$first%60),'end'=>sprintf('%02d:%02d',intdiv($last,60),$last%60)];
            if(!$ranges)$reason='No free start times on this date. Try another hall or day.';
        }
        $r=['ranges'=>$ranges,'busy'=>$busy,'reason'=>$reason,'runtime'=>$m['Runtime_Minutes'],'blockMinutes'=>$duration]; break;
    case 'saveShow':
        $hall=id($d['hall']??null); $movie=id($d['movie']??null); $date=$d['date']??''; $time=$d['time']??'';
        if(!validDate($date)||!is_string($time)||!preg_match('/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/D',$time)) fail('Choose valid date and time.');
        $dt=DateTime::createFromFormat('!Y-m-d H:i',"$date $time");
        if(!$dt||$dt->format('Y-m-d H:i')!=="$date $time"||$dt<=new DateTime()) fail('Choose a future showtime.');
        $db->beginTransaction();
        if(!one('SELECT h.Hall_ID FROM HALL h JOIN BRANCH b ON b.Branch_ID=h.Branch_ID WHERE h.Hall_ID=? AND h.Is_Active=1 AND b.Is_Active=1 FOR UPDATE',[$hall])) fail('Select an active hall and branch.');
        $m=one("SELECT Movie_Status,Release_Date,Runtime_Minutes FROM MOVIE WHERE Movie_ID=? AND Movie_Status IN ('Now Showing','Upcoming') FOR UPDATE",[$movie]);
        if(!$m||($m['Movie_Status']==='Upcoming'&&!$m['Release_Date'])||($m['Release_Date']&&$date<$m['Release_Date'])) fail('Choose an available movie and a date on or after its release.');
        $edit=empty($d['id'])?0:id($d['id']);
        if($edit) {
            $old=one('SELECT * FROM SHOWTIME WHERE Showtime_ID=? FOR UPDATE',[$edit]);
            if(!$old) fail('Showtime not found.');
            if(one('SELECT Booking_ID FROM BOOKING WHERE Showtime_ID=? LIMIT 1',[$edit])) fail('Cannot change a showtime with booking history.');
        }
        $duration=runtimeBlock($m['Runtime_Minutes']);
        if(!withinCinemaHours($dt->getTimestamp(),$duration)) fail('Screening and buffer must fit cinema operating hours: 11 AM to 5 AM the next morning.');
        $start=$dt->format('Y-m-d H:i:s'); $end=(clone $dt)->modify('+'.$duration.' minutes')->format('Y-m-d H:i:s');
        if(one('SELECT Showtime_ID FROM SHOWTIME WHERE Hall_ID=? AND Showtime_ID<>? AND TIMESTAMP(Show_Date,Show_Time)<? AND TIMESTAMPADD(MINUTE,Block_Minutes,TIMESTAMP(Show_Date,Show_Time))>? LIMIT 1',[$hall,$edit,$end,$start])) fail('This movie and its buffer overlap an existing screening.');
        if($edit) query('UPDATE SHOWTIME SET Movie_ID=?,Hall_ID=?,Show_Date=?,Show_Time=?,Block_Minutes=?,Is_Active=1 WHERE Showtime_ID=?',[$movie,$hall,$date,$time,$duration,$edit]);
        else query('INSERT INTO SHOWTIME(Movie_ID,Hall_ID,Show_Date,Show_Time,Block_Minutes) VALUES(?,?,?,?,?)',[$movie,$hall,$date,$time,$duration]);
        $db->commit(); break;
    case 'toggleShow':
        $sid=id($d['id']??null); $a=active($d['active']??null); $db->beginTransaction();
        if(!one('SELECT Showtime_ID FROM SHOWTIME WHERE Showtime_ID=? FOR UPDATE',[$sid])) fail('Showtime not found.');
        if(!$a&&liveBookings('s.Showtime_ID=?',[$sid])) fail('Cancel future active bookings before deactivating this showtime.');
        query('UPDATE SHOWTIME SET Is_Active=? WHERE Showtime_ID=?',[$a,$sid]); $db->commit(); break;
    case 'cancel':
    case 'markPaid':
        if(!preg_match('/^CS([0-9]+)$/D',$d['id']??'',$match)) fail('Invalid booking.');
        $bid=(int)$match[1]; $db->beginTransaction();
        $b=one('SELECT * FROM BOOKING WHERE Booking_ID=? FOR UPDATE',[$bid]);
        if(!$b) fail('Booking not found.');
        if($action==='cancel') {
            query("UPDATE BOOKING SET Booking_Status='Cancelled' WHERE Booking_ID=?",[$bid]);
            query("UPDATE PAYMENT SET Payment_Status=CASE WHEN Payment_Status='Paid' THEN 'Refunded' WHEN Payment_Status='Pending' THEN 'Voided' ELSE Payment_Status END WHERE Booking_ID=?",[$bid]);
        } else {
            if($b['Booking_Status']!=='Pending'||!one("SELECT Payment_ID FROM PAYMENT WHERE Booking_ID=? AND Payment_Status='Pending' AND Payment_Method='Counter' FOR UPDATE",[$bid])) fail('This is not a pending counter payment.');
            query("UPDATE PAYMENT SET Payment_Status='Paid' WHERE Booking_ID=?",[$bid]);
            query("UPDATE BOOKING SET Booking_Status='Confirmed' WHERE Booking_ID=?",[$bid]);
        }
        $db->commit(); break;
    default: fail('Unknown action',404);
    }
    echo json_encode(['success'=>true]+$r);
} catch(Throwable $e) {
    foreach($newPosterPaths??[] as $path) @unlink($path);
    if(isset($db)&&$db->inTransaction()) $db->rollBack();
    error_log($e->getMessage());
    if($e instanceof PDOException && $e->getCode()==='23000') fail('Duplicate or conflicting record. Check the selected details.',409);
    fail('Database or server error. Check XAMPP, the database upgrade, and Apache error.log.',500);
}
