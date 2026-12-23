import jwt from "jsonwebtoken"
import { ApiError } from "./ApiError.js"
import { getSettings } from "../services/settings.service.js"

const ACCESS_TOKEN_EXPIRY = process.env.JWT_ACCESS_EXPIRY || "15m";

const generateAccessToken = (user) => {
    return jwt.sign(
        {
            id: user.id,
            username: user.username,
            role:user.role
        },
        process.env.JWT_ACCESS_SECRET,
        {
            expiresIn: ACCESS_TOKEN_EXPIRY,
        }
    )
}

const generateRefreshToken = (user, expiresIn) => {
    return jwt.sign(
        {
            id: user.id,
        },
        process.env.JWT_REFRESH_SECRET,
        {
            expiresIn,
        }
    )
}

// The refresh token's lifetime is the admin "session timeout" setting; the
// cookie must expire with it, so its max age is returned too.
const generateAccessAndRefreshTokens = async(user)=>{
    const { sessionTimeoutMinutes } = (await getSettings()).security
    try {
        const accessToken = generateAccessToken(user)
        const refreshToken = generateRefreshToken(user, `${sessionTimeoutMinutes}m`)

        return {accessToken,refreshToken,refreshMaxAgeMs: sessionTimeoutMinutes * 60 * 1000}
    } catch (error) {
        throw new ApiError(500, "Something went wrong while generating access and refresh tokens")
    }
}


export default generateAccessAndRefreshTokens;
export { generateAccessToken, generateRefreshToken };
