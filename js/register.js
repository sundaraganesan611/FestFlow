
const registerForm = document.getElementById("register-form");

registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const fullName = document.getElementById("full-name").value.trim();
    const email = document.getElementById("email").value.trim();
    const department = document.getElementById("department").value.trim();
    const year = Number(document.getElementById("year").value);
    const password = document.getElementById("password").value;

    const message = document.getElementById("register-message");
    const button = document.getElementById("register-btn");

    if (!fullName || !email || !department || !year || !password) {
        message.textContent = "Please fill in all fields.";
        return;
    }

    button.disabled = true;
    button.textContent = "Creating account...";
    message.textContent = "";

    try {
        const { data, error } =
            await window.supabaseClient.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        full_name: fullName,
                        department: department,
                        year: year
                    }
                }
            });

        if (error) {
            throw error;
        }

        message.textContent = data.session
            ? "Account created successfully! You can now log in."
            : "Account created! Check your email to confirm your account.";

        registerForm.reset();

    } catch (error) {
        message.textContent = error.message;

    } finally {
        button.disabled = false;
        button.textContent = "Create Account";
    }
});
