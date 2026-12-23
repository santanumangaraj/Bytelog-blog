import axios from "axios"

const API = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "http://localhost:8002/api/v2",
    withCredentials: true
});

/* Auth is carried entirely by httpOnly cookies (see backend/utils/cookieOptions.js) —
   no token is ever stored in localStorage/JS-readable state, so there's nothing to
   attach here. On a 401, silently try one refresh and retry the original request;
   a single-flight queue avoids firing multiple parallel refreshes when several
   requests 401 at once. */
let refreshPromise = null;

API.interceptors.response.use(
    (res) => res,
    async (error) => {
        const originalRequest = error.config;
        const status = error.response?.status;
        const isAuthEndpoint =
            originalRequest?.url?.includes("/users/login") ||
            originalRequest?.url?.includes("/users/register") ||
            originalRequest?.url?.includes("/users/refresh-token") ||
            originalRequest?.url?.includes("/users/forgot-password") ||
            originalRequest?.url?.includes("/users/reset-password");

        if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
            originalRequest._retry = true;

            // Every request that 401s at the same time shares one refresh, then
            // retries itself; if the refresh fails they all get the error.
            if (!refreshPromise) {
                refreshPromise = API.post("/users/refresh-token")
                    .catch((refreshError) => {
                        window.dispatchEvent(new CustomEvent("auth:sessionExpired"));
                        throw refreshError;
                    })
                    .finally(() => {
                        refreshPromise = null;
                    });
            }

            await refreshPromise;
            return API(originalRequest);
        }

        return Promise.reject(error);
    }
)

//user route
export const loginUser = (data)=> API.post("/users/login",data);
export const registerUser = (data)=> API.post("/users/register",data);
export const logoutUser = ()=> API.post("/users/logout");
export const refreshToken = ()=> API.post("/users/refresh-token");
export const changePassword = (data)=> API.post("/users/change-password",data);
export const getCurrentUser = ()=> API.get("/users/current-user");
export const forgotPassword = (data)=> API.post("/users/forgot-password",data);
export const resetPassword = (data)=> API.post("/users/reset-password",data);
export const verifyEmail = (data)=> API.post("/users/verify-email",data);
export const resendVerification = ()=> API.post("/users/resend-verification");
export const updateMe = (data)=> API.patch("/users/me",data);
export const updateMyAvatar = (formData)=> API.patch("/users/me/avatar",formData);

//blog route
export const createBlog = (formData)=> API.post("/blogs/upload-blog", formData);
export const deleteBlog = (blogId)=> API.delete(`/blogs/delete-blog/${blogId}`);
export const updateBlog = (blogId,formData)=> API.patch(`/blogs/${blogId}`, formData);
export const updateBlogStatus = (blogId,status)=> API.patch(`/blogs/${blogId}/status`, status);
export const incrementBlogView = (blogId) => API.patch(`/blogs/${blogId}/view`);
export const getAllBlogs = (params)=> API.get("/blogs",{params});
export const getBlogById = (params)=> API.get(`/blogs/id/${params}`)
export const getBlogBySlug = (params)=> API.get(`/blogs/s/${params}`)
export const getMyBlogs = (query)=> API.get(`/blogs/me`,{params:query})
export const getRelatedBlogs = (blogId)=> API.get(`/blogs/${blogId}/related`)



//tags route
export const getAllTags = () => API.get("/tags");
// Ask an admin to add a missing tag: { name, group? }
export const requestTag = (data) => API.post("/tags/requests", data);

//likes route
export const getBlogLikeCount = (blogId) => API.get(`/likes/${blogId}/count`);
export const getBlogLikeStatus = (blogId) => API.get(`/likes/${blogId}/status`);
export const toggleBlogLike = (blogId) => API.post(`/likes/toggle/${blogId}/like`);
export const toggleBlogUnlike = (blogId) => API.delete(`/likes/toggle/${blogId}/unlike`);

//reports + public settings
export const createReport = (data) => API.post("/reports", data);
export const getPublicSettings = () => API.get("/settings/public");
export default API
