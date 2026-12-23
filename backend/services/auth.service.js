import { ApiError } from "../utils/ApiError.js"
import bcrypt from "bcrypt"
import crypto from "crypto"
import jwt from "jsonwebtoken"
import { createUser, findByEmailOrUsername, findByIdentifier, findByPkWithAllFields, findByResetToken, findByVerifyToken, findOtherUserWith, findUserByPk, updateUser } from "../repository/auth.repository.js";
import generateAccessAndRefreshTokens from "../utils/generateAccessAndRefreshTokens.js"
import { sendPasswordResetEmail, sendVerificationEmail } from "../utils/mailer.utils.js"
import { getSettings } from "./settings.service.js"
import { deleteFromStorage, uploadToStorage } from "../utils/storage.utils.js"
import { deleteCache } from "./redisCache.js"

const LOCK_DURATION_MS = Number(process.env.LOGIN_LOCK_DURATION_MS) || 15 * 60 * 1000;
const PASSWORD_RESET_EXPIRY_MS = Number(process.env.PASSWORD_RESET_EXPIRY_MS) || 30 * 60 * 1000;

const EMAIL_VERIFY_EXPIRY_MS = 24 * 60 * 60 * 1000;

const hashToken = (raw) => crypto.createHash("sha256").update(raw).digest("hex")

// Stores a fresh verify token (hashed, like reset tokens) and emails the link.
// The email isn't awaited and never throws: a mail problem must not fail
// sign-up; the user can ask for a new link from their profile.
const startEmailVerification = async (user) => {
    const rawToken = crypto.randomBytes(32).toString("hex")
    await updateUser(user, {
        emailVerifyToken: hashToken(rawToken),
        emailVerifyExpires: new Date(Date.now() + EMAIL_VERIFY_EXPIRY_MS),
    })
    const verifyUrl = `${process.env.FRONTEND_URL}/verify-email?token=${rawToken}`
    sendVerificationEmail(user.email, verifyUrl).catch((error) =>
        console.error("Verification email failed:", error.message)
    )
}

const registerUser = async (data) => {

    const { fullName, email, username, password } = data.body

    if ([fullName, email, username, password].some((field) => field?.trim() === "")) {
        throw new ApiError(400, "All fields are required")
    }

    const existedUser = await findByEmailOrUsername({username,email})

    if (existedUser) {
        throw new ApiError(409, "Either User with email or username already exists")
    }

    const avatar = data.files?.avatar?.[0];

    if (!avatar?.buffer) {
        throw new ApiError(400, "Avatar file is required")
    }

    // Uploaded only now, after every check has passed.
    const { key: avatarPathKey, url: avatarImageUrl } = await uploadToStorage(avatar, "uploads/userAvatars");

    const hashedPassword = await bcrypt.hash(password,10)
    const newUser = await createUser({
        username: username,
        fullName: fullName,
        email: email,
        avatarImageKey: avatarPathKey,
        avatarImageUrl,
        password: hashedPassword,
    })

    await startEmailVerification(newUser)

    return await findUserByPk(newUser.id);
}

const verifyUserEmail = async ({ token }) => {
    const user = await findByVerifyToken(hashToken(token))

    if (!user || !user.emailVerifyExpires || user.emailVerifyExpires < new Date()) {
        throw new ApiError(400, "This verification link is invalid or has expired")
    }

    await updateUser(user, { emailVerified: true, emailVerifyToken: null, emailVerifyExpires: null })
}

const resendEmailVerification = async (userId) => {
    const user = await findByPkWithAllFields(userId)
    if (user.emailVerified) {
        throw new ApiError(400, "Your email is already verified")
    }
    await startEmailVerification(user)
}

const loginUser = async({identifier,password})=>{

    if(!identifier || !password){
        throw new ApiError(400,"Either Username or email is required")
    }

    const user = await findByIdentifier(identifier)

    // Same answer as a wrong password, so login can't be used to check
    // which accounts exist (forgot-password already works this way).
    if(!user){
        throw new ApiError(401,"Invalid user credentials")
    }

    if (user.status === "suspended") {
        throw new ApiError(403, "This account has been suspended")
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
        const minutesLeft = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000)
        throw new ApiError(423, `Account temporarily locked due to multiple failed login attempts. Try again in ${minutesLeft} minute(s).`)
    }

    const isPasswordCorrect = await bcrypt.compare(password,user.password)

    if(!isPasswordCorrect){
        const attempts = user.failedLoginAttempts + 1
        const updateData = { failedLoginAttempts: attempts }

        const { maxLoginAttempts } = (await getSettings()).security
        if (attempts >= maxLoginAttempts) {
            updateData.lockUntil = new Date(Date.now() + LOCK_DURATION_MS)
            updateData.failedLoginAttempts = 0
        }

        await updateUser(user, updateData)
        throw new ApiError(401,"Invalid user credentials")
    }

    if (user.failedLoginAttempts > 0 || user.lockUntil) {
        await updateUser(user, { failedLoginAttempts: 0, lockUntil: null })
    }

    const {accessToken, refreshToken, refreshMaxAgeMs} = await generateAccessAndRefreshTokens(user)

    await updateUser(user,{refreshToken:refreshToken})

    const loggedInUser = await findUserByPk(user.id)


    return {loggedInUser,accessToken,refreshToken,refreshMaxAgeMs};
}

