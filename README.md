# CineSphere

A classroom cinema booking and management system built with HTML, CSS, JavaScript, PHP (PDO), and MariaDB/MySQL.

## Project structure

- `CineSphere_Final/` — complete website, admin dashboard, API, movie posters and uploads
- `Database/cinesphere.sql` — final database export (12 tables)
- `Documentation/` — final report, ERD and development change log
- `README.txt` — detailed XAMPP setup and demonstration instructions

## Run locally

1. Install XAMPP and start Apache and MySQL.
2. Copy `CineSphere_Final/` into `C:\xampp\htdocs\`.
3. In phpMyAdmin, create an empty database named `cinesphere` and import `Database/cinesphere.sql` once.
4. Open [the customer website](http://localhost/CineSphere_Final/) or [admin login](http://localhost/CineSphere_Final/admin-login.html).

See the installation instructions for the local demo configuration.

The application supports branch and hall management, movie scheduling with runtime and a 30-minute buffer, seat selection, food orders, booking history and simulated checkout. Cinema hours are 11 AM–5 AM the following morning.

**Classroom demonstration only.** No real payments are processed. The repository includes demo booking/customer data, so keep it private. GitHub Pages does not execute PHP or connect to the MySQL backend; use XAMPP or compatible PHP/MariaDB hosting.
