import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { verifyEmail } from "../routes/api.js";
import { useAuth } from "../context/AuthContext.jsx";

// Opened from the link in the verification email: /verify-email?token=...
const VerifyEmail = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token") || "";
    const { user, setUser } = useAuth();

    const [state, setState] = useState(token ? "loading" : "error");
    const [message, setMessage] = useState(token ? "" : "This verification link is missing its token.");
    const sent = useRef(false);

    useEffect(() => {
        // StrictMode runs effects twice; the token only works once.
        if (!token || sent.current) return;
        sent.current = true;
        verifyEmail({ token })
            .then(() => {
                setState("done");
                setUser((prev) => (prev ? { ...prev, emailVerified: true } : prev));
            })
            .catch((err) => {
                setState("error");
                setMessage(err.response?.data?.message || "This verification link is invalid or has expired.");
            });
    }, [token, setUser]);

    return (
        <div className="flex flex-col justify-center items-center">
            <div className="text-center flex flex-col gap-2 my-10">
                <img src="/ByteLog.webp" className="h-16 sm:h-20 md:h-24 mx-auto" alt="bytelog" />
                <h3 className="text-2xl sm:text-3xl font-semibold">Verify your email</h3>
            </div>
            <div className="w-full max-w-sm sm:max-w-md px-4">
                {state === "loading" && (
                    <div className="flex justify-center py-6">
                        <span className="loading loading-bars loading-lg"></span>
                    </div>
                )}
                {state === "done" && (
                    <div role="alert" className="alert alert-success">
                        <span>Your email is verified. You can publish posts now.</span>
                    </div>
                )}
                {state === "error" && (
                    <div role="alert" className="alert alert-warning">
                        <span>
                            {message}{" "}
                            {user ? "You can send a new link from the Write page." : "Sign in to send a new link."}
                        </span>
                    </div>
                )}
                {state !== "loading" && (
                    <button
                        type="button"
                        className="btn btn-block mt-4 rounded-full"
                        onClick={() => navigate(user ? "/add" : "/login")}
                    >
                        {user ? "Go to Write" : "Sign in"}
                    </button>
                )}
            </div>
        </div>
    );
};

export default VerifyEmail;