const refreshAccessToken = async (incomingRefreshToken) => {

    if (!incomingRefreshToken) {
        throw new ApiError(401, "Unauthorized request")
    }

    let decoded

    try {
        decoded = jwt.verify(incomingRefreshToken, process.env.JWT_REFRESH_SECRET)
    } catch (error) {
        throw new ApiError(401, "Invalid or expired refresh token")
    }

    const user = await findByPkWithAllFields(decoded.id)

    if (!user || !user.refreshToken || user.status === "suspended") {
        throw new ApiError(401, "Invalid refresh token")
    }

    if (incomingRefreshToken !== user.refreshToken) {
        throw new ApiError(401, "Refresh token is expired or has already been used")
    }

    const { accessToken, refreshToken: newRefreshToken, refreshMaxAgeMs } = await generateAccessAndRefreshTokens(user)

    await updateUser(user, { refreshToken: newRefreshToken })

    return { accessToken, refreshToken: newRefreshToken, refreshMaxAgeMs }
}

const logoutUser = async (userId) => {

    const user = await findByPkWithAllFields(userId)

    if (user) {
        await updateUser(user, { refreshToken: null })
    }
}

const changeUserPassword = async({currentPassword, newPassword},userId)=>{

    const user = await findByPkWithAllFields(userId)

    const isPasswordCorrect = await bcrypt.compare(currentPassword,user.password)

    if(!isPasswordCorrect){
        throw new ApiError(400,"Invalid old password")
    }

    const hashedNewPassword = await bcrypt.hash(newPassword,10)

    // A new refresh token replaces the stored one: every other session's
    // token stops working, and this session keeps going on the new one.
    const { accessToken, refreshToken, refreshMaxAgeMs } = await generateAccessAndRefreshTokens(user)

    await updateUser(user,{password:hashedNewPassword, refreshToken})

    return { accessToken, refreshToken, refreshMaxAgeMs };
}

const requestPasswordReset = async({email})=>{

    if(!email){
        throw new ApiError(400,"Email is required")
    }

    const user = await findByIdentifier(email)

    // Same response whether or not the account exists — otherwise this
    // endpoint becomes a way to check which emails are registered.
    if(!user){
        return
    }

    const rawToken = crypto.randomBytes(32).toString("hex")
    const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex")

    await updateUser(user,{
        passwordResetToken: hashedToken,
        passwordResetExpires: new Date(Date.now() + PASSWORD_RESET_EXPIRY_MS),
    })

    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${rawToken}`

    await sendPasswordResetEmail(user.email, resetUrl)
}

const resetUserPassword = async({token,newPassword})=>{

    if(!token || !newPassword){
        throw new ApiError(400,"Token and new password are required")
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex")

    const user = await findByResetToken(hashedToken)

    if(!user || !user.passwordResetExpires || user.passwordResetExpires < new Date()){
        throw new ApiError(400,"Password reset link is invalid or has expired")
    }

    const hashedPassword = await bcrypt.hash(newPassword,10)

    await updateUser(user,{
        password: hashedPassword,
        passwordResetToken: null,
        passwordResetExpires: null,
        // a leaked/stale session shouldn't survive a password reset
        refreshToken: null,
    })
}

// Blog pages embed the author's name and photo, so cached ones go stale.
const updateProfile = async (userId, { fullName, username, email }) => {
    const user = await findByPkWithAllFields(userId)
    const changes = {}

    if (fullName !== undefined) changes.fullName = fullName
    if (username !== undefined && username !== user.username) {
        if (await findOtherUserWith(userId, "username", username)) throw new ApiError(409, "That username is taken")
        changes.username = username
    }
    const emailChanged = email !== undefined && email.toLowerCase() !== user.email.toLowerCase()
    if (emailChanged) {
        if (await findOtherUserWith(userId, "email", email)) throw new ApiError(409, "That email is already used by another account")
        // A new address has to be confirmed again.
        Object.assign(changes, { email, emailVerified: false })
    }

    await updateUser(user, changes)
    if (emailChanged) await startEmailVerification(user)
    await deleteCache("cache:blogs:*")
    return await findUserByPk(userId)
}

// The new photo is stored first; the old one is deleted only once the
// account points at the new one.
const replaceAvatar = async (userId, file) => {
    if (!file?.buffer) throw new ApiError(400, "Choose a photo to upload")
    const user = await findByPkWithAllFields(userId)
    const oldKey = user.avatarImageKey
    const { key, url } = await uploadToStorage(file, "uploads/userAvatars")
    await updateUser(user, { avatarImageKey: key, avatarImageUrl: url })
    deleteFromStorage(oldKey)
    await deleteCache("cache:blogs:*")
    return await findUserByPk(userId)
}

export {
    updateProfile,
    replaceAvatar,
    registerUser,
    loginUser,
    refreshAccessToken,
    logoutUser,
    changeUserPassword,
    requestPasswordReset,
    resetUserPassword,
    verifyUserEmail,
    resendEmailVerification
}
