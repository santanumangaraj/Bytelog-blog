import Joi from "joi";

const registerSchema = Joi.object({
    username: Joi.string().alphanum().min(3).max(30).required(),
    fullName: Joi.string().required(),
    email: Joi.string().email({
        minDomainSegments: 2,
    }).required(),
    password: Joi.string().min(8).max(100).required(),
})

const loginSchema = Joi.object({
    identifier: Joi.string().required(),
    password: Joi.string().required()
})

const changePasswordSchema = Joi.object({
    currentPassword: Joi.string().min(8).max(100).required(),
    newPassword: Joi.string().min(8).max(100).required()
})

const forgotPasswordSchema = Joi.object({
    email: Joi.string().email({
        minDomainSegments: 2,
    }).required(),
})

const resetPasswordSchema = Joi.object({
    token: Joi.string().required(),
    newPassword: Joi.string().min(8).max(100).required()
})

const verifyEmailSchema = Joi.object({
    token: Joi.string().hex().length(64).required()
})

const updateProfileSchema = Joi.object({
    fullName: Joi.string().trim().min(1).max(60),
    username: Joi.string().alphanum().min(3).max(30),
    email: Joi.string().trim().email({ minDomainSegments: 2 }),
}).min(1)

export {
    updateProfileSchema,
    verifyEmailSchema,
    registerSchema,
    loginSchema,
    changePasswordSchema,
    forgotPasswordSchema,
    resetPasswordSchema
}