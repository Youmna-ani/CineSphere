CINESPHERE — FINAL CLASSROOM SUBMISSION
======================================
1. WHAT IS INCLUDED
   CineSphere_Final/    Complete working HTML, CSS, JavaScript, PHP and images.
   Database/            Latest SQL export (19 Dec 2026) for a clean installation.
   Documentation/       Project report, ERD (PNG and PDF), development change log.

2. SET UP ON A NEW WINDOWS PC
   - Install XAMPP (Apache and MySQL/MariaDB).
   - Extract this ZIP. Copy ONLY the CineSphere_Final folder to C:\xampp\htdocs\.
   - Start Apache and MySQL in XAMPP Control Panel.
   - Open http://localhost/phpmyadmin/.
   - Create an EMPTY database named cinesphere if it does not already exist.
     Select it, then Import Database/cinesphere.sql once.
     Do not overwrite an existing database without exporting its backup first.
   - The supplied api/config.php uses the standard XAMPP configuration:
     MySQL host 127.0.0.1, database CineSphere (case-insensitive on the
     original Windows XAMPP installation), user root and a blank password.
     Adjust it only if the teacher's local configuration differs.
   - Customer site: http://localhost/CineSphere_Final/
   - Admin sign-in: http://localhost/CineSphere_Final/admin-login.html
   - Demo credentials from the earlier development build: admin01 / hash123
     or admin02 / hash456, unless they were changed in your final database.

3. DEMONSTRATION
   - Select a movie, open its showtimes, choose a hall/time and reserve seats.
   - Add popcorn or drinks and use a simulated payment.
   - Check the booking and print a demo receipt.
   - Use the admin dashboard to manage titles, branches, halls and schedules.
   - Cinema hours are 11 AM to 5 AM next morning. New bookings and schedules
     are for future screenings; expired seed dates may need new screenings.
   - When running over a trusted private LAN, keep Windows Firewall enabled
     and allow Apache HTTP Server on that network. Use the host's IPv4
     address instead of localhost from the second device.

4. IMPORTANT
   - Classroom simulation only; there is no live payment gateway.
   - Do not expose the demo database or app to the public Internet.
   - Backup the live folder (including uploads) and the database separately.
   - The package keeps the deployed code and CSS unchanged. Old migrations,
     duplicate extracted patch folders and outdated reports have been
     removed from the submission; they aren't needed with a fresh SQL export.

5. PACKAGE CHECK
   - All 12 tables and 11 foreign-key relationships are present.
   - Latest poster, release and runtime fields are present; all public
     poster paths exist in the website folder. Four archived legacy titles
     still refer to their old poster filenames; the app uses a placeholder.
   - The supplied SQL is copied without changing any data. It retains the
     original demo bookings, customer records and payment history. Keep
     the package private to the intended classroom audience.
   - File and schema checks passed; run the application on XAMPP to verify
     a clean import and actual browser functionality.
