
const loginForm = document.getElementById("login-form");

loginForm.addEventListener("submit", async (e) => {

    e.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const message = document.getElementById("login-message");
    const button = document.getElementById("login-btn");

    button.disabled = true;
    button.textContent = "Logging in...";
    message.textContent = "";

    try {

        // Authenticate user
        const { data, error } =
            await window.supabaseClient.auth.signInWithPassword({
                email,
                password
            });

        if (error) throw error;

        // Fetch user role
        const { data: profile, error: profileError } =
            await window.supabaseClient
                .from("profiles")
                .select("role")
                .eq("id", data.user.id)
                .single();

        if (profileError) throw profileError;

        message.textContent = "Login successful!";

        // Redirect based on role
        if (profile.role === "admin") {

            window.location.href = "admin.html";

        } else {

            window.location.href = "index.html";

        }

    } catch (error) {

        message.textContent = error.message;

        // Sign out if profile lookup fails after authentication
        await window.supabaseClient.auth.signOut();

        button.disabled = false;
        button.textContent = "Login";
    }

});
