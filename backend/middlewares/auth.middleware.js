import user from "../models/user.js"
import { findUserByPk } from "../repository/auth.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import jwt from "jsonwebtoken"

export const verifyJWT = asyncHandler(async (req , _ , next)=>{
    try{
        const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ","")

        if(!token){
            throw new ApiError(401,"Unauthroized request")
        }

        const decodedToken = jwt.verify(token, process.env.JWT_ACCESS_SECRET)

        const user = await findUserByPk(decodedToken?.id)

        if(!user){
            throw new ApiError(401, "Invalid Access Token")
        }

        if(user.status === "suspended"){
            throw new ApiError(401, "This account has been suspended")
        }

        req.user = user;
        next()
    }catch(error){
        throw new ApiError(401, error?.message || "Invalid access token")
    }
})

export const verifyAdmin = asyncHandler(async (req,_,next)=>{
    if(req.user?.role !=="ADMIN"){
        throw new ApiError(403,"Admin access required")
    }
    next()
})

// Like verifyJWT, but never rejects: if a valid token is present req.user is
// set, otherwise the request continues as an anonymous visitor. Used on public
// routes that show extra things (e.g. your own drafts) to a signed-in owner.
export const optionalAuth = asyncHandler(async (req, _, next) => {
    try {
        const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ", "")

        if (token) {
            const decodedToken = jwt.verify(token, process.env.JWT_ACCESS_SECRET)
            const user = await findUserByPk(decodedToken?.id)
            if (user && user.status !== "suspended") req.user = user
        }
    } catch {
        // expired/invalid token on a public route = treat as anonymous
    }
    next()
})
