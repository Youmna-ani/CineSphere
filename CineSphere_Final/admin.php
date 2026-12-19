<?php session_start(); if(empty($_SESSION["admin"])){header("Location: admin-login.html");exit;} ?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CineSphere | Admin Dashboard</title>
    <link rel="stylesheet" href="admin.css?v=polish1">
</head>
<body>

    <header class="admin-header">
        <div class="admin-logo">
            <h1>Cine<span>Sphere</span></h1>
            <p>Admin Dashboard</p>
        </div>

        <nav class="admin-nav">
            <a href="index.html">View Website</a>
            <button type="button" id="logout-btn">Logout</button>
        </nav>
    </header>

    <main class="admin-container">

        <section class="dashboard-section">
            <h2>Dashboard Overview</h2>

            <div class="stats-container">
                <div class="stat-card">
                    <h3>Total Movies</h3>
                    <p id="total-movies">0</p>
                </div>

                <div class="stat-card">
                    <h3>Total Bookings</h3>
                    <p id="total-bookings">0</p>
                </div>

                <div class="stat-card">
                    <h3>Confirmed Bookings</h3>
                    <p id="confirmed-bookings">0</p>
                </div>

                <div class="stat-card">
                    <h3>Recorded Demo Revenue</h3>
                    <p id="total-revenue">Rs. 0</p>
                </div>
            </div>
        </section>

        <div id="admin-message" class="admin-message" role="status"></div>

    <section class="admin-section">
        <h2>Branch Sales</h2>
        <p class="admin-note">Revenue includes recorded paid demo transactions only. Legacy bookings have no recorded payment.</p>
        <div class="table-wrapper"><table><thead><tr><th>Branch</th><th>Confirmed bookings</th><th>Pending bookings</th><th>Paid revenue</th></tr></thead><tbody id="branch-stats"></tbody></table></div>
    </section>

    <section class="admin-section">
        <h2>Cinema Branches</h2>
        <form id="branch-form">
            <input type="hidden" id="branch-id">
            <div class="form-group"><label for="branch-name">Branch Name</label><input id="branch-name" required maxlength="50" placeholder="Branch name"></div>
            <div class="form-group"><label for="branch-active">Status</label><select id="branch-active"><option value="1">Active</option><option value="0">Inactive</option></select></div>
            <div class="form-buttons"><button type="submit" class="gold-button">Save Branch</button><button type="button" class="secondary-button" id="branch-reset">Clear Form</button></div>
        </form>
        <div class="table-wrapper"><table><thead><tr><th>Branch</th><th>Status</th><th>Action</th></tr></thead><tbody id="branch-table"></tbody></table></div>
    </section>
    <section class="admin-section">
        <h2>Cinema Halls</h2>
        <p class="admin-note">Each hall contains 32 seats (4 rows × 8 seats).</p>
        <form id="hall-form">
            <input type="hidden" id="hall-id">
            <div class="form-group"><label for="hall-branch">Branch</label><select id="hall-branch" required></select></div>
            <div class="form-group"><label for="hall-name">Hall Name</label><input id="hall-name" required maxlength="50" placeholder="Hall name"></div>
            <div class="form-group"><label for="hall-active">Status</label><select id="hall-active"><option value="1">Active</option><option value="0">Inactive</option></select></div>
            <div class="form-buttons"><button type="submit" class="gold-button">Save Hall</button><button type="button" class="secondary-button" id="hall-reset">Clear Form</button></div>
        </form>
        <div class="table-wrapper"><table><thead><tr><th>Branch</th><th>Hall</th><th>Status</th><th>Action</th></tr></thead><tbody id="hall-table"></tbody></table></div>
    </section>
    <section class="admin-section">
        <h2>Showtime Management</h2>
        <p class="admin-note">Cinema hours: 11:00 AM to 5:00 AM the following morning. Movies and their 30-minute buffer must finish by closing. Choose the actual calendar date for after-midnight screenings. Edit only screenings without booking history.</p>
        <form id="show-form">
            <input type="hidden" id="show-id">
            <div class="form-group"><label for="show-movie">Movie</label><select id="show-movie" required></select></div>
            <div class="form-group"><label for="show-hall">Cinema Hall</label><select id="show-hall" required></select></div>
            <div class="form-group"><label for="show-date">Date</label><input type="date" id="show-date" required></div>
            <div id="show-availability" class="form-group" style="padding:14px;border:1px solid #39304f;border-radius:8px;background:#100d24">
                <h3 style="color:#d4af37;margin-bottom:8px">Available start times</h3>
                <p id="duration-summary" class="admin-note" style="color:#d4af37"></p><p id="availability-message" class="admin-note" role="status">Choose a movie, hall and date.</p>
                <div id="available-ranges" style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0"></div>
                <div id="occupied-times"></div>
            </div>
            <div class="form-group"><label for="show-time">Time</label><input type="time" id="show-time" value="11:00" required><p id="time-feedback" class="admin-note" role="status"></p></div>
            <div class="form-buttons"><button type="submit" class="gold-button">Save Showtime</button><button type="button" class="secondary-button" id="show-reset">Clear Form</button></div>
        </form>
        <div class="schedule-filters form-group"><div class="form-group"><label for="show-filter-date">View schedule for</label><input type="date" id="show-filter-date"></div><div class="form-group"><label for="show-filter-branch">Branch</label><select id="show-filter-branch"></select></div></div>
        <div class="table-wrapper"><table><thead><tr><th>Movie</th><th>Branch / Hall</th><th>Date / Time</th><th>Status</th><th>Actions</th></tr></thead><tbody id="show-table"></tbody></table></div>
    </section>


        <section class="admin-section">
            <h2>Manage Movies</h2>

            <form id="movie-form">
                <input type="hidden" id="movie-id">

                <div class="form-group">
                    <label for="movie-name">Movie Name</label>
                    <input
                        type="text"
                        id="movie-name"
                        placeholder="Enter movie name"
                        required
                    >
                </div>

                <div class="form-group">
                    <label for="movie-category">Category</label>
                    <select id="movie-category" required>
                        <option value="">Select Category</option>
                        <option value="Action & Adventure">Action & Adventure</option>
                        <option value="Comedy">Comedy</option>
                        <option value="Animation & Family">Animation & Family</option>
                        <option value="Drama & Romance">Drama & Romance</option>
                        <option value="Thriller, Crime & Mystery">Thriller, Crime & Mystery</option>
                    </select>
                </div>

                <div class="form-group">
                    <label for="movie-price">Ticket Price (Rs.)</label>
                    <input
                        type="number"
                        id="movie-price"
                        min="1"
                        placeholder="Enter ticket price"
                        required
                    >
                </div>

                <div class="form-group">
                    <label for="movie-runtime">Movie runtime (minutes)</label>
                    <input type="number" id="movie-runtime" min="1" max="360" step="1" placeholder="e.g. 125">
                    <p class="admin-note" id="runtime-note">Required for new movies. New screenings reserve runtime + 30 minutes.</p>
                </div>
                <div class="form-group">
                    <label for="movie-image">Portrait / mobile poster</label>
                    <input
                        type="text"
                        id="movie-image"
                        placeholder="Existing poster filename (optional)"
                    >
                </div>

                <div class="form-group poster-picker">
                    <label for="poster-file">Upload portrait poster (JPG, PNG, WebP · max 4 MB)</label>
                    <input type="file" id="poster-file" accept="image/jpeg,image/png,image/webp">
                    <img id="poster-preview" src="poster-placeholder.svg" alt="Poster preview">
                </div>
                <div class="form-group poster-picker">
                    <label for="desktop-image">Desktop landscape poster (optional)</label>
                    <input type="text" id="desktop-image" placeholder="Existing desktop image filename">
                    <label for="desktop-file">Upload desktop poster (JPG, PNG, WebP · max 2 MB)</label>
                    <input type="file" id="desktop-file" accept="image/jpeg,image/png,image/webp">
                    <img id="desktop-preview" src="poster-placeholder.svg" alt="Desktop poster preview" style="width:200px;max-width:100%;aspect-ratio:16/9;object-fit:contain">
                    <button type="button" class="secondary-button" id="clear-desktop">Use portrait on both devices</button>
                    <p class="admin-note">Recommended: 16:9 landscape. Both uploads together must be under 5 MB.</p>
                </div>
                <div class="form-group">
                    <label for="movie-release">Release date (required for upcoming movies)</label>
                    <input type="date" id="movie-release">
                    <p class="admin-note">A dated movie becomes Now Showing automatically on its release day. Archived movies stay archived.</p>
                </div>
                <div class="form-group">
                    <label for="movie-status">Movie Status</label>
                    <select id="movie-status" required>
                        <option value="Now Showing">Now Showing</option>
                        <option value="Upcoming">Upcoming</option>
                    </select>
                </div>

                <div class="form-buttons">
                    <button type="submit" id="save-movie">
                        Save Movie
                    </button>

                    <button type="reset" id="reset-movie">
                        Reset
                    </button>
                </div>
            </form>

            <h3>Movie List</h3>
            <div class="form-group"><label for="movie-filter">Show movies</label><select id="movie-filter"><option value="Active">Active movies</option><option value="Archived">Archived movies</option><option value="All">All movies</option></select></div>
            <p class="admin-note">Select Archived movies to restore them. Permanent deletion is only allowed if the archived movie has no showtimes.</p>

            <div class="table-wrapper">
                <table>
                    <thead>
                        <tr>
                            <th>Movie Name</th>
                            <th>Category</th>
                            <th>Price</th>
                            <th>Status / Release</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody id="movie-table">
                        <!-- Movies will appear here -->
                    </tbody>
                </table>
            </div>
        </section>

        <section class="admin-section">
            <h2>Manage Food & Drinks</h2>

            <div class="table-wrapper">
                <table>
                    <thead>
                        <tr>
                            <th>Food Name</th>
                            <th>Price (Rs.)</th>
                            <th>Status / Actions</th>
                        </tr>
                    </thead>

                    <tbody id="food-table">
                        <!-- Food items will appear here -->
                    </tbody>
                </table>
            </div>
        </section>

        <section class="admin-section">
            <h2>Manage Bookings</h2>

            <div class="booking-search-wrapper">
                <input
                    type="text"
                    id="booking-search"
                    placeholder="Search by booking ID, customer name or phone"
                >
            </div>

            <div class="table-wrapper">
                <table>
                    <thead>
                        <tr>
                            <th>Booking ID</th>
                            <th>Customer</th>
                            <th>Movie</th>
                            <th>Date &amp; Time</th>
                            <th>Seats</th>
                            <th>Total</th>
                            <th>Booking / Payment</th>
                            <th>Action</th>
                        </tr>
                    </thead>

                    <tbody id="booking-table">
                        <!-- Bookings will appear here -->
                    </tbody>
                </table>
            </div>
        </section>

    <section class="admin-section">
        <h2>Recent Declined Demo Payments</h2>
        <p class="admin-note">Declined attempts are recorded without creating a booking or reserving seats.</p>
        <div class="table-wrapper"><table><thead><tr><th>Reference</th><th>Method</th><th>Amount</th><th>Created</th></tr></thead><tbody id="failed-table"></tbody></table></div>
    </section>

    </main>

    <footer class="admin-footer">
        <p>© 2026 CineSphere | Admin Management System</p>
    </footer>

    <script src="api-client.js"></script>
    <script src="admin.js?v=hours5"></script>

</body>
</html>
