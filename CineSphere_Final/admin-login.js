
"use strict";

document.addEventListener("DOMContentLoaded", function () {

    const loginForm = document.getElementById("admin-login-form");
    const usernameInput = document.getElementById("username");
    const passwordInput = document.getElementById("password");
    const loginButton = document.getElementById("login-btn");
    const loginMessage = document.getElementById("login-message");

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const username = usernameInput.value.trim();
        const password = passwordInput.value;

        loginMessage.textContent = "";

        if (!username || !password) {
            loginMessage.textContent = "Please enter username and password.";
            return;
        }

        loginButton.disabled = true;
        loginButton.textContent = "Logging in...";

        try {

            const response = await fetch("api/admin-login.php", {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "include",

                body: JSON.stringify({
                    action: "login",
                    username: username,
                    password: password
                })
            });

            let result;

            try {
                result = await response.json();
            } catch (error) {
                throw new Error("Invalid server response. Please check the PHP backend.");
            }

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Invalid username or password."
                );
            }

            loginMessage.style.color = "#39B878";
            loginMessage.textContent = "Login successful. Opening dashboard...";

            window.location.href = "admin.php";

        } catch (error) {

            loginMessage.style.color = "#E05252";
            loginMessage.textContent =
                error.message || "Unable to connect to the server.";

            loginButton.disabled = false;
            loginButton.textContent = "Login to Dashboard";

        }

    });

});
